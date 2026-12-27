import type { DatabaseSync } from 'node:sqlite';
import type { DbClient } from './dbAdapter';
import { ALL_CURRENCY_CODES } from './db';

export interface MayorSeed {
  regionId: 'region-1' | 'region-2' | 'region-3' | 'region-4';
  accountNumber: string;
  initialPassword: string;
  displayName: string;
  title: string;
  bio: string;
  disposition: {
    corruptibility: number;
    trust: number;
    civic_integrity: number;
    pro_business: number;
    strictness: number;
    greed: number;
    mood: number;
  };
}

export const MAYOR_SEEDS: readonly MayorSeed[] = [
  {
    regionId: 'region-1',
    accountNumber: '700001',
    initialPassword: 'Mayor2026',
    displayName: 'Mayor Elena Vance',
    title: 'Mayor of Northhaven',
    bio: 'Cautious valley administrator focused on steady growth and neighborhood order.',
    disposition: {
      corruptibility: 35,
      trust: 68,
      civic_integrity: 74,
      pro_business: 52,
      strictness: 68,
      greed: 30,
      mood: 65,
    },
  },
  {
    regionId: 'region-2',
    accountNumber: '700002',
    initialPassword: 'Mayor2026',
    displayName: 'Mayor Marcus Sterling',
    title: 'Mayor of Eastport',
    bio: 'Pragmatic coastal dealmaker who favors fast trade and private arrangements.',
    disposition: {
      corruptibility: 78,
      trust: 48,
      civic_integrity: 34,
      pro_business: 82,
      strictness: 38,
      greed: 80,
      mood: 60,
    },
  },
  {
    regionId: 'region-3',
    accountNumber: '700003',
    initialPassword: 'Mayor2026',
    displayName: 'Mayor Hector Reyes',
    title: 'Mayor of Westfield',
    bio: 'Industry-first executive who values practical favors and factory output.',
    disposition: {
      corruptibility: 62,
      trust: 55,
      civic_integrity: 48,
      pro_business: 76,
      strictness: 52,
      greed: 64,
      mood: 58,
    },
  },
  {
    regionId: 'region-4',
    accountNumber: '700004',
    initialPassword: 'Mayor2026',
    displayName: 'Mayor Clara Cho',
    title: 'Mayor of Southgate',
    bio: 'Polished metro executive who balances public image with selective backroom influence.',
    disposition: {
      corruptibility: 50,
      trust: 60,
      civic_integrity: 62,
      pro_business: 68,
      strictness: 60,
      greed: 48,
      mood: 62,
    },
  },
];

export function buildGovernanceDDL(dialect: 'sqlite' | 'postgres'): string {
  const num = dialect === 'postgres' ? 'DOUBLE PRECISION' : 'REAL';
  return `
    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS world_mayors (
      region_id TEXT PRIMARY KEY REFERENCES world_regions(id) ON DELETE CASCADE,
      mayor_account TEXT NOT NULL UNIQUE REFERENCES users(account_number) ON DELETE CASCADE,
      display_name TEXT NOT NULL,
      title TEXT NOT NULL,
      bio TEXT NOT NULL,
      ai_enabled INTEGER NOT NULL DEFAULT 1,
      corruptibility ${num} NOT NULL,
      trust ${num} NOT NULL,
      civic_integrity ${num} NOT NULL,
      pro_business ${num} NOT NULL,
      strictness ${num} NOT NULL,
      greed ${num} NOT NULL,
      mood ${num} NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mayor_user_dispositions (
      region_id TEXT NOT NULL,
      user_account TEXT NOT NULL,
      rapport ${num} NOT NULL DEFAULT 50,
      suspicion ${num} NOT NULL DEFAULT 10,
      bribe_receptiveness ${num} NOT NULL DEFAULT 0,
      total_bribes_received_delta ${num} NOT NULL DEFAULT 0,
      total_messages INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (region_id, user_account)
    );

    CREATE TABLE IF NOT EXISTS mayor_conversations (
      id TEXT PRIMARY KEY,
      region_id TEXT NOT NULL,
      mayor_account TEXT NOT NULL,
      user_account TEXT NOT NULL,
      sender TEXT NOT NULL CHECK (sender IN ('user', 'mayor', 'system')),
      message TEXT NOT NULL,
      prompt_type TEXT NOT NULL CHECK (prompt_type IN ('preset', 'custom', 'payment')),
      flagged_illegal INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mayor_payments (
      id TEXT PRIMARY KEY,
      region_id TEXT NOT NULL,
      mayor_account TEXT NOT NULL,
      payer_account TEXT NOT NULL,
      currency TEXT NOT NULL,
      amount ${num} NOT NULL,
      purpose TEXT NOT NULL CHECK (purpose IN ('donation', 'bribe', 'fee')),
      note TEXT NOT NULL DEFAULT '',
      police_notified INTEGER NOT NULL DEFAULT 0,
      incident_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS police_incidents (
      id TEXT PRIMARY KEY,
      class_id TEXT,
      suspect_account TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      region_id TEXT,
      mayor_account TEXT,
      incident_type TEXT NOT NULL CHECK (incident_type IN ('BRIBE_PAYMENT', 'BRIBE_OFFER', 'DISCRETIONARY_FREEZE', 'OTHER_ILLEGAL')),
      currency TEXT,
      amount ${num},
      summary TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'FROZEN', 'REVIEWED', 'DISMISSED')),
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS police_freezes (
      id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL UNIQUE REFERENCES police_incidents(id) ON DELETE CASCADE,
      target_account TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      region_id TEXT,
      frozen_by TEXT NOT NULL REFERENCES users(account_number),
      reason TEXT NOT NULL DEFAULT '',
      initial_days INTEGER NOT NULL CHECK (initial_days >= 1 AND initial_days <= 3),
      extension_days INTEGER NOT NULL DEFAULT 0 CHECK (extension_days >= 0 AND extension_days <= 4),
      total_days INTEGER NOT NULL CHECK (total_days >= 1 AND total_days <= 7),
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      extended_by TEXT,
      extended_at TEXT,
      penalty_delta ${num} NOT NULL DEFAULT 0,
      penalty_currency TEXT NOT NULL DEFAULT 'DELTA',
      penalty_assessed_by TEXT,
      penalty_collected INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'UNFROZEN', 'EXPIRED')),
      unfrozen_by TEXT,
      unfrozen_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_mayor_conv_pair ON mayor_conversations (region_id, user_account, created_at);
    CREATE INDEX IF NOT EXISTS idx_police_inc_status ON police_incidents (status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_police_freezes_target ON police_freezes (target_account, status);
  `;
}

export function seedGovernanceSync(db: DatabaseSync, hashPassword: (pw: string) => string): void {
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO platform_settings (key, value, updated_at)
     VALUES ('deepseek_model', 'deepseek-4.1-flash', ?)
     ON CONFLICT (key) DO NOTHING`
  ).run(now);

  const insUser = db.prepare(
    `INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
     VALUES (?, 'mayor', ?, ?, NULL, 0, 'system', ?)
     ON CONFLICT (account_number) DO NOTHING`
  );
  const insWallet = db.prepare(
    `INSERT INTO user_wallets (account_number, currency_code, balance)
     VALUES (?, ?, 0)
     ON CONFLICT (account_number, currency_code) DO NOTHING`
  );
  const linkRegion = db.prepare(
    'UPDATE world_regions SET mayor_account = ? WHERE id = ? AND mayor_account IS NULL'
  );
  const insMayor = db.prepare(
    `INSERT INTO world_mayors (
      region_id, mayor_account, display_name, title, bio, ai_enabled,
      corruptibility, trust, civic_integrity, pro_business, strictness, greed, mood, updated_at
    ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (region_id) DO NOTHING`
  );

  for (const m of MAYOR_SEEDS) {
    insUser.run(m.accountNumber, hashPassword(m.initialPassword), m.initialPassword, now);
    for (const code of ALL_CURRENCY_CODES) {
      insWallet.run(m.accountNumber, code);
    }
    linkRegion.run(m.accountNumber, m.regionId);
    insMayor.run(
      m.regionId,
      m.accountNumber,
      m.displayName,
      m.title,
      m.bio,
      m.disposition.corruptibility,
      m.disposition.trust,
      m.disposition.civic_integrity,
      m.disposition.pro_business,
      m.disposition.strictness,
      m.disposition.greed,
      m.disposition.mood,
      now
    );
  }
}

export async function seedGovernanceAsync(
  db: DbClient,
  hashPassword: (pw: string) => string
): Promise<void> {
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO platform_settings (key, value, updated_at)
     VALUES ('deepseek_model', 'deepseek-4.1-flash', ?)
     ON CONFLICT (key) DO NOTHING`,
    now
  );

  for (const m of MAYOR_SEEDS) {
    await db.run(
      `INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
       VALUES (?, 'mayor', ?, ?, NULL, 0, 'system', ?)
       ON CONFLICT (account_number) DO NOTHING`,
      m.accountNumber,
      hashPassword(m.initialPassword),
      m.initialPassword,
      now
    );
    for (const code of ALL_CURRENCY_CODES) {
      await db.run(
        `INSERT INTO user_wallets (account_number, currency_code, balance)
         VALUES (?, ?, 0)
         ON CONFLICT (account_number, currency_code) DO NOTHING`,
        m.accountNumber,
        code
      );
    }
    await db.run(
      'UPDATE world_regions SET mayor_account = ? WHERE id = ? AND mayor_account IS NULL',
      m.accountNumber,
      m.regionId
    );
    await db.run(
      `INSERT INTO world_mayors (
        region_id, mayor_account, display_name, title, bio, ai_enabled,
        corruptibility, trust, civic_integrity, pro_business, strictness, greed, mood, updated_at
      ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (region_id) DO NOTHING`,
      m.regionId,
      m.accountNumber,
      m.displayName,
      m.title,
      m.bio,
      m.disposition.corruptibility,
      m.disposition.trust,
      m.disposition.civic_integrity,
      m.disposition.pro_business,
      m.disposition.strictness,
      m.disposition.greed,
      m.disposition.mood,
      now
    );
  }
}
