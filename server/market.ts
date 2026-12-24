import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  ALL_CURRENCY_CODES,
  APP_CURRENCIES,
  CURRENCY_BY_CODE,
  type CurrencyCode,
} from './db';
import { asDbClient, type DbClient } from './dbAdapter';
import { syncDeltaWithBankAndExchange } from './banking';

export type EcType = 'formative' | 'summative';
export type AuctionType = 'formative' | 'summative' | 'brown_pound';

export interface CurrencyRateRow {
  currency_code: CurrencyCode;
  app_id: string;
  name: string;
  symbol: string;
  rate_per_formative: number;
  updated_at: string;
}

export interface UserEcHoldings {
  formativeHeld: number;
  summativeHeld: number;
  formativePurchased: number;
  summativePurchased: number;
  formativeCap: number;
  summativeCap: number;
  trophies: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function isValidCurrencyCode(val: string): val is CurrencyCode {
  return (ALL_CURRENCY_CODES as readonly string[]).includes(val);
}

export async function getCurrencyRates(dbOrClient: DbClient | DatabaseSync): Promise<CurrencyRateRow[]> {
  const db = asDbClient(dbOrClient);
  const rows = await db.all<CurrencyRateRow>('SELECT * FROM currency_rates ORDER BY currency_code');
  if (rows.length === 0) {
    return APP_CURRENCIES.map((c) => ({
      currency_code: c.code,
      app_id: c.appId,
      name: c.name,
      symbol: c.symbol,
      rate_per_formative: c.initialRatePerFormative,
      updated_at: new Date().toISOString(),
    }));
  }
  return rows;
}

export function getRateFor(rates: CurrencyRateRow[], code: CurrencyCode): number {
  const row = rates.find((r) => r.currency_code === code);
  return row?.rate_per_formative ?? CURRENCY_BY_CODE[code].initialRatePerFormative;
}

/**
 * Convert an amount from `fromCode` to `toCode` using live auction-determined
 * Formative Extra Credit values: 1 Formative = R_from = R_to.
 */
export function convertCurrency(
  rates: CurrencyRateRow[],
  amount: number,
  fromCode: CurrencyCode,
  toCode: CurrencyCode
): number {
  if (fromCode === toCode) return round2(amount);
  const rFrom = getRateFor(rates, fromCode);
  const rTo = getRateFor(rates, toCode);
  return round2((amount / rFrom) * rTo);
}

export function toFormativeEquivalent(
  rates: CurrencyRateRow[],
  amount: number,
  code: CurrencyCode
): number {
  const r = getRateFor(rates, code);
  return Math.round((amount / r) * 10000) / 10000;
}

export async function ensureUserHoldings(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string
): Promise<UserEcHoldings> {
  const db = asDbClient(dbOrClient);
  let row = await db.get<{
    formative_held: number;
    summative_held: number;
    formative_purchased: number;
    summative_purchased: number;
    formative_cap: number;
    summative_cap: number;
    trophies: number;
  }>('SELECT * FROM user_ec_holdings WHERE account_number = ?', accountNumber);

  if (!row) {
    await db.run(
      `INSERT INTO user_ec_holdings (account_number, formative_held, summative_held, formative_purchased, summative_purchased, formative_cap, summative_cap, trophies)
       VALUES (?, 0, 0, 0, 0, 100, 20, 0)
       ON CONFLICT (account_number) DO NOTHING`,
      accountNumber
    );
    row = {
      formative_held: 0,
      summative_held: 0,
      formative_purchased: 0,
      summative_purchased: 0,
      formative_cap: 100,
      summative_cap: 20,
      trophies: 0,
    };
  }

  return {
    formativeHeld: row.formative_held,
    summativeHeld: row.summative_held,
    formativePurchased: row.formative_purchased,
    summativePurchased: row.summative_purchased,
    formativeCap: row.formative_cap,
    summativeCap: row.summative_cap,
    trophies: row.trophies,
  };
}

export async function getWallets(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string
): Promise<Record<CurrencyCode, number>> {
  const db = asDbClient(dbOrClient);
  const rows = await db.all<{ currency_code: CurrencyCode; balance: number }>(
    'SELECT currency_code, balance FROM user_wallets WHERE account_number = ?',
    accountNumber
  );

  const wallets: Record<CurrencyCode, number> = { phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0 };
  for (const r of rows) {
    if (isValidCurrencyCode(r.currency_code)) {
      wallets[r.currency_code] = round2(Number(r.balance));
    }
  }
  return wallets;
}

export async function creditWallet(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  currencyCode: CurrencyCode,
  amount: number
): Promise<number> {
  const db = asDbClient(dbOrClient);
  const clean = round2(Math.max(0, amount));
  await db.run(
    `INSERT INTO user_wallets (account_number, currency_code, balance)
     VALUES (?, ?, ?)
     ON CONFLICT(account_number, currency_code)
     DO UPDATE SET balance = ROUND((user_wallets.balance + excluded.balance) * 100) / 100`,
    accountNumber,
    currencyCode,
    clean
  );
  const row = await db.get<{ balance: number }>(
    'SELECT balance FROM user_wallets WHERE account_number = ? AND currency_code = ?',
    accountNumber,
    currencyCode
  );
  const newBalance = round2(Number(row?.balance ?? 0));
  if (clean > 0 && currencyCode === 'delta') {
    try {
      await syncDeltaWithBankAndExchange(
        db,
        accountNumber,
        clean,
        `Earned Δ${clean}`,
        newBalance
      );
    } catch {
      // Non-fatal: wallet credit already succeeded
    }
  }
  return newBalance;
}

export async function debitWallet(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  currencyCode: CurrencyCode,
  amount: number
): Promise<{ ok: true; balance: number } | { ok: false; error: string }> {
  const db = asDbClient(dbOrClient);
  const clean = round2(Math.max(0, amount));
  const res = await db.run(
    'UPDATE user_wallets SET balance = ROUND((balance - ?) * 100) / 100 WHERE account_number = ? AND currency_code = ? AND balance + 0.0001 >= ?',
    clean,
    accountNumber,
    currencyCode,
    clean
  );
  if (res.changes === 0) {
    const sym = CURRENCY_BY_CODE[currencyCode].symbol;
    return { ok: false, error: `Not enough ${CURRENCY_BY_CODE[currencyCode].name} (${sym}) balance.` };
  }
  const row = await db.get<{ balance: number }>(
    'SELECT balance FROM user_wallets WHERE account_number = ? AND currency_code = ?',
    accountNumber,
    currencyCode
  );
  const newBalance = round2(Math.max(0, Number(row?.balance ?? 0)));
  if (clean > 0 && currencyCode === 'delta') {
    try {
      await syncDeltaWithBankAndExchange(db, accountNumber, -clean, `Spent Δ${clean}`, newBalance);
    } catch {
      // Non-fatal
    }
  }
  return { ok: true, balance: newBalance };
}

export async function awardTrophy(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  count = 1
): Promise<number> {
  const db = asDbClient(dbOrClient);
  await ensureUserHoldings(db, accountNumber);
  await db.run('UPDATE user_ec_holdings SET trophies = trophies + ? WHERE account_number = ?', count, accountNumber);
  const row = await db.get<{ trophies: number }>(
    'SELECT trophies FROM user_ec_holdings WHERE account_number = ?',
    accountNumber
  );
  return row?.trophies ?? 0;
}

export async function getEcMarketPrices(dbOrClient: DbClient | DatabaseSync) {
  const db = asDbClient(dbOrClient);
  const rates = await getCurrencyRates(db);
  const rows = await db.all<{
    ec_type: EcType;
    base_formative_units: number;
    market_multiplier: number;
    total_sold: number;
    updated_at: string;
  }>('SELECT * FROM ec_market_state');

  const map: Record<
    EcType,
    {
      ecType: EcType;
      baseFormativeUnits: number;
      marketMultiplier: number;
      formativeValue: number;
      totalSold: number;
      prices: Record<CurrencyCode, number>;
      updatedAt: string;
    }
  > = {} as never;

  for (const row of rows) {
    const fv = Math.round(row.base_formative_units * row.market_multiplier * 10000) / 10000;
    const prices: Record<CurrencyCode, number> = { phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0 };
    for (const c of ALL_CURRENCY_CODES) {
      prices[c] = round2(fv * getRateFor(rates, c));
    }
    map[row.ec_type] = {
      ecType: row.ec_type,
      baseFormativeUnits: row.base_formative_units,
      marketMultiplier: Math.round(row.market_multiplier * 10000) / 10000,
      formativeValue: fv,
      totalSold: row.total_sold,
      prices,
      updatedAt: row.updated_at,
    };
  }
  return { rates, ecMarket: map };
}

export async function exchangeCurrency(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  fromCode: CurrencyCode,
  toCode: CurrencyCode,
  amount: number
) {
  const db = asDbClient(dbOrClient);
  if (fromCode === toCode) {
    return { ok: false as const, error: 'Choose two different currencies to exchange.' };
  }
  const cleanAmt = round2(amount);
  if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
    return { ok: false as const, error: 'Enter a positive amount to exchange.' };
  }
  const rates = await getCurrencyRates(db);
  const received = convertCurrency(rates, cleanAmt, fromCode, toCode);
  if (received <= 0) {
    return { ok: false as const, error: 'Amount is too small to convert.' };
  }

  const deb = await debitWallet(db, accountNumber, fromCode, cleanAmt);
  if (!deb.ok) return { ok: false as const, error: deb.error };
  await creditWallet(db, accountNumber, toCode, received);

  const now = new Date().toISOString();
  const fSym = CURRENCY_BY_CODE[fromCode].symbol;
  const tSym = CURRENCY_BY_CODE[toCode].symbol;
  await db.run(
    `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
     VALUES (?, ?, 'exchange', NULL, ?, ?, ?, ?)`,
    `pt-${crypto.randomBytes(6).toString('hex')}`,
    accountNumber,
    fromCode,
    -cleanAmt,
    `Exchanged ${fSym}${cleanAmt} → ${tSym}${received}`,
    now
  );
  await db.run(
    `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
     VALUES (?, ?, 'exchange', NULL, ?, ?, ?, ?)`,
    `pt-${crypto.randomBytes(6).toString('hex')}`,
    accountNumber,
    toCode,
    received,
    `Received from ${fSym}${cleanAmt} exchange`,
    now
  );

  return {
    ok: true as const,
    fromCode,
    toCode,
    spent: cleanAmt,
    received,
    wallets: await getWallets(db, accountNumber),
  };
}

export async function sellExtraCredit(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  ecType: EcType,
  quantity: number,
  receiveCurrency: CurrencyCode
) {
  const db = asDbClient(dbOrClient);
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty < 1) {
    return { ok: false as const, error: 'Enter a whole number of extra credit points (1 or more).' };
  }

  const holdings = await ensureUserHoldings(db, accountNumber);
  const held = ecType === 'formative' ? holdings.formativeHeld : holdings.summativeHeld;
  if (held < qty) {
    return { ok: false as const, error: `You only hold ${held} ${ecType} extra credit point(s).` };
  }

  const { ecMarket } = await getEcMarketPrices(db);
  const unitPrice = ecMarket[ecType].prices[receiveCurrency];
  const payout = round2(unitPrice * qty);

  if (ecType === 'formative') {
    await db.run('UPDATE user_ec_holdings SET formative_held = formative_held - ? WHERE account_number = ?', qty, accountNumber);
  } else {
    await db.run('UPDATE user_ec_holdings SET summative_held = summative_held - ? WHERE account_number = ?', qty, accountNumber);
  }

  await creditWallet(db, accountNumber, receiveCurrency, payout);

  const dropFactor = ecType === 'formative' ? 0.005 * qty : 0.01 * qty;
  const now = new Date().toISOString();
  const curState = (await db.get<{ base_formative_units: number; market_multiplier: number }>(
    'SELECT base_formative_units, market_multiplier FROM ec_market_state WHERE ec_type = ?',
    ecType
  ))!;
  const nextMultiplier = Math.max(0.5, Math.round(curState.market_multiplier * (1 - dropFactor) * 10000) / 10000);
  await db.run(
    'UPDATE ec_market_state SET market_multiplier = ?, total_sold = total_sold + ?, updated_at = ? WHERE ec_type = ?',
    nextMultiplier,
    qty,
    now,
    ecType
  );

  const nextFv = Math.round(curState.base_formative_units * nextMultiplier * 10000) / 10000;
  await db.run(
    `INSERT INTO ec_price_history (id, ec_type, formative_value, event_label, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    `hist-${crypto.randomBytes(6).toString('hex')}`,
    ecType,
    nextFv,
    `Sold ${qty} ${ecType} (-${round2(dropFactor * 100)}%)`,
    now
  );

  const sym = CURRENCY_BY_CODE[receiveCurrency].symbol;
  await db.run(
    `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
     VALUES (?, ?, 'market', NULL, ?, ?, ?, ?)`,
    `pt-${crypto.randomBytes(6).toString('hex')}`,
    accountNumber,
    receiveCurrency,
    payout,
    `Sold ${qty} ${ecType} EC for ${sym}${payout}`,
    now
  );

  return {
    ok: true as const,
    payout,
    receiveCurrency,
    newMarketMultiplier: nextMultiplier,
    newFormativeValue: nextFv,
    wallets: await getWallets(db, accountNumber),
    holdings: await ensureUserHoldings(db, accountNumber),
  };
}

export const AUCTION_DURATION_MS = 10 * 60 * 1000; // 10 minutes
export const AUTO_BID_INTERVAL_MS = 30 * 1000; // 30 seconds
export const AUTO_BID_MULTIPLIER = 1.05; // +5% exact
export const BROWN_POUND_START_RATIO = 0.8; // Start brownie auction at 80% of current value
export const PODIUM_ALLOTMENTS = [5, 4, 3] as const; // 12 total EC points
export const STORE_BASE_EC_STOCK = 20;
export const STORE_RETAIL_MARKUP = 1.25; // +25% retail markup
export const STORE_MAX_PER_CYCLE = 2;

export async function tickAuctions(dbOrClient: DbClient | DatabaseSync, nowMs: number = Date.now()) {
  const db = asDbClient(dbOrClient);
  const openAuctions = await db.all<{
    id: string;
    highest_bid_currency: CurrencyCode | null;
    highest_bid_amount: number | null;
    highest_bid_formative_eq: number | null;
    next_auto_bid_at: string | null;
    ends_at: string | null;
  }>("SELECT * FROM ec_auctions WHERE status = 'open'");

  const settledIds: string[] = [];

  for (const auc of openAuctions) {
    const endsMs = auc.ends_at ? new Date(auc.ends_at).getTime() : Infinity;
    let curAmount = auc.highest_bid_amount;
    let curCurrency = auc.highest_bid_currency;
    let curFormEq = auc.highest_bid_formative_eq;
    let nextAutoMs = auc.next_auto_bid_at ? new Date(auc.next_auto_bid_at).getTime() : null;

    let guard = 0;
    while (
      nextAutoMs !== null &&
      curAmount !== null &&
      curCurrency !== null &&
      curFormEq !== null &&
      nextAutoMs <= Math.min(nowMs, endsMs) &&
      guard < 40
    ) {
      guard++;
      const newAmount = round2(curAmount * AUTO_BID_MULTIPLIER);
      const newFormEq = Math.round(curFormEq * AUTO_BID_MULTIPLIER * 10000) / 10000;
      const bidTime = new Date(nextAutoMs).toISOString();
      const newNextMs = nextAutoMs + AUTO_BID_INTERVAL_MS;

      await db.run(
        `INSERT INTO ec_bids (id, auction_id, account_number, currency_code, amount, formative_equivalent, is_automated, created_at)
         VALUES (?, ?, 'AUTO-BOT', ?, ?, ?, 1, ?)`,
        `bid-auto-${crypto.randomBytes(5).toString('hex')}`,
        auc.id,
        curCurrency,
        newAmount,
        newFormEq,
        bidTime
      );

      await db.run(
        `UPDATE ec_auctions
         SET highest_bid_currency = ?, highest_bid_amount = ?, highest_bid_formative_eq = ?, highest_bidder = 'AUTO-BOT', next_auto_bid_at = ?
         WHERE id = ?`,
        curCurrency,
        newAmount,
        newFormEq,
        new Date(newNextMs).toISOString(),
        auc.id
      );

      curAmount = newAmount;
      curFormEq = newFormEq;
      nextAutoMs = newNextMs;
    }

    if (nowMs >= endsMs) {
      const res = await settleAuction(db, auc.id);
      if (res.ok) settledIds.push(auc.id);
    }
  }

  return settledIds;
}

export async function settleAuction(dbOrClient: DbClient | DatabaseSync, auctionId: string) {
  const db = asDbClient(dbOrClient);
  const auction = await db.get<{
    id: string;
    teacher_account_number: string;
    ec_type: AuctionType;
    quantity: number;
    auction_currency: CurrencyCode | null;
    starting_price: number | null;
    status: string;
  }>('SELECT * FROM ec_auctions WHERE id = ?', auctionId);

  if (!auction) return { ok: false as const, error: 'Auction not found.' };
  if (auction.status !== 'open') return { ok: false as const, error: 'Auction is already closed.' };

  const now = new Date().toISOString();
  const allBids = await db.all<{
    id: string;
    account_number: string;
    currency_code: CurrencyCode;
    amount: number;
    formative_equivalent: number;
    is_automated: number;
    created_at: string;
  }>('SELECT * FROM ec_bids WHERE auction_id = ? ORDER BY formative_equivalent DESC, created_at ASC', auctionId);

  if (auction.ec_type === 'brown_pound') {
    if (allBids.length === 0) {
      await db.run("UPDATE ec_auctions SET status = 'cancelled', settled_at = ? WHERE id = ?", now, auctionId);
      return { ok: true as const, status: 'cancelled' as const, message: 'No bids placed — Brown Pound auction closed.' };
    }

    const curCode: CurrencyCode =
      auction.auction_currency && isValidCurrencyCode(auction.auction_currency)
        ? auction.auction_currency
        : allBids[0].currency_code;
    const sym = CURRENCY_BY_CODE[curCode].symbol;
    const top3ForPrice = allBids.slice(0, 3);
    const closingAmountCurrency = Math.max(
      1,
      round2(top3ForPrice.reduce((sum, b) => sum + b.amount, 0) / top3ForPrice.length)
    );
    const closingPriceFormative =
      Math.round(
        (top3ForPrice.reduce((sum, b) => sum + b.formative_equivalent, 0) / top3ForPrice.length) * 10000
      ) / 10000;

    // Closing price of this currency's Brown Pound auction establishes its live exchange rate
    await db.run(
      'UPDATE currency_rates SET rate_per_formative = ?, updated_at = ? WHERE currency_code = ?',
      closingAmountCurrency,
      now,
      curCode
    );

    const topBid = allBids[0];
    let winnerAccount: string | undefined;
    const winners: Array<{
      accountNumber: string;
      rank: number;
      maxAllotment: number;
      mandatoryBought: number;
      isAutomated: boolean;
    }> = [];

    if (topBid.is_automated === 1) {
      winners.push({
        accountNumber: 'AUTO-BOT',
        rank: 1,
        maxAllotment: 1,
        mandatoryBought: 1,
        isAutomated: true,
      });
    } else {
      const deb = await debitWallet(db, topBid.account_number, curCode, closingAmountCurrency);
      if (deb.ok) {
        winnerAccount = topBid.account_number;
        await db.run(
          `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
           VALUES (?, ?, 'market', NULL, ?, ?, ?, ?)`,
          `pt-${crypto.randomBytes(6).toString('hex')}`,
          topBid.account_number,
          curCode,
          -closingAmountCurrency,
          `Won Brown Pound (Brownie) auction (${sym}${closingAmountCurrency})`,
          now
        );
        await db.run(
          `INSERT INTO store_redemptions (id, item_id, item_title, cost_points, currency_code, paid_amount, student_account_number, teacher_account_number, status, created_at, resolved_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NULL)`,
          `rdm-${crypto.randomBytes(6).toString('hex')}`,
          auction.id,
          'Brown Pound (Brownie Auction Winner)',
          Math.max(1, Math.round(closingAmountCurrency)),
          curCode,
          closingAmountCurrency,
          topBid.account_number,
          auction.teacher_account_number,
          now
        );
        winners.push({
          accountNumber: topBid.account_number,
          rank: 1,
          maxAllotment: 1,
          mandatoryBought: 1,
          isAutomated: false,
        });
      }
    }

    await db.run(
      `UPDATE ec_auctions
       SET status = 'settled', closing_price_formative = ?, retail_price_formative = NULL, store_item_id = NULL, next_auto_bid_at = NULL, settled_at = ?
       WHERE id = ?`,
      closingAmountCurrency,
      now,
      auctionId
    );

    await db.run(
      `INSERT INTO ec_price_history (id, ec_type, formative_value, event_label, created_at)
       VALUES (?, 'brown_pound', ?, ?, ?)`,
      `hist-${crypto.randomBytes(6).toString('hex')}`,
      closingAmountCurrency,
      `Brown Pound (${CURRENCY_BY_CODE[curCode].name}) closed at ${sym}${closingAmountCurrency}`,
      now
    );

    return {
      ok: true as const,
      status: 'settled' as const,
      ecType: 'brown_pound' as const,
      auctionCurrency: curCode,
      closingPriceCurrency: closingAmountCurrency,
      closingPriceFormative,
      newCurrencyRate: closingAmountCurrency,
      winners,
      winner: winnerAccount,
    };
  }

  if (allBids.length === 0) {
    await db.run("UPDATE ec_auctions SET status = 'cancelled', settled_at = ? WHERE id = ?", now, auctionId);
    return { ok: true as const, status: 'cancelled' as const, message: 'No bids placed — auction closed.' };
  }

  const top3ForPrice = allBids.slice(0, 3);
  const closingPriceFormative =
    Math.round(
      (top3ForPrice.reduce((sum, b) => sum + b.formative_equivalent, 0) / top3ForPrice.length) * 10000
    ) / 10000;
  const retailPriceFormative = Math.round(closingPriceFormative * STORE_RETAIL_MARKUP * 10000) / 10000;

  const rates = await getCurrencyRates(db);
  const phiRate = getRateFor(rates, 'phi');
  const retailCostPhi = Math.max(1, Math.round(retailPriceFormative * phiRate));

  const seenHumans = new Set<string>();
  let storeExtraStock = 0;
  const winners: Array<{
    accountNumber: string;
    rank: number;
    maxAllotment: number;
    mandatoryBought: number;
    isAutomated: boolean;
  }> = [];

  const podiumCandidates: typeof allBids = [];
  for (const b of allBids) {
    if (podiumCandidates.length >= 3) break;
    if (b.is_automated === 1) {
      podiumCandidates.push(b);
    } else if (!seenHumans.has(b.account_number)) {
      seenHumans.add(b.account_number);
      podiumCandidates.push(b);
    }
  }

  for (let i = 0; i < 3; i++) {
    const rank = i + 1;
    const maxAllotment = PODIUM_ALLOTMENTS[i];
    const bid = podiumCandidates[i];

    if (!bid || bid.is_automated === 1) {
      storeExtraStock += maxAllotment;
      if (bid?.is_automated === 1) {
        winners.push({
          accountNumber: 'AUTO-BOT',
          rank,
          maxAllotment,
          mandatoryBought: maxAllotment,
          isAutomated: true,
        });
      }
      continue;
    }

    const curCode = bid.currency_code;
    const unitCostInBidCurrency = round2(closingPriceFormative * getRateFor(rates, curCode));
    const holdings = await ensureUserHoldings(db, bid.account_number);
    const purchased = auction.ec_type === 'formative' ? holdings.formativePurchased : holdings.summativePurchased;
    const cap = auction.ec_type === 'formative' ? holdings.formativeCap : holdings.summativeCap;

    let mandatoryBought = 0;
    if (purchased + 1 <= cap) {
      const deb = await debitWallet(db, bid.account_number, curCode, unitCostInBidCurrency);
      if (deb.ok) {
        mandatoryBought = 1;
        if (auction.ec_type === 'formative') {
          await db.run(
            'UPDATE user_ec_holdings SET formative_held = formative_held + 1, formative_purchased = formative_purchased + 1 WHERE account_number = ?',
            bid.account_number
          );
        } else {
          await db.run(
            'UPDATE user_ec_holdings SET summative_held = summative_held + 1, summative_purchased = summative_purchased + 1 WHERE account_number = ?',
            bid.account_number
          );
        }
        const sym = CURRENCY_BY_CODE[curCode].symbol;
        await db.run(
          `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
           VALUES (?, ?, 'market', NULL, ?, ?, ?, ?)`,
          `pt-${crypto.randomBytes(6).toString('hex')}`,
          bid.account_number,
          curCode,
          -unitCostInBidCurrency,
          `Auction Rank #${rank} mandatory 1 ${auction.ec_type} EC (${sym}${unitCostInBidCurrency})`,
          now
        );
      } else {
        storeExtraStock += maxAllotment;
      }
    } else {
      storeExtraStock += maxAllotment;
    }

    if (mandatoryBought === 1) {
      await db.run(
        `INSERT INTO ec_auction_allotments (id, auction_id, account_number, ec_type, rank, max_allotment, purchased_count, unit_price_formative, default_currency, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, 'open', ?)`,
        `allot-${crypto.randomBytes(5).toString('hex')}`,
        auctionId,
        bid.account_number,
        auction.ec_type,
        rank,
        maxAllotment,
        closingPriceFormative,
        curCode,
        now
      );
      winners.push({
        accountNumber: bid.account_number,
        rank,
        maxAllotment,
        mandatoryBought: 1,
        isAutomated: false,
      });
    }
  }

  const totalStoreStock = STORE_BASE_EC_STOCK + storeExtraStock;
  const storeItemId = `item-ec-${crypto.randomBytes(5).toString('hex')}`;
  const label = auction.ec_type === 'formative' ? 'Formative' : 'Summative';
  await db.run(
    `INSERT INTO store_items (id, teacher_account_number, title, description, cost_points, stock, active, ec_type, auction_cycle_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    storeItemId,
    auction.teacher_account_number,
    `${label} Extra Credit Point (Auction Retail)`,
    `Retail extra credit from auction cycle (+25% above closing average). Max ${STORE_MAX_PER_CYCLE} per student this cycle.`,
    retailCostPhi,
    totalStoreStock,
    auction.ec_type,
    auctionId,
    now
  );

  await db.run(
    `UPDATE ec_auctions
     SET status = 'settled', closing_price_formative = ?, retail_price_formative = ?, store_item_id = ?, next_auto_bid_at = NULL, settled_at = ?
     WHERE id = ?`,
    closingPriceFormative,
    retailPriceFormative,
    storeItemId,
    now,
    auctionId
  );

  const topBid = allBids[0];
  if (auction.ec_type === 'formative' && topBid) {
    const curRate = (await db.get<{ rate_per_formative: number }>(
      'SELECT rate_per_formative FROM currency_rates WHERE currency_code = ?',
      topBid.currency_code
    ))!;
    const nextRate = Math.max(1, round2(topBid.amount * 0.7 + curRate.rate_per_formative * 0.3));
    await db.run(
      'UPDATE currency_rates SET rate_per_formative = ?, updated_at = ? WHERE currency_code = ?',
      nextRate,
      now,
      topBid.currency_code
    );
  }

  const curEc = (await db.get<{ base_formative_units: number; market_multiplier: number }>(
    'SELECT base_formative_units, market_multiplier FROM ec_market_state WHERE ec_type = ?',
    auction.ec_type
  ))!;
  const bump = auction.ec_type === 'formative' ? 1.02 : 1.03;
  const nextMult = Math.min(5.0, Math.round(curEc.market_multiplier * bump * 10000) / 10000);
  await db.run(
    'UPDATE ec_market_state SET market_multiplier = ?, updated_at = ? WHERE ec_type = ?',
    nextMult,
    now,
    auction.ec_type
  );
  await db.run(
    `INSERT INTO ec_price_history (id, ec_type, formative_value, event_label, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    `hist-${crypto.randomBytes(6).toString('hex')}`,
    auction.ec_type,
    Math.round(closingPriceFormative * 100) / 100,
    `Auction closed (avg top 3 = ${closingPriceFormative.toFixed(2)}, store +${totalStoreStock})`,
    now
  );

  return {
    ok: true as const,
    status: 'settled' as const,
    closingPriceFormative,
    retailPriceFormative,
    storeItemId,
    storeStockAdded: totalStoreStock,
    winners,
    winner: winners.find((w) => w.rank === 1 && !w.isAutomated)?.accountNumber,
  };
}

export async function buyAuctionAllotment(
  dbOrClient: DbClient | DatabaseSync,
  allotmentId: string,
  accountNumber: string,
  quantity: number,
  currencyCode: CurrencyCode
) {
  const db = asDbClient(dbOrClient);
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty < 1) {
    return { ok: false as const, error: 'Enter a whole number of extra credit points (1 or more).' };
  }

  const allot = await db.get<{
    id: string;
    auction_id: string;
    ec_type: EcType;
    rank: number;
    max_allotment: number;
    purchased_count: number;
    unit_price_formative: number;
    status: string;
  }>('SELECT * FROM ec_auction_allotments WHERE id = ? AND account_number = ?', allotmentId, accountNumber);

  if (!allot || allot.status !== 'open') {
    return { ok: false as const, error: 'Allotment is closed or not found.' };
  }

  const remaining = allot.max_allotment - allot.purchased_count;
  if (qty > remaining) {
    return { ok: false as const, error: `You can buy at most ${remaining} more point(s) from this allotment.` };
  }

  const holdings = await ensureUserHoldings(db, accountNumber);
  const purchased = allot.ec_type === 'formative' ? holdings.formativePurchased : holdings.summativePurchased;
  const cap = allot.ec_type === 'formative' ? holdings.formativeCap : holdings.summativeCap;
  if (purchased + qty > cap) {
    return { ok: false as const, error: `This would exceed your ${allot.ec_type} limit (${cap}).` };
  }

  const rates = await getCurrencyRates(db);
  const totalCost = round2(allot.unit_price_formative * qty * getRateFor(rates, currencyCode));
  const deb = await debitWallet(db, accountNumber, currencyCode, totalCost);
  if (!deb.ok) return { ok: false as const, error: deb.error };

  if (allot.ec_type === 'formative') {
    await db.run(
      'UPDATE user_ec_holdings SET formative_held = formative_held + ?, formative_purchased = formative_purchased + ? WHERE account_number = ?',
      qty,
      qty,
      accountNumber
    );
  } else {
    await db.run(
      'UPDATE user_ec_holdings SET summative_held = summative_held + ?, summative_purchased = summative_purchased + ? WHERE account_number = ?',
      qty,
      qty,
      accountNumber
    );
  }

  const nextPurchased = allot.purchased_count + qty;
  const nextStatus = nextPurchased >= allot.max_allotment ? 'completed' : 'open';
  await db.run(
    'UPDATE ec_auction_allotments SET purchased_count = ?, status = ? WHERE id = ?',
    nextPurchased,
    nextStatus,
    allot.id
  );

  const sym = CURRENCY_BY_CODE[currencyCode].symbol;
  await db.run(
    `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
     VALUES (?, ?, 'market', NULL, ?, ?, ?, ?)`,
    `pt-${crypto.randomBytes(6).toString('hex')}`,
    accountNumber,
    currencyCode,
    -totalCost,
    `Auction Rank #${allot.rank} optional ${qty} ${allot.ec_type} EC (${sym}${totalCost})`,
    new Date().toISOString()
  );

  return {
    ok: true as const,
    purchased: qty,
    totalCost,
    currencyCode,
    remaining: allot.max_allotment - nextPurchased,
    wallets: await getWallets(db, accountNumber),
    holdings: await ensureUserHoldings(db, accountNumber),
  };
}

export async function finishAuctionAllotment(
  dbOrClient: DbClient | DatabaseSync,
  allotmentId: string,
  accountNumber: string
) {
  const db = asDbClient(dbOrClient);
  const allot = await db.get<{
    id: string;
    auction_id: string;
    max_allotment: number;
    purchased_count: number;
    status: string;
  }>('SELECT * FROM ec_auction_allotments WHERE id = ? AND account_number = ?', allotmentId, accountNumber);

  if (!allot || allot.status !== 'open') {
    return { ok: false as const, error: 'Allotment is already closed.' };
  }

  const unused = Math.max(0, allot.max_allotment - allot.purchased_count);
  await db.run("UPDATE ec_auction_allotments SET status = 'completed' WHERE id = ?", allot.id);

  if (unused > 0) {
    const auc = await db.get<{ store_item_id: string | null }>(
      'SELECT store_item_id FROM ec_auctions WHERE id = ?',
      allot.auction_id
    );
    if (auc?.store_item_id) {
      await db.run(
        'UPDATE store_items SET stock = stock + ? WHERE id = ? AND stock IS NOT NULL',
        unused,
        auc.store_item_id
      );
    }
  }

  return { ok: true as const, releasedToStore: unused };
}
