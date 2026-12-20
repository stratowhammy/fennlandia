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

  const wallets: Record<CurrencyCode, number> = { phi: 0, alpha: 0, delta: 0, zeta: 0 };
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
    const prices: Record<CurrencyCode, number> = { phi: 0, alpha: 0, delta: 0, zeta: 0 };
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

export function settleAuction(db: DatabaseSync, auctionId: string) {
  const auction = db.prepare('SELECT * FROM ec_auctions WHERE id = ?').get(auctionId) as
    | {
        id: string;
        teacher_account_number: string;
        ec_type: EcType;
        quantity: number;
        status: string;
        highest_bid_currency: CurrencyCode | null;
        highest_bid_amount: number | null;
        highest_bid_formative_eq: number | null;
        highest_bidder: string | null;
      }
    | undefined;

  if (!auction) return { ok: false as const, error: 'Auction not found.' };
  if (auction.status !== 'open') return { ok: false as const, error: 'Auction is already closed.' };

  const now = new Date().toISOString();
  if (!auction.highest_bidder || !auction.highest_bid_currency || !auction.highest_bid_amount) {
    db.prepare("UPDATE ec_auctions SET status = 'cancelled', settled_at = ? WHERE id = ?").run(now, auctionId);
    return { ok: true as const, status: 'cancelled' as const, message: 'No bids placed — auction closed.' };
  }

  const holdings = ensureUserHoldings(db, auction.highest_bidder);
  const purchased = auction.ec_type === 'formative' ? holdings.formativePurchased : holdings.summativePurchased;
  const cap = auction.ec_type === 'formative' ? holdings.formativeCap : holdings.summativeCap;
  if (purchased + auction.quantity > cap) {
    db.prepare("UPDATE ec_auctions SET status = 'cancelled', settled_at = ? WHERE id = ?").run(now, auctionId);
    return { ok: false as const, error: `Highest bidder (#${auction.highest_bidder}) reached their ${auction.ec_type} limit (${cap}).` };
  }

  const deb = debitWallet(db, auction.highest_bidder, auction.highest_bid_currency, auction.highest_bid_amount);
  if (!deb.ok) {
    db.prepare("UPDATE ec_auctions SET status = 'cancelled', settled_at = ? WHERE id = ?").run(now, auctionId);
    return { ok: false as const, error: `Highest bidder (#${auction.highest_bidder}) no longer has enough balance.` };
  }

  // Grant extra credit holding + increment lifetime purchased count
  if (auction.ec_type === 'formative') {
    db.prepare(
      'UPDATE user_ec_holdings SET formative_held = formative_held + ?, formative_purchased = formative_purchased + ? WHERE account_number = ?'
    ).run(auction.quantity, auction.quantity, auction.highest_bidder);
  } else {
    db.prepare(
      'UPDATE user_ec_holdings SET summative_held = summative_held + ?, summative_purchased = summative_purchased + ? WHERE account_number = ?'
    ).run(auction.quantity, auction.quantity, auction.highest_bidder);
  }

  db.prepare("UPDATE ec_auctions SET status = 'settled', settled_at = ? WHERE id = ?").run(now, auctionId);

  // Record wallet deduction transaction
  const sym = CURRENCY_BY_CODE[auction.highest_bid_currency].symbol;
  db.prepare(`
    INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
    VALUES (?, ?, 'market', NULL, ?, ?, ?, ?)
  `).run(
    `pt-${crypto.randomBytes(6).toString('hex')}`,
    auction.highest_bidder,
    auction.highest_bid_currency,
    -auction.highest_bid_amount,
    `Won auction: ${auction.quantity} ${auction.ec_type} EC (${sym}${auction.highest_bid_amount})`,
    now
  );

  // Update market exchange rate when a Formative EC auction settles
  const perUnitBid = auction.highest_bid_amount / auction.quantity;
  if (auction.ec_type === 'formative') {
    const curRate = db
      .prepare('SELECT rate_per_formative FROM currency_rates WHERE currency_code = ?')
      .get(auction.highest_bid_currency) as { rate_per_formative: number };
    // Smoothly adjust exchange rate (70% new auction discovery, 30% prior rate)
    const nextRate = Math.max(1, round2(perUnitBid * 0.7 + curRate.rate_per_formative * 0.3));
    db.prepare('UPDATE currency_rates SET rate_per_formative = ?, updated_at = ? WHERE currency_code = ?').run(
      nextRate,
      now,
      auction.highest_bid_currency
    );
  }

  // Slight appreciation on winning auctions (capped reasonably)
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
  const nextFv = Math.round(curEc.base_formative_units * nextMult * 10000) / 10000;
  db.prepare(`
    INSERT INTO ec_price_history (id, ec_type, formative_value, event_label, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    `hist-${crypto.randomBytes(6).toString('hex')}`,
    auction.ec_type,
    nextFv,
    `Auction won by #${auction.highest_bidder} (${sym}${auction.highest_bid_amount})`,
    now
  );

  return {
    ok: true as const,
    status: 'settled' as const,
    winner: auction.highest_bidder,
    paidCurrency: auction.highest_bid_currency,
    paidAmount: auction.highest_bid_amount,
    ecType: auction.ec_type,
    quantity: auction.quantity,
  };
}
