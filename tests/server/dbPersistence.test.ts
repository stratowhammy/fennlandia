import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDatabase, createDatabase, hashPassword, verifyPassword } from '../../server/db';

const requireNode = createRequire(import.meta.url);
const { DatabaseSync } = requireNode('node:sqlite') as typeof import('node:sqlite');

const tempDirs: string[] = [];

function makeTempDbPath(name = 'platform.sqlite'): { dir: string; dbPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fennlandia-db-test-'));
  tempDirs.push(dir);
  return { dir, dbPath: path.join(dir, name) };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('SQLite Persistence & Safe Atomic Migrations', () => {
  it('preserves existing users, passwords, and points across restarts without re-seeding', () => {
    const { dir, dbPath } = makeTempDbPath();

    const db1 = createDatabase(dbPath);
    const now = new Date().toISOString();
    const passHash = hashPassword('MyPass123');
    db1
      .prepare(`
        INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
        VALUES ('555123', 'student', ?, 'MyPass123', 'cls-starter-1', 240, '800001', ?)
      `)
      .run(passHash, now);
    db1
      .prepare('INSERT INTO user_wallets (account_number, currency_code, balance) VALUES (?, ?, ?)')
      .run('555123', 'phi', 240);
    closeDatabase(db1);

    // Reopen twice to verify idempotency and no spurious backups when schema is current
    const db2 = createDatabase(dbPath);
    const user = db2
      .prepare('SELECT account_number, password_hash, platform_points FROM users WHERE account_number = ?')
      .get('555123') as { account_number: string; password_hash: string; platform_points: number } | undefined;
    expect(user).toBeDefined();
    expect(user!.platform_points).toBe(240);
    expect(verifyPassword('MyPass123', user!.password_hash)).toBe(true);

    const backups = fs.readdirSync(dir).filter((f) => f.includes('.backup-'));
    expect(backups.length).toBe(0);
    closeDatabase(db2);
  });

  it('backs up and atomically migrates legacy tables without losing users or wallet rows', () => {
    const { dir, dbPath } = makeTempDbPath();

    // Create a legacy database missing 'sigma' in CHECK constraints and missing new columns
    const legacy = new DatabaseSync(dbPath);
    legacy.exec(`
      CREATE TABLE users (
        account_number TEXT PRIMARY KEY,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        initial_password TEXT,
        class_id TEXT,
        platform_points INTEGER NOT NULL DEFAULT 0,
        created_by TEXT,
        created_at TEXT NOT NULL,
        password_changed_at TEXT,
        last_login_at TEXT,
        login_count INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE user_wallets (
        account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
        currency_code TEXT NOT NULL CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega')),
        balance REAL NOT NULL DEFAULT 0,
        PRIMARY KEY (account_number, currency_code)
      );
      CREATE TABLE currency_rates (
        currency_code TEXT PRIMARY KEY CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega')),
        app_id TEXT NOT NULL,
        name TEXT NOT NULL,
        symbol TEXT NOT NULL,
        rate_per_formative REAL NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE ec_auctions (
        id TEXT PRIMARY KEY,
        teacher_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
        ec_type TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 12,
        status TEXT NOT NULL,
        highest_bid_currency TEXT,
        highest_bid_amount REAL,
        highest_bid_formative_eq REAL,
        highest_bidder TEXT,
        created_at TEXT NOT NULL,
        ends_at TEXT,
        settled_at TEXT
      );
      CREATE TABLE ec_bids (
        id TEXT PRIMARY KEY,
        auction_id TEXT NOT NULL REFERENCES ec_auctions(id) ON DELETE CASCADE,
        account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
        currency_code TEXT NOT NULL CHECK (currency_code IN ('phi', 'alpha', 'delta', 'zeta', 'omega')),
        amount REAL NOT NULL,
        formative_equivalent REAL NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE point_transactions (
        id TEXT PRIMARY KEY,
        account_number TEXT NOT NULL,
        app_id TEXT NOT NULL,
        rule_key TEXT,
        delta_points REAL NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
    const now = new Date().toISOString();
    legacy
      .prepare('INSERT INTO users (account_number, role, password_hash, platform_points, created_at) VALUES (?, ?, ?, ?, ?)')
      .run('777888', 'student', hashPassword('KeepMe99'), 180, now);
    legacy
      .prepare('INSERT INTO user_wallets (account_number, currency_code, balance) VALUES (?, ?, ?)')
      .run('777888', 'phi', 180);
    legacy.close();

    // Run normal startup migration
    const migrated = createDatabase(dbPath);

    // Pre-migration backup must exist
    const backups = fs.readdirSync(dir).filter((f) => f.includes('.backup-') && f.endsWith('.sqlite'));
    expect(backups.length).toBe(1);

    // Existing user and wallet balance must remain intact
    const user = migrated
      .prepare('SELECT account_number, platform_points FROM users WHERE account_number = ?')
      .get('777888') as { account_number: string; platform_points: number } | undefined;
    expect(user).toEqual({ account_number: '777888', platform_points: 180 });

    const phiWallet = migrated
      .prepare('SELECT balance FROM user_wallets WHERE account_number = ? AND currency_code = ?')
      .get('777888', 'phi') as { balance: number } | undefined;
    expect(phiWallet?.balance).toBe(180);

    // New 'sigma' wallet must be backfilled automatically
    const sigmaWallet = migrated
      .prepare('SELECT balance FROM user_wallets WHERE account_number = ? AND currency_code = ?')
      .get('777888', 'sigma') as { balance: number } | undefined;
    expect(sigmaWallet?.balance).toBe(0);

    closeDatabase(migrated);
  });
});
