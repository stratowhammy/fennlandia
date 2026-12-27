import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { asDbClient, createPostgresClient, wrapSqliteDb, type DbClient } from './dbAdapter';
import {
  buildBankingAndSimDDL,
  seedBankingAndSimAsync,
  seedBankingAndSimSync,
} from './bankingSchema';
import {
  buildWorldMapDDL,
  seedWorldMapAsync,
  seedWorldMapSync,
} from './worldMapSchema';
import {
  buildGovernanceDDL,
  seedGovernanceAsync,
  seedGovernanceSync,
} from './governanceSchema';

const requireNode = createRequire(import.meta.url);
const { DatabaseSync: DatabaseSyncCtor } = requireNode('node:sqlite') as typeof import('node:sqlite');

export type UserRole = 'admin' | 'teacher' | 'student' | 'mayor';
export type AppId =
  | 'financial-algebra'
  | 'algebra2-practice'
  | 'game-24'
  | 'set-game'
  | 'crossroads-simulator'
  | 'calculus1-course';
export type CurrencyCode = 'phi' | 'alpha' | 'delta' | 'zeta' | 'omega' | 'sigma';

export const ALL_APP_IDS: readonly AppId[] = [
  'financial-algebra',
  'algebra2-practice',
  'game-24',
  'set-game',
  'crossroads-simulator',
  'calculus1-course',
] as const;

export const ALL_CURRENCY_CODES: readonly CurrencyCode[] = [
  'phi',
  'alpha',
  'delta',
  'zeta',
  'omega',
  'sigma',
] as const;

export interface AppCurrencyMeta {
  code: CurrencyCode;
  appId: AppId;
  name: string;
  symbol: string;
  initialRatePerFormative: number;
}

export const APP_CURRENCIES: readonly AppCurrencyMeta[] = [
  { code: 'phi', appId: 'financial-algebra', name: 'Delta', symbol: 'Δ', initialRatePerFormative: 50 },
  { code: 'alpha', appId: 'algebra2-practice', name: 'Delta', symbol: 'Δ', initialRatePerFormative: 50 },
  { code: 'delta', appId: 'game-24', name: 'Delta', symbol: 'Δ', initialRatePerFormative: 50 },
  { code: 'zeta', appId: 'set-game', name: 'Delta', symbol: 'Δ', initialRatePerFormative: 50 },
  { code: 'omega', appId: 'crossroads-simulator', name: 'Delta', symbol: 'Δ', initialRatePerFormative: 50 },
  { code: 'sigma', appId: 'calculus1-course', name: 'Delta', symbol: 'Δ', initialRatePerFormative: 50 },
] as const;

export const CURRENCY_BY_APP: Record<AppId, AppCurrencyMeta> = {
  'financial-algebra': APP_CURRENCIES[2],
  'algebra2-practice': APP_CURRENCIES[2],
  'game-24': APP_CURRENCIES[2],
  'set-game': APP_CURRENCIES[2],
  'crossroads-simulator': APP_CURRENCIES[2],
  'calculus1-course': APP_CURRENCIES[2],
};

export const CURRENCY_BY_CODE: Record<CurrencyCode, AppCurrencyMeta> = {
  phi: APP_CURRENCIES[0],
  alpha: APP_CURRENCIES[1],
  delta: APP_CURRENCIES[2],
  zeta: APP_CURRENCIES[3],
  omega: APP_CURRENCIES[4],
  sigma: APP_CURRENCIES[5],
};

export const APP_CATALOG: ReadonlyArray<{
  id: AppId;
  name: string;
  shortName: string;
  description: string;
  badge: string;
  currencyCode: CurrencyCode;
  currencyName: string;
  currencySymbol: string;
}> = [
  {
    id: 'financial-algebra',
    name: 'Financial Algebra Simulator',
    shortName: 'Financial Algebra',
    description: 'Six-tier career-to-business-owner simulator with paper proofs, 2026 taxes, loans, and quadratic profit modeling.',
    badge: '6 Tiers • 18 Skills',
    currencyCode: 'delta',
    currencyName: 'Delta',
    currencySymbol: 'Δ',
  },
  {
    id: 'algebra2-practice',
    name: 'Algebra 2 Practice',
    shortName: 'Algebra 2 Practice',
    description: '4-module Algebra 2 suite with manipulatives, scaffolded diagnostics, quizzes, practice tests, and trophy certificates.',
    badge: '4 Modules',
    currencyCode: 'delta',
    currencyName: 'Delta',
    currencySymbol: 'Δ',
  },
  {
    id: 'game-24',
    name: '24 Game',
    shortName: '24 Game',
    description: 'Fast-paced math game: use all 4 cards once with +, −, ×, and ÷ to make 24.',
    badge: 'Easy • Med • Hard',
    currencyCode: 'delta',
    currencyName: 'Delta',
    currencySymbol: 'Δ',
  },
  {
    id: 'set-game',
    name: 'Set Card Game',
    shortName: 'Set',
    description: 'Spot sets of 3 cards where every trait is all the same or all different. Play timed solo boards or live multiplayer rooms.',
    badge: 'Solo & Live Rooms',
    currencyCode: 'delta',
    currencyName: 'Delta',
    currencySymbol: 'Δ',
  },
  {
    id: 'crossroads-simulator',
    name: 'Crossroads Financial Simulator',
    shortName: 'Crossroads',
    description: 'Live through a 12-chapter financial journey from age 18 to 30+ aligned with the NGPF Semester Course. Manage paychecks, taxes, banking, credit, insurance, and investing through hands-on decisions.',
    badge: 'Semester Sim',
    currencyCode: 'delta',
    currencyName: 'Delta',
    currencySymbol: 'Δ',
  },
  {
    id: 'calculus1-course',
    name: 'Calculus 1 Video Course',
    shortName: 'Calculus 1',
    description: 'Follow the full Calculus 1 video chapter by chapter with clear concept guides, worked examples, and interactive practice problems.',
    badge: '82 Chapters',
    currencyCode: 'delta',
    currencyName: 'Delta',
    currencySymbol: 'Δ',
  },
];

export interface DefaultPointRule {
  rule_key: string;
  app_id: AppId;
  label: string;
  description: string;
  points: number;
}

export const DEFAULT_POINT_RULES: readonly DefaultPointRule[] = [
  { rule_key: 'fa_practice_stage1', app_id: 'financial-algebra', label: 'Guided Practice Cleared (P1/P2)', description: 'Exact match on a guided faded problem', points: 15 },
  { rule_key: 'fa_practice_stage2', app_id: 'financial-algebra', label: 'Independent Paper Proof Cleared (P3)', description: 'Exact match on a Stage 2 proof + checkpoint', points: 30 },
  { rule_key: 'fa_live_event', app_id: 'financial-algebra', label: 'Live Simulation Decision Won', description: 'Passing a real-world cash/tax/loan decision', points: 40 },
  { rule_key: 'fa_artifact_confirm', app_id: 'financial-algebra', label: 'Checkpoint Artifact Completed', description: 'Exporting and confirming a tier presentation dossier', points: 100 },
  { rule_key: 'a2_solve', app_id: 'algebra2-practice', label: 'Algebra 2 Problem Solved', description: 'Correct answer on any Algebra 2 skill track', points: 10 },
  { rule_key: 'a2_streak5', app_id: 'algebra2-practice', label: '5-in-a-Row Streak Bonus', description: 'Solving 5 Algebra 2 problems accurately in a row', points: 25 },
  { rule_key: 'g24_easy', app_id: 'game-24', label: '24 Game Solved (Easy)', description: 'Valid expression using all 4 cards once', points: 5 },
  { rule_key: 'g24_medium', app_id: 'game-24', label: '24 Game Solved (Medium)', description: 'Valid expression using all 4 cards once', points: 10 },
  { rule_key: 'g24_hard', app_id: 'game-24', label: '24 Game Solved (Hard)', description: 'Valid expression using all 4 cards once', points: 20 },
  { rule_key: 'set_solo_win', app_id: 'set-game', label: 'Set Solo Competitive Base', description: 'Base bonus per valid set found in Competitive mode (plus time left)', points: 10 },
  { rule_key: 'set_multi_set', app_id: 'set-game', label: 'Set Multiplayer Claim', description: 'Zeta earned per valid set claimed in a live room', points: 15 },
  { rule_key: 'set_multi_trophy', app_id: 'set-game', label: 'Set Multiplayer Room Winner', description: 'Bonus Zeta awarded with a room trophy', points: 50 },
  { rule_key: 'crossroads_chapter_complete', app_id: 'crossroads-simulator', label: 'Crossroads Chapter Completed', description: 'Finishing any chapter in the 12-chapter journey', points: 15 },
  { rule_key: 'crossroads_overdraft_avoided', app_id: 'crossroads-simulator', label: 'Overdraft Trap Avoided', description: 'Chose overdraft opt-out & balance alerts in Chapter 3', points: 10 },
  { rule_key: 'crossroads_credit_anchor_broken', app_id: 'crossroads-simulator', label: 'Minimum-Payment Anchor Broken', description: 'Escaped the credit card minimum payment trap in Chapter 5', points: 15 },
  { rule_key: 'crossroads_tax_myth_busted', app_id: 'crossroads-simulator', label: 'Tax Raise Myth Busted', description: 'Proved marginal tax brackets never shrink a raise in Chapter 8', points: 20 },
  { rule_key: 'crossroads_eob_error_caught', app_id: 'crossroads-simulator', label: 'Medical Billing Error Caught', description: 'Spotted the duplicate charge on the EOB in Chapter 9', points: 20 },
  { rule_key: 'crossroads_match_and_calm', app_id: 'crossroads-simulator', label: 'Match Captured & Stayed Invested', description: 'Picked low-fee index funds and held steady during the crash', points: 25 },
  { rule_key: 'crossroads_scam_shield', app_id: 'crossroads-simulator', label: 'Scam Shield Earned', description: 'Correctly sorted all four messages and froze credit in Chapter 12', points: 20 },
  { rule_key: 'crossroads_semester_capstone', app_id: 'crossroads-simulator', label: 'Semester Capstone Completed', description: 'Completed all 12 Crossroads chapters and resilience audit', points: 50 },
  { rule_key: 'calc1_chapter_watched', app_id: 'calculus1-course', label: 'Finish a Calculus 1 Video Chapter', description: 'Watch a course video chapter to completion.', points: 5 },
  { rule_key: 'calc1_problem_correct', app_id: 'calculus1-course', label: 'Solve a Calculus 1 Practice Problem', description: 'Answer a Calculus 1 practice problem correctly on your own.', points: 5 },
  { rule_key: 'calc1_chapter_mastered', app_id: 'calculus1-course', label: 'Master a Calculus 1 Chapter', description: 'Reach the mastery goal in any Calculus 1 chapter practice lab.', points: 20 },
  { rule_key: 'calc1_streak_5', app_id: 'calculus1-course', label: 'Calculus 1 Five-in-a-Row Streak', description: 'Solve 5 practice problems in a row without a mistake.', points: 15 },
  { rule_key: 'calc1_unit_completed', app_id: 'calculus1-course', label: 'Complete a Calculus 1 Unit', description: 'Master every chapter inside a full Calculus 1 unit.', points: 75 },
];

const PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export function isValidAccountNumber(value: string): boolean {
  return /^\d{4,12}$/.test(value.trim());
}

export function isValidAlphanumericPassword(value: string): boolean {
  return /^[A-Za-z0-9]{4,32}$/.test(value.trim());
}

export function generateAlphanumericPassword(length = 8): string {
  const safeLen = Math.max(4, Math.min(32, length));
  let out = '';
  for (let i = 0; i < safeLen; i++) {
    out += PASSWORD_CHARS[crypto.randomInt(0, PASSWORD_CHARS.length)];
  }
  return out;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function createDatabase(dbPath?: string): DatabaseSync {
  const resolved = dbPath ?? process.env.DB_PATH ?? path.join(process.cwd(), 'data', 'platform.sqlite');
  const isFile = resolved !== ':memory:';
  const existedBeforeOpen = isFile && fs.existsSync(resolved) && fs.statSync(resolved).size > 0;
  if (isFile) {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }
  const db = new DatabaseSyncCtor(resolved);
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA foreign_keys = ON;');
  if (isFile) {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  if (existedBeforeOpen) {
    const check = db.prepare('PRAGMA quick_check').get() as { quick_check?: string } | undefined;
    if (check?.quick_check !== 'ok') {
      throw new Error(`Database integrity check failed for ${resolved}: ${check?.quick_check ?? 'unknown'}`);
    }
  }
  initSchema(db);
  migrateSchema(db, existedBeforeOpen ? resolved : null);
  seedDefaults(db);
  return db;
}

/** Flush WAL changes back to the main SQLite file and close cleanly. */
export function closeDatabase(db: DatabaseSync): void {
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // In-memory or read-only databases may not support WAL checkpointing
  }
  db.close();
}

export function addMonthsIso(isoString: string, months: number): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setUTCMonth(fallback.getUTCMonth() + months);
    return fallback.toISOString();
  }
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString();
}

/**
 * Purges all uploaded paper work notes for classes whose expiration date has passed
 * (with expiration enabled) and marks those classes as archived.
 */
export async function purgeExpiredClassNotes(
  dbOrClient: DbClient | DatabaseSync,
  nowMs = Date.now()
): Promise<{ archivedClassIds: string[]; deletedSubmissions: number }> {
  const db = asDbClient(dbOrClient);
  const nowIso = new Date(nowMs).toISOString();
  const expired = await db.all<{ id: string }>(
    `SELECT id FROM classes
     WHERE notes_expiration_enabled = 1
       AND archived = 0
       AND notes_expires_at IS NOT NULL
       AND notes_expires_at <= ?`,
    nowIso
  );

  const archivedClassIds: string[] = [];
  let deletedSubmissions = 0;

  for (const cls of expired) {
    const del = await db.run(
      `DELETE FROM pdf_submissions
       WHERE account_number IN (SELECT account_number FROM users WHERE class_id = ?)`,
      cls.id
    );
    deletedSubmissions += del.changes;
    await db.run(
      'UPDATE classes SET archived = 1, archived_at = ? WHERE id = ?',
      nowIso,
      cls.id
    );
    archivedClassIds.push(cls.id);
  }

  return { archivedClassIds, deletedSubmissions };
}

export function resolveDatabasePath(dbPath?: string): string {
  return dbPath ?? process.env.DB_PATH ?? path.join(process.cwd(), 'data', 'platform.sqlite');
}

export async function createDatabaseClient(options: { dbPath?: string; databaseUrl?: string } = {}): Promise<DbClient> {
  const databaseUrl = (options.databaseUrl ?? process.env.DATABASE_URL ?? '').trim();
  if (databaseUrl) {
    const client = await createPostgresClient(databaseUrl);
    await initPostgresSchema(client);
    await migratePostgresSchema(client);
    await seedDefaultsAsync(client);
    return client;
  }
  const sqlite = createDatabase(options.dbPath);
  return wrapSqliteDb(sqlite);
}

function backupDatabaseBeforeMigration(db: DatabaseSync, dbPath: string): string | null {
  if (dbPath === ':memory:' || !fs.existsSync(dbPath)) return null;
  const dir = path.dirname(dbPath);
  const base = path.basename(dbPath, path.extname(dbPath));
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(dir, `${base}.backup-${stamp}.sqlite`);
  const escaped = backupPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}';`);
  try {
    const prefix = `${base}.backup-`;
    const backups = fs
      .readdirSync(dir)
      .filter((f) => f.startsWith(prefix) && f.endsWith('.sqlite'))
      .sort();
    while (backups.length > 10) {
      const oldest = backups.shift();
      if (oldest) fs.unlinkSync(path.join(dir, oldest));
    }
  } catch {
    // Non-fatal backup pruning error
  }
  return backupPath;
}

function runTableRebuild(db: DatabaseSync, sql: string): void {
  // SQLite ignores PRAGMA foreign_keys changes inside an active transaction.
  db.exec('PRAGMA foreign_keys = OFF;');
  try {
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(sql);
      db.exec('COMMIT;');
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // Ignore rollback errors if SQLite already rolled back
      }
      throw err;
    }
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      account_number TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student', 'mayor')),
      password_hash TEXT NOT NULL,
      initial_password TEXT,
      class_id TEXT,
      primary_bank_id TEXT,
      margin_enabled INTEGER NOT NULL DEFAULT 0,
      platform_points INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TEXT NOT NULL,
      password_changed_at TEXT,
      last_login_at TEXT,
      login_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      teacher_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      police_account_number TEXT,
      enabled_apps_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      notes_expires_at TEXT,
      notes_expiration_enabled INTEGER NOT NULL DEFAULT 1,
      archived INTEGER NOT NULL DEFAULT 0,
      archived_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_app_overrides (
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      app_id TEXT NOT NULL,
      enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
      PRIMARY KEY (account_number, app_id)
    );

    CREATE TABLE IF NOT EXISTS point_rules (
      rule_key TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      points INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS point_transactions (
      id TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      app_id TEXT NOT NULL,
      rule_key TEXT,
      currency_code TEXT NOT NULL DEFAULT 'phi',
      delta_points REAL NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_progress (
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      app_id TEXT NOT NULL,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (account_number, app_id)
    );

    CREATE TABLE IF NOT EXISTS store_items (
      id TEXT PRIMARY KEY,
      teacher_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      cost_points INTEGER NOT NULL CHECK (cost_points >= 1),
      stock INTEGER,
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      ec_type TEXT,
      auction_cycle_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS store_redemptions (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      item_title TEXT NOT NULL,
      cost_points INTEGER NOT NULL,
      currency_code TEXT NOT NULL DEFAULT 'phi',
      paid_amount REAL NOT NULL DEFAULT 0,
      student_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      teacher_account_number TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'fulfilled', 'cancelled')),
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    -- Multi-Currency Wallets & Exchange Rates
    CREATE TABLE IF NOT EXISTS user_wallets (
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      currency_code TEXT NOT NULL CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma')),
      balance REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (account_number, currency_code)
    );

    CREATE TABLE IF NOT EXISTS currency_rates (
      currency_code TEXT PRIMARY KEY CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma')),
      app_id TEXT NOT NULL,
      name TEXT NOT NULL,
      symbol TEXT NOT NULL,
      rate_per_formative REAL NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Extra Credit Market, Holdings, Auctions & Bids
    CREATE TABLE IF NOT EXISTS ec_market_state (
      ec_type TEXT PRIMARY KEY CHECK (ec_type IN ('formative', 'summative')),
      base_formative_units REAL NOT NULL,
      market_multiplier REAL NOT NULL DEFAULT 1.0,
      total_sold INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ec_price_history (
      id TEXT PRIMARY KEY,
      ec_type TEXT NOT NULL CHECK (ec_type IN ('formative', 'summative', 'brown_pound')),
      formative_value REAL NOT NULL,
      event_label TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_ec_holdings (
      account_number TEXT PRIMARY KEY REFERENCES users(account_number) ON DELETE CASCADE,
      formative_held INTEGER NOT NULL DEFAULT 0,
      summative_held INTEGER NOT NULL DEFAULT 0,
      formative_purchased INTEGER NOT NULL DEFAULT 0,
      summative_purchased INTEGER NOT NULL DEFAULT 0,
      formative_cap INTEGER NOT NULL DEFAULT 100,
      summative_cap INTEGER NOT NULL DEFAULT 20,
      trophies INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS ec_auctions (
      id TEXT PRIMARY KEY,
      teacher_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      ec_type TEXT NOT NULL CHECK (ec_type IN ('formative', 'summative', 'brown_pound')),
      quantity INTEGER NOT NULL DEFAULT 12,
      auction_currency TEXT,
      starting_price REAL,
      status TEXT NOT NULL CHECK (status IN ('open', 'settled', 'cancelled')),
      highest_bid_currency TEXT,
      highest_bid_amount REAL,
      highest_bid_formative_eq REAL,
      highest_bidder TEXT,
      next_auto_bid_at TEXT,
      closing_price_formative REAL,
      retail_price_formative REAL,
      store_item_id TEXT,
      created_at TEXT NOT NULL,
      ends_at TEXT,
      settled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS ec_bids (
      id TEXT PRIMARY KEY,
      auction_id TEXT NOT NULL REFERENCES ec_auctions(id) ON DELETE CASCADE,
      account_number TEXT NOT NULL,
      currency_code TEXT NOT NULL CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma')),
      amount REAL NOT NULL,
      formative_equivalent REAL NOT NULL,
      is_automated INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ec_auction_allotments (
      id TEXT PRIMARY KEY,
      auction_id TEXT NOT NULL REFERENCES ec_auctions(id) ON DELETE CASCADE,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      ec_type TEXT NOT NULL CHECK (ec_type IN ('formative', 'summative')),
      rank INTEGER NOT NULL CHECK (rank IN (1, 2, 3)),
      max_allotment INTEGER NOT NULL,
      purchased_count INTEGER NOT NULL DEFAULT 0,
      unit_price_formative REAL NOT NULL,
      default_currency TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('open', 'completed')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ec_store_cycle_purchases (
      auction_cycle_id TEXT NOT NULL,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      quantity_bought INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (auction_cycle_id, account_number)
    );

    -- Paper Work PDF Submissions & Direct Teacher Feedback Messages
    CREATE TABLE IF NOT EXISTS pdf_submissions (
      id TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      app_id TEXT NOT NULL,
      section_id TEXT NOT NULL,
      section_title TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      pdf_data BLOB NOT NULL,
      student_note TEXT NOT NULL DEFAULT '',
      ocr_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS submission_messages (
      id TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL REFERENCES pdf_submissions(id) ON DELETE CASCADE,
      sender_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      sender_role TEXT NOT NULL CHECK (sender_role IN ('student', 'teacher', 'admin')),
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  db.exec(buildBankingAndSimDDL('sqlite'));
  db.exec(buildWorldMapDDL('sqlite'));
  db.exec(buildGovernanceDDL('sqlite'));
}

function hasColumn(db: DatabaseSync, table: string, column: string): boolean {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return rows.some((r) => r.name === column);
}

/** Safe additive, atomic migrations for existing SQLite databases. */
function migrateSchema(db: DatabaseSync, existingFilePath: string | null) {
  const getTableSql = (tableName: string): string => {
    const row = db
      .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(tableName) as { sql: string } | undefined;
    return row?.sql ?? '';
  };

  const missingColumns: Array<{ table: string; column: string; sql: string }> = [
    { table: 'point_transactions', column: 'currency_code', sql: "ALTER TABLE point_transactions ADD COLUMN currency_code TEXT NOT NULL DEFAULT 'phi';" },
    { table: 'store_redemptions', column: 'currency_code', sql: "ALTER TABLE store_redemptions ADD COLUMN currency_code TEXT NOT NULL DEFAULT 'phi';" },
    { table: 'store_redemptions', column: 'paid_amount', sql: 'ALTER TABLE store_redemptions ADD COLUMN paid_amount REAL NOT NULL DEFAULT 0;' },
    { table: 'store_items', column: 'ec_type', sql: 'ALTER TABLE store_items ADD COLUMN ec_type TEXT;' },
    { table: 'store_items', column: 'auction_cycle_id', sql: 'ALTER TABLE store_items ADD COLUMN auction_cycle_id TEXT;' },
    { table: 'ec_auctions', column: 'next_auto_bid_at', sql: 'ALTER TABLE ec_auctions ADD COLUMN next_auto_bid_at TEXT;' },
    { table: 'ec_auctions', column: 'closing_price_formative', sql: 'ALTER TABLE ec_auctions ADD COLUMN closing_price_formative REAL;' },
    { table: 'ec_auctions', column: 'retail_price_formative', sql: 'ALTER TABLE ec_auctions ADD COLUMN retail_price_formative REAL;' },
    { table: 'ec_auctions', column: 'store_item_id', sql: 'ALTER TABLE ec_auctions ADD COLUMN store_item_id TEXT;' },
    { table: 'ec_auctions', column: 'auction_currency', sql: 'ALTER TABLE ec_auctions ADD COLUMN auction_currency TEXT;' },
    { table: 'ec_auctions', column: 'starting_price', sql: 'ALTER TABLE ec_auctions ADD COLUMN starting_price REAL;' },
    { table: 'ec_bids', column: 'is_automated', sql: 'ALTER TABLE ec_bids ADD COLUMN is_automated INTEGER NOT NULL DEFAULT 0;' },
    { table: 'classes', column: 'notes_expires_at', sql: 'ALTER TABLE classes ADD COLUMN notes_expires_at TEXT;' },
    { table: 'classes', column: 'notes_expiration_enabled', sql: 'ALTER TABLE classes ADD COLUMN notes_expiration_enabled INTEGER NOT NULL DEFAULT 1;' },
    { table: 'classes', column: 'archived', sql: 'ALTER TABLE classes ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;' },
    { table: 'classes', column: 'archived_at', sql: 'ALTER TABLE classes ADD COLUMN archived_at TEXT;' },
    { table: 'users', column: 'primary_bank_id', sql: 'ALTER TABLE users ADD COLUMN primary_bank_id TEXT;' },
    { table: 'users', column: 'margin_enabled', sql: 'ALTER TABLE users ADD COLUMN margin_enabled INTEGER NOT NULL DEFAULT 0;' },
    { table: 'sim_trades', column: 'event_type', sql: "ALTER TABLE sim_trades ADD COLUMN event_type TEXT NOT NULL DEFAULT 'TRADE';" },
    { table: 'sim_open_orders', column: 'leverage', sql: 'ALTER TABLE sim_open_orders ADD COLUMN leverage REAL NOT NULL DEFAULT 1;' },
    { table: 'sim_open_orders', column: 'position_side', sql: 'ALTER TABLE sim_open_orders ADD COLUMN position_side TEXT;' },
    { table: 'sim_open_orders', column: 'take_profit_price', sql: 'ALTER TABLE sim_open_orders ADD COLUMN take_profit_price REAL;' },
    { table: 'sim_open_orders', column: 'stop_loss_price', sql: 'ALTER TABLE sim_open_orders ADD COLUMN stop_loss_price REAL;' },
    { table: 'world_properties', column: 'custom_price_locked', sql: 'ALTER TABLE world_properties ADD COLUMN custom_price_locked INTEGER NOT NULL DEFAULT 0;' },
    { table: 'classes', column: 'police_account_number', sql: 'ALTER TABLE classes ADD COLUMN police_account_number TEXT;' },
    { table: 'world_regions', column: 'mayor_account', sql: 'ALTER TABLE world_regions ADD COLUMN mayor_account TEXT;' },
  ].filter((m) => !hasColumn(db, m.table, m.column));

  const needsUsersMayorRebuild = !getTableSql('users').includes("'mayor'");
  const needsWalletRebuild = !getTableSql('user_wallets').includes("'sigma'");
  const needsRatesRebuild = !getTableSql('currency_rates').includes("'sigma'");
  const fkInfo = db.prepare('PRAGMA foreign_key_list(ec_bids)').all() as Array<{ table: string }>;
  const needsBidsRebuild = fkInfo.some((f) => f.table === 'users') || !getTableSql('ec_bids').includes("'sigma'");
  const needsAuctionsRebuild = !getTableSql('ec_auctions').includes("'brown_pound'");
  const needsPriceHistoryRebuild = !getTableSql('ec_price_history').includes("'brown_pound'");

  const anyMigrationNeeded =
    missingColumns.length > 0 ||
    needsUsersMayorRebuild ||
    needsWalletRebuild ||
    needsRatesRebuild ||
    needsBidsRebuild ||
    needsAuctionsRebuild ||
    needsPriceHistoryRebuild;

  if (anyMigrationNeeded && existingFilePath) {
    const backupPath = backupDatabaseBeforeMigration(db, existingFilePath);
    if (backupPath) {
      console.log(`Created pre-migration database backup: ${backupPath}`);
    }
  }

  for (const m of missingColumns) {
    db.exec(m.sql);
  }

  // Ensure existing tables allow 'sigma' in currency_code CHECK constraint (atomic rebuild)
  if (needsWalletRebuild) {
    runTableRebuild(db, `
      CREATE TABLE user_wallets_new (
        account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
        currency_code TEXT NOT NULL CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma')),
        balance REAL NOT NULL DEFAULT 0,
        PRIMARY KEY (account_number, currency_code)
      );
      INSERT INTO user_wallets_new (account_number, currency_code, balance)
      SELECT account_number, currency_code, balance FROM user_wallets;
      DROP TABLE user_wallets;
      ALTER TABLE user_wallets_new RENAME TO user_wallets;
    `);
  }

  if (needsRatesRebuild) {
    runTableRebuild(db, `
      CREATE TABLE currency_rates_new (
        currency_code TEXT PRIMARY KEY CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma')),
        app_id TEXT NOT NULL,
        name TEXT NOT NULL,
        symbol TEXT NOT NULL,
        rate_per_formative REAL NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO currency_rates_new (currency_code, app_id, name, symbol, rate_per_formative, updated_at)
      SELECT currency_code, app_id, name, symbol, rate_per_formative, updated_at FROM currency_rates;
      DROP TABLE currency_rates;
      ALTER TABLE currency_rates_new RENAME TO currency_rates;
    `);
  }

  // Ensure existing ec_bids tables without FK conflict allow AUTO-BOT and include 'sigma'
  if (needsBidsRebuild) {
    runTableRebuild(db, `
      CREATE TABLE ec_bids_new (
        id TEXT PRIMARY KEY,
        auction_id TEXT NOT NULL REFERENCES ec_auctions(id) ON DELETE CASCADE,
        account_number TEXT NOT NULL,
        currency_code TEXT NOT NULL CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma')),
        amount REAL NOT NULL,
        formative_equivalent REAL NOT NULL,
        is_automated INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      INSERT INTO ec_bids_new (id, auction_id, account_number, currency_code, amount, formative_equivalent, is_automated, created_at)
      SELECT id, auction_id, account_number, currency_code, amount, formative_equivalent, is_automated, created_at FROM ec_bids;
      DROP TABLE ec_bids;
      ALTER TABLE ec_bids_new RENAME TO ec_bids;
    `);
  }

  // Ensure existing ec_auctions and ec_price_history allow 'brown_pound'
  if (needsAuctionsRebuild) {
    runTableRebuild(db, `
      CREATE TABLE ec_auctions_new (
        id TEXT PRIMARY KEY,
        teacher_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
        ec_type TEXT NOT NULL CHECK (ec_type IN ('formative', 'summative', 'brown_pound')),
        quantity INTEGER NOT NULL DEFAULT 12,
        auction_currency TEXT,
        starting_price REAL,
        status TEXT NOT NULL CHECK (status IN ('open', 'settled', 'cancelled')),
        highest_bid_currency TEXT,
        highest_bid_amount REAL,
        highest_bid_formative_eq REAL,
        highest_bidder TEXT,
        next_auto_bid_at TEXT,
        closing_price_formative REAL,
        retail_price_formative REAL,
        store_item_id TEXT,
        created_at TEXT NOT NULL,
        ends_at TEXT,
        settled_at TEXT
      );
      INSERT INTO ec_auctions_new (
        id, teacher_account_number, ec_type, quantity, auction_currency, starting_price,
        status, highest_bid_currency, highest_bid_amount, highest_bid_formative_eq,
        highest_bidder, next_auto_bid_at, closing_price_formative, retail_price_formative,
        store_item_id, created_at, ends_at, settled_at
      )
      SELECT
        id, teacher_account_number, ec_type, quantity, auction_currency, starting_price,
        status, highest_bid_currency, highest_bid_amount, highest_bid_formative_eq,
        highest_bidder, next_auto_bid_at, closing_price_formative, retail_price_formative,
        store_item_id, created_at, ends_at, settled_at
      FROM ec_auctions;
      DROP TABLE ec_auctions;
      ALTER TABLE ec_auctions_new RENAME TO ec_auctions;
    `);
  }

  if (needsPriceHistoryRebuild) {
    runTableRebuild(db, `
      CREATE TABLE ec_price_history_new (
        id TEXT PRIMARY KEY,
        ec_type TEXT NOT NULL CHECK (ec_type IN ('formative', 'summative', 'brown_pound')),
        formative_value REAL NOT NULL,
        event_label TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      INSERT INTO ec_price_history_new (id, ec_type, formative_value, event_label, created_at)
      SELECT id, ec_type, formative_value, event_label, created_at FROM ec_price_history;
      DROP TABLE ec_price_history;
      ALTER TABLE ec_price_history_new RENAME TO ec_price_history;
    `);
  }

  // Backfill 6-month default expiration date for any existing classes missing one
  const unscheduled = db
    .prepare('SELECT id, created_at FROM classes WHERE notes_expires_at IS NULL AND notes_expiration_enabled = 1')
    .all() as Array<{ id: string; created_at: string }>;
  const setExp = db.prepare('UPDATE classes SET notes_expires_at = ? WHERE id = ?');
  for (const row of unscheduled) {
    setExp.run(addMonthsIso(row.created_at, 6), row.id);
  }

  if (!hasColumn(db, 'pdf_submissions', 'ocr_text')) {
    db.exec("ALTER TABLE pdf_submissions ADD COLUMN ocr_text TEXT NOT NULL DEFAULT ''");
  }

  if (needsUsersMayorRebuild) {
    runTableRebuild(db, `
      CREATE TABLE users_new (
        account_number TEXT PRIMARY KEY,
        role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student', 'mayor')),
        password_hash TEXT NOT NULL,
        initial_password TEXT,
        class_id TEXT,
        primary_bank_id TEXT,
        margin_enabled INTEGER NOT NULL DEFAULT 0,
        platform_points INTEGER NOT NULL DEFAULT 0,
        created_by TEXT,
        created_at TEXT NOT NULL,
        password_changed_at TEXT,
        last_login_at TEXT,
        login_count INTEGER NOT NULL DEFAULT 0
      );
      INSERT INTO users_new (
        account_number, role, password_hash, initial_password, class_id,
        primary_bank_id, margin_enabled, platform_points, created_by, created_at,
        password_changed_at, last_login_at, login_count
      )
      SELECT
        account_number, role, password_hash, initial_password, class_id,
        primary_bank_id, margin_enabled, platform_points, created_by, created_at,
        password_changed_at, last_login_at, login_count
      FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
    `);
  }

  db.exec('UPDATE classes SET police_account_number = teacher_account_number WHERE police_account_number IS NULL;');
}

function seedDefaults(db: DatabaseSync) {
  const now = new Date().toISOString();

  // Seed default point rules (ON CONFLICT DO NOTHING keeps admin edits intact)
  const insertRule = db.prepare(`
    INSERT INTO point_rules (rule_key, app_id, label, description, points)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (rule_key) DO NOTHING
  `);
  for (const r of DEFAULT_POINT_RULES) {
    insertRule.run(r.rule_key, r.app_id, r.label, r.description, r.points);
  }

  // Seed Greek-letter currencies & initial exchange rates per 1 Formative EC point
  const insertCurrency = db.prepare(`
    INSERT INTO currency_rates (currency_code, app_id, name, symbol, rate_per_formative, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (currency_code) DO NOTHING
  `);
  for (const c of APP_CURRENCIES) {
    insertCurrency.run(c.code, c.appId, c.name, c.symbol, c.initialRatePerFormative, now);
  }

  // Backfill missing currency wallets for any existing users
  db.exec(`
    INSERT INTO user_wallets (account_number, currency_code, balance)
    SELECT u.account_number, cr.currency_code, 0
    FROM users u
    CROSS JOIN currency_rates cr
    WHERE NOT EXISTS (
      SELECT 1 FROM user_wallets w
      WHERE w.account_number = u.account_number AND w.currency_code = cr.currency_code
    );
  `);

  // Seed Extra Credit market state (Formative = 1.0 unit, Summative = 4.0 units)
  const insertEc = db.prepare(`
    INSERT INTO ec_market_state (ec_type, base_formative_units, market_multiplier, total_sold, updated_at)
    VALUES (?, ?, 1.0, 0, ?)
    ON CONFLICT (ec_type) DO NOTHING
  `);
  insertEc.run('formative', 1.0, now);
  insertEc.run('summative', 4.0, now);

  const histCount = Number((db.prepare('SELECT COUNT(*) as c FROM ec_price_history').get() as { c: number | string }).c);
  if (histCount === 0) {
    const insHist = db.prepare(`
      INSERT INTO ec_price_history (id, ec_type, formative_value, event_label, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    insHist.run('hist-init-f', 'formative', 1.0, 'Opening Market', now);
    insHist.run('hist-init-s', 'summative', 4.0, 'Opening Market', now);
  }

  // Seed default Admin (900001 / Admin2026) and Teacher (800001 / Teach2026) if no users exist
  const countRow = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number | string };
  if (Number(countRow.c) === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?, ?)
    `);
    insertUser.run('900001', 'admin', hashPassword('Admin2026'), 'Admin2026', null, 'system', now);
    insertUser.run('800001', 'teacher', hashPassword('Teach2026'), 'Teach2026', null, '900001', now);

    db.prepare(`
      INSERT INTO classes (id, name, teacher_account_number, police_account_number, enabled_apps_json, created_at, notes_expires_at, notes_expiration_enabled, archived)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)
    `).run(
      'cls-starter-1',
      'Period 1 — Financial Algebra',
      '800001',
      '800001',
      JSON.stringify(ALL_APP_IDS),
      now,
      addMonthsIso(now, 6)
    );

    const insertItem = db.prepare(`
      INSERT INTO store_items (id, teacher_account_number, title, description, cost_points, stock, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);
    insertItem.run('item-hw-pass', '800001', 'Homework Late Pass', 'Turn in one practice assignment 24 hours late with zero penalty.', 100, null, now);
    insertItem.run('item-music-pass', '800001', 'Headphone Day Pass', 'Listen to music during independent Paper Audit Log work time.', 50, 20, now);

    const endsAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const insAuction = db.prepare(`
      INSERT INTO ec_auctions (id, teacher_account_number, ec_type, quantity, status, created_at, ends_at)
      VALUES (?, '800001', ?, 12, 'open', ?, ?)
    `);
    insAuction.run('auc-starter-form', 'formative', now, endsAt);
    insAuction.run('auc-starter-summ', 'summative', now, endsAt);
  }

  seedBankingAndSimSync(db, APP_CATALOG, ALL_CURRENCY_CODES);
  seedWorldMapSync(db);
  seedGovernanceSync(db, hashPassword);
}

async function initPostgresSchema(db: DbClient): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      account_number TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student', 'mayor')),
      password_hash TEXT NOT NULL,
      initial_password TEXT,
      class_id TEXT,
      primary_bank_id TEXT,
      margin_enabled INTEGER NOT NULL DEFAULT 0,
      platform_points INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TEXT NOT NULL,
      password_changed_at TEXT,
      last_login_at TEXT,
      login_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      teacher_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      police_account_number TEXT,
      enabled_apps_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      notes_expires_at TEXT,
      notes_expiration_enabled INTEGER NOT NULL DEFAULT 1,
      archived INTEGER NOT NULL DEFAULT 0,
      archived_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_app_overrides (
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      app_id TEXT NOT NULL,
      enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
      PRIMARY KEY (account_number, app_id)
    );

    CREATE TABLE IF NOT EXISTS point_rules (
      rule_key TEXT PRIMARY KEY,
      app_id TEXT NOT NULL,
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      points INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS point_transactions (
      id TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      app_id TEXT NOT NULL,
      rule_key TEXT,
      currency_code TEXT NOT NULL DEFAULT 'phi',
      delta_points DOUBLE PRECISION NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_progress (
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      app_id TEXT NOT NULL,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (account_number, app_id)
    );

    CREATE TABLE IF NOT EXISTS store_items (
      id TEXT PRIMARY KEY,
      teacher_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      cost_points INTEGER NOT NULL CHECK (cost_points >= 1),
      stock INTEGER,
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      ec_type TEXT,
      auction_cycle_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS store_redemptions (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      item_title TEXT NOT NULL,
      cost_points INTEGER NOT NULL,
      currency_code TEXT NOT NULL DEFAULT 'phi',
      paid_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
      student_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      teacher_account_number TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'fulfilled', 'cancelled')),
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_wallets (
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      currency_code TEXT NOT NULL CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma')),
      balance DOUBLE PRECISION NOT NULL DEFAULT 0,
      PRIMARY KEY (account_number, currency_code)
    );

    CREATE TABLE IF NOT EXISTS currency_rates (
      currency_code TEXT PRIMARY KEY CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma')),
      app_id TEXT NOT NULL,
      name TEXT NOT NULL,
      symbol TEXT NOT NULL,
      rate_per_formative DOUBLE PRECISION NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ec_market_state (
      ec_type TEXT PRIMARY KEY CHECK (ec_type IN ('formative', 'summative')),
      base_formative_units DOUBLE PRECISION NOT NULL,
      market_multiplier DOUBLE PRECISION NOT NULL DEFAULT 1.0,
      total_sold INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ec_price_history (
      id TEXT PRIMARY KEY,
      ec_type TEXT NOT NULL CHECK (ec_type IN ('formative', 'summative', 'brown_pound')),
      formative_value DOUBLE PRECISION NOT NULL,
      event_label TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_ec_holdings (
      account_number TEXT PRIMARY KEY REFERENCES users(account_number) ON DELETE CASCADE,
      formative_held INTEGER NOT NULL DEFAULT 0,
      summative_held INTEGER NOT NULL DEFAULT 0,
      formative_purchased INTEGER NOT NULL DEFAULT 0,
      summative_purchased INTEGER NOT NULL DEFAULT 0,
      formative_cap INTEGER NOT NULL DEFAULT 100,
      summative_cap INTEGER NOT NULL DEFAULT 20,
      trophies INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS ec_auctions (
      id TEXT PRIMARY KEY,
      teacher_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      ec_type TEXT NOT NULL CHECK (ec_type IN ('formative', 'summative', 'brown_pound')),
      quantity INTEGER NOT NULL DEFAULT 12,
      auction_currency TEXT,
      starting_price DOUBLE PRECISION,
      status TEXT NOT NULL CHECK (status IN ('open', 'settled', 'cancelled')),
      highest_bid_currency TEXT,
      highest_bid_amount DOUBLE PRECISION,
      highest_bid_formative_eq DOUBLE PRECISION,
      highest_bidder TEXT,
      next_auto_bid_at TEXT,
      closing_price_formative DOUBLE PRECISION,
      retail_price_formative DOUBLE PRECISION,
      store_item_id TEXT,
      created_at TEXT NOT NULL,
      ends_at TEXT,
      settled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS ec_bids (
      id TEXT PRIMARY KEY,
      auction_id TEXT NOT NULL REFERENCES ec_auctions(id) ON DELETE CASCADE,
      account_number TEXT NOT NULL,
      currency_code TEXT NOT NULL CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma')),
      amount DOUBLE PRECISION NOT NULL,
      formative_equivalent DOUBLE PRECISION NOT NULL,
      is_automated INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ec_auction_allotments (
      id TEXT PRIMARY KEY,
      auction_id TEXT NOT NULL REFERENCES ec_auctions(id) ON DELETE CASCADE,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      ec_type TEXT NOT NULL CHECK (ec_type IN ('formative', 'summative')),
      rank INTEGER NOT NULL CHECK (rank IN (1, 2, 3)),
      max_allotment INTEGER NOT NULL,
      purchased_count INTEGER NOT NULL DEFAULT 0,
      unit_price_formative DOUBLE PRECISION NOT NULL,
      default_currency TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('open', 'completed')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ec_store_cycle_purchases (
      auction_cycle_id TEXT NOT NULL,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      quantity_bought INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (auction_cycle_id, account_number)
    );

    CREATE TABLE IF NOT EXISTS pdf_submissions (
      id TEXT PRIMARY KEY,
      account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      app_id TEXT NOT NULL,
      section_id TEXT NOT NULL,
      section_title TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      pdf_data BYTEA NOT NULL,
      student_note TEXT NOT NULL DEFAULT '',
      ocr_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS submission_messages (
      id TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL REFERENCES pdf_submissions(id) ON DELETE CASCADE,
      sender_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      sender_role TEXT NOT NULL CHECK (sender_role IN ('student', 'teacher', 'admin')),
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  await db.exec(buildBankingAndSimDDL('postgres'));
  await db.exec(buildWorldMapDDL('postgres'));
  await db.exec(buildGovernanceDDL('postgres'));
}

async function migratePostgresSchema(db: DbClient): Promise<void> {
  await db.exec(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS primary_bank_id TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS margin_enabled INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE sim_trades ADD COLUMN IF NOT EXISTS event_type TEXT NOT NULL DEFAULT 'TRADE';
    ALTER TABLE sim_open_orders ADD COLUMN IF NOT EXISTS leverage DOUBLE PRECISION NOT NULL DEFAULT 1;
    ALTER TABLE sim_open_orders ADD COLUMN IF NOT EXISTS position_side TEXT;
    ALTER TABLE sim_open_orders ADD COLUMN IF NOT EXISTS take_profit_price DOUBLE PRECISION;
    ALTER TABLE sim_open_orders ADD COLUMN IF NOT EXISTS stop_loss_price DOUBLE PRECISION;
    ALTER TABLE ec_auctions ADD COLUMN IF NOT EXISTS auction_currency TEXT;
    ALTER TABLE ec_auctions ADD COLUMN IF NOT EXISTS starting_price DOUBLE PRECISION;
    ALTER TABLE ec_auctions DROP CONSTRAINT IF EXISTS ec_auctions_ec_type_check;
    ALTER TABLE ec_auctions ADD CONSTRAINT ec_auctions_ec_type_check CHECK (ec_type IN ('formative', 'summative', 'brown_pound'));
    ALTER TABLE ec_price_history DROP CONSTRAINT IF EXISTS ec_price_history_ec_type_check;
    ALTER TABLE ec_price_history ADD CONSTRAINT ec_price_history_ec_type_check CHECK (ec_type IN ('formative', 'summative', 'brown_pound'));
    ALTER TABLE classes ADD COLUMN IF NOT EXISTS notes_expires_at TEXT;
    ALTER TABLE classes ADD COLUMN IF NOT EXISTS notes_expiration_enabled INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE classes ADD COLUMN IF NOT EXISTS archived INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE classes ADD COLUMN IF NOT EXISTS archived_at TEXT;
    ALTER TABLE pdf_submissions ADD COLUMN IF NOT EXISTS ocr_text TEXT NOT NULL DEFAULT '';
    ALTER TABLE world_properties ADD COLUMN IF NOT EXISTS custom_price_locked INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE classes ADD COLUMN IF NOT EXISTS police_account_number TEXT;
    ALTER TABLE world_regions ADD COLUMN IF NOT EXISTS mayor_account TEXT;
    ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
    ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'teacher', 'student', 'mayor'));
    UPDATE classes SET police_account_number = teacher_account_number WHERE police_account_number IS NULL;
  `);

  const unscheduled = await db.all<{ id: string; created_at: string }>(
    'SELECT id, created_at FROM classes WHERE notes_expires_at IS NULL AND notes_expiration_enabled = 1'
  );
  for (const row of unscheduled) {
    await db.run('UPDATE classes SET notes_expires_at = ? WHERE id = ?', addMonthsIso(row.created_at, 6), row.id);
  }
}

async function seedDefaultsAsync(db: DbClient): Promise<void> {
  const now = new Date().toISOString();

  for (const r of DEFAULT_POINT_RULES) {
    await db.run(
      `INSERT INTO point_rules (rule_key, app_id, label, description, points)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (rule_key) DO NOTHING`,
      r.rule_key,
      r.app_id,
      r.label,
      r.description,
      r.points
    );
  }

  for (const c of APP_CURRENCIES) {
    await db.run(
      `INSERT INTO currency_rates (currency_code, app_id, name, symbol, rate_per_formative, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (currency_code) DO NOTHING`,
      c.code,
      c.appId,
      c.name,
      c.symbol,
      c.initialRatePerFormative,
      now
    );
  }

  await db.exec(`
    INSERT INTO user_wallets (account_number, currency_code, balance)
    SELECT u.account_number, cr.currency_code, 0
    FROM users u
    CROSS JOIN currency_rates cr
    WHERE NOT EXISTS (
      SELECT 1 FROM user_wallets w
      WHERE w.account_number = u.account_number AND w.currency_code = cr.currency_code
    );
  `);

  await db.run(
    `INSERT INTO ec_market_state (ec_type, base_formative_units, market_multiplier, total_sold, updated_at)
     VALUES (?, ?, 1.0, 0, ?)
     ON CONFLICT (ec_type) DO NOTHING`,
    'formative',
    1.0,
    now
  );
  await db.run(
    `INSERT INTO ec_market_state (ec_type, base_formative_units, market_multiplier, total_sold, updated_at)
     VALUES (?, ?, 1.0, 0, ?)
     ON CONFLICT (ec_type) DO NOTHING`,
    'summative',
    4.0,
    now
  );

  const histRow = await db.get<{ c: number | string }>('SELECT COUNT(*) as c FROM ec_price_history');
  if (Number(histRow?.c ?? 0) === 0) {
    await db.run(
      `INSERT INTO ec_price_history (id, ec_type, formative_value, event_label, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      'hist-init-f',
      'formative',
      1.0,
      'Opening Market',
      now
    );
    await db.run(
      `INSERT INTO ec_price_history (id, ec_type, formative_value, event_label, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      'hist-init-s',
      'summative',
      4.0,
      'Opening Market',
      now
    );
  }

  const countRow = await db.get<{ c: number | string }>('SELECT COUNT(*) as c FROM users');
  if (Number(countRow?.c ?? 0) === 0) {
    await db.run(
      `INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      '900001',
      'admin',
      hashPassword('Admin2026'),
      'Admin2026',
      null,
      'system',
      now
    );
    await db.run(
      `INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      '800001',
      'teacher',
      hashPassword('Teach2026'),
      'Teach2026',
      null,
      '900001',
      now
    );

    await db.run(
      `INSERT INTO classes (id, name, teacher_account_number, police_account_number, enabled_apps_json, created_at, notes_expires_at, notes_expiration_enabled, archived)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)`,
      'cls-starter-1',
      'Period 1 — Financial Algebra',
      '800001',
      '800001',
      JSON.stringify(ALL_APP_IDS),
      now,
      addMonthsIso(now, 6)
    );

    await db.run(
      `INSERT INTO store_items (id, teacher_account_number, title, description, cost_points, stock, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      'item-hw-pass',
      '800001',
      'Homework Late Pass',
      'Turn in one practice assignment 24 hours late with zero penalty.',
      100,
      null,
      now
    );
    await db.run(
      `INSERT INTO store_items (id, teacher_account_number, title, description, cost_points, stock, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      'item-music-pass',
      '800001',
      'Headphone Day Pass',
      'Listen to music during independent Paper Audit Log work time.',
      50,
      20,
      now
    );

    const endsAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await db.run(
      `INSERT INTO ec_auctions (id, teacher_account_number, ec_type, quantity, status, created_at, ends_at)
       VALUES (?, '800001', ?, 12, 'open', ?, ?)`,
      'auc-starter-form',
      'formative',
      now,
      endsAt
    );
    await db.run(
      `INSERT INTO ec_auctions (id, teacher_account_number, ec_type, quantity, status, created_at, ends_at)
       VALUES (?, '800001', ?, 12, 'open', ?, ?)`,
      'auc-starter-summ',
      'summative',
      now,
      endsAt
    );
  }

  await seedBankingAndSimAsync(db, APP_CATALOG, ALL_CURRENCY_CODES);
  await seedWorldMapAsync(db);
  await seedGovernanceAsync(db, hashPassword);
}

export async function generateUniqueNumericAccount(
  db: DbClient,
  options: { prefix?: string; sequential?: boolean; cursor?: { value: number } } = {}
): Promise<string> {
  const cleanPrefix = (options.prefix ?? '').replace(/\D/g, '').slice(0, 6);

  if (options.sequential) {
    const seqDigits = cleanPrefix.length > 0 ? Math.max(3, 6 - cleanPrefix.length) : 6;
    const base = cleanPrefix.length > 0 ? 1 : 100001;
    let cur = options.cursor?.value ?? base;
    for (let tries = 0; tries < 50000; tries++) {
      const candidate = cleanPrefix.length > 0
        ? `${cleanPrefix}${String(cur).padStart(seqDigits, '0')}`
        : String(cur);
      cur++;
      const exists = await db.get('SELECT 1 FROM users WHERE account_number = ?', candidate);
      if (!exists) {
        if (options.cursor) options.cursor.value = cur;
        return candidate;
      }
    }
  }

  const randDigits = cleanPrefix.length > 0 ? Math.max(3, 6 - cleanPrefix.length) : 6;
  const min = Math.pow(10, randDigits - 1);
  const max = Math.pow(10, randDigits);
  for (let tries = 0; tries < 5000; tries++) {
    const suffix = String(crypto.randomInt(min, max));
    const candidate = `${cleanPrefix}${suffix}`;
    const exists = await db.get('SELECT 1 FROM users WHERE account_number = ?', candidate);
    if (!exists) {
      return candidate;
    }
  }
  return `${cleanPrefix}${Date.now().toString().slice(-6)}`;
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
