import crypto from 'node:crypto';
import Decimal from 'decimal.js';
import type { DatabaseSync } from 'node:sqlite';
import { asDbClient, type DbClient } from './dbAdapter';
import { ensureBankAccount, isMetalCurrency } from './banking';

Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export const TRADEABLE_SYMBOLS = ['GOLD', 'SILVER', 'BRONZE', 'ELM', 'OHM', 'PRV'] as const;
export type TradeableSymbol = (typeof TRADEABLE_SYMBOLS)[number];

const OHM_TOTAL_SUPPLY = 21_000;
const OHM_RESERVE_FLOOR_25 = 5_250; // 25% ring-fenced floor
const OHM_GOVERNOR_THRESHOLD_15 = 3_150; // 15% dynamic governor threshold

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round4(val: Decimal | number | string): number {
  return new Decimal(val).toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toNumber();
}

function boxMullerNormal(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

// =========================================================================
// PURE AUDITED MARKET MATH FUNCTIONS (exported for Monte Carlo unit tests)
// =========================================================================

export function computeSentimentTick(
  prevEps: number,
  tDays: number,
  dtDays: number,
  phi1: number,
  phi2: number,
  zRand: number
): { sentiment: number; eps: number } {
  const wave =
    0.65 * Math.sin((2 * Math.PI * tDays) / 14.0 + phi1) +
    0.35 * Math.sin((2 * Math.PI * tDays) / 2.5 + phi2);
  const theta = 1.8;
  const sigma = 0.35;
  const eps = prevEps + theta * (0 - prevEps) * dtDays + sigma * Math.sqrt(dtDays) * zRand;
  const sentiment = clamp(wave + eps, -1.25, 1.25);
  return { sentiment, eps };
}

export function computeTrafficTick(
  prevNoise: number,
  tMinutes: number,
  cycleMinutes: number,
  phaseOffset: number,
  dtDays: number,
  zRand: number
): {
  traffic: number;
  baseTraffic: number;
  noise: number;
  turnoverRatio: number;
  prvTradeFeeRate: number;
  prvTransferFeeRate: number;
  trend30m: 'increasing' | 'decreasing';
} {
  const angle = ((2 * Math.PI) / cycleMinutes) * tMinutes + phaseOffset;
  const baseTraffic = 0.5 * (1 - Math.cos(angle));
  const theta = 1.5;
  const sigma = 0.14;
  const noise = prevNoise + theta * (0 - prevNoise) * dtDays + sigma * Math.sqrt(dtDays) * zRand;
  const edgeDamper = Math.pow(Math.sin(angle), 2);
  const traffic = clamp(baseTraffic + noise * (0.25 + 0.75 * edgeDamper), 0.0, 1.0);

  const angleNext = ((2 * Math.PI) / cycleMinutes) * (tMinutes + 30) + phaseOffset;
  const baseNext = 0.5 * (1 - Math.cos(angleNext));
  const trend30m: 'increasing' | 'decreasing' = baseNext >= baseTraffic ? 'increasing' : 'decreasing';

  const turnoverRatio = 0.30 + 0.50 * traffic; // strictly [30%, 80%]
  const prvTradeFeeRate = 0.01 + 0.03 * traffic; // 1%–4%
  const prvTransferFeeRate = 0.04 + 0.04 * traffic; // 4%–8%

  return {
    traffic,
    baseTraffic,
    noise,
    turnoverRatio,
    prvTradeFeeRate,
    prvTransferFeeRate,
    trend30m,
  };
}

export function estimatePrvTransferWait(
  tMinutes: number,
  cycleMinutes: number,
  phaseOffset: number,
  maxFeePct: number
): { minMinutes: number; maxMinutes: number; targetTraffic: number } {
  const maxFeeRate = maxFeePct / 100;
  const targetT = clamp((maxFeeRate - 0.04) / 0.04, 0, 1);
  // Step forward in 1-minute increments up to 1 full cycle to find first crossing <= targetT
  let waitMins = cycleMinutes;
  for (let m = 1; m <= cycleMinutes; m++) {
    const a = ((2 * Math.PI) / cycleMinutes) * (tMinutes + m) + phaseOffset;
    const base = 0.5 * (1 - Math.cos(a));
    if (base <= targetT + 1e-4) {
      waitMins = m;
      break;
    }
  }
  return {
    minMinutes: Math.max(1, Math.floor(waitMins * 0.80)),
    maxMinutes: Math.max(2, Math.ceil(waitMins * 1.25)),
    targetTraffic: targetT,
  };
}

export function calculateNextAssetPrice(params: {
  prevPrice: number;
  anchorPrice: number;
  beta: number;
  alpha: number;
  lambda: number;
  gamma: number;
  maxTickMove: number;
  deltaS: number;
  liquidSupply: number;
  studentBuy: number;
  studentSell: number;
  supplyChangeRatio: number;
  totalVolume: number;
  baselineVolume: number;
  dtDays: number;
  zRand: number;
}): number {
  const {
    prevPrice,
    anchorPrice,
    beta,
    alpha,
    lambda,
    gamma,
    maxTickMove,
    deltaS,
    liquidSupply,
    studentBuy,
    studentSell,
    supplyChangeRatio,
    totalVolume,
    baselineVolume,
    dtDays,
    zRand,
  } = params;

  const rMarket = beta * 0.12 * deltaS;
  const netFlow = (studentBuy - studentSell) / Math.max(liquidSupply, 1);
  const rSupplyDemand = alpha * clamp(netFlow, -0.5, 0.5) - lambda * supplyChangeRatio;
  const volDelta = clamp((totalVolume - baselineVolume) / Math.max(baselineVolume, 1), -0.5, 1.5);
  const direction = deltaS >= 0 ? 1 : -1;
  const rVolume = gamma * volDelta * direction;
  const idiosyncraticVol = beta * 0.08;
  const rNoise = idiosyncraticVol * Math.sqrt(dtDays) * zRand;
  const reversionSpeed = 0.4;
  const rReversion = reversionSpeed * Math.log(anchorPrice / Math.max(prevPrice, 0.0001)) * dtDays;

  const move = clamp(rMarket + rSupplyDemand + rVolume + rNoise + rReversion, -maxTickMove, maxTickMove);
  const next = prevPrice * (1 + move);
  return round4(Math.max(anchorPrice * 0.05, next));
}

export function buildSyntheticOrderBook(currentPrice: number, symbol: string) {
  const spreadBps = symbol === 'GOLD' ? 0.002 : symbol === 'SILVER' ? 0.003 : 0.005;
  const bids = [];
  const asks = [];
  for (let i = 1; i <= 5; i++) {
    const bidPrice = round4(currentPrice * (1 - spreadBps * i));
    const askPrice = round4(currentPrice * (1 + spreadBps * i));
    const qtyBase = symbol === 'GOLD' ? 2 : symbol === 'SILVER' ? 15 : 80;
    bids.push({ price: bidPrice, size: round4(qtyBase * (1 + i * 0.4)) });
    asks.push({ price: askPrice, size: round4(qtyBase * (1 + i * 0.4)) });
  }
  return { bids, asks };
}

// =========================================================================
// DATABASE-BACKED SIMULATOR ENGINE
// =========================================================================

interface SimConfigRow {
  id: string;
  day_number: number;
  tick_index: number;
  paused: number;
  traffic_cycle_minutes: number;
  sentiment_s: number;
  sentiment_eps: number;
  sentiment_phi1: number;
  sentiment_phi2: number;
  traffic_t: number;
  traffic_noise: number;
  traffic_phase: number;
  elm_merchant_burn_enabled: number;
  last_tick_at: string;
  last_settlement_day: number;
}

interface SimAssetRow {
  symbol: string;
  asset_class: 'fiat' | 'metal' | 'digital';
  anchor_price: number;
  current_price: number;
  prev_price: number;
  beta: number;
  alpha: number;
  lambda: number;
  gamma: number;
  max_tick_move: number;
  circulating_supply: number;
  staked_supply: number;
  last_24h_volume: number;
  last_student_buy: number;
  last_student_sell: number;
  supply_change_ratio: number;
  updated_at: string;
}

async function ensureSimUserBalance(db: DbClient, accountNumber: string, symbol: string) {
  let row = await db.get<{ balance: number; staked_balance: number; escrowed_balance: number }>(
    'SELECT balance, staked_balance, escrowed_balance FROM sim_user_balances WHERE account_number = ? AND symbol = ?',
    accountNumber,
    symbol
  );
  if (!row) {
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO sim_user_balances (account_number, symbol, balance, staked_balance, escrowed_balance, updated_at)
       VALUES (?, ?, 0, 0, 0, ?)
       ON CONFLICT (account_number, symbol) DO NOTHING`,
      accountNumber,
      symbol,
      now
    );
    row = { balance: 0, staked_balance: 0, escrowed_balance: 0 };
  }
  return {
    balance: Number(row.balance),
    stakedBalance: Number(row.staked_balance),
    escrowedBalance: Number(row.escrowed_balance),
  };
}

export async function processPrvQueueAndOhmUnlocks(dbOrClient: DbClient | DatabaseSync) {
  const db = asDbClient(dbOrClient);
  const cfg = await db.get<SimConfigRow>("SELECT * FROM sim_config WHERE id = 'main'");
  if (!cfg) return { prvSettled: 0, prvExpired: 0, ohmReleased: 0 };

  const liveTransferFeePct = round4((0.04 + 0.04 * Number(cfg.traffic_t)) * 100);
  const nowIso = new Date().toISOString();
  let prvSettled = 0;
  let prvExpired = 0;
  let ohmReleased = 0;

  const queued = await db.all<{
    id: string;
    sender_account: string;
    recipient_account: string;
    amount: number;
    max_fee_pct: number;
    expires_at: string;
  }>("SELECT * FROM sim_prv_queue WHERE status = 'QUEUED'");

  for (const q of queued) {
    if (q.expires_at <= nowIso) {
      await db.transaction(async (tx) => {
        const sender = await ensureSimUserBalance(tx, q.sender_account, 'PRV');
        const escrowTotal = new Decimal(q.amount).mul(1 + q.max_fee_pct / 100);
        const refund = Decimal.min(escrowTotal, new Decimal(sender.escrowedBalance));
        await tx.run(
          'UPDATE sim_user_balances SET balance = ?, escrowed_balance = ?, updated_at = ? WHERE account_number = ? AND symbol = \'PRV\'',
          round4(new Decimal(sender.balance).plus(refund)),
          round4(new Decimal(sender.escrowedBalance).minus(refund)),
          nowIso,
          q.sender_account
        );
        await tx.run("UPDATE sim_prv_queue SET status = 'EXPIRED', settled_at = ? WHERE id = ?", nowIso, q.id);
      });
      prvExpired += 1;
    } else if (liveTransferFeePct <= Number(q.max_fee_pct) + 0.05) {
      await db.transaction(async (tx) => {
        const sender = await ensureSimUserBalance(tx, q.sender_account, 'PRV');
        const rec = await ensureSimUserBalance(tx, q.recipient_account, 'PRV');
        const maxEscrow = new Decimal(q.amount).mul(1 + q.max_fee_pct / 100);
        const actualFee = new Decimal(q.amount).mul(liveTransferFeePct / 100);
        const actualTotal = new Decimal(q.amount).plus(actualFee);
        const rebate = Decimal.max(0, maxEscrow.minus(actualTotal));

        await tx.run(
          'UPDATE sim_user_balances SET balance = ?, escrowed_balance = ?, updated_at = ? WHERE account_number = ? AND symbol = \'PRV\'',
          round4(new Decimal(sender.balance).plus(rebate)),
          round4(Decimal.max(0, new Decimal(sender.escrowedBalance).minus(maxEscrow))),
          nowIso,
          q.sender_account
        );
        await tx.run(
          'UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = \'PRV\'',
          round4(new Decimal(rec.balance).plus(q.amount)),
          nowIso,
          q.recipient_account
        );
        await tx.run(
          "UPDATE sim_treasuries SET balance = balance + ?, updated_at = ? WHERE account_key = 'PRV_MARKET_MAKER_TREASURY'",
          round4(actualFee),
          nowIso
        );
        await tx.run(
          "UPDATE sim_prv_queue SET status = 'SETTLED', fee_paid = ?, settled_at = ? WHERE id = ?",
          round4(actualFee),
          nowIso,
          q.id
        );
      });
      prvSettled += 1;
    }
  }

  const matured = await db.all<{ id: string; account_number: string; amount: number }>(
    "SELECT * FROM sim_ohm_unlocks WHERE status = 'PENDING' AND unlocks_at <= ?",
    nowIso
  );
  for (const u of matured) {
    await db.transaction(async (tx) => {
      const bal = await ensureSimUserBalance(tx, u.account_number, 'OHM');
      await tx.run(
        "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'OHM'",
        round4(new Decimal(bal.balance).plus(u.amount)),
        nowIso,
        u.account_number
      );
      await tx.run("UPDATE sim_ohm_unlocks SET status = 'RELEASED' WHERE id = ?", u.id);
    });
    ohmReleased += 1;
  }

  return { prvSettled, prvExpired, ohmReleased };
}

export async function advanceSimTick(
  dbOrClient: DbClient | DatabaseSync,
  options: { force?: boolean; sentimentShock?: number } = {}
) {
  const db = asDbClient(dbOrClient);
  const cfg = await db.get<SimConfigRow>("SELECT * FROM sim_config WHERE id = 'main'");
  if (!cfg) throw new Error('Market simulator config missing.');
  if (cfg.paused && !options.force) return { skipped: true };

  const nextTick = Number(cfg.tick_index) + 1;
  const nextDay = Math.min(140, Math.floor(nextTick / 96) + 1);
  const dtDays = 1 / 96;
  const tDays = nextTick * dtDays;
  const tMinutes = nextTick * 15;
  const now = new Date().toISOString();

  const sTick = computeSentimentTick(
    Number(cfg.sentiment_eps),
    tDays,
    dtDays,
    Number(cfg.sentiment_phi1),
    Number(cfg.sentiment_phi2),
    boxMullerNormal()
  );
  const newSentiment = clamp(sTick.sentiment + Number(options.sentimentShock ?? 0), -1.25, 1.25);
  const deltaS = newSentiment - Number(cfg.sentiment_s);

  const tTick = computeTrafficTick(
    Number(cfg.traffic_noise),
    tMinutes,
    Number(cfg.traffic_cycle_minutes),
    Number(cfg.traffic_phase),
    dtDays,
    boxMullerNormal()
  );

  await db.transaction(async (tx) => {
    await tx.run(
      `UPDATE sim_config
       SET day_number = ?, tick_index = ?, sentiment_s = ?, sentiment_eps = ?, traffic_t = ?, traffic_noise = ?, last_tick_at = ?
       WHERE id = 'main'`,
      nextDay,
      nextTick,
      round4(newSentiment),
      round4(sTick.eps),
      round4(tTick.traffic),
      round4(tTick.noise),
      now
    );

    const assets = await tx.all<SimAssetRow>("SELECT * FROM sim_assets WHERE symbol <> 'DELTA'");
    for (const a of assets) {
      const liquidSupply = Math.max(1, Number(a.circulating_supply) - Number(a.staked_supply));
      const simTickVol = (Number(a.circulating_supply) * tTick.turnoverRatio) / 96;
      const studentVol = Number(a.last_student_buy) + Number(a.last_student_sell);
      const totalTickVol = simTickVol + studentVol;
      const baselineTickVol = (Number(a.circulating_supply) * 0.55) / 96;

      const nextPrice = calculateNextAssetPrice({
        prevPrice: Number(a.current_price),
        anchorPrice: Number(a.anchor_price),
        beta: Number(a.beta),
        alpha: Number(a.alpha),
        lambda: Number(a.lambda),
        gamma: Number(a.gamma),
        maxTickMove: Number(a.max_tick_move),
        deltaS,
        liquidSupply,
        studentBuy: Number(a.last_student_buy),
        studentSell: Number(a.last_student_sell),
        supplyChangeRatio: Number(a.supply_change_ratio),
        totalVolume: totalTickVol,
        baselineVolume: baselineTickVol,
        dtDays,
        zRand: boxMullerNormal(),
      });

      const high = round4(Math.max(Number(a.current_price), nextPrice) * (1 + Math.random() * 0.004));
      const low = round4(Math.min(Number(a.current_price), nextPrice) * (1 - Math.random() * 0.004));

      await tx.run(
        `UPDATE sim_assets
         SET prev_price = current_price, current_price = ?, last_24h_volume = ?, last_student_buy = 0, last_student_sell = 0, supply_change_ratio = 0, updated_at = ?
         WHERE symbol = ?`,
        nextPrice,
        round4(Number(a.circulating_supply) * tTick.turnoverRatio),
        now,
        a.symbol
      );
      await tx.run(
        `INSERT INTO sim_price_candles (id, symbol, tick_index, day_number, open_price, high_price, low_price, close_price, sim_volume, student_volume, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        `c-${a.symbol}-${nextTick}-${crypto.randomUUID().slice(0, 6)}`,
        a.symbol,
        nextTick,
        nextDay,
        round4(a.current_price),
        high,
        low,
        nextPrice,
        round4(simTickVol),
        round4(studentVol),
        now
      );
    }

    // Record ELM balance snapshots for 24h TWAB
    const elmHolders = await tx.all<{ account_number: string; balance: number }>(
      "SELECT account_number, balance FROM sim_user_balances WHERE symbol = 'ELM' AND balance > 0"
    );
    for (const h of elmHolders) {
      await tx.run(
        'INSERT INTO sim_elm_snapshots (id, account_number, balance, tick_index, created_at) VALUES (?, ?, ?, ?, ?)',
        `snap-${crypto.randomUUID()}`,
        h.account_number,
        round4(h.balance),
        nextTick,
        now
      );
    }
  });

  const queueRes = await processPrvQueueAndOhmUnlocks(db);
  return {
    skipped: false,
    dayNumber: nextDay,
    tickIndex: nextTick,
    sentiment: round4(newSentiment),
    trafficT: round4(tTick.traffic),
    prvTradeFeePct: round4(tTick.prvTradeFeeRate * 100),
    prvTransferFeePct: round4(tTick.prvTransferFeeRate * 100),
    ...queueRes,
  };
}

export async function executeSpotTrade(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    accountNumber: string;
    symbol: TradeableSymbol;
    side: 'buy' | 'sell';
    quantity: number;
  }
) {
  const db = asDbClient(dbOrClient);
  const qty = new Decimal(params.quantity);
  if (qty.lte(0)) throw new Error('Trade quantity must be greater than zero.');

  return db.transaction(async (tx) => {
    const cfg = await tx.get<SimConfigRow>("SELECT * FROM sim_config WHERE id = 'main'");
    const asset = await tx.get<SimAssetRow>('SELECT * FROM sim_assets WHERE symbol = ?', params.symbol);
    if (!cfg || !asset) throw new Error('Asset not found.');

    const price = new Decimal(asset.current_price);
    const grossDelta = qty.mul(price);
    const isMetal = asset.asset_class === 'metal';

    // Mandatory Conversion & Tax Matrix
    const entryTaxDelta = !isMetal && params.side === 'buy'
      ? grossDelta.mul(0.01)
      : new Decimal(0);

    let protocolFeeRate = new Decimal(0);
    if (params.symbol === 'OHM') protocolFeeRate = new Decimal(0.01);
    else if (params.symbol === 'PRV') protocolFeeRate = new Decimal(0.01 + 0.03 * Number(cfg.traffic_t));

    const protocolFeeAsset = qty.mul(protocolFeeRate);
    const now = new Date().toISOString();
    const deltaBal = await ensureSimUserBalance(tx, params.accountNumber, 'DELTA');
    const assetBal = await ensureSimUserBalance(tx, params.accountNumber, params.symbol);

    if (params.side === 'buy') {
      const totalDeltaCost = grossDelta.plus(entryTaxDelta);
      if (new Decimal(deltaBal.balance).lt(totalDeltaCost)) {
        throw new Error(
          `Insufficient DELTA balance: need Δ${round4(totalDeltaCost)} (incl. Δ${round4(entryTaxDelta)} entry tax), have Δ${deltaBal.balance}.`
        );
      }
      const receivedAsset = qty.minus(protocolFeeAsset);
      await tx.run(
        "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'DELTA'",
        round4(new Decimal(deltaBal.balance).minus(totalDeltaCost)),
        now,
        params.accountNumber
      );
      await tx.run(
        'UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = ?',
        round4(new Decimal(assetBal.balance).plus(receivedAsset)),
        now,
        params.accountNumber,
        params.symbol
      );
      await tx.run(
        'UPDATE sim_assets SET last_student_buy = last_student_buy + ? WHERE symbol = ?',
        round4(qty),
        params.symbol
      );
    } else {
      if (new Decimal(assetBal.balance).lt(qty)) {
        throw new Error(`Insufficient ${params.symbol} balance: need ${round4(qty)}, have ${assetBal.balance}.`);
      }
      const netQtySold = qty.minus(protocolFeeAsset);
      const netDeltaProceeds = netQtySold.mul(price);
      await tx.run(
        'UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = ?',
        round4(new Decimal(assetBal.balance).minus(qty)),
        now,
        params.accountNumber,
        params.symbol
      );
      await tx.run(
        "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'DELTA'",
        round4(new Decimal(deltaBal.balance).plus(netDeltaProceeds)),
        now,
        params.accountNumber
      );
      await tx.run(
        'UPDATE sim_assets SET last_student_sell = last_student_sell + ? WHERE symbol = ?',
        round4(qty),
        params.symbol
      );
    }

    // Route fees & entry tax to dedicated treasuries
    if (entryTaxDelta.gt(0)) {
      await tx.run(
        "UPDATE sim_treasuries SET balance = balance + ?, updated_at = ? WHERE account_key = 'SYSTEM_DELTA_TAX_TREASURY'",
        round4(entryTaxDelta),
        now
      );
    }
    if (protocolFeeAsset.gt(0)) {
      const targetTreasury =
        params.symbol === 'OHM' ? 'OHM_MAIN_WALLET' : 'PRV_MARKET_MAKER_TREASURY';
      await tx.run(
        'UPDATE sim_treasuries SET balance = balance + ?, updated_at = ? WHERE account_key = ?',
        round4(protocolFeeAsset),
        now,
        targetTreasury
      );
    }

    const tradeId = `trd-${crypto.randomUUID()}`;
    await tx.run(
      `INSERT INTO sim_trades (id, account_number, symbol, side, quantity, unit_price_delta, gross_delta, entry_tax_delta, protocol_fee_amount, protocol_fee_symbol, is_private, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      tradeId,
      params.accountNumber,
      params.symbol,
      params.side,
      round4(qty),
      round4(price),
      round4(grossDelta),
      round4(entryTaxDelta),
      round4(protocolFeeAsset),
      params.symbol,
      params.symbol === 'PRV' ? 1 : 0,
      now
    );

    return {
      tradeId,
      symbol: params.symbol,
      side: params.side,
      quantity: round4(qty),
      unitPriceDelta: round4(price),
      grossDelta: round4(grossDelta),
      entryTaxDelta: round4(entryTaxDelta),
      protocolFeeAmount: round4(protocolFeeAsset),
      protocolFeeSymbol: params.symbol,
    };
  });
}

export async function bridgeBankMetalToExchange(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    accountNumber: string;
    bankId: string;
    currencyCode: string;
    amount: number;
    direction: 'TO_EXCHANGE' | 'TO_BANK';
  }
) {
  const db = asDbClient(dbOrClient);
  const amt = new Decimal(params.amount);
  if (amt.lte(0)) throw new Error('Transfer amount must be positive.');
  const upper = params.currencyCode.toUpperCase();
  if (!isMetalCurrency(upper) && upper !== 'DELTA') {
    throw new Error('Only BRONZE, SILVER, GOLD, or DELTA can be bridged between Bank and Exchange.');
  }

  const now = new Date().toISOString();
  return db.transaction(async (tx) => {
    const bankAcc = await ensureBankAccount(tx, params.bankId, params.accountNumber, upper);
    const simBal = await ensureSimUserBalance(tx, params.accountNumber, upper);

    if (params.direction === 'TO_EXCHANGE') {
      if (new Decimal(bankAcc.balance).lt(amt)) {
        throw new Error(`Insufficient bank ${upper} balance (${bankAcc.balance}).`);
      }
      const nextBank = round4(new Decimal(bankAcc.balance).minus(amt));
      const nextSim = round4(new Decimal(simBal.balance).plus(amt));
      await tx.run('UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?', nextBank, now, bankAcc.id);
      await tx.run(
        'UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = ?',
        nextSim,
        now,
        params.accountNumber,
        upper
      );
      await tx.run(
        `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
         VALUES (?, ?, ?, ?, ?, 'EXCHANGE_BRIDGE_OUT', ?, ?, 'MARKET_SIM', ?, ?, ?, ?)`,
        `led-${crypto.randomUUID()}`,
        params.bankId,
        bankAcc.id,
        params.accountNumber,
        upper,
        -round4(amt),
        nextBank,
        `bridge-${Date.now()}`,
        params.accountNumber,
        `Moved ${round4(amt)} ${upper} to Fennlandia Exchange`,
        now
      );
      return { bankBalance: nextBank, exchangeBalance: nextSim };
    } else {
      if (new Decimal(simBal.balance).lt(amt)) {
        throw new Error(`Insufficient exchange ${upper} balance (${simBal.balance}).`);
      }
      const nextSim = round4(new Decimal(simBal.balance).minus(amt));
      const nextBank = round4(new Decimal(bankAcc.balance).plus(amt));
      await tx.run(
        'UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = ?',
        nextSim,
        now,
        params.accountNumber,
        upper
      );
      await tx.run('UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?', nextBank, now, bankAcc.id);
      await tx.run(
        `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
         VALUES (?, ?, ?, ?, ?, 'EXCHANGE_BRIDGE_IN', ?, ?, 'MARKET_SIM', ?, ?, ?, ?)`,
        `led-${crypto.randomUUID()}`,
        params.bankId,
        bankAcc.id,
        params.accountNumber,
        upper,
        round4(amt),
        nextBank,
        `bridge-${Date.now()}`,
        params.accountNumber,
        `Moved ${round4(amt)} ${upper} from Fennlandia Exchange to Bank`,
        now
      );
      return { bankBalance: nextBank, exchangeBalance: nextSim };
    }
  });
}

/**
 * PRV Quote: strictly returns ONLY current fee % and 30m trend (never reveals wave/history).
 */
export async function getPrvQuote(dbOrClient: DbClient | DatabaseSync) {
  const db = asDbClient(dbOrClient);
  const cfg = await db.get<SimConfigRow>("SELECT * FROM sim_config WHERE id = 'main'");
  if (!cfg) throw new Error('Sim config missing.');
  const t = Number(cfg.traffic_t);
  const currentTransferFeePct = round4((0.04 + 0.04 * t) * 100);
  const tMins = Number(cfg.tick_index) * 15;
  const cycle = Number(cfg.traffic_cycle_minutes);
  const phase = Number(cfg.traffic_phase);
  const baseNow = 0.5 * (1 - Math.cos(((2 * Math.PI) / cycle) * tMins + phase));
  const baseNext = 0.5 * (1 - Math.cos(((2 * Math.PI) / cycle) * (tMins + 30) + phase));
  return {
    currentTransferFeePct,
    trend30m: baseNext >= baseNow ? 'increasing' as const : 'decreasing' as const,
  };
}

export async function submitPrvTransfer(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    senderAccount: string;
    recipientAccount: string;
    amount: number;
    mode: 'market' | 'custom';
    maxFeePct?: number;
    confirmQueue?: boolean;
  }
) {
  const db = asDbClient(dbOrClient);
  const amt = new Decimal(params.amount);
  if (amt.lte(0)) throw new Error('Transfer amount must be positive.');
  if (params.senderAccount === params.recipientAccount) {
    throw new Error('Cannot send PRV to your own account.');
  }
  const maxFeePct = params.mode === 'custom' ? Number(params.maxFeePct ?? 0) : 8.0;
  if (params.mode === 'custom' && maxFeePct < 4.0) {
    throw new Error('Minimum custom PRV transfer fee is 4.0%.');
  }

  const cfg = await db.get<SimConfigRow>("SELECT * FROM sim_config WHERE id = 'main'");
  if (!cfg) throw new Error('Sim config missing.');
  const liveFeePct = round4((0.04 + 0.04 * Number(cfg.traffic_t)) * 100);
  const now = new Date().toISOString();

  if (params.mode === 'market' || liveFeePct <= maxFeePct + 0.05) {
    const fee = amt.mul(liveFeePct / 100);
    const total = amt.plus(fee);
    return db.transaction(async (tx) => {
      const sender = await ensureSimUserBalance(tx, params.senderAccount, 'PRV');
      const rec = await ensureSimUserBalance(tx, params.recipientAccount, 'PRV');
      if (new Decimal(sender.balance).lt(total)) {
        throw new Error(`Insufficient PRV balance (need ${round4(total)} incl. ${liveFeePct}% fee).`);
      }
      await tx.run(
        "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'PRV'",
        round4(new Decimal(sender.balance).minus(total)),
        now,
        params.senderAccount
      );
      await tx.run(
        "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'PRV'",
        round4(new Decimal(rec.balance).plus(amt)),
        now,
        params.recipientAccount
      );
      await tx.run(
        "UPDATE sim_treasuries SET balance = balance + ?, updated_at = ? WHERE account_key = 'PRV_MARKET_MAKER_TREASURY'",
        round4(fee),
        now
      );
      const id = `prv-${crypto.randomUUID()}`;
      await tx.run(
        `INSERT INTO sim_prv_queue (id, sender_account, recipient_account, amount, mode, max_fee_pct, status, fee_paid, est_min_minutes, est_max_minutes, created_at, expires_at, settled_at)
         VALUES (?, ?, ?, ?, ?, ?, 'SETTLED', ?, 0, 0, ?, ?, ?)`,
        id,
        params.senderAccount,
        params.recipientAccount,
        round4(amt),
        params.mode,
        maxFeePct,
        round4(fee),
        now,
        now,
        now
      );
      return { status: 'SETTLED' as const, id, feePaid: round4(fee), liveFeePct };
    });
  }

  const est = estimatePrvTransferWait(
    Number(cfg.tick_index) * 15,
    Number(cfg.traffic_cycle_minutes),
    Number(cfg.traffic_phase),
    maxFeePct
  );
  if (!params.confirmQueue) {
    return {
      status: 'NEEDS_CONFIRMATION' as const,
      liveFeePct,
      maxFeePct,
      minMinutes: est.minMinutes,
      maxMinutes: est.maxMinutes,
    };
  }

  const maxEscrow = amt.mul(1 + maxFeePct / 100);
  return db.transaction(async (tx) => {
    const sender = await ensureSimUserBalance(tx, params.senderAccount, 'PRV');
    if (new Decimal(sender.balance).lt(maxEscrow)) {
      throw new Error(`Insufficient PRV balance to escrow ${round4(maxEscrow)} (max ${maxFeePct}% fee).`);
    }
    const id = `prv-${crypto.randomUUID()}`;
    const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();
    await tx.run(
      "UPDATE sim_user_balances SET balance = ?, escrowed_balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'PRV'",
      round4(new Decimal(sender.balance).minus(maxEscrow)),
      round4(new Decimal(sender.escrowedBalance).plus(maxEscrow)),
      now,
      params.senderAccount
    );
    await tx.run(
      `INSERT INTO sim_prv_queue (id, sender_account, recipient_account, amount, mode, max_fee_pct, status, fee_paid, est_min_minutes, est_max_minutes, created_at, expires_at, settled_at)
       VALUES (?, ?, ?, ?, 'custom', ?, 'QUEUED', 0, ?, ?, ?, ?, NULL)`,
      id,
      params.senderAccount,
      params.recipientAccount,
      round4(amt),
      maxFeePct,
      est.minMinutes,
      est.maxMinutes,
      now,
      expiresAt
    );
    return { status: 'QUEUED' as const, id, minMinutes: est.minMinutes, maxMinutes: est.maxMinutes, liveFeePct };
  });
}

export async function stakeOhm(dbOrClient: DbClient | DatabaseSync, accountNumber: string, amount: number) {
  const db = asDbClient(dbOrClient);
  const amt = new Decimal(amount);
  if (amt.lte(0)) throw new Error('Stake amount must be positive.');
  const now = new Date().toISOString();
  return db.transaction(async (tx) => {
    const bal = await ensureSimUserBalance(tx, accountNumber, 'OHM');
    if (new Decimal(bal.balance).lt(amt)) throw new Error('Insufficient liquid OHM balance.');
    await tx.run(
      "UPDATE sim_user_balances SET balance = ?, staked_balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'OHM'",
      round4(new Decimal(bal.balance).minus(amt)),
      round4(new Decimal(bal.stakedBalance).plus(amt)),
      now,
      accountNumber
    );
    await tx.run("UPDATE sim_assets SET staked_supply = staked_supply + ? WHERE symbol = 'OHM'", round4(amt));
    return { stakedBalance: round4(new Decimal(bal.stakedBalance).plus(amt)) };
  });
}

export async function unstakeOhm(dbOrClient: DbClient | DatabaseSync, accountNumber: string, amount: number) {
  const db = asDbClient(dbOrClient);
  const amt = new Decimal(amount);
  if (amt.lte(0)) throw new Error('Unstake amount must be positive.');
  const now = new Date().toISOString();
  const unlocksAt = new Date(Date.now() + 48 * 3600_000).toISOString();
  return db.transaction(async (tx) => {
    const bal = await ensureSimUserBalance(tx, accountNumber, 'OHM');
    if (new Decimal(bal.stakedBalance).lt(amt)) throw new Error('Insufficient staked OHM balance.');
    const id = `unlk-${crypto.randomUUID()}`;
    await tx.run(
      "UPDATE sim_user_balances SET staked_balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'OHM'",
      round4(new Decimal(bal.stakedBalance).minus(amt)),
      now,
      accountNumber
    );
    await tx.run("UPDATE sim_assets SET staked_supply = CASE WHEN staked_supply >= ? THEN staked_supply - ? ELSE 0 END WHERE symbol = 'OHM'", round4(amt), round4(amt));
    await tx.run(
      "INSERT INTO sim_ohm_unlocks (id, account_number, amount, requested_at, unlocks_at, status) VALUES (?, ?, ?, ?, ?, 'PENDING')",
      id,
      accountNumber,
      round4(amt),
      now,
      unlocksAt
    );
    return { id, amount: round4(amt), unlocksAt };
  });
}

export async function elmMerchantPay(
  dbOrClient: DbClient | DatabaseSync,
  params: { accountNumber: string; amount: number; itemLabel: string }
) {
  const db = asDbClient(dbOrClient);
  const amt = new Decimal(params.amount);
  if (amt.lte(0)) throw new Error('Payment amount must be positive.');
  const cfg = await db.get<SimConfigRow>("SELECT * FROM sim_config WHERE id = 'main'");
  const burnRate = cfg?.elm_merchant_burn_enabled ? new Decimal(0.0025) : new Decimal(0);
  const burn = amt.mul(burnRate);
  const total = amt.plus(burn);
  const now = new Date().toISOString();

  return db.transaction(async (tx) => {
    const bal = await ensureSimUserBalance(tx, params.accountNumber, 'ELM');
    if (new Decimal(bal.balance).lt(total)) {
      throw new Error(`Insufficient ELM balance (need ${round4(total)} incl. ${round4(burn)} burn).`);
    }
    await tx.run(
      "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'ELM'",
      round4(new Decimal(bal.balance).minus(total)),
      now,
      params.accountNumber
    );
    if (burn.gt(0)) {
      await tx.run(
        "UPDATE sim_assets SET circulating_supply = CASE WHEN circulating_supply > ? THEN circulating_supply - ? ELSE 1 END WHERE symbol = 'ELM'",
        round4(burn),
        round4(burn)
      );
    }
    return { ok: true, paid: round4(amt), burned: round4(burn), remaining: round4(new Decimal(bal.balance).minus(total)) };
  });
}

export async function runDailySettlement(dbOrClient: DbClient | DatabaseSync) {
  const db = asDbClient(dbOrClient);
  const cfg = await db.get<SimConfigRow>("SELECT * FROM sim_config WHERE id = 'main'");
  if (!cfg) throw new Error('Sim config missing.');
  const nextDay = Number(cfg.last_settlement_day) + 1;
  const now = new Date().toISOString();

  return db.transaction(async (tx) => {
    // 1. ELM 24h TWAB -> 0.50%/day mint directly to holders
    const elmUsers = await tx.all<{ account_number: string; avg_bal: number }>(
      `SELECT account_number, AVG(balance) as avg_bal
       FROM sim_elm_snapshots
       WHERE tick_index >= ?
       GROUP BY account_number`,
      Math.max(0, Number(cfg.tick_index) - 96)
    );
    let elmMinted = new Decimal(0);
    if (elmUsers.length > 0) {
      for (const u of elmUsers) {
        const payout = new Decimal(u.avg_bal).mul(0.005);
        if (payout.lte(0)) continue;
        const cur = await ensureSimUserBalance(tx, u.account_number, 'ELM');
        await tx.run(
          "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'ELM'",
          round4(new Decimal(cur.balance).plus(payout)),
          now,
          u.account_number
        );
        elmMinted = elmMinted.plus(payout);
      }
    } else {
      // Fallback: if no snapshots recorded yet, use live balances with 0% TWAB inflation bypass protection?
      // Still pay based on existing balances only when snapshots exist; count minting of 0 for clean TWAB safety.
    }
    if (elmMinted.gt(0)) {
      const elmAsset = await tx.get<SimAssetRow>("SELECT * FROM sim_assets WHERE symbol = 'ELM'");
      const ratio = elmAsset ? elmMinted.div(Math.max(1, Number(elmAsset.circulating_supply))).toNumber() : 0;
      await tx.run(
        "UPDATE sim_assets SET circulating_supply = circulating_supply + ?, supply_change_ratio = ?, updated_at = ? WHERE symbol = 'ELM'",
        round4(elmMinted),
        round4(ratio),
        now
      );
      await tx.run(
        "UPDATE sim_treasuries SET cumulative_minted = cumulative_minted + ?, updated_at = ? WHERE account_key = 'ELM_MAIN_WALLET'",
        round4(elmMinted),
        now
      );
    }

    // 2. OHM Zero-Inflation Staking Yield (0.30%/day normal; governor active if < 15% = 3,150 OHM)
    const ohmWallet = await tx.get<{ balance: number }>(
      "SELECT balance FROM sim_treasuries WHERE account_key = 'OHM_MAIN_WALLET'"
    );
    const ohmAvailable = new Decimal(ohmWallet?.balance ?? 0);
    const stakers = await tx.all<{ account_number: string; staked_balance: number }>(
      "SELECT account_number, staked_balance FROM sim_user_balances WHERE symbol = 'OHM' AND staked_balance > 0"
    );
    const totalStaked = stakers.reduce((sum, s) => sum.plus(s.staked_balance), new Decimal(0));

    let ohmRate = new Decimal(0.003);
    let governorActive = false;
    if (ohmAvailable.lt(OHM_GOVERNOR_THRESHOLD_15)) {
      governorActive = true;
      if (totalStaked.gt(0)) {
        const maxDraw = ohmAvailable.mul(0.01);
        ohmRate = Decimal.min(new Decimal(0.003), maxDraw.div(totalStaked));
      } else {
        ohmRate = new Decimal(0);
      }
    }

    let ohmDistributed = new Decimal(0);
    if (totalStaked.gt(0) && ohmRate.gt(0) && ohmAvailable.gt(0)) {
      for (const s of stakers) {
        const payout = Decimal.min(
          new Decimal(s.staked_balance).mul(ohmRate),
          ohmAvailable.minus(ohmDistributed)
        );
        if (payout.lte(0)) continue;
        await tx.run(
          "UPDATE sim_user_balances SET staked_balance = staked_balance + ?, updated_at = ? WHERE account_number = ? AND symbol = 'OHM'",
          round4(payout),
          now,
          s.account_number
        );
        ohmDistributed = ohmDistributed.plus(payout);
      }
      if (ohmDistributed.gt(0)) {
        await tx.run(
          "UPDATE sim_treasuries SET balance = balance - ?, updated_at = ? WHERE account_key = 'OHM_MAIN_WALLET'",
          round4(ohmDistributed),
          now
        );
        await tx.run(
          "UPDATE sim_assets SET staked_supply = staked_supply + ?, updated_at = ? WHERE symbol = 'OHM'",
          round4(ohmDistributed),
          now
        );
      }
    }

    await tx.run("UPDATE sim_config SET last_settlement_day = ?, day_number = ? WHERE id = 'main'", nextDay, Math.min(140, nextDay));
    await tx.run(
      `INSERT INTO sim_daily_settlements (day_number, elm_minted, ohm_distributed, ohm_rate_applied, governor_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (day_number) DO UPDATE SET elm_minted = excluded.elm_minted, ohm_distributed = excluded.ohm_distributed`,
      nextDay,
      round4(elmMinted),
      round4(ohmDistributed),
      ohmRate.toNumber(),
      governorActive ? 1 : 0,
      now
    );

    return {
      dayNumber: nextDay,
      elmMinted: round4(elmMinted),
      ohmDistributed: round4(ohmDistributed),
      ohmRateApplied: ohmRate.toNumber(),
      governorActive,
      ohmReserveRatio: ohmAvailable.minus(ohmDistributed).div(OHM_TOTAL_SUPPLY).toNumber(),
      ohmFloorAlert: ohmAvailable.minus(ohmDistributed).lt(OHM_RESERVE_FLOOR_25),
    };
  });
}

export async function getMarketOverview(dbOrClient: DbClient | DatabaseSync, accountNumber?: string) {
  const db = asDbClient(dbOrClient);
  const cfg = await db.get<SimConfigRow>("SELECT * FROM sim_config WHERE id = 'main'");
  const assets = await db.all<SimAssetRow>("SELECT * FROM sim_assets ORDER BY symbol ASC");
  const treasuries = await db.all<{ account_key: string; symbol: string; balance: number; cumulative_minted: number }>(
    'SELECT account_key, symbol, balance, cumulative_minted FROM sim_treasuries'
  );
  const candles = await db.all<{
    symbol: string;
    tick_index: number;
    day_number: number;
    open_price: number;
    high_price: number;
    low_price: number;
    close_price: number;
    sim_volume: number;
    student_volume: number;
    created_at: string;
  }>('SELECT * FROM sim_price_candles ORDER BY tick_index DESC LIMIT 240');

  const balances: Record<string, { balance: number; stakedBalance: number; escrowedBalance: number }> = {};
  let prvQueue: Array<Record<string, unknown>> = [];
  let ohmUnlocks: Array<Record<string, unknown>> = [];
  if (accountNumber) {
    const bRows = await db.all<{ symbol: string; balance: number; staked_balance: number; escrowed_balance: number }>(
      'SELECT symbol, balance, staked_balance, escrowed_balance FROM sim_user_balances WHERE account_number = ?',
      accountNumber
    );
    for (const r of bRows) {
      balances[r.symbol] = {
        balance: Number(r.balance),
        stakedBalance: Number(r.staked_balance),
        escrowedBalance: Number(r.escrowed_balance),
      };
    }
    prvQueue = await db.all<Record<string, unknown>>(
      'SELECT id, amount, mode, max_fee_pct, status, fee_paid, est_min_minutes, est_max_minutes, created_at, expires_at, settled_at FROM sim_prv_queue WHERE sender_account = ? ORDER BY created_at DESC LIMIT 20',
      accountNumber
    );
    ohmUnlocks = await db.all<Record<string, unknown>>(
      "SELECT * FROM sim_ohm_unlocks WHERE account_number = ? AND status = 'PENDING' ORDER BY unlocks_at ASC",
      accountNumber
    );
  }

  // Redact PRV counterparty identity in shared trade feeds
  const recentTradesRaw = await db.all<{
    id: string;
    symbol: string;
    side: string;
    quantity: number;
    unit_price_delta: number;
    gross_delta: number;
    is_private: number;
    created_at: string;
  }>('SELECT id, symbol, side, quantity, unit_price_delta, gross_delta, is_private, created_at FROM sim_trades ORDER BY created_at DESC LIMIT 40');

  const prvQuote = await getPrvQuote(db);

  return {
    dayNumber: Number(cfg?.day_number ?? 1),
    tickIndex: Number(cfg?.tick_index ?? 0),
    paused: Boolean(cfg?.paused),
    trafficCycleMinutes: Number(cfg?.traffic_cycle_minutes ?? 360),
    elmMerchantBurnEnabled: Boolean(cfg?.elm_merchant_burn_enabled),
    prvQuote,
    assets,
    candles: candles.reverse(),
    treasuries,
    balances,
    prvQueue,
    ohmUnlocks,
    recentTrades: recentTradesRaw.map((t) => ({
      ...t,
      traderLabel: t.is_private ? 'Private' : 'Market',
    })),
  };
}
