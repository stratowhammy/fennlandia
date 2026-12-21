import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  ALL_CURRENCY_CODES,
  APP_CURRENCIES,
  CURRENCY_BY_CODE,
  type CurrencyCode,
} from './db';

export type EcType = 'formative' | 'summative';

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

export function getCurrencyRates(db: DatabaseSync): CurrencyRateRow[] {
  const rows = db.prepare('SELECT * FROM currency_rates ORDER BY currency_code').all() as unknown as CurrencyRateRow[];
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

export function ensureUserHoldings(db: DatabaseSync, accountNumber: string): UserEcHoldings {
  let row = db
    .prepare('SELECT * FROM user_ec_holdings WHERE account_number = ?')
    .get(accountNumber) as
    | {
        formative_held: number;
        summative_held: number;
        formative_purchased: number;
        summative_purchased: number;
        formative_cap: number;
        summative_cap: number;
        trophies: number;
      }
    | undefined;

  if (!row) {
    db.prepare(`
      INSERT INTO user_ec_holdings (account_number, formative_held, summative_held, formative_purchased, summative_purchased, formative_cap, summative_cap, trophies)
      VALUES (?, 0, 0, 0, 0, 100, 20, 0)
    `).run(accountNumber);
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

export function getWallets(db: DatabaseSync, accountNumber: string): Record<CurrencyCode, number> {
  const rows = db
    .prepare('SELECT currency_code, balance FROM user_wallets WHERE account_number = ?')
    .all(accountNumber) as Array<{ currency_code: CurrencyCode; balance: number }>;

  const wallets: Record<CurrencyCode, number> = { phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0 };
  for (const r of rows) {
    if (isValidCurrencyCode(r.currency_code)) {
      wallets[r.currency_code] = round2(r.balance);
    }
  }
  return wallets;
}

export function creditWallet(
  db: DatabaseSync,
  accountNumber: string,
  currencyCode: CurrencyCode,
  amount: number
): number {
  const clean = round2(Math.max(0, amount));
  db.prepare(`
    INSERT INTO user_wallets (account_number, currency_code, balance)
    VALUES (?, ?, ?)
    ON CONFLICT(account_number, currency_code)
    DO UPDATE SET balance = ROUND(balance + excluded.balance, 2)
  `).run(accountNumber, currencyCode, clean);
  const row = db
    .prepare('SELECT balance FROM user_wallets WHERE account_number = ? AND currency_code = ?')
    .get(accountNumber, currencyCode) as { balance: number };
  return round2(row.balance);
}

export function debitWallet(
  db: DatabaseSync,
  accountNumber: string,
  currencyCode: CurrencyCode,
  amount: number
): { ok: true; balance: number } | { ok: false; error: string } {
  const clean = round2(Math.max(0, amount));
  const res = db
    .prepare(
      'UPDATE user_wallets SET balance = ROUND(balance - ?, 2) WHERE account_number = ? AND currency_code = ? AND balance + 0.0001 >= ?'
    )
    .run(clean, accountNumber, currencyCode, clean);
  if (res.changes === 0) {
    const sym = CURRENCY_BY_CODE[currencyCode].symbol;
    return { ok: false, error: `Not enough ${CURRENCY_BY_CODE[currencyCode].name} (${sym}) balance.` };
  }
  const row = db
    .prepare('SELECT balance FROM user_wallets WHERE account_number = ? AND currency_code = ?')
    .get(accountNumber, currencyCode) as { balance: number };
  return { ok: true, balance: round2(Math.max(0, row.balance)) };
}

export function awardTrophy(db: DatabaseSync, accountNumber: string, count = 1): number {
  ensureUserHoldings(db, accountNumber);
  db.prepare('UPDATE user_ec_holdings SET trophies = trophies + ? WHERE account_number = ?').run(
    count,
    accountNumber
  );
  const row = db
    .prepare('SELECT trophies FROM user_ec_holdings WHERE account_number = ?')
    .get(accountNumber) as { trophies: number };
  return row.trophies;
}

export function getEcMarketPrices(db: DatabaseSync) {
  const rates = getCurrencyRates(db);
  const rows = db.prepare('SELECT * FROM ec_market_state').all() as Array<{
    ec_type: EcType;
    base_formative_units: number;
    market_multiplier: number;
    total_sold: number;
    updated_at: string;
  }>;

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

export function exchangeCurrency(
  db: DatabaseSync,
  accountNumber: string,
  fromCode: CurrencyCode,
  toCode: CurrencyCode,
  amount: number
) {
  if (fromCode === toCode) {
    return { ok: false as const, error: 'Choose two different currencies to exchange.' };
  }
  const cleanAmt = round2(amount);
  if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
    return { ok: false as const, error: 'Enter a positive amount to exchange.' };
  }
  const rates = getCurrencyRates(db);
  const received = convertCurrency(rates, cleanAmt, fromCode, toCode);
  if (received <= 0) {
    return { ok: false as const, error: 'Amount is too small to convert.' };
  }

  const deb = debitWallet(db, accountNumber, fromCode, cleanAmt);
  if (!deb.ok) return { ok: false as const, error: deb.error };
  creditWallet(db, accountNumber, toCode, received);

  const now = new Date().toISOString();
  const fSym = CURRENCY_BY_CODE[fromCode].symbol;
  const tSym = CURRENCY_BY_CODE[toCode].symbol;
  db.prepare(`
    INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
    VALUES (?, ?, 'exchange', NULL, ?, ?, ?, ?)
  `).run(`pt-${crypto.randomBytes(6).toString('hex')}`, accountNumber, fromCode, -cleanAmt, `Exchanged ${fSym}${cleanAmt} → ${tSym}${received}`, now);
  db.prepare(`
    INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
    VALUES (?, ?, 'exchange', NULL, ?, ?, ?, ?)
  `).run(`pt-${crypto.randomBytes(6).toString('hex')}`, accountNumber, toCode, received, `Received from ${fSym}${cleanAmt} exchange`, now);

  return {
    ok: true as const,
    fromCode,
    toCode,
    spent: cleanAmt,
    received,
    wallets: getWallets(db, accountNumber),
  };
}

export function sellExtraCredit(
  db: DatabaseSync,
  accountNumber: string,
  ecType: EcType,
  quantity: number,
  receiveCurrency: CurrencyCode
) {
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty < 1) {
    return { ok: false as const, error: 'Enter a whole number of extra credit points (1 or more).' };
  }

  const holdings = ensureUserHoldings(db, accountNumber);
  const held = ecType === 'formative' ? holdings.formativeHeld : holdings.summativeHeld;
  if (held < qty) {
    return { ok: false as const, error: `You only hold ${held} ${ecType} extra credit point(s).` };
  }

  const { ecMarket } = getEcMarketPrices(db);
  const unitPrice = ecMarket[ecType].prices[receiveCurrency];
  const payout = round2(unitPrice * qty);

  // Deduct held extra credit
  if (ecType === 'formative') {
    db.prepare('UPDATE user_ec_holdings SET formative_held = formative_held - ? WHERE account_number = ?').run(
      qty,
      accountNumber
    );
  } else {
    db.prepare('UPDATE user_ec_holdings SET summative_held = summative_held - ? WHERE account_number = ?').run(
      qty,
      accountNumber
    );
  }

  // Credit student's chosen currency wallet
  creditWallet(db, accountNumber, receiveCurrency, payout);

  // Depress market value slightly on every sale (-0.5% per Formative, -1.0% per Summative, floor 0.50x)
  const dropFactor = ecType === 'formative' ? 0.005 * qty : 0.01 * qty;
  const now = new Date().toISOString();
  const curState = db.prepare('SELECT base_formative_units, market_multiplier FROM ec_market_state WHERE ec_type = ?').get(ecType) as {
    base_formative_units: number;
    market_multiplier: number;
  };
  const nextMultiplier = Math.max(0.5, Math.round((curState.market_multiplier * (1 - dropFactor)) * 10000) / 10000);
  db.prepare(
    'UPDATE ec_market_state SET market_multiplier = ?, total_sold = total_sold + ?, updated_at = ? WHERE ec_type = ?'
  ).run(nextMultiplier, qty, now, ecType);

  const nextFv = Math.round(curState.base_formative_units * nextMultiplier * 10000) / 10000;
  db.prepare(`
    INSERT INTO ec_price_history (id, ec_type, formative_value, event_label, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(`hist-${crypto.randomBytes(6).toString('hex')}`, ecType, nextFv, `Sold ${qty} ${ecType} (-${round2(dropFactor * 100)}%)`, now);

  const sym = CURRENCY_BY_CODE[receiveCurrency].symbol;
  db.prepare(`
    INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
    VALUES (?, ?, 'market', NULL, ?, ?, ?, ?)
  `).run(`pt-${crypto.randomBytes(6).toString('hex')}`, accountNumber, receiveCurrency, payout, `Sold ${qty} ${ecType} EC for ${sym}${payout}`, now);

  return {
    ok: true as const,
    payout,
    receiveCurrency,
    newMarketMultiplier: nextMultiplier,
    newFormativeValue: nextFv,
    wallets: getWallets(db, accountNumber),
    holdings: ensureUserHoldings(db, accountNumber),
  };
}

export const AUCTION_DURATION_MS = 10 * 60 * 1000; // 10 minutes
export const AUTO_BID_INTERVAL_MS = 30 * 1000; // 30 seconds
export const AUTO_BID_MULTIPLIER = 1.05; // +5% exact
export const PODIUM_ALLOTMENTS = [5, 4, 3] as const; // 12 total EC points
export const STORE_BASE_EC_STOCK = 20;
export const STORE_RETAIL_MARKUP = 1.25; // +25% retail markup
export const STORE_MAX_PER_CYCLE = 2;

export function tickAuctions(db: DatabaseSync, nowMs: number = Date.now()) {
  const openAuctions = db
    .prepare("SELECT * FROM ec_auctions WHERE status = 'open'")
    .all() as Array<{
      id: string;
      highest_bid_currency: CurrencyCode | null;
      highest_bid_amount: number | null;
      highest_bid_formative_eq: number | null;
      next_auto_bid_at: string | null;
      ends_at: string | null;
    }>;

  const settledIds: string[] = [];

  for (const auc of openAuctions) {
    const endsMs = auc.ends_at ? new Date(auc.ends_at).getTime() : Infinity;
    let curAmount = auc.highest_bid_amount;
    let curCurrency = auc.highest_bid_currency;
    let curFormEq = auc.highest_bid_formative_eq;
    let nextAutoMs = auc.next_auto_bid_at ? new Date(auc.next_auto_bid_at).getTime() : null;

    // Trigger automated +5% bids every 30s after the latest bid until nowMs (or ends_at)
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

      db.prepare(`
        INSERT INTO ec_bids (id, auction_id, account_number, currency_code, amount, formative_equivalent, is_automated, created_at)
        VALUES (?, ?, 'AUTO-BOT', ?, ?, ?, 1, ?)
      `).run(
        `bid-auto-${crypto.randomBytes(5).toString('hex')}`,
        auc.id,
        curCurrency,
        newAmount,
        newFormEq,
        bidTime
      );

      db.prepare(`
        UPDATE ec_auctions
        SET highest_bid_currency = ?, highest_bid_amount = ?, highest_bid_formative_eq = ?, highest_bidder = 'AUTO-BOT', next_auto_bid_at = ?
        WHERE id = ?
      `).run(curCurrency, newAmount, newFormEq, new Date(newNextMs).toISOString(), auc.id);

      curAmount = newAmount;
      curFormEq = newFormEq;
      nextAutoMs = newNextMs;
    }

    // Auto-close auction when 10-minute timer expires
    if (nowMs >= endsMs) {
      const res = settleAuction(db, auc.id);
      if (res.ok) settledIds.push(auc.id);
    }
  }

  return settledIds;
}

export function settleAuction(db: DatabaseSync, auctionId: string) {
  const auction = db.prepare('SELECT * FROM ec_auctions WHERE id = ?').get(auctionId) as
    | {
        id: string;
        teacher_account_number: string;
        ec_type: EcType;
        quantity: number;
        status: string;
      }
    | undefined;

  if (!auction) return { ok: false as const, error: 'Auction not found.' };
  if (auction.status !== 'open') return { ok: false as const, error: 'Auction is already closed.' };

  const now = new Date().toISOString();
  const allBids = db
    .prepare('SELECT * FROM ec_bids WHERE auction_id = ? ORDER BY formative_equivalent DESC, created_at ASC')
    .all(auctionId) as Array<{
      id: string;
      account_number: string;
      currency_code: CurrencyCode;
      amount: number;
      formative_equivalent: number;
      is_automated: number;
      created_at: string;
    }>;

  if (allBids.length === 0) {
    db.prepare("UPDATE ec_auctions SET status = 'cancelled', settled_at = ? WHERE id = ?").run(now, auctionId);
    return { ok: true as const, status: 'cancelled' as const, message: 'No bids placed — auction closed.' };
  }

  // Closing price = average of the highest 3 bids (or all bids if fewer than 3)
  const top3ForPrice = allBids.slice(0, 3);
  const closingPriceFormative =
    Math.round(
      (top3ForPrice.reduce((sum, b) => sum + b.formative_equivalent, 0) / top3ForPrice.length) * 10000
    ) / 10000;
  const retailPriceFormative = Math.round(closingPriceFormative * STORE_RETAIL_MARKUP * 10000) / 10000;

  const rates = getCurrencyRates(db);
  const phiRate = getRateFor(rates, 'phi');
  const retailCostPhi = Math.max(1, Math.round(retailPriceFormative * phiRate));

  // Assign top 3 podium slots: 1st = up to 5, 2nd = up to 4, 3rd = up to 3 (12 EC pool total)
  // Human bidders hold at most 1 podium slot (their highest bid); automated bids send max allotment to store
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
      // Unfilled slot OR automated bid win -> full allotment goes straight to store inventory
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

    // Human winner: obligated to purchase 1 EC point immediately at closing price
    const curCode = bid.currency_code;
    const unitCostInBidCurrency = round2(closingPriceFormative * getRateFor(rates, curCode));
    const holdings = ensureUserHoldings(db, bid.account_number);
    const purchased = auction.ec_type === 'formative' ? holdings.formativePurchased : holdings.summativePurchased;
    const cap = auction.ec_type === 'formative' ? holdings.formativeCap : holdings.summativeCap;

    let mandatoryBought = 0;
    if (purchased + 1 <= cap) {
      const deb = debitWallet(db, bid.account_number, curCode, unitCostInBidCurrency);
      if (deb.ok) {
        mandatoryBought = 1;
        if (auction.ec_type === 'formative') {
          db.prepare(
            'UPDATE user_ec_holdings SET formative_held = formative_held + 1, formative_purchased = formative_purchased + 1 WHERE account_number = ?'
          ).run(bid.account_number);
        } else {
          db.prepare(
            'UPDATE user_ec_holdings SET summative_held = summative_held + 1, summative_purchased = summative_purchased + 1 WHERE account_number = ?'
          ).run(bid.account_number);
        }
        const sym = CURRENCY_BY_CODE[curCode].symbol;
        db.prepare(`
          INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
          VALUES (?, ?, 'market', NULL, ?, ?, ?, ?)
        `).run(
          `pt-${crypto.randomBytes(6).toString('hex')}`,
          bid.account_number,
          curCode,
          -unitCostInBidCurrency,
          `Auction Rank #${rank} mandatory 1 ${auction.ec_type} EC (${sym}${unitCostInBidCurrency})`,
          now
        );
      } else {
        // Fallback: if wallet cannot cover even 1, release slot to store
        storeExtraStock += maxAllotment;
      }
    } else {
      storeExtraStock += maxAllotment;
    }

    if (mandatoryBought === 1) {
      db.prepare(`
        INSERT INTO ec_auction_allotments (id, auction_id, account_number, ec_type, rank, max_allotment, purchased_count, unit_price_formative, default_currency, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, 'open', ?)
      `).run(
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

  // Create Classroom Store item with remaining overflow + 20 base points at +25% retail markup
  const totalStoreStock = STORE_BASE_EC_STOCK + storeExtraStock;
  const storeItemId = `item-ec-${crypto.randomBytes(5).toString('hex')}`;
  const label = auction.ec_type === 'formative' ? 'Formative' : 'Summative';
  db.prepare(`
    INSERT INTO store_items (id, teacher_account_number, title, description, cost_points, stock, active, ec_type, auction_cycle_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `).run(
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

  // Close auction
  db.prepare(`
    UPDATE ec_auctions
    SET status = 'settled', closing_price_formative = ?, retail_price_formative = ?, store_item_id = ?, next_auto_bid_at = NULL, settled_at = ?
    WHERE id = ?
  `).run(closingPriceFormative, retailPriceFormative, storeItemId, now, auctionId);

  // Update currency rate from the top winning bid if Formative auction
  const topBid = allBids[0];
  if (auction.ec_type === 'formative' && topBid) {
    const curRate = db
      .prepare('SELECT rate_per_formative FROM currency_rates WHERE currency_code = ?')
      .get(topBid.currency_code) as { rate_per_formative: number };
    const nextRate = Math.max(1, round2(topBid.amount * 0.7 + curRate.rate_per_formative * 0.3));
    db.prepare('UPDATE currency_rates SET rate_per_formative = ?, updated_at = ? WHERE currency_code = ?').run(
      nextRate,
      now,
      topBid.currency_code
    );
  }

  // Record market price history
  const curEc = db
    .prepare('SELECT base_formative_units, market_multiplier FROM ec_market_state WHERE ec_type = ?')
    .get(auction.ec_type) as { base_formative_units: number; market_multiplier: number };
  const bump = auction.ec_type === 'formative' ? 1.02 : 1.03;
  const nextMult = Math.min(5.0, Math.round(curEc.market_multiplier * bump * 10000) / 10000);
  db.prepare('UPDATE ec_market_state SET market_multiplier = ?, updated_at = ? WHERE ec_type = ?').run(
    nextMult,
    now,
    auction.ec_type
  );
  db.prepare(`
    INSERT INTO ec_price_history (id, ec_type, formative_value, event_label, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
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

export function buyAuctionAllotment(
  db: DatabaseSync,
  allotmentId: string,
  accountNumber: string,
  quantity: number,
  currencyCode: CurrencyCode
) {
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty < 1) {
    return { ok: false as const, error: 'Enter a whole number of extra credit points (1 or more).' };
  }

  const allot = db
    .prepare('SELECT * FROM ec_auction_allotments WHERE id = ? AND account_number = ?')
    .get(allotmentId, accountNumber) as
    | {
        id: string;
        auction_id: string;
        ec_type: EcType;
        rank: number;
        max_allotment: number;
        purchased_count: number;
        unit_price_formative: number;
        status: string;
      }
    | undefined;

  if (!allot || allot.status !== 'open') {
    return { ok: false as const, error: 'Allotment is closed or not found.' };
  }

  const remaining = allot.max_allotment - allot.purchased_count;
  if (qty > remaining) {
    return { ok: false as const, error: `You can buy at most ${remaining} more point(s) from this allotment.` };
  }

  const holdings = ensureUserHoldings(db, accountNumber);
  const purchased = allot.ec_type === 'formative' ? holdings.formativePurchased : holdings.summativePurchased;
  const cap = allot.ec_type === 'formative' ? holdings.formativeCap : holdings.summativeCap;
  if (purchased + qty > cap) {
    return { ok: false as const, error: `This would exceed your ${allot.ec_type} limit (${cap}).` };
  }

  const rates = getCurrencyRates(db);
  const totalCost = round2(allot.unit_price_formative * qty * getRateFor(rates, currencyCode));
  const deb = debitWallet(db, accountNumber, currencyCode, totalCost);
  if (!deb.ok) return { ok: false as const, error: deb.error };

  if (allot.ec_type === 'formative') {
    db.prepare(
      'UPDATE user_ec_holdings SET formative_held = formative_held + ?, formative_purchased = formative_purchased + ? WHERE account_number = ?'
    ).run(qty, qty, accountNumber);
  } else {
    db.prepare(
      'UPDATE user_ec_holdings SET summative_held = summative_held + ?, summative_purchased = summative_purchased + ? WHERE account_number = ?'
    ).run(qty, qty, accountNumber);
  }

  const nextPurchased = allot.purchased_count + qty;
  const nextStatus = nextPurchased >= allot.max_allotment ? 'completed' : 'open';
  db.prepare('UPDATE ec_auction_allotments SET purchased_count = ?, status = ? WHERE id = ?').run(
    nextPurchased,
    nextStatus,
    allot.id
  );

  const sym = CURRENCY_BY_CODE[currencyCode].symbol;
  db.prepare(`
    INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
    VALUES (?, ?, 'market', NULL, ?, ?, ?, ?)
  `).run(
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
    wallets: getWallets(db, accountNumber),
    holdings: ensureUserHoldings(db, accountNumber),
  };
}

export function finishAuctionAllotment(
  db: DatabaseSync,
  allotmentId: string,
  accountNumber: string
) {
  const allot = db
    .prepare('SELECT * FROM ec_auction_allotments WHERE id = ? AND account_number = ?')
    .get(allotmentId, accountNumber) as
    | {
        id: string;
        auction_id: string;
        max_allotment: number;
        purchased_count: number;
        status: string;
      }
    | undefined;

  if (!allot || allot.status !== 'open') {
    return { ok: false as const, error: 'Allotment is already closed.' };
  }

  const unused = Math.max(0, allot.max_allotment - allot.purchased_count);
  db.prepare("UPDATE ec_auction_allotments SET status = 'completed' WHERE id = ?").run(allot.id);

  if (unused > 0) {
    const auc = db.prepare('SELECT store_item_id FROM ec_auctions WHERE id = ?').get(allot.auction_id) as
      | { store_item_id: string | null }
      | undefined;
    if (auc?.store_item_id) {
      db.prepare('UPDATE store_items SET stock = stock + ? WHERE id = ? AND stock IS NOT NULL').run(
        unused,
        auc.store_item_id
      );
    }
  }

  return { ok: true as const, releasedToStore: unused };
}
