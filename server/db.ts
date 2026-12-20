import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

const requireNode = createRequire(import.meta.url);
const { DatabaseSync: DatabaseSyncCtor } = requireNode('node:sqlite') as typeof import('node:sqlite');

export type UserRole = 'admin' | 'teacher' | 'student';
export type AppId = 'financial-algebra' | 'algebra2-practice' | 'game-24';

export const ALL_APP_IDS: readonly AppId[] = [
  'financial-algebra',
  'algebra2-practice',
  'game-24',
] as const;

export const APP_CATALOG: ReadonlyArray<{
  id: AppId;
  name: string;
  shortName: string;
  description: string;
  badge: string;
}> = [
  {
    id: 'financial-algebra',
    name: 'Financial Algebra Simulator',
    shortName: 'Financial Algebra',
    description: 'Six-tier career-to-business-owner simulator with paper proofs, 2026 taxes, loans, and quadratic profit modeling.',
    badge: '6 Tiers • 18 Skills',
  },
  {
    id: 'algebra2-practice',
    name: 'Algebra 2 Practice Webapp',
    shortName: 'Algebra 2 Practice',
    description: 'Scaffolded practice in quadratics, exponentials, logarithms, piecewise/rational functions, and linear systems.',
    badge: '5 Skill Tracks',
  },
  {
    id: 'game-24',
    name: '24 Game Applet',
    shortName: '24 Game',
    description: 'Fast-paced mental math fluency game: combine all 4 dealt cards exactly once using +, −, ×, ÷ to make 24.',
    badge: 'Easy • Med • Hard',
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
  if (resolved !== ':memory:') {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }
  const db = new DatabaseSyncCtor(resolved);
  db.exec('PRAGMA foreign_keys = ON;');
  if (resolved !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  initSchema(db);
  seedDefaults(db);
  return db;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      account_number TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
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
      enabled_apps_json TEXT NOT NULL,
      created_at TEXT NOT NULL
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
      delta_points INTEGER NOT NULL,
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
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS store_redemptions (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      item_title TEXT NOT NULL,
      cost_points INTEGER NOT NULL,
      student_account_number TEXT NOT NULL REFERENCES users(account_number) ON DELETE CASCADE,
      teacher_account_number TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'fulfilled', 'cancelled')),
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );
  `);
}

function seedDefaults(db: DatabaseSync) {
  const now = new Date().toISOString();

  // Seed default point rules (INSERT OR IGNORE keeps admin edits intact)
  const insertRule = db.prepare(`
    INSERT OR IGNORE INTO point_rules (rule_key, app_id, label, description, points)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const r of DEFAULT_POINT_RULES) {
    insertRule.run(r.rule_key, r.app_id, r.label, r.description, r.points);
  }

  // Seed default Admin (900001 / Admin2026) and Teacher (800001 / Teach2026) if no users exist
  const countRow = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
  if (countRow.c === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?, ?)
    `);
    insertUser.run('900001', 'admin', hashPassword('Admin2026'), 'Admin2026', null, 'system', now);
    insertUser.run('800001', 'teacher', hashPassword('Teach2026'), 'Teach2026', null, '900001', now);

    // Starter class for Teacher 800001 with all 3 apps enabled
    db.prepare(`
      INSERT INTO classes (id, name, teacher_account_number, enabled_apps_json, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      'cls-starter-1',
      'Period 1 — Financial Algebra',
      '800001',
      JSON.stringify(ALL_APP_IDS),
      now
    );

    // Two sample classroom store items
    const insertItem = db.prepare(`
      INSERT INTO store_items (id, teacher_account_number, title, description, cost_points, stock, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);
    insertItem.run('item-hw-pass', '800001', 'Homework Late Pass', 'Turn in one practice assignment 24 hours late with zero penalty.', 100, null, now);
    insertItem.run('item-music-pass', '800001', 'Headphone Day Pass', 'Listen to music during independent Paper Audit Log work time.', 50, 20, now);
  }
}

export function generateUniqueNumericAccount(
  db: DatabaseSync,
  options: { prefix?: string; sequential?: boolean; cursor?: { value: number } } = {}
): string {
  const cleanPrefix = (options.prefix ?? '').replace(/\D/g, '').slice(0, 6);
  const existsStmt = db.prepare('SELECT 1 FROM users WHERE account_number = ?');

  if (options.sequential) {
    const seqDigits = cleanPrefix.length > 0 ? Math.max(3, 6 - cleanPrefix.length) : 6;
    const base = cleanPrefix.length > 0 ? 1 : 100001;
    let cur = options.cursor?.value ?? base;
    for (let tries = 0; tries < 50000; tries++) {
      const candidate = cleanPrefix.length > 0
        ? `${cleanPrefix}${String(cur).padStart(seqDigits, '0')}`
        : String(cur);
      cur++;
      if (!existsStmt.get(candidate)) {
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
    if (!existsStmt.get(candidate)) {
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
