import type { DatabaseSync } from 'node:sqlite';
import type { DbClient } from './dbAdapter';
import type { AppId, CurrencyCode } from './db';

export const NATIONAL_RESERVE_BANK_ID = 'bank-national-reserve';
export const NATIONAL_RESERVE_BANK_CODE = 'NRB';
export const NATIONAL_RESERVE_BANK_NAME = 'National Reserve Bank';

export const METAL_CURRENCIES = ['BRONZE', 'SILVER', 'GOLD'] as const;
export type MetalCurrency = (typeof METAL_CURRENCIES)[number];

export const MARKET_CURRENCIES = ['DELTA', 'ELM', 'OHM', 'PRV'] as const;
export type MarketCurrency = (typeof MARKET_CURRENCIES)[number];

export const GAME_CURRENCIES = ['DELTA', 'BRONZE', 'SILVER', 'GOLD', 'ELM', 'OHM', 'PRV'] as const;
export type GameCurrency = (typeof GAME_CURRENCIES)[number];

export interface AppCatalogLike {
  id: AppId;
  name: string;
  shortName: string;
  currencyCode: CurrencyCode;
  currencyName: string;
  currencySymbol: string;
}

export interface SimAssetSeed {
  symbol: string;
  asset_class: 'fiat' | 'metal' | 'digital';
  anchor_price: number;
  beta: number;
  alpha: number;
  lambda: number;
  gamma: number;
  max_tick_move: number;
  circulating_supply: number;
}

export const SIM_ASSET_SEEDS: readonly SimAssetSeed[] = [
  { symbol: 'DELTA', asset_class: 'fiat', anchor_price: 1.0, beta: 0, alpha: 0, lambda: 0, gamma: 0, max_tick_move: 0, circulating_supply: 1_000_000 },
  { symbol: 'GOLD', asset_class: 'metal', anchor_price: 100.0, beta: 0.30, alpha: 0.15, lambda: 0.10, gamma: 0.020, max_tick_move: 0.025, circulating_supply: 1_000 },
  { symbol: 'SILVER', asset_class: 'metal', anchor_price: 10.0, beta: 0.45, alpha: 0.20, lambda: 0.12, gamma: 0.030, max_tick_move: 0.035, circulating_supply: 10_000 },
  { symbol: 'BRONZE', asset_class: 'metal', anchor_price: 1.0, beta: 0.60, alpha: 0.25, lambda: 0.15, gamma: 0.040, max_tick_move: 0.045, circulating_supply: 50_000 },
  { symbol: 'ELM', asset_class: 'digital', anchor_price: 1.0, beta: 1.35, alpha: 0.45, lambda: 0.40, gamma: 0.065, max_tick_move: 0.080, circulating_supply: 210_000 },
  { symbol: 'OHM', asset_class: 'digital', anchor_price: 5.0, beta: 1.55, alpha: 0.55, lambda: 0.35, gamma: 0.075, max_tick_move: 0.100, circulating_supply: 21_000 },
  { symbol: 'PRV', asset_class: 'digital', anchor_price: 25.0, beta: 1.85, alpha: 0.65, lambda: 0.30, gamma: 0.090, max_tick_move: 0.120, circulating_supply: 2_000 },
] as const;

export function nationalBankShortCode(currencyCode: string): string {
  const clean = currencyCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5);
  return `NB${clean}`;
}

export function buildBankingAndSimDDL(dialect: 'sqlite' | 'postgres'): string {
  const num = dialect === 'postgres' ? 'DOUBLE PRECISION' : 'REAL';
  const blob = dialect === 'postgres' ? 'BYTEA' : 'BLOB';

  return `
    CREATE TABLE IF NOT EXISTS banks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_code TEXT NOT NULL UNIQUE,
      app_id TEXT,
      native_currency TEXT,
      is_national INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'MERGED', 'SUSPENDED')),
      reserve_multiplier ${num} NOT NULL DEFAULT 5.0 CHECK (reserve_multiplier >= 1.0 AND reserve_multiplier <= 5.0),
      allow_cross_bank_bill_deposits INTEGER NOT NULL DEFAULT 0,
      merged_into_bank_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_enabled_currencies (
      bank_id TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      currency_code TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (bank_id, currency_code)
    );

    CREATE TABLE IF NOT EXISTS bank_staff (
      bank_id TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      active INTEGER NOT NULL DEFAULT 1,
      assigned_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (bank_id, account_number)
    );

    CREATE TABLE IF NOT EXISTS bank_vault_reserves (
      bank_id TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      metal TEXT NOT NULL CHECK (metal IN ('BRONZE', 'SILVER', 'GOLD')),
      verified_coin_count INTEGER NOT NULL DEFAULT 0 CHECK (verified_coin_count >= 0),
      updated_at TEXT NOT NULL,
      PRIMARY KEY (bank_id, metal)
    );

    CREATE TABLE IF NOT EXISTS bank_templates (
      id TEXT PRIMARY KEY,
      bank_id TEXT,
      metal TEXT NOT NULL CHECK (metal IN ('BRONZE', 'SILVER', 'GOLD')),
      file_type TEXT NOT NULL CHECK (file_type IN ('PDF', 'PNG', 'JPG')),
      file_data_b64 TEXT NOT NULL,
      layout_config_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_accounts (
      id TEXT PRIMARY KEY,
      bank_id TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      currency_code TEXT NOT NULL,
      balance ${num} NOT NULL DEFAULT 0,
      pending_balance ${num} NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'FROZEN', 'CLOSED')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (bank_id, account_number, currency_code)
    );

    CREATE TABLE IF NOT EXISTS mint_batches (
      id TEXT PRIMARY KEY,
      bank_id TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      metal TEXT NOT NULL CHECK (metal IN ('BRONZE', 'SILVER', 'GOLD')),
      denomination INTEGER NOT NULL DEFAULT 1 CHECK (denomination >= 1),
      sheet_count INTEGER NOT NULL CHECK (sheet_count >= 1),
      bill_count INTEGER NOT NULL CHECK (bill_count >= 1),
      total_value INTEGER NOT NULL CHECK (total_value >= 1),
      minted_by TEXT NOT NULL,
      pdf_data ${blob} NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      issuing_bank_id TEXT NOT NULL REFERENCES banks(id),
      current_bank_id TEXT NOT NULL REFERENCES banks(id),
      mint_batch_id TEXT NOT NULL REFERENCES mint_batches(id) ON DELETE CASCADE,
      metal TEXT NOT NULL CHECK (metal IN ('BRONZE', 'SILVER', 'GOLD')),
      denomination INTEGER NOT NULL DEFAULT 1 CHECK (denomination >= 1),
      qr_serial TEXT NOT NULL UNIQUE,
      public_serial TEXT NOT NULL UNIQUE,
      hmac_signature TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('MINTED_UNISSUED', 'IN_CIRCULATION', 'PENDING_DEPOSIT', 'HELD_BY_BANK', 'SPENT', 'VOID')),
      active_cycle_id TEXT,
      spent_note TEXT,
      last_status_changed_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deposit_cycles (
      id TEXT PRIMARY KEY,
      bank_id TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('OPEN', 'PENDING_VERIFICATION', 'VERIFIED_CLOSED', 'DISCREPANCY', 'CANCELLED')),
      opened_by TEXT NOT NULL,
      verified_by TEXT,
      expected_coins_json TEXT NOT NULL,
      verified_coins_json TEXT,
      expected_bills_json TEXT NOT NULL,
      verified_bills_json TEXT,
      expected_bill_value_json TEXT NOT NULL,
      discrepancy_notes TEXT,
      opened_at TEXT NOT NULL,
      submitted_at TEXT,
      closed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS deposit_cycle_items (
      id TEXT PRIMARY KEY,
      cycle_id TEXT NOT NULL REFERENCES deposit_cycles(id) ON DELETE CASCADE,
      bank_account_id TEXT NOT NULL REFERENCES bank_accounts(id) ON DELETE CASCADE,
      account_number TEXT NOT NULL,
      item_type TEXT NOT NULL CHECK (item_type IN ('COIN', 'BILL')),
      metal TEXT NOT NULL CHECK (metal IN ('BRONZE', 'SILVER', 'GOLD')),
      quantity INTEGER NOT NULL CHECK (quantity >= 1),
      denomination INTEGER NOT NULL DEFAULT 1,
      bill_id TEXT,
      scanned_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_ledger_entries (
      id TEXT PRIMARY KEY,
      bank_id TEXT NOT NULL,
      bank_account_id TEXT,
      account_number TEXT,
      currency_code TEXT NOT NULL,
      entry_type TEXT NOT NULL,
      amount_delta ${num} NOT NULL,
      balance_after ${num},
      reference_type TEXT NOT NULL,
      reference_id TEXT NOT NULL,
      actor_account_number TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_apr_configs (
      bank_id TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      currency_code TEXT NOT NULL,
      apr_percent ${num} NOT NULL DEFAULT 0,
      compounding_frequency TEXT NOT NULL DEFAULT 'MANUAL' CHECK (compounding_frequency IN ('DAILY', 'WEEKLY', 'MANUAL')),
      enabled INTEGER NOT NULL DEFAULT 0,
      updated_by TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (bank_id, currency_code)
    );

    CREATE TABLE IF NOT EXISTS bank_apr_runs (
      id TEXT PRIMARY KEY,
      bank_id TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      currency_code TEXT NOT NULL,
      period_key TEXT NOT NULL,
      apr_percent_applied ${num} NOT NULL,
      total_interest_credited ${num} NOT NULL,
      accounts_credited_count INTEGER NOT NULL,
      trigger_type TEXT NOT NULL,
      executed_by TEXT NOT NULL,
      executed_at TEXT NOT NULL,
      UNIQUE (bank_id, currency_code, period_key)
    );

    CREATE TABLE IF NOT EXISTS bank_loans (
      id TEXT PRIMARY KEY,
      bank_id TEXT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
      borrower_account TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      bank_account_id TEXT NOT NULL REFERENCES bank_accounts(id) ON DELETE CASCADE,
      currency_code TEXT NOT NULL,
      principal ${num} NOT NULL,
      apr_percent ${num} NOT NULL,
      interest_model TEXT NOT NULL DEFAULT 'SIMPLE' CHECK (interest_model IN ('SIMPLE', 'COMPOUND_DAILY', 'COMPOUND_WEEKLY')),
      term_days INTEGER NOT NULL,
      accrued_interest ${num} NOT NULL DEFAULT 0,
      remaining_balance ${num} NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAID', 'DEFAULTED')),
      originated_by TEXT NOT NULL,
      due_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_loan_payments (
      id TEXT PRIMARY KEY,
      loan_id TEXT NOT NULL REFERENCES bank_loans(id) ON DELETE CASCADE,
      amount ${num} NOT NULL,
      principal_portion ${num} NOT NULL,
      interest_portion ${num} NOT NULL,
      method TEXT NOT NULL,
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_mergers (
      id TEXT PRIMARY KEY,
      new_bank_id TEXT NOT NULL,
      source_bank_ids_json TEXT NOT NULL,
      executed_by TEXT NOT NULL,
      summary_snapshot_json TEXT NOT NULL,
      executed_at TEXT NOT NULL
    );

    -- Market Simulator Tables
    CREATE TABLE IF NOT EXISTS sim_config (
      id TEXT PRIMARY KEY,
      day_number INTEGER NOT NULL DEFAULT 1,
      tick_index INTEGER NOT NULL DEFAULT 0,
      paused INTEGER NOT NULL DEFAULT 0,
      traffic_cycle_minutes INTEGER NOT NULL DEFAULT 360,
      sentiment_s ${num} NOT NULL DEFAULT 0,
      sentiment_eps ${num} NOT NULL DEFAULT 0,
      sentiment_phi1 ${num} NOT NULL DEFAULT 0.4,
      sentiment_phi2 ${num} NOT NULL DEFAULT 1.1,
      traffic_t ${num} NOT NULL DEFAULT 0.5,
      traffic_noise ${num} NOT NULL DEFAULT 0,
      traffic_phase ${num} NOT NULL DEFAULT 0.5,
      elm_merchant_burn_enabled INTEGER NOT NULL DEFAULT 0,
      last_tick_at TEXT NOT NULL,
      last_settlement_day INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sim_assets (
      symbol TEXT PRIMARY KEY,
      asset_class TEXT NOT NULL CHECK (asset_class IN ('fiat', 'metal', 'digital')),
      anchor_price ${num} NOT NULL,
      current_price ${num} NOT NULL,
      prev_price ${num} NOT NULL,
      beta ${num} NOT NULL,
      alpha ${num} NOT NULL,
      lambda ${num} NOT NULL,
      gamma ${num} NOT NULL,
      max_tick_move ${num} NOT NULL,
      circulating_supply ${num} NOT NULL,
      staked_supply ${num} NOT NULL DEFAULT 0,
      last_24h_volume ${num} NOT NULL DEFAULT 0,
      last_student_buy ${num} NOT NULL DEFAULT 0,
      last_student_sell ${num} NOT NULL DEFAULT 0,
      supply_change_ratio ${num} NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sim_price_candles (
      id TEXT PRIMARY KEY,
      symbol TEXT NOT NULL,
      tick_index INTEGER NOT NULL,
      day_number INTEGER NOT NULL,
      open_price ${num} NOT NULL,
      high_price ${num} NOT NULL,
      low_price ${num} NOT NULL,
      close_price ${num} NOT NULL,
      sim_volume ${num} NOT NULL DEFAULT 0,
      student_volume ${num} NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sim_treasuries (
      account_key TEXT PRIMARY KEY,
      symbol TEXT NOT NULL,
      balance ${num} NOT NULL DEFAULT 0,
      cumulative_minted ${num} NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sim_user_balances (
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      symbol TEXT NOT NULL,
      balance ${num} NOT NULL DEFAULT 0,
      staked_balance ${num} NOT NULL DEFAULT 0,
      escrowed_balance ${num} NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (account_number, symbol)
    );

    CREATE TABLE IF NOT EXISTS sim_trades (
      id TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      symbol TEXT NOT NULL,
      side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
      quantity ${num} NOT NULL,
      unit_price_delta ${num} NOT NULL,
      gross_delta ${num} NOT NULL,
      entry_tax_delta ${num} NOT NULL DEFAULT 0,
      protocol_fee_amount ${num} NOT NULL DEFAULT 0,
      protocol_fee_symbol TEXT NOT NULL,
      is_private INTEGER NOT NULL DEFAULT 0,
      event_type TEXT NOT NULL DEFAULT 'TRADE',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sim_prv_queue (
      id TEXT PRIMARY KEY,
      sender_account TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      recipient_account TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      amount ${num} NOT NULL,
      mode TEXT NOT NULL CHECK (mode IN ('market', 'custom')),
      max_fee_pct ${num} NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('QUEUED', 'SETTLED', 'CANCELLED', 'EXPIRED')),
      fee_paid ${num} NOT NULL DEFAULT 0,
      est_min_minutes INTEGER NOT NULL DEFAULT 0,
      est_max_minutes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      settled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sim_elm_snapshots (
      id TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      balance ${num} NOT NULL,
      tick_index INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sim_ohm_unlocks (
      id TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      amount ${num} NOT NULL,
      requested_at TEXT NOT NULL,
      unlocks_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('PENDING', 'RELEASED'))
    );

    CREATE TABLE IF NOT EXISTS sim_daily_settlements (
      day_number INTEGER PRIMARY KEY,
      elm_minted ${num} NOT NULL,
      ohm_distributed ${num} NOT NULL,
      ohm_rate_applied ${num} NOT NULL,
      governor_active INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sim_open_orders (
      id TEXT PRIMARY KEY,
      numeric_order_id INTEGER NOT NULL,
      symbol TEXT NOT NULL,
      owner_account TEXT NOT NULL,
      side TEXT NOT NULL CHECK (side IN ('BUY', 'SELL')),
      price ${num} NOT NULL,
      quantity ${num} NOT NULL,
      filled_quantity ${num} NOT NULL DEFAULT 0,
      remaining ${num} NOT NULL,
      reserved_delta ${num} NOT NULL DEFAULT 0,
      reserved_asset ${num} NOT NULL DEFAULT 0,
      leverage ${num} NOT NULL DEFAULT 1,
      position_side TEXT,
      take_profit_price ${num},
      stop_loss_price ${num},
      status TEXT NOT NULL CHECK (status IN ('OPEN', 'PARTIALLY_FILLED', 'FILLED', 'CANCELLED')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sim_margin_positions (
      id TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      symbol TEXT NOT NULL,
      position_side TEXT NOT NULL CHECK (position_side IN ('LONG', 'SHORT')),
      leverage ${num} NOT NULL,
      quantity ${num} NOT NULL,
      entry_price ${num} NOT NULL,
      initial_margin_delta ${num} NOT NULL,
      liquidation_price ${num} NOT NULL,
      take_profit_price ${num},
      stop_loss_price ${num},
      status TEXT NOT NULL CHECK (status IN ('OPEN', 'CLOSED', 'LIQUIDATED')),
      close_price ${num},
      close_reason TEXT,
      realized_pnl_delta ${num},
      created_at TEXT NOT NULL,
      closed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_bills_current_bank_metal ON bills (current_bank_id, metal, status);
    CREATE INDEX IF NOT EXISTS idx_bills_public_serial ON bills (public_serial);
    CREATE INDEX IF NOT EXISTS idx_bills_qr_serial ON bills (qr_serial);
    CREATE INDEX IF NOT EXISTS idx_bank_accounts_user ON bank_accounts (account_number);
    CREATE INDEX IF NOT EXISTS idx_sim_candles_sym_tick ON sim_price_candles (symbol, tick_index);
    CREATE INDEX IF NOT EXISTS idx_sim_open_orders_sym_status ON sim_open_orders (symbol, status);
    CREATE INDEX IF NOT EXISTS idx_sim_margin_pos_acct_status ON sim_margin_positions (account_number, status);
  `;
}

export function seedBankingAndSimSync(
  db: DatabaseSync,
  _appCatalog: ReadonlyArray<AppCatalogLike>,
  _allAppCurrencyCodes: readonly string[]
): void {
  const now = new Date().toISOString();

  // Single bank: National Reserve Bank (NRB)
  db.prepare(`
    INSERT INTO banks (id, name, short_code, app_id, native_currency, is_national, status, reserve_multiplier, allow_cross_bank_bill_deposits, created_at, updated_at)
    VALUES (?, ?, ?, NULL, 'DELTA', 1, 'ACTIVE', 5.0, 1, ?, ?)
    ON CONFLICT (id) DO NOTHING
  `).run(NATIONAL_RESERVE_BANK_ID, NATIONAL_RESERVE_BANK_NAME, NATIONAL_RESERVE_BANK_CODE, now, now);

  const insertCurrency = db.prepare(`
    INSERT INTO bank_enabled_currencies (bank_id, currency_code, enabled)
    VALUES (?, ?, 1)
    ON CONFLICT (bank_id, currency_code) DO NOTHING
  `);
  for (const gc of GAME_CURRENCIES) {
    insertCurrency.run(NATIONAL_RESERVE_BANK_ID, gc);
  }
  const insertVault = db.prepare(`
    INSERT INTO bank_vault_reserves (bank_id, metal, verified_coin_count, updated_at)
    VALUES (?, ?, 0, ?)
    ON CONFLICT (bank_id, metal) DO NOTHING
  `);
  for (const m of METAL_CURRENCIES) {
    insertVault.run(NATIONAL_RESERVE_BANK_ID, m, now);
  }

  // Migrate any legacy multi-bank rows cleanly into National Reserve Bank
  const legacyBanks = db
    .prepare("SELECT id FROM banks WHERE id <> ? AND status = 'ACTIVE'")
    .all(NATIONAL_RESERVE_BANK_ID) as Array<{ id: string }>;
  for (const lb of legacyBanks) {
    db.prepare('UPDATE bills SET current_bank_id = ? WHERE current_bank_id = ?').run(NATIONAL_RESERVE_BANK_ID, lb.id);
    db.prepare('UPDATE users SET primary_bank_id = ? WHERE primary_bank_id = ?').run(NATIONAL_RESERVE_BANK_ID, lb.id);
    db.prepare("UPDATE banks SET status = 'MERGED', merged_into_bank_id = ?, updated_at = ? WHERE id = ?").run(
      NATIONAL_RESERVE_BANK_ID,
      now,
      lb.id
    );
  }
  db.prepare('UPDATE users SET primary_bank_id = ? WHERE primary_bank_id IS NULL').run(NATIONAL_RESERVE_BANK_ID);

  db.prepare(`
    INSERT INTO sim_config (id, day_number, tick_index, paused, traffic_cycle_minutes, sentiment_s, sentiment_eps, sentiment_phi1, sentiment_phi2, traffic_t, traffic_noise, traffic_phase, elm_merchant_burn_enabled, last_tick_at, last_settlement_day)
    VALUES ('main', 1, 0, 0, 360, 0, 0, 0.4, 1.1, 0.5, 0, 0.5, 0, ?, 0)
    ON CONFLICT (id) DO NOTHING
  `).run(now);

  const insertAsset = db.prepare(`
    INSERT INTO sim_assets (symbol, asset_class, anchor_price, current_price, prev_price, beta, alpha, lambda, gamma, max_tick_move, circulating_supply, staked_supply, last_24h_volume, last_student_buy, last_student_sell, supply_change_ratio, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, 0, 0, ?)
    ON CONFLICT (symbol) DO NOTHING
  `);
  const insertCandle = db.prepare(`
    INSERT INTO sim_price_candles (id, symbol, tick_index, day_number, open_price, high_price, low_price, close_price, sim_volume, student_volume, created_at)
    VALUES (?, ?, 0, 1, ?, ?, ?, ?, ?, 0, ?)
    ON CONFLICT (id) DO NOTHING
  `);
  for (const a of SIM_ASSET_SEEDS) {
    insertAsset.run(
      a.symbol,
      a.asset_class,
      a.anchor_price,
      a.anchor_price,
      a.anchor_price,
      a.beta,
      a.alpha,
      a.lambda,
      a.gamma,
      a.max_tick_move,
      a.circulating_supply,
      a.circulating_supply * 0.55,
      now
    );
    if (a.symbol !== 'DELTA') {
      insertCandle.run(
        `candle-init-${a.symbol}`,
        a.symbol,
        a.anchor_price,
        a.anchor_price,
        a.anchor_price,
        a.anchor_price,
        (a.circulating_supply * 0.55) / 96,
        now
      );
    }
  }

  const insertTreasury = db.prepare(`
    INSERT INTO sim_treasuries (account_key, symbol, balance, cumulative_minted, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (account_key) DO NOTHING
  `);
  insertTreasury.run('SYSTEM_DELTA_TAX_TREASURY', 'DELTA', 0, 0, now);
  insertTreasury.run('PRV_MARKET_MAKER_TREASURY', 'PRV', 2000, 0, now);
  insertTreasury.run('ELM_MAIN_WALLET', 'ELM', 210_000, 0, now);
  insertTreasury.run('OHM_MAIN_WALLET', 'OHM', 21_000, 0, now);
}

export async function seedBankingAndSimAsync(
  db: DbClient,
  _appCatalog: ReadonlyArray<AppCatalogLike>,
  _allAppCurrencyCodes: readonly string[]
): Promise<void> {
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO banks (id, name, short_code, app_id, native_currency, is_national, status, reserve_multiplier, allow_cross_bank_bill_deposits, created_at, updated_at)
     VALUES (?, ?, ?, NULL, 'DELTA', 1, 'ACTIVE', 5.0, 1, ?, ?)
     ON CONFLICT (id) DO NOTHING`,
    NATIONAL_RESERVE_BANK_ID,
    NATIONAL_RESERVE_BANK_NAME,
    NATIONAL_RESERVE_BANK_CODE,
    now,
    now
  );

  for (const gc of GAME_CURRENCIES) {
    await db.run(
      `INSERT INTO bank_enabled_currencies (bank_id, currency_code, enabled) VALUES (?, ?, 1) ON CONFLICT (bank_id, currency_code) DO NOTHING`,
      NATIONAL_RESERVE_BANK_ID,
      gc
    );
  }
  for (const m of METAL_CURRENCIES) {
    await db.run(
      `INSERT INTO bank_vault_reserves (bank_id, metal, verified_coin_count, updated_at) VALUES (?, ?, 0, ?) ON CONFLICT (bank_id, metal) DO NOTHING`,
      NATIONAL_RESERVE_BANK_ID,
      m,
      now
    );
  }

  const legacyBanks = await db.all<{ id: string }>(
    "SELECT id FROM banks WHERE id <> ? AND status = 'ACTIVE'",
    NATIONAL_RESERVE_BANK_ID
  );
  for (const lb of legacyBanks) {
    await db.run('UPDATE bills SET current_bank_id = ? WHERE current_bank_id = ?', NATIONAL_RESERVE_BANK_ID, lb.id);
    await db.run('UPDATE users SET primary_bank_id = ? WHERE primary_bank_id = ?', NATIONAL_RESERVE_BANK_ID, lb.id);
    await db.run(
      "UPDATE banks SET status = 'MERGED', merged_into_bank_id = ?, updated_at = ? WHERE id = ?",
      NATIONAL_RESERVE_BANK_ID,
      now,
      lb.id
    );
  }
  await db.run('UPDATE users SET primary_bank_id = ? WHERE primary_bank_id IS NULL', NATIONAL_RESERVE_BANK_ID);

  await db.run(
    `INSERT INTO sim_config (id, day_number, tick_index, paused, traffic_cycle_minutes, sentiment_s, sentiment_eps, sentiment_phi1, sentiment_phi2, traffic_t, traffic_noise, traffic_phase, elm_merchant_burn_enabled, last_tick_at, last_settlement_day)
     VALUES ('main', 1, 0, 0, 360, 0, 0, 0.4, 1.1, 0.5, 0, 0.5, 0, ?, 0)
     ON CONFLICT (id) DO NOTHING`,
    now
  );

  for (const a of SIM_ASSET_SEEDS) {
    await db.run(
      `INSERT INTO sim_assets (symbol, asset_class, anchor_price, current_price, prev_price, beta, alpha, lambda, gamma, max_tick_move, circulating_supply, staked_supply, last_24h_volume, last_student_buy, last_student_sell, supply_change_ratio, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, 0, 0, ?)
       ON CONFLICT (symbol) DO NOTHING`,
      a.symbol,
      a.asset_class,
      a.anchor_price,
      a.anchor_price,
      a.anchor_price,
      a.beta,
      a.alpha,
      a.lambda,
      a.gamma,
      a.max_tick_move,
      a.circulating_supply,
      a.circulating_supply * 0.55,
      now
    );
    if (a.symbol !== 'DELTA') {
      await db.run(
        `INSERT INTO sim_price_candles (id, symbol, tick_index, day_number, open_price, high_price, low_price, close_price, sim_volume, student_volume, created_at)
         VALUES (?, ?, 0, 1, ?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT (id) DO NOTHING`,
        `candle-init-${a.symbol}`,
        a.symbol,
        a.anchor_price,
        a.anchor_price,
        a.anchor_price,
        a.anchor_price,
        (a.circulating_supply * 0.55) / 96,
        now
      );
    }
  }

  const treasuries: Array<[string, string, number]> = [
    ['SYSTEM_DELTA_TAX_TREASURY', 'DELTA', 0],
    ['PRV_MARKET_MAKER_TREASURY', 'PRV', 2000],
    ['ELM_MAIN_WALLET', 'ELM', 210_000],
    ['OHM_MAIN_WALLET', 'OHM', 21_000],
  ];
  for (const [key, sym, bal] of treasuries) {
    await db.run(
      `INSERT INTO sim_treasuries (account_key, symbol, balance, cumulative_minted, updated_at)
       VALUES (?, ?, ?, 0, ?)
       ON CONFLICT (account_key) DO NOTHING`,
      key,
      sym,
      bal,
      now
    );
  }
}
