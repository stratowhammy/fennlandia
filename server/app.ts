import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  ALL_APP_IDS,
  ALL_CURRENCY_CODES,
  APP_CATALOG,
  CURRENCY_BY_APP,
  CURRENCY_BY_CODE,
  addMonthsIso,
  escapeCsvCell,
  generateAlphanumericPassword,
  generateSessionToken,
  generateUniqueNumericAccount,
  hashPassword,
  isValidAccountNumber,
  isValidAlphanumericPassword,
  purgeExpiredClassNotes,
  verifyPassword,
  type AppId,
  type CurrencyCode,
  type UserRole,
} from './db';
import {
  appendPdfBuffers,
  buildPdfFromUploads,
  isJpegBuffer,
  isPdfBuffer,
  mergeSubmissionsToPdf,
  rotatePdfPagesClockwise,
} from './pdfTools';
import { asDbClient, type DbClient } from './dbAdapter';
import { buildBackupExport } from './exports';
import {
  AUCTION_DURATION_MS,
  AUTO_BID_INTERVAL_MS,
  BROWN_POUND_START_RATIO,
  STORE_MAX_PER_CYCLE,
  buyAuctionAllotment,
  convertCurrency,
  creditWallet,
  debitWallet,
  ensureUserHoldings,
  exchangeCurrency,
  finishAuctionAllotment,
  getCurrencyRates,
  getEcMarketPrices,
  getRateFor,
  getWallets,
  isValidCurrencyCode,
  sellExtraCredit,
  settleAuction,
  tickAuctions,
  toFormativeEquivalent,
  type AuctionType,
  type EcType,
} from './market';
import { createSetRoomManager, type SetRoomMode } from './setRooms';
import { getUserBankerAssignments } from './banking';
import { mountBankingAndSimRoutes } from './bankingRoutes';
import { mountWorldMapRoutes } from './worldMapRoutes';
import { mountGovernanceRoutes } from './governanceRoutes';
import {
  assertFundsNotFrozen,
  getActiveFreezeForUser,
  getMayorRegionId,
  getUserPoliceClassIds,
} from './police';

interface UserRow {
  account_number: string;
  role: UserRole;
  password_hash: string;
  initial_password: string | null;
  class_id: string | null;
  platform_points: number;
  created_by: string | null;
  created_at: string;
  password_changed_at: string | null;
  last_login_at: string | null;
  login_count: number;
}

interface ClassRow {
  id: string;
  name: string;
  teacher_account_number: string;
  police_account_number?: string | null;
  enabled_apps_json: string;
  created_at: string;
  notes_expires_at: string | null;
  notes_expiration_enabled: number;
  archived: number;
  archived_at: string | null;
}

interface AuthedRequest extends Request {
  user?: UserRow;
  token?: string;
}

function parseAppList(raw: string): AppId[] {
  try {
    const arr = JSON.parse(raw) as string[];
    return arr.filter((id): id is AppId => (ALL_APP_IDS as readonly string[]).includes(id));
  } catch {
    return [...ALL_APP_IDS];
  }
}

async function resolveEnabledApps(db: DbClient, user: UserRow): Promise<{
  enabledApps: AppId[];
  classApps: AppId[];
  overrides: Record<string, boolean>;
}> {
  if (user.role !== 'student') {
    return { enabledApps: [...ALL_APP_IDS], classApps: [...ALL_APP_IDS], overrides: {} };
  }
  let classApps: AppId[] = [...ALL_APP_IDS];
  if (user.class_id) {
    const cls = await db.get<{ enabled_apps_json: string }>('SELECT enabled_apps_json FROM classes WHERE id = ?', user.class_id);
    if (cls) {
      classApps = parseAppList(cls.enabled_apps_json);
    }
  }
  const overrideRows = await db.all<{ app_id: string; enabled: number }>(
    'SELECT app_id, enabled FROM user_app_overrides WHERE account_number = ?',
    user.account_number
  );

  const overrides: Record<string, boolean> = {};
  for (const row of overrideRows) {
    if ((ALL_APP_IDS as readonly string[]).includes(row.app_id)) {
      overrides[row.app_id] = row.enabled === 1;
    }
  }

  const enabledApps = ALL_APP_IDS.filter((appId) => {
    if (appId in overrides) return overrides[appId];
    return classApps.includes(appId);
  });

  return { enabledApps, classApps, overrides };
}

async function sanitizeUser(db: DbClient, user: UserRow) {
  const { enabledApps, classApps, overrides } = await resolveEnabledApps(db, user);
  let className: string | null = null;
  let teacherAccountNumber: string | null = null;
  if (user.class_id) {
    const cls = await db.get<{ name: string; teacher_account_number: string }>(
      'SELECT name, teacher_account_number FROM classes WHERE id = ?',
      user.class_id
    );
    if (cls) {
      className = cls.name;
      teacherAccountNumber = cls.teacher_account_number;
    }
  }
  const policeClassIds = await getUserPoliceClassIds(db, user.account_number);
  const mayorRegionId = user.role === 'mayor' ? await getMayorRegionId(db, user.account_number) : null;
  const activeFreeze = await getActiveFreezeForUser(db, user.account_number);
  return {
    accountNumber: user.account_number,
    role: user.role,
    classId: user.class_id,
    className,
    teacherAccountNumber,
    primaryBankId: (user as UserRow & { primary_bank_id?: string | null }).primary_bank_id ?? 'bank-national-reserve',
    marginEnabled: Boolean((user as UserRow & { margin_enabled?: number | boolean }).margin_enabled),
    isBanker: (await getUserBankerAssignments(db, user.account_number)).length > 0,
    bankerBanks: await getUserBankerAssignments(db, user.account_number),
    isPolice: policeClassIds.length > 0,
    policeClassIds,
    mayorRegionId,
    activeFreeze,
    platformPoints: user.platform_points,
    wallets: await getWallets(db, user.account_number),
    ecHoldings: await ensureUserHoldings(db, user.account_number),
    enabledApps,
    classApps,
    appOverrides: overrides,
    passwordChanged: Boolean(user.password_changed_at),
    createdAt: user.created_at,
    lastLoginAt: user.last_login_at,
    loginCount: user.login_count,
  };
}

export function createApp(dbOrSqlite: DbClient | DatabaseSync) {
  const db = asDbClient(dbOrSqlite);
  const app = express();
  const defaultJsonParser = express.json({ limit: '2mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/submissions/pdf' || req.path === '/api/world/admin/backups/restore-upload') return next();
    return defaultJsonParser(req, res, next);
  });
  const setRooms = createSetRoomManager(db);

  const requireAuth = async (req: AuthedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const session = await db.get<{ account_number: string; expires_at: string }>(
      'SELECT account_number, expires_at FROM sessions WHERE token = ?',
      token
    );
    if (!session || new Date(session.expires_at).getTime() < Date.now()) {
      if (session) await db.run('DELETE FROM sessions WHERE token = ?', token);
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    const user = await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', session.account_number);
    if (!user) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }
    req.user = user;
    req.token = token;
    next();
  };

  const requireRole = (...roles: UserRole[]) => {
    return (req: AuthedRequest, res: Response, next: NextFunction) => {
      if (!req.user || !roles.includes(req.user.role)) {
        res.status(403).json({ error: 'Permission denied for your role.' });
        return;
      }
      next();
    };
  };

  function canManageClass(user: UserRow, cls: ClassRow): boolean {
    if (user.role === 'admin') return true;
    return user.role === 'teacher' && cls.teacher_account_number === user.account_number;
  }

  async function canManageStudent(user: UserRow, student: UserRow): Promise<boolean> {
    if (student.role !== 'student') return false;
    if (user.role === 'admin') return true;
    if (user.role !== 'teacher' || !student.class_id) return false;
    const cls = await db.get<{ teacher_account_number: string }>(
      'SELECT teacher_account_number FROM classes WHERE id = ?',
      student.class_id
    );
    return cls?.teacher_account_number === user.account_number;
  }

  // ---- Health & App Catalog ----
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, apps: APP_CATALOG });
  });

  // ---- Auth ----
  app.post('/api/auth/login', async (req, res) => {
    const accountNumber = String(req.body?.accountNumber ?? '').trim().replace(/^#/, '').replace(/\s+/g, '');
    const password = String(req.body?.password ?? '').trim();
    if (!/^\d+$/.test(accountNumber)) {
      res.status(400).json({ error: 'Account number must contain digits only.' });
      return;
    }
    const user = await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', accountNumber);
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid account number or password.' });
      return;
    }

    const now = new Date().toISOString();
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const token = generateSessionToken();

    await db.run(
      'INSERT INTO sessions (token, account_number, created_at, expires_at) VALUES (?, ?, ?, ?)',
      token,
      user.account_number,
      now,
      expires
    );
    await db.run(
      'UPDATE users SET last_login_at = ?, login_count = login_count + 1 WHERE account_number = ?',
      now,
      user.account_number
    );
    const updated = (await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', user.account_number))!;

    res.json({
      token,
      user: await sanitizeUser(db, updated),
      apps: APP_CATALOG,
    });
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthedRequest, res) => {
    if (req.token) {
      await db.run('DELETE FROM sessions WHERE token = ?', req.token);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    res.json({
      user: await sanitizeUser(db, req.user!),
      apps: APP_CATALOG,
    });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.user!;
    const currentPassword = String(req.body?.currentPassword ?? '').trim();
    const newPassword = String(req.body?.newPassword ?? '').trim();

    if (!isValidAlphanumericPassword(newPassword)) {
      res.status(400).json({ error: 'New password must be 4–32 letters and/or numbers only.' });
      return;
    }
    if (!verifyPassword(currentPassword, user.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newPassword === currentPassword) {
      res.status(400).json({ error: 'New password must be different from your current password.' });
      return;
    }

    const now = new Date().toISOString();
    await db.run(
      'UPDATE users SET password_hash = ?, initial_password = NULL, password_changed_at = ? WHERE account_number = ?',
      hashPassword(newPassword),
      now,
      user.account_number
    );

    res.json({ ok: true, passwordChangedAt: now });
  });

  // ---- Admin-Only Endpoints ----
  app.get('/api/admin/overview', requireAuth, requireRole('admin'), async (_req, res) => {
    const teachers = Number(((await db.get<{ c: number | string }>("SELECT COUNT(*) as c FROM users WHERE role = 'teacher'"))?.c) ?? 0);
    const students = Number(((await db.get<{ c: number | string }>("SELECT COUNT(*) as c FROM users WHERE role = 'student'"))?.c) ?? 0);
    const classes = Number(((await db.get<{ c: number | string }>('SELECT COUNT(*) as c FROM classes'))?.c) ?? 0);
    const totalPointsAwarded = Number(
      ((await db.get<{ s: number | string }>('SELECT COALESCE(SUM(delta_points), 0) as s FROM point_transactions WHERE delta_points > 0'))?.s) ?? 0
    );
    const totalRedemptions = Number(((await db.get<{ c: number | string }>('SELECT COUNT(*) as c FROM store_redemptions'))?.c) ?? 0);
    res.json({ teachers, students, classes, totalPointsAwarded, totalRedemptions });
  });

  app.get('/api/admin/teachers', requireAuth, requireRole('admin'), async (_req, res) => {
    const rows = await db.all<UserRow>("SELECT * FROM users WHERE role = 'teacher' ORDER BY created_at DESC");
    const teachers = [];
    for (const t of rows) {
      const cc = await db.get<{ c: number | string }>(
        'SELECT COUNT(*) as c FROM classes WHERE teacher_account_number = ?',
        t.account_number
      );
      const sc = await db.get<{ c: number | string }>(
        `SELECT COUNT(*) as c FROM users u
         JOIN classes c ON u.class_id = c.id
         WHERE c.teacher_account_number = ? AND u.role = 'student'`,
        t.account_number
      );
      teachers.push({
        accountNumber: t.account_number,
        initialPassword: t.initial_password,
        passwordChanged: Boolean(t.password_changed_at),
        classCount: Number(cc?.c ?? 0),
        studentCount: Number(sc?.c ?? 0),
        createdAt: t.created_at,
        lastLoginAt: t.last_login_at,
        loginCount: t.login_count,
      });
    }
    res.json({ teachers });
  });

  app.post('/api/admin/teachers', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const count = Math.max(1, Math.min(25, Math.floor(Number(req.body?.count) || 1)));
    const prefix = String(req.body?.prefix ?? '8').replace(/\D/g, '').slice(0, 4);
    const created: Array<{ accountNumber: string; password: string; createdAt: string }> = [];
    const now = new Date().toISOString();

    for (let i = 0; i < count; i++) {
      const accountNumber = await generateUniqueNumericAccount(db, { prefix, sequential: false });
      const password = generateAlphanumericPassword(8);
      await db.run(
        `INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
         VALUES (?, 'teacher', ?, ?, NULL, 0, ?, ?)`,
        accountNumber,
        hashPassword(password),
        password,
        req.user!.account_number,
        now
      );
      created.push({ accountNumber, password, createdAt: now });
    }

    res.status(201).json({ created });
  });

  app.get('/api/admin/teachers.csv', requireAuth, requireRole('admin'), async (_req, res) => {
    const rows = await db.all<UserRow>("SELECT * FROM users WHERE role = 'teacher' ORDER BY created_at DESC");
    const header = 'account_number,role,initial_password,password_changed,created_at,offline_teacher_name';
    const lines = rows.map((t) =>
      [
        escapeCsvCell(t.account_number),
        'teacher',
        escapeCsvCell(t.initial_password ?? '(changed)'),
        t.password_changed_at ? 'yes' : 'no',
        escapeCsvCell(t.created_at),
        '',
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="teachers-key.csv"');
    res.send([header, ...lines].join('\r\n'));
  });

  app.get('/api/admin/point-rules', requireAuth, async (_req, res) => {
    const rules = await db.all('SELECT * FROM point_rules ORDER BY app_id, rule_key');
    res.json({ rules });
  });

  app.put('/api/admin/point-rules', requireAuth, requireRole('admin'), async (req, res) => {
    const rules = Array.isArray(req.body?.rules) ? req.body.rules : [];
    for (const r of rules) {
      const key = String(r?.rule_key ?? '');
      const pts = Math.max(0, Math.min(10000, Math.floor(Number(r?.points) || 0)));
      if (key) await db.run('UPDATE point_rules SET points = ? WHERE rule_key = ?', pts, key);
    }
    const updated = await db.all('SELECT * FROM point_rules ORDER BY app_id, rule_key');
    res.json({ rules: updated });
  });

  // ---- Classes & Student Accounts (Teacher scoped to own classes; Admin sees all) ----
  app.get('/api/classes', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    await purgeExpiredClassNotes(db);
    const rows =
      req.user!.role === 'admin'
        ? await db.all<ClassRow>('SELECT * FROM classes ORDER BY created_at DESC')
        : await db.all<ClassRow>(
            'SELECT * FROM classes WHERE teacher_account_number = ? ORDER BY created_at DESC',
            req.user!.account_number
          );

    const classes = [];
    for (const c of rows) {
      const cnt = await db.get<{ c: number | string }>(
        "SELECT COUNT(*) as c FROM users WHERE class_id = ? AND role = 'student'",
        c.id
      );
      classes.push({
        id: c.id,
        name: c.name,
        teacherAccountNumber: c.teacher_account_number,
        policeAccountNumber: c.police_account_number ?? c.teacher_account_number,
        enabledApps: parseAppList(c.enabled_apps_json),
        studentCount: Number(cnt?.c ?? 0),
        createdAt: c.created_at,
        notesExpiresAt: c.notes_expires_at,
        notesExpirationEnabled: Number(c.notes_expiration_enabled ?? 1) === 1,
        archived: Number(c.archived ?? 0) === 1,
        archivedAt: c.archived_at,
      });
    }
    res.json({ classes });
  });

  app.post('/api/classes', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const name = String(req.body?.name ?? '').trim();
    if (!name) {
      res.status(400).json({ error: 'Class name is required.' });
      return;
    }
    const classSize = Math.max(0, Math.min(100, Math.floor(Number(req.body?.classSize) || 0)));
    const prefix = String(req.body?.prefix ?? '').replace(/\D/g, '').slice(0, 6);
    const sequential = Boolean(req.body?.sequential);
    const rawApps = Array.isArray(req.body?.enabledApps) ? req.body.enabledApps : [...ALL_APP_IDS];
    const enabledApps = rawApps.filter((id: string): id is AppId => (ALL_APP_IDS as readonly string[]).includes(id));

    const now = new Date().toISOString();
    const notesExpiresAt = addMonthsIso(now, 6);
    const classId = `cls-${crypto.randomBytes(6).toString('hex')}`;
    await db.run(
      `INSERT INTO classes (id, name, teacher_account_number, police_account_number, enabled_apps_json, created_at, notes_expires_at, notes_expiration_enabled, archived, archived_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, NULL)`,
      classId,
      name,
      req.user!.account_number,
      req.user!.account_number,
      JSON.stringify(enabledApps),
      now,
      notesExpiresAt
    );

    const createdAccounts: Array<{ accountNumber: string; password: string }> = [];
    const cursor = { value: prefix ? 1 : 100001 };

    for (let i = 0; i < classSize; i++) {
      const accountNumber = await generateUniqueNumericAccount(db, { prefix, sequential, cursor });
      const password = generateAlphanumericPassword(8);
      await db.run(
        `INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
         VALUES (?, 'student', ?, ?, ?, 0, ?, ?)`,
        accountNumber,
        hashPassword(password),
        password,
        classId,
        req.user!.account_number,
        now
      );
      createdAccounts.push({ accountNumber, password });
    }

    res.status(201).json({
      class: {
        id: classId,
        name,
        teacherAccountNumber: req.user!.account_number,
        policeAccountNumber: req.user!.account_number,
        enabledApps,
        studentCount: createdAccounts.length,
        createdAt: now,
        notesExpiresAt,
        notesExpirationEnabled: true,
        archived: false,
        archivedAt: null,
      },
      createdAccounts,
    });
  });

  app.put('/api/classes/:classId/expiration', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const cls = await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', String(req.params.classId));
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    if (!canManageClass(req.user!, cls)) {
      res.status(403).json({ error: 'You do not manage this class.' });
      return;
    }

    const enabled = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : Number(cls.notes_expiration_enabled ?? 1) === 1;
    let nextExpiresAt: string | null = cls.notes_expires_at;

    if (req.body?.expiresAt !== undefined) {
      const raw = req.body.expiresAt === null ? '' : String(req.body.expiresAt).trim();
      if (!raw) {
        nextExpiresAt = enabled ? addMonthsIso(cls.created_at, 6) : null;
      } else {
        const isoCandidate = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T23:59:59.999Z` : raw;
        const parsed = new Date(isoCandidate);
        if (Number.isNaN(parsed.getTime())) {
          res.status(400).json({ error: 'Invalid expiration date.' });
          return;
        }
        nextExpiresAt = parsed.toISOString();
      }
    } else if (enabled && !nextExpiresAt) {
      nextExpiresAt = addMonthsIso(cls.created_at, 6);
    }

    let nextArchived = Number(cls.archived ?? 0);
    let nextArchivedAt: string | null = cls.archived_at;
    if (req.body?.archived === false) {
      nextArchived = 0;
      nextArchivedAt = null;
    }

    await db.run(
      'UPDATE classes SET notes_expiration_enabled = ?, notes_expires_at = ?, archived = ?, archived_at = ? WHERE id = ?',
      enabled ? 1 : 0,
      nextExpiresAt,
      nextArchived,
      nextArchivedAt,
      cls.id
    );

    const updated = (await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', cls.id))!;
    res.json({
      class: {
        id: updated.id,
        name: updated.name,
        notesExpiresAt: updated.notes_expires_at,
        notesExpirationEnabled: Number(updated.notes_expiration_enabled ?? 1) === 1,
        archived: Number(updated.archived ?? 0) === 1,
        archivedAt: updated.archived_at,
      },
    });
  });

  app.put('/api/classes/:classId/apps', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const cls = await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', String(req.params.classId));
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    if (!canManageClass(req.user!, cls)) {
      res.status(403).json({ error: 'You do not manage this class.' });
      return;
    }
    const rawApps = Array.isArray(req.body?.enabledApps) ? req.body.enabledApps : [];
    const enabledApps = rawApps.filter((id: string): id is AppId => (ALL_APP_IDS as readonly string[]).includes(id));
    await db.run('UPDATE classes SET enabled_apps_json = ? WHERE id = ?', JSON.stringify(enabledApps), cls.id);
    res.json({ ok: true, enabledApps });
  });

  app.get('/api/classes/:classId/accounts', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const cls = await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', String(req.params.classId));
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    if (!canManageClass(req.user!, cls)) {
      res.status(403).json({ error: 'You do not manage this class.' });
      return;
    }
    const users = await db.all<UserRow>(
      "SELECT * FROM users WHERE class_id = ? AND role = 'student' ORDER BY account_number ASC",
      cls.id
    );

    const accounts = [];
    for (const u of users) {
      const sanitized = await sanitizeUser(db, u);
      const progRows = await db.all<{ app_id: string; state_json: string; updated_at: string }>(
        'SELECT app_id, state_json, updated_at FROM app_progress WHERE account_number = ?',
        u.account_number
      );
      const progressSummary: Record<string, unknown> = {};
      for (const p of progRows) {
        try {
          const parsed = JSON.parse(p.state_json);
          if (p.app_id === 'financial-algebra') {
            progressSummary[p.app_id] = {
              tier: parsed.currentTier ?? 1,
              masteryPoints: parsed.masteryPoints ?? 0,
              updatedAt: p.updated_at,
            };
          } else if (p.app_id === 'algebra2-practice') {
            progressSummary[p.app_id] = {
              totalSolved: parsed.totalSolved ?? 0,
              totalAttempts: parsed.totalAttempts ?? 0,
              updatedAt: p.updated_at,
            };
          } else if (p.app_id === 'game-24') {
            progressSummary[p.app_id] = {
              totalSolved: parsed.totalSolved ?? 0,
              bestStreak: parsed.bestStreak ?? 0,
              updatedAt: p.updated_at,
            };
          } else if (p.app_id === 'set-game') {
            progressSummary[p.app_id] = {
              soloSolved: parsed.soloSolved ?? 0,
              bestStreak: parsed.bestStreak ?? 0,
              updatedAt: p.updated_at,
            };
          } else if (p.app_id === 'crossroads-simulator') {
            const cash = Number(parsed.cashChecking ?? 0) + Number(parsed.cashSavings ?? 0);
            const inv =
              Number(parsed.hsaBalance ?? 0) +
              Number(parsed.retirement401k ?? 0) +
              Number(parsed.investmentBrokerage ?? 0);
            const debt =
              Number(parsed.creditCardBalance ?? 0) +
              Number(parsed.autoLoanBalance ?? 0) +
              Number(parsed.studentLoanBalance ?? 0);
            const netWorthCents = Math.round((cash + inv - debt) * 100);
            const log = Array.isArray(parsed.decisionLog) ? parsed.decisionLog : [];
            const completed = Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [];
            progressSummary[p.app_id] = {
              completedChaptersCount: completed.length,
              currentChapter: parsed.currentChapter ?? 1,
              persona: parsed.persona ?? 'Alex',
              netWorth: (netWorthCents / 100).toFixed(2),
              creditScore: parsed.creditScore ?? 650,
              cfpbScore: parsed.cfpbScore ?? 42,
              totalDecisions: log.length,
              optimalDecisions: log.filter((d: { isOptimal?: boolean }) => d?.isOptimal).length,
              skillStats: parsed.skillStats ?? {},
              recentDecisions: log.slice(-10).reverse(),
              updatedAt: p.updated_at,
            };
          } else if (p.app_id === 'calculus1-course') {
            const attempts = Number(parsed.totalAttempts ?? 0);
            const solved = Number(parsed.totalSolved ?? 0);
            progressSummary[p.app_id] = {
              chaptersWatchedCount: Number(parsed.chaptersWatchedCount ?? 0),
              chaptersMasteredCount: Number(parsed.chaptersMasteredCount ?? 0),
              totalSolved: solved,
              totalAttempts: attempts,
              accuracyPct: attempts > 0 ? Math.round((solved / attempts) * 100) : 0,
              bestStreak: Number(parsed.bestStreak ?? 0),
              timeSpentSeconds: Number(parsed.timeSpentSeconds ?? 0),
              updatedAt: p.updated_at,
            };
          }
        } catch {
          // Skip malformed JSON
        }
      }
      accounts.push({
        ...sanitized,
        initialPassword: u.initial_password,
        progressSummary,
      });
    }

    res.json({
      class: {
        id: cls.id,
        name: cls.name,
        enabledApps: parseAppList(cls.enabled_apps_json),
      },
      accounts,
    });
  });

  app.post('/api/classes/:classId/accounts', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const cls = await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', String(req.params.classId));
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    if (!canManageClass(req.user!, cls)) {
      res.status(403).json({ error: 'You do not manage this class.' });
      return;
    }
    const count = Math.max(1, Math.min(100, Math.floor(Number(req.body?.count) || 1)));
    const prefix = String(req.body?.prefix ?? '').replace(/\D/g, '').slice(0, 6);
    const sequential = Boolean(req.body?.sequential);
    const now = new Date().toISOString();

    const cursor = { value: prefix ? 1 : 100001 };
    const createdAccounts: Array<{ accountNumber: string; password: string }> = [];

    for (let i = 0; i < count; i++) {
      const accountNumber = await generateUniqueNumericAccount(db, { prefix, sequential, cursor });
      const password = generateAlphanumericPassword(8);
      await db.run(
        `INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
         VALUES (?, 'student', ?, ?, ?, 0, ?, ?)`,
        accountNumber,
        hashPassword(password),
        password,
        cls.id,
        req.user!.account_number,
        now
      );
      createdAccounts.push({ accountNumber, password });
    }
    res.status(201).json({ createdAccounts });
  });

  app.get('/api/classes/:classId/accounts.csv', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const cls = await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', String(req.params.classId));
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    if (!canManageClass(req.user!, cls)) {
      res.status(403).json({ error: 'You do not manage this class.' });
      return;
    }
    const users = await db.all<UserRow>(
      "SELECT * FROM users WHERE class_id = ? AND role = 'student' ORDER BY account_number ASC",
      cls.id
    );

    const header = [
      'class_name',
      'account_number',
      'initial_password',
      'password_changed',
      'created_at',
      'offline_student_name',
    ].join(',');
    const lines = users.map((u) =>
      [
        escapeCsvCell(cls.name),
        escapeCsvCell(u.account_number),
        escapeCsvCell(u.initial_password ?? '(changed by student)'),
        u.password_changed_at ? 'yes' : 'no',
        escapeCsvCell(u.created_at),
        '',
      ].join(',')
    );
    const safeName = cls.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="class-${safeName}-accounts-key.csv"`);
    res.send([header, ...lines].join('\r\n'));
  });

  app.put('/api/accounts/:accountNumber/apps', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    if (!isValidAccountNumber(num)) {
      res.status(400).json({ error: 'Invalid account number.' });
      return;
    }
    const student = await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', num);
    if (!student || !(await canManageStudent(req.user!, student))) {
      res.status(403).json({ error: 'Cannot manage this account.' });
      return;
    }
    const appId = String(req.body?.appId ?? '');
    if (!(ALL_APP_IDS as readonly string[]).includes(appId)) {
      res.status(400).json({ error: 'Invalid appId.' });
      return;
    }
    const enabled = req.body?.enabled;
    if (enabled === null || enabled === undefined) {
      await db.run('DELETE FROM user_app_overrides WHERE account_number = ? AND app_id = ?', num, appId);
    } else {
      await db.run(
        `INSERT INTO user_app_overrides (account_number, app_id, enabled)
         VALUES (?, ?, ?)
         ON CONFLICT(account_number, app_id) DO UPDATE SET enabled = excluded.enabled`,
        num,
        appId,
        enabled ? 1 : 0
      );
    }
    const updated = (await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', num))!;
    res.json({ user: await sanitizeUser(db, updated) });
  });

  app.post('/api/accounts/:accountNumber/reset-password', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    const student = await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', num);
    if (!student) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && !(await canManageStudent(req.user!, student))) {
      res.status(403).json({ error: 'Cannot reset this account password.' });
      return;
    }
    const newPassword = generateAlphanumericPassword(8);
    await db.run(
      'UPDATE users SET password_hash = ?, initial_password = ?, password_changed_at = NULL WHERE account_number = ?',
      hashPassword(newPassword),
      newPassword,
      num
    );
    res.json({ accountNumber: num, newPassword });
  });

  app.delete('/api/accounts/:accountNumber', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    const student = await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', num);
    if (!student) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && !(await canManageStudent(req.user!, student))) {
      res.status(403).json({ error: 'Cannot delete this account.' });
      return;
    }
    if (student.role === 'admin' || student.role === 'mayor') {
      res.status(400).json({ error: 'Cannot delete admin or mayor accounts.' });
      return;
    }
    await db.run('DELETE FROM users WHERE account_number = ?', num);
    res.json({ ok: true });
  });

  app.get('/api/accounts/:accountNumber/analytics', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    const student = await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', num);
    if (!student || !(await canManageStudent(req.user!, student))) {
      res.status(403).json({ error: 'Cannot view analytics for this account.' });
      return;
    }
    const progRows = await db.all<{ app_id: string; state_json: string; updated_at: string }>(
      'SELECT app_id, state_json, updated_at FROM app_progress WHERE account_number = ?',
      num
    );
    const apps: Record<string, { state: unknown; updatedAt: string }> = {};
    for (const p of progRows) {
      try {
        apps[p.app_id] = { state: JSON.parse(p.state_json), updatedAt: p.updated_at };
      } catch {
        // Skip invalid JSON
      }
    }
    const transactions = await db.all(
      'SELECT * FROM point_transactions WHERE account_number = ? ORDER BY created_at DESC LIMIT 50',
      num
    );
    const redemptions = await db.all(
      'SELECT * FROM store_redemptions WHERE student_account_number = ? ORDER BY created_at DESC LIMIT 50',
      num
    );

    res.json({
      user: await sanitizeUser(db, student),
      apps,
      transactions,
      redemptions,
    });
  });

  // ---- App Progress & Platform Points ----
  app.get('/api/apps/:appId/state', requireAuth, async (req: AuthedRequest, res) => {
    const appId = String(req.params.appId);
    if (!(ALL_APP_IDS as readonly string[]).includes(appId)) {
      res.status(400).json({ error: 'Unknown app.' });
      return;
    }
    const row = await db.get<{ state_json: string; updated_at: string }>(
      'SELECT state_json, updated_at FROM app_progress WHERE account_number = ? AND app_id = ?',
      req.user!.account_number,
      appId
    );
    if (!row) {
      res.json({ state: null, updatedAt: null });
      return;
    }
    res.json({ state: JSON.parse(row.state_json), updatedAt: row.updated_at });
  });

  app.put('/api/apps/:appId/state', requireAuth, async (req: AuthedRequest, res) => {
    const appId = String(req.params.appId);
    if (!(ALL_APP_IDS as readonly string[]).includes(appId)) {
      res.status(400).json({ error: 'Unknown app.' });
      return;
    }
    if (req.user!.role === 'student') {
      const { enabledApps } = await resolveEnabledApps(db, req.user!);
      if (!enabledApps.includes(appId as AppId)) {
        res.status(403).json({ error: 'This app is disabled for your account.' });
        return;
      }
    }
    const now = new Date().toISOString();
    const stateJson = JSON.stringify(req.body?.state ?? {});
    await db.run(
      `INSERT INTO app_progress (account_number, app_id, state_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(account_number, app_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
      req.user!.account_number,
      appId,
      stateJson,
      now
    );
    res.json({ ok: true, updatedAt: now });
  });

  app.post('/api/apps/:appId/award', requireAuth, async (req: AuthedRequest, res) => {
    const appId = String(req.params.appId);
    const ruleKey = String(req.body?.ruleKey ?? '');
    const reason = String(req.body?.reason ?? 'Task completed').slice(0, 160);

    const rule = await db.get<{ points: number; label: string }>(
      'SELECT * FROM point_rules WHERE rule_key = ? AND app_id = ?',
      ruleKey,
      appId
    );
    if (!rule) {
      res.status(404).json({ error: 'Point rule not found for this app.' });
      return;
    }

    const now = new Date().toISOString();
    const txId = `pt-${crypto.randomBytes(6).toString('hex')}`;
    const currency = CURRENCY_BY_APP[appId as AppId];
    const currencyCode: CurrencyCode = currency?.code ?? 'delta';
    if (rule.points > 0) {
      await db.run(
        'UPDATE users SET platform_points = platform_points + ? WHERE account_number = ?',
        rule.points,
        req.user!.account_number
      );
      await creditWallet(db, req.user!.account_number, currencyCode, rule.points);
      await db.run(
        `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        txId,
        req.user!.account_number,
        appId,
        ruleKey,
        currencyCode,
        rule.points,
        reason,
        now
      );
    }

    const updated = (await db.get<{ platform_points: number }>(
      'SELECT platform_points FROM users WHERE account_number = ?',
      req.user!.account_number
    ))!;
    res.json({
      awarded: rule.points,
      currencyCode,
      currencySymbol: CURRENCY_BY_CODE[currencyCode].symbol,
      wallets: await getWallets(db, req.user!.account_number),
      platformPoints: updated.platform_points,
    });
  });

  app.get('/api/points/history', requireAuth, async (req: AuthedRequest, res) => {
    const rows = await db.all(
      'SELECT * FROM point_transactions WHERE account_number = ? ORDER BY created_at DESC LIMIT 50',
      req.user!.account_number
    );
    res.json({
      platformPoints: req.user!.platform_points,
      wallets: await getWallets(db, req.user!.account_number),
      ecHoldings: await ensureUserHoldings(db, req.user!.account_number),
      transactions: rows,
    });
  });

  // ---- Classroom Store ----
  app.get('/api/store/items', requireAuth, async (req: AuthedRequest, res) => {
    await tickAuctions(db);
    const user = req.user!;
    let rows: unknown[] = [];
    if (user.role === 'student') {
      if (!user.class_id) {
        res.json({ items: [] });
        return;
      }
      const cls = await db.get<{ teacher_account_number: string }>(
        'SELECT teacher_account_number FROM classes WHERE id = ?',
        user.class_id
      );
      if (!cls) {
        res.json({ items: [] });
        return;
      }
      rows = await db.all(
        'SELECT * FROM store_items WHERE teacher_account_number = ? AND active = 1 ORDER BY cost_points ASC',
        cls.teacher_account_number
      );
    } else if (user.role === 'teacher') {
      rows = await db.all(
        'SELECT * FROM store_items WHERE teacher_account_number = ? ORDER BY created_at DESC',
        user.account_number
      );
    } else {
      rows = await db.all('SELECT * FROM store_items ORDER BY created_at DESC');
    }
    res.json({ items: rows });
  });

  app.post('/api/store/items', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const title = String(req.body?.title ?? '').trim().slice(0, 80);
    const description = String(req.body?.description ?? '').trim().slice(0, 240);
    const costPoints = Math.max(1, Math.min(100000, Math.floor(Number(req.body?.costPoints) || 0)));
    const rawStock = req.body?.stock;
    const stock = rawStock === null || rawStock === '' || rawStock === undefined ? null : Math.max(0, Math.floor(Number(rawStock)));
    if (!title || costPoints < 1) {
      res.status(400).json({ error: 'Title and positive point cost are required.' });
      return;
    }
    const id = `item-${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO store_items (id, teacher_account_number, title, description, cost_points, stock, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      id,
      req.user!.account_number,
      title,
      description,
      costPoints,
      stock,
      now
    );
    const item = await db.get('SELECT * FROM store_items WHERE id = ?', id);
    res.status(201).json({ item });
  });

  app.put('/api/store/items/:itemId', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const item = await db.get<{
      id: string;
      teacher_account_number: string;
      title: string;
      description: string;
      cost_points: number;
      stock: number | null;
      active: number;
    }>('SELECT * FROM store_items WHERE id = ?', String(req.params.itemId));
    if (!item) {
      res.status(404).json({ error: 'Store item not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && item.teacher_account_number !== req.user!.account_number) {
      res.status(403).json({ error: 'You do not own this store item.' });
      return;
    }
    const title = req.body?.title !== undefined ? String(req.body.title).trim().slice(0, 80) : item.title;
    const description = req.body?.description !== undefined ? String(req.body.description).trim().slice(0, 240) : item.description;
    const costPoints = req.body?.costPoints !== undefined ? Math.max(1, Math.floor(Number(req.body.costPoints))) : item.cost_points;
    const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : item.active;
    const stock =
      req.body?.stock === undefined
        ? item.stock
        : req.body.stock === null || req.body.stock === ''
          ? null
          : Math.max(0, Math.floor(Number(req.body.stock)));

    await db.run(
      'UPDATE store_items SET title = ?, description = ?, cost_points = ?, stock = ?, active = ? WHERE id = ?',
      title,
      description,
      costPoints,
      stock,
      active,
      item.id
    );
    res.json({ item: await db.get('SELECT * FROM store_items WHERE id = ?', item.id) });
  });

  app.delete('/api/store/items/:itemId', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const item = await db.get<{ id: string; teacher_account_number: string }>(
      'SELECT * FROM store_items WHERE id = ?',
      String(req.params.itemId)
    );
    if (!item) {
      res.status(404).json({ error: 'Store item not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && item.teacher_account_number !== req.user!.account_number) {
      res.status(403).json({ error: 'You do not own this store item.' });
      return;
    }
    await db.run('DELETE FROM store_items WHERE id = ?', item.id);
    res.json({ ok: true });
  });

  app.post('/api/store/redeem/:itemId', requireAuth, requireRole('student'), async (req: AuthedRequest, res) => {
    try {
      await assertFundsNotFrozen(db, req.user!.account_number);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Funds are frozen.' });
      return;
    }
    await tickAuctions(db);
    const student = req.user!;
    const item = await db.get<{
      id: string;
      teacher_account_number: string;
      title: string;
      cost_points: number;
      stock: number | null;
      ec_type?: EcType | null;
      auction_cycle_id?: string | null;
    }>('SELECT * FROM store_items WHERE id = ? AND active = 1', String(req.params.itemId));
    if (!item) {
      res.status(404).json({ error: 'Store item not available.' });
      return;
    }
    const cls = student.class_id
      ? await db.get<{ teacher_account_number: string }>('SELECT teacher_account_number FROM classes WHERE id = ?', student.class_id)
      : undefined;
    if (!cls || cls.teacher_account_number !== item.teacher_account_number) {
      res.status(403).json({ error: 'This item belongs to another teacher’s store.' });
      return;
    }

    if (item.stock !== null && item.stock <= 0) {
      res.status(400).json({ error: 'This item is out of stock.' });
      return;
    }

    if (item.ec_type && item.auction_cycle_id) {
      const cycleRow = await db.get<{ quantity_bought: number }>(
        'SELECT quantity_bought FROM ec_store_cycle_purchases WHERE auction_cycle_id = ? AND account_number = ?',
        item.auction_cycle_id,
        student.account_number
      );
      if ((cycleRow?.quantity_bought ?? 0) >= STORE_MAX_PER_CYCLE) {
        res.status(400).json({
          error: `Limit reached: you can buy at most ${STORE_MAX_PER_CYCLE} extra credit points from the store per auction cycle.`,
        });
        return;
      }
      const holdings = await ensureUserHoldings(db, student.account_number);
      const purchased = item.ec_type === 'formative' ? holdings.formativePurchased : holdings.summativePurchased;
      const cap = item.ec_type === 'formative' ? holdings.formativeCap : holdings.summativeCap;
      if (purchased + 1 > cap) {
        res.status(400).json({ error: `You have reached your ${item.ec_type} extra credit limit (${cap}).` });
        return;
      }
    }

    const rawCurrency = req.body?.currencyCode;
    const useWalletCurrency = typeof rawCurrency === 'string' && isValidCurrencyCode(rawCurrency);
    let paidCurrency: CurrencyCode = 'delta';
    let paidAmount = item.cost_points;

    if (useWalletCurrency) {
      paidCurrency = rawCurrency as CurrencyCode;
      const rates = await getCurrencyRates(db);
      paidAmount = convertCurrency(rates, item.cost_points, 'delta', paidCurrency);
      const deb = await debitWallet(db, student.account_number, paidCurrency, paidAmount);
      if (!deb.ok) {
        res.status(400).json({ error: deb.error });
        return;
      }
      await db.run(
        'UPDATE users SET platform_points = CASE WHEN platform_points - ? < 0 THEN 0 ELSE platform_points - ? END WHERE account_number = ?',
        item.cost_points,
        item.cost_points,
        student.account_number
      );
    } else {
      const deduct = await db.run(
        'UPDATE users SET platform_points = platform_points - ? WHERE account_number = ? AND platform_points >= ?',
        item.cost_points,
        student.account_number,
        item.cost_points
      );
      if (deduct.changes === 0) {
        res.status(400).json({ error: 'Not enough points for this reward.' });
        return;
      }
    }

    if (item.stock !== null) {
      await db.run('UPDATE store_items SET stock = stock - 1 WHERE id = ? AND stock > 0', item.id);
    }

    const now = new Date().toISOString();
    const redemptionId = `rdm-${crypto.randomBytes(6).toString('hex')}`;
    const isEcItem = Boolean(item.ec_type && item.auction_cycle_id);
    const initialStatus = isEcItem ? 'fulfilled' : 'pending';

    if (item.ec_type && item.auction_cycle_id) {
      await db.run(
        `INSERT INTO ec_store_cycle_purchases (auction_cycle_id, account_number, quantity_bought)
         VALUES (?, ?, 1)
         ON CONFLICT(auction_cycle_id, account_number)
         DO UPDATE SET quantity_bought = ec_store_cycle_purchases.quantity_bought + 1`,
        item.auction_cycle_id,
        student.account_number
      );
      if (item.ec_type === 'formative') {
        await db.run(
          'UPDATE user_ec_holdings SET formative_held = formative_held + 1, formative_purchased = formative_purchased + 1 WHERE account_number = ?',
          student.account_number
        );
      } else {
        await db.run(
          'UPDATE user_ec_holdings SET summative_held = summative_held + 1, summative_purchased = summative_purchased + 1 WHERE account_number = ?',
          student.account_number
        );
      }
    }

    await db.run(
      `INSERT INTO store_redemptions (id, item_id, item_title, cost_points, currency_code, paid_amount, student_account_number, teacher_account_number, status, created_at, resolved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      redemptionId,
      item.id,
      item.title,
      item.cost_points,
      paidCurrency,
      paidAmount,
      student.account_number,
      item.teacher_account_number,
      initialStatus,
      now,
      isEcItem ? now : null
    );

    const sym = CURRENCY_BY_CODE[paidCurrency].symbol;
    await db.run(
      `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
       VALUES (?, ?, 'store', NULL, ?, ?, ?, ?)`,
      `pt-${crypto.randomBytes(6).toString('hex')}`,
      student.account_number,
      paidCurrency,
      -paidAmount,
      `Redeemed: ${item.title} (${sym}${paidAmount})`,
      now
    );

    const updatedUser = (await db.get<{ platform_points: number }>(
      'SELECT platform_points FROM users WHERE account_number = ?',
      student.account_number
    ))!;
    const redemption = await db.get('SELECT * FROM store_redemptions WHERE id = ?', redemptionId);
    res.status(201).json({
      redemption,
      platformPoints: updatedUser.platform_points,
      wallets: await getWallets(db, student.account_number),
    });
  });

  app.get('/api/store/redemptions', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.user!;
    let rows: unknown[] = [];
    if (user.role === 'student') {
      rows = await db.all(
        'SELECT * FROM store_redemptions WHERE student_account_number = ? ORDER BY created_at DESC',
        user.account_number
      );
    } else if (user.role === 'teacher') {
      rows = await db.all(
        'SELECT * FROM store_redemptions WHERE teacher_account_number = ? ORDER BY created_at DESC',
        user.account_number
      );
    } else {
      rows = await db.all('SELECT * FROM store_redemptions ORDER BY created_at DESC');
    }
    res.json({ redemptions: rows });
  });

  app.put('/api/store/redemptions/:redemptionId', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const status = String(req.body?.status ?? '');
    if (status !== 'fulfilled' && status !== 'cancelled') {
      res.status(400).json({ error: 'Status must be fulfilled or cancelled.' });
      return;
    }
    const rdm = await db.get<{
      id: string;
      item_id: string;
      item_title: string;
      cost_points: number;
      student_account_number: string;
      teacher_account_number: string;
      status: string;
    }>('SELECT * FROM store_redemptions WHERE id = ?', String(req.params.redemptionId));
    if (!rdm) {
      res.status(404).json({ error: 'Redemption not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && rdm.teacher_account_number !== req.user!.account_number) {
      res.status(403).json({ error: 'Not your store redemption.' });
      return;
    }
    if (rdm.status !== 'pending') {
      res.status(400).json({ error: 'Redemption is already resolved.' });
      return;
    }

    const now = new Date().toISOString();
    await db.run('UPDATE store_redemptions SET status = ?, resolved_at = ? WHERE id = ?', status, now, rdm.id);

    if (status === 'cancelled') {
      await db.run(
        'UPDATE users SET platform_points = platform_points + ? WHERE account_number = ?',
        rdm.cost_points,
        rdm.student_account_number
      );
      const rdmFull = await db.get<{ currency_code?: string; paid_amount?: number }>(
        'SELECT currency_code, paid_amount FROM store_redemptions WHERE id = ?',
        rdm.id
      );
      if (rdmFull?.currency_code && isValidCurrencyCode(rdmFull.currency_code) && (rdmFull.paid_amount ?? 0) > 0) {
        await creditWallet(db, rdm.student_account_number, rdmFull.currency_code, rdmFull.paid_amount!);
      }
      await db.run('UPDATE store_items SET stock = stock + 1 WHERE id = ? AND stock IS NOT NULL', rdm.item_id);
      await db.run(
        `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
         VALUES (?, ?, 'store', NULL, ?, ?, ?, ?)`,
        `pt-${crypto.randomBytes(6).toString('hex')}`,
        rdm.student_account_number,
        rdmFull?.currency_code ?? 'delta',
        rdmFull?.paid_amount || rdm.cost_points,
        `Refunded: ${rdm.item_title}`,
        now
      );
    }

    res.json({ redemption: await db.get('SELECT * FROM store_redemptions WHERE id = ?', rdm.id) });
  });

  // ---- Multi-Currency Extra Credit Market & Auctions ----
  app.get('/api/market/overview', requireAuth, async (req: AuthedRequest, res) => {
    await tickAuctions(db);
    const user = req.user!;
    const { rates, ecMarket } = await getEcMarketPrices(db);
    const wallets = await getWallets(db, user.account_number);
    const holdings = await ensureUserHoldings(db, user.account_number);

    let auctions: unknown[] = [];
    if (user.role === 'student' && user.class_id) {
      const cls = await db.get<{ teacher_account_number: string }>(
        'SELECT teacher_account_number FROM classes WHERE id = ?',
        user.class_id
      );
      if (cls) {
        auctions = await db.all(
          'SELECT * FROM ec_auctions WHERE teacher_account_number = ? ORDER BY created_at DESC LIMIT 30',
          cls.teacher_account_number
        );
      }
    } else if (user.role === 'teacher') {
      auctions = await db.all(
        'SELECT * FROM ec_auctions WHERE teacher_account_number = ? ORDER BY created_at DESC LIMIT 30',
        user.account_number
      );
    } else {
      auctions = await db.all('SELECT * FROM ec_auctions ORDER BY created_at DESC LIMIT 50');
    }

    const allotments = await db.all(
      'SELECT * FROM ec_auction_allotments WHERE account_number = ? ORDER BY created_at DESC LIMIT 20',
      user.account_number
    );

    const priceHistory = (await db.all('SELECT * FROM ec_price_history ORDER BY created_at DESC LIMIT 40')).reverse();

    res.json({
      rates,
      ecMarket,
      wallets,
      holdings,
      auctions,
      allotments,
      priceHistory,
      serverNow: new Date().toISOString(),
    });
  });

  app.post('/api/market/exchange', requireAuth, async (req: AuthedRequest, res) => {
    const fromCode = String(req.body?.fromCurrency ?? '');
    const toCode = String(req.body?.toCurrency ?? '');
    const amount = Number(req.body?.amount);
    if (!isValidCurrencyCode(fromCode) || !isValidCurrencyCode(toCode)) {
      res.status(400).json({ error: 'Invalid currency selected.' });
      return;
    }
    const result = await exchangeCurrency(db, req.user!.account_number, fromCode, toCode, amount);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/market/auctions', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const rawType = String(req.body?.ecType ?? 'formative');
    const ecType: AuctionType =
      rawType === 'brown_pound'
        ? 'brown_pound'
        : rawType === 'summative'
          ? 'summative'
          : 'formative';
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const endsAt = new Date(nowMs + AUCTION_DURATION_MS).toISOString();

    if (ecType === 'brown_pound') {
      const allCurrencies = req.body?.allCurrencies === true;
      const requestedCurrency = String(req.body?.currencyCode ?? 'delta');
      const targetCurrencies: CurrencyCode[] = allCurrencies
        ? [...ALL_CURRENCY_CODES]
        : isValidCurrencyCode(requestedCurrency)
          ? [requestedCurrency]
          : ['delta'];

      const rates = await getCurrencyRates(db);
      const created: unknown[] = [];

      for (const cur of targetCurrencies) {
        const currentVal = getRateFor(rates, cur);
        const startingPrice = Math.max(0.01, Math.round(currentVal * BROWN_POUND_START_RATIO * 100) / 100);
        const id = `auc-${crypto.randomBytes(5).toString('hex')}`;
        await db.run(
          `INSERT INTO ec_auctions (id, teacher_account_number, ec_type, quantity, auction_currency, starting_price, status, created_at, ends_at)
           VALUES (?, ?, 'brown_pound', 1, ?, ?, 'open', ?, ?)`,
          id,
          req.user!.account_number,
          cur,
          startingPrice,
          now,
          endsAt
        );
        const row = await db.get('SELECT * FROM ec_auctions WHERE id = ?', id);
        if (row) created.push(row);
      }

      res.status(201).json({ auction: created[0], auctions: created });
      return;
    }

    const id = `auc-${crypto.randomBytes(5).toString('hex')}`;
    await db.run(
      `INSERT INTO ec_auctions (id, teacher_account_number, ec_type, quantity, auction_currency, starting_price, status, created_at, ends_at)
       VALUES (?, ?, ?, 12, NULL, NULL, 'open', ?, ?)`,
      id,
      req.user!.account_number,
      ecType,
      now,
      endsAt
    );
    res.status(201).json({ auction: await db.get('SELECT * FROM ec_auctions WHERE id = ?', id) });
  });

  app.post('/api/market/auctions/:id/bid', requireAuth, requireRole('student'), async (req: AuthedRequest, res) => {
    try {
      await assertFundsNotFrozen(db, req.user!.account_number);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Funds are frozen.' });
      return;
    }
    await tickAuctions(db);
    const auctionId = String(req.params.id);
    const currencyCode = String(req.body?.currencyCode ?? '');
    const amount = Math.round(Number(req.body?.amount) * 100) / 100;

    if (!isValidCurrencyCode(currencyCode) || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Enter a positive bid amount and valid currency.' });
      return;
    }

    const auction = await db.get<{
      id: string;
      teacher_account_number: string;
      ec_type: AuctionType;
      quantity: number;
      auction_currency: CurrencyCode | null;
      starting_price: number | null;
      status: string;
      highest_bid_amount: number | null;
      highest_bid_formative_eq: number | null;
    }>('SELECT * FROM ec_auctions WHERE id = ?', auctionId);
    if (!auction || auction.status !== 'open') {
      res.status(404).json({ error: 'Auction is not open for bidding.' });
      return;
    }

    const isBrownPound = auction.ec_type === 'brown_pound';
    if (isBrownPound && auction.auction_currency && currencyCode !== auction.auction_currency) {
      const meta = CURRENCY_BY_CODE[auction.auction_currency];
      res.status(400).json({
        error: `This Brown Pound auction accepts bids in ${meta.name} (${meta.symbol}) only.`,
      });
      return;
    }

    // Check student extra credit purchase limit (cap) for EC auctions only
    if (!isBrownPound) {
      const holdings = await ensureUserHoldings(db, req.user!.account_number);
      const purchased = auction.ec_type === 'formative' ? holdings.formativePurchased : holdings.summativePurchased;
      const cap = auction.ec_type === 'formative' ? holdings.formativeCap : holdings.summativeCap;
      if (purchased + 1 > cap) {
        res.status(400).json({ error: `You have reached your ${auction.ec_type} extra credit limit (${cap}).` });
        return;
      }
    }

    // No player may bid higher than they have in their account
    const wallets = await getWallets(db, req.user!.account_number);
    if (wallets[currencyCode] + 0.0001 < amount) {
      const sym = CURRENCY_BY_CODE[currencyCode].symbol;
      res.status(400).json({ error: `You cannot bid higher than your ${CURRENCY_BY_CODE[currencyCode].name} (${sym}) balance.` });
      return;
    }

    const rates = await getCurrencyRates(db);
    const formativeEq = toFormativeEquivalent(rates, amount, currencyCode);

    if (isBrownPound) {
      const sym = CURRENCY_BY_CODE[currencyCode].symbol;
      if (auction.highest_bid_amount === null) {
        const minOpening = auction.starting_price ?? 0.01;
        if (amount + 0.0001 < minOpening) {
          res.status(400).json({
            error: `Opening bid must be at least ${sym}${minOpening} (80% of current Brown Pound value).`,
          });
          return;
        }
      } else if (amount <= auction.highest_bid_amount) {
        res.status(400).json({
          error: `Your bid must exceed the current highest bid (${sym}${auction.highest_bid_amount}).`,
        });
        return;
      }
    } else {
      const currentHigh = auction.highest_bid_formative_eq ?? 0;
      if (formativeEq <= currentHigh) {
        res.status(400).json({
          error: `Your bid must exceed the current highest bid (${currentHigh.toFixed(2)} Formative value).`,
        });
        return;
      }
    }

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const nextAutoBidAt = new Date(nowMs + AUTO_BID_INTERVAL_MS).toISOString();

    await db.run(
      `INSERT INTO ec_bids (id, auction_id, account_number, currency_code, amount, formative_equivalent, is_automated, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      `bid-${crypto.randomBytes(5).toString('hex')}`,
      auctionId,
      req.user!.account_number,
      currencyCode,
      amount,
      formativeEq,
      now
    );

    await db.run(
      `UPDATE ec_auctions
       SET highest_bid_currency = ?, highest_bid_amount = ?, highest_bid_formative_eq = ?, highest_bidder = ?, next_auto_bid_at = ?
       WHERE id = ?`,
      currencyCode,
      amount,
      formativeEq,
      req.user!.account_number,
      nextAutoBidAt,
      auctionId
    );

    res.status(201).json({
      auction: await db.get('SELECT * FROM ec_auctions WHERE id = ?', auctionId),
    });
  });

  app.post('/api/market/auctions/:id/settle', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    await tickAuctions(db);
    const auctionId = String(req.params.id);
    const auc = await db.get<{ teacher_account_number: string }>(
      'SELECT teacher_account_number FROM ec_auctions WHERE id = ?',
      auctionId
    );
    if (!auc) {
      res.status(404).json({ error: 'Auction not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && auc.teacher_account_number !== req.user!.account_number) {
      res.status(403).json({ error: 'You do not manage this auction.' });
      return;
    }
    const result = await settleAuction(db, auctionId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/market/allotments/:id/buy', requireAuth, requireRole('student'), async (req: AuthedRequest, res) => {
    try {
      await assertFundsNotFrozen(db, req.user!.account_number);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Funds are frozen.' });
      return;
    }
    const qty = Number(req.body?.quantity);
    const currencyCode = String(req.body?.currencyCode ?? 'delta');
    if (!isValidCurrencyCode(currencyCode)) {
      res.status(400).json({ error: 'Invalid currency selected.' });
      return;
    }
    const result = await buyAuctionAllotment(db, String(req.params.id), req.user!.account_number, qty, currencyCode);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/market/allotments/:id/finish', requireAuth, requireRole('student'), async (req: AuthedRequest, res) => {
    const result = await finishAuctionAllotment(db, String(req.params.id), req.user!.account_number);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/market/ec/sell', requireAuth, requireRole('student'), async (req: AuthedRequest, res) => {
    const ecType: EcType = req.body?.ecType === 'summative' ? 'summative' : 'formative';
    const quantity = Number(req.body?.quantity);
    const receiveCurrency = String(req.body?.receiveCurrency ?? 'delta');
    if (!isValidCurrencyCode(receiveCurrency)) {
      res.status(400).json({ error: 'Invalid currency selected.' });
      return;
    }
    const result = await sellExtraCredit(db, req.user!.account_number, ecType, quantity, receiveCurrency);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.put('/api/accounts/:accountNumber/ec-caps', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    const student = await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', num);
    if (!student || !(await canManageStudent(req.user!, student))) {
      res.status(403).json({ error: 'Cannot update limits for this student.' });
      return;
    }
    const cur = await ensureUserHoldings(db, num);
    const formativeCap = req.body?.formativeCap !== undefined ? Math.max(0, Math.floor(Number(req.body.formativeCap))) : cur.formativeCap;
    const summativeCap = req.body?.summativeCap !== undefined ? Math.max(0, Math.floor(Number(req.body.summativeCap))) : cur.summativeCap;
    await db.run(
      'UPDATE user_ec_holdings SET formative_cap = ?, summative_cap = ? WHERE account_number = ?',
      formativeCap,
      summativeCap,
      num
    );
    res.json({ holdings: await ensureUserHoldings(db, num) });
  });

  // ---- SET Card Game Multiplayer Rooms & Solo Competitive Scoring ----
  app.get('/api/set/rooms', requireAuth, async (_req, res) => {
    res.json({ rooms: await setRooms.listRooms() });
  });

  app.post('/api/set/rooms', requireAuth, (req: AuthedRequest, res) => {
    const mode: SetRoomMode = req.body?.mode === 'single_deck' ? 'single_deck' : 'timed_infinite';
    const room = setRooms.createRoom({
      name: String(req.body?.name ?? 'Live Set Room'),
      hostAccountNumber: req.user!.account_number,
      mode,
      durationSeconds: Number(req.body?.durationSeconds ?? 300),
      minTableSize: Number(req.body?.minTableSize ?? 12),
    });
    res.status(201).json({ room: setRooms.serialize(room) });
  });

  app.get('/api/set/rooms/:id', requireAuth, async (req, res) => {
    const room = await setRooms.getRoom(String(req.params.id));
    if (!room) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    res.json({ room: setRooms.serialize(room) });
  });

  app.post('/api/set/rooms/:id/join', requireAuth, async (req: AuthedRequest, res) => {
    const room = await setRooms.joinRoom(String(req.params.id), req.user!.account_number);
    if (!room) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    res.json({ room: setRooms.serialize(room) });
  });

  app.post('/api/set/rooms/:id/start', requireAuth, (req: AuthedRequest, res) => {
    const isStaff = req.user!.role === 'admin' || req.user!.role === 'teacher';
    const result = setRooms.startRoom(String(req.params.id), req.user!.account_number, isStaff);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ room: setRooms.serialize(result.room) });
  });

  app.post('/api/set/rooms/:id/claim', requireAuth, async (req: AuthedRequest, res) => {
    const result = await setRooms.claimSet(
      String(req.params.id),
      req.user!.account_number,
      req.body?.cardIds
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      valid: result.valid,
      message: result.message,
      zetaAwarded: result.zetaAwarded,
      wallets: await getWallets(db, req.user!.account_number),
      room: setRooms.serialize(result.room),
    });
  });

  app.post('/api/set/solo/score', requireAuth, async (req: AuthedRequest, res) => {
    const secondsRemaining = Math.max(0, Math.min(60, Math.round(Number(req.body?.secondsRemaining) || 0)));
    const setsInBoard = Math.max(1, Math.min(3, Math.floor(Number(req.body?.setsInBoard) || 1)));
    const baseRow = await db.get<{ points: number }>("SELECT points FROM point_rules WHERE rule_key = 'set_solo_win'");
    const basePts = baseRow?.points ?? 10;
    const zetaAwarded = basePts + secondsRemaining;
    const now = new Date().toISOString();

    await creditWallet(db, req.user!.account_number, 'delta', zetaAwarded);
    await db.run(
      'UPDATE users SET platform_points = platform_points + ? WHERE account_number = ?',
      zetaAwarded,
      req.user!.account_number
    );
    await db.run(
      `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
       VALUES (?, ?, 'set-game', 'set_solo_win', 'delta', ?, ?, ?)`,
      `pt-${crypto.randomBytes(6).toString('hex')}`,
      req.user!.account_number,
      zetaAwarded,
      `Solo Set (${setsInBoard}-set board, ${secondsRemaining}s left)`,
      now
    );

    const updated = (await db.get<{ platform_points: number }>(
      'SELECT platform_points FROM users WHERE account_number = ?',
      req.user!.account_number
    ))!;
    res.json({
      zetaAwarded,
      platformPoints: updated.platform_points,
      wallets: await getWallets(db, req.user!.account_number),
    });
  });

  // ---- Paper Work PDF Submissions & Direct Teacher Feedback ----
  const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

  const canAccessSubmission = async (actor: UserRow, ownerAccountNumber: string): Promise<boolean> => {
    if (actor.role === 'admin') return true;
    if (actor.account_number === ownerAccountNumber) return true;
    if (actor.role === 'teacher') {
      const student = await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', ownerAccountNumber);
      if (student && (await canManageStudent(actor, student))) return true;
    }
    return false;
  };

  const sanitizePdfFilename = (raw: string): string => {
    const base = String(raw || 'paper-work.pdf')
      .replace(/[/\\]/g, '')
      .replace(/[^A-Za-z0-9._ -]/g, '_')
      .trim()
      .slice(0, 120);
    if (!base) return 'paper-work.pdf';
    return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
  };

  const formatSubmissionRow = async (row: {
    id: string;
    account_number: string;
    app_id: string;
    section_id: string;
    section_title: string;
    original_filename: string;
    size_bytes: number;
    student_note: string;
    created_at: string;
  }) => {
    const msgStats = await db.get<{ c: number | string }>(
      'SELECT COUNT(*) as c FROM submission_messages WHERE submission_id = ?',
      row.id
    );
    const latestMsg = await db.get<{
      id: string;
      sender_account_number: string;
      sender_role: string;
      body: string;
      created_at: string;
    }>(
      'SELECT id, sender_account_number, sender_role, body, created_at FROM submission_messages WHERE submission_id = ? ORDER BY created_at DESC LIMIT 1',
      row.id
    );

    return {
      id: row.id,
      accountNumber: row.account_number,
      appId: row.app_id,
      sectionId: row.section_id,
      sectionTitle: row.section_title,
      originalFilename: row.original_filename,
      sizeBytes: row.size_bytes,
      studentNote: row.student_note,
      createdAt: row.created_at,
      messageCount: Number(msgStats?.c ?? 0),
      latestMessage: latestMsg
        ? {
            id: latestMsg.id,
            senderAccountNumber: latestMsg.sender_account_number,
            senderRole: latestMsg.sender_role,
            body: latestMsg.body,
            createdAt: latestMsg.created_at,
          }
        : null,
    };
  };

  app.post(
    '/api/submissions/pdf',
    express.json({ limit: '30mb' }),
    requireAuth,
    async (req: AuthedRequest, res) => {
      const appId = String(req.body?.appId ?? '').trim();
      const sectionId = String(req.body?.sectionId ?? '').trim().slice(0, 80);
      const sectionTitle = String(req.body?.sectionTitle ?? '').trim().slice(0, 160);
      const studentNote = String(req.body?.studentNote ?? '').trim().slice(0, 1000);

      if (!appId || !sectionId || !sectionTitle) {
        res.status(400).json({ error: 'App, section, and section title are required.' });
        return;
      }

      const rawFiles: Array<{ filename: string; dataBase64: string }> = Array.isArray(req.body?.files) && req.body.files.length > 0
        ? req.body.files.map((f: { filename?: string; dataBase64?: string }) => ({
            filename: String(f?.filename ?? 'paper-work.pdf'),
            dataBase64: String(f?.dataBase64 ?? '').trim(),
          }))
        : req.body?.dataBase64
          ? [{ filename: String(req.body?.filename ?? 'paper-work.pdf'), dataBase64: String(req.body.dataBase64).trim() }]
          : [];

      if (rawFiles.length === 0) {
        res.status(400).json({ error: 'Please select a PDF or JPG file to upload.' });
        return;
      }
      if (rawFiles.length > 20) {
        res.status(400).json({ error: 'Please upload up to 20 files at a time.' });
        return;
      }

      const decodedFiles: Array<{ filename: string; buffer: Buffer }> = [];
      let totalInputBytes = 0;

      for (const rf of rawFiles) {
        let b64 = rf.dataBase64;
        if (!b64) {
          res.status(400).json({ error: `Uploaded file "${rf.filename}" appears to be empty.` });
          return;
        }
        if (b64.includes(',')) b64 = b64.slice(b64.indexOf(',') + 1);
        const buf = Buffer.from(b64, 'base64');
        if (buf.length === 0) {
          res.status(400).json({ error: `Uploaded file "${rf.filename}" appears to be empty.` });
          return;
        }
        if (buf.length > MAX_PDF_BYTES) {
          res.status(400).json({ error: `File "${rf.filename}" must be 10 MB or smaller.` });
          return;
        }
        if (!isPdfBuffer(buf) && !isJpegBuffer(buf)) {
          res.status(400).json({ error: 'Only valid PDF (.pdf) and JPG (.jpg, .jpeg) files are allowed.' });
          return;
        }
        totalInputBytes += buf.length;
        if (totalInputBytes > 25 * 1024 * 1024) {
          res.status(400).json({ error: 'Total upload size must be 25 MB or smaller per batch.' });
          return;
        }
        decodedFiles.push({ filename: rf.filename, buffer: buf });
      }

      // Immediately convert JPG(s)/scans to 100 DPI greyscale PDF and auto-rotate upright;
      // OCR is used strictly for orientation and discarded immediately. Raw originals are never stored.
      let convertedPdf: Buffer;
      let convertedJpgCount = 0;
      let rotatedPagesCount = 0;
      try {
        const built = await buildPdfFromUploads(decodedFiles);
        convertedPdf = built.pdfBuffer;
        convertedJpgCount = built.convertedCount;
        rotatedPagesCount = built.rotatedCount;
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Could not process uploaded files.' });
        return;
      } finally {
        decodedFiles.length = 0;
      }

      const rawFirstName = rawFiles[0].filename.replace(/\.(jpe?g)$/i, '.pdf');
      const filename = sanitizePdfFilename(rawFirstName);
      const now = new Date().toISOString();

      // Append onto existing section PDF for this student when one already exists
      const existing = await db.get<{
        id: string;
        original_filename: string;
        pdf_data: Uint8Array;
        student_note: string;
      }>(
        `SELECT id, original_filename, pdf_data, student_note
         FROM pdf_submissions
         WHERE account_number = ? AND app_id = ? AND section_id = ?
         ORDER BY created_at DESC LIMIT 1`,
        req.user!.account_number,
        appId,
        sectionId
      );

      if (existing) {
        let mergedPdf: Buffer;
        try {
          mergedPdf = await appendPdfBuffers(Buffer.from(existing.pdf_data), convertedPdf);
        } catch {
          res.status(400).json({ error: 'Could not append to the existing PDF in this section.' });
          return;
        }
        const mergedNote = studentNote
          ? existing.student_note
            ? `${existing.student_note}\n${studentNote}`.slice(0, 1000)
            : studentNote
          : existing.student_note;

        await db.run(
          `UPDATE pdf_submissions
           SET pdf_data = ?, size_bytes = ?, student_note = ?, ocr_text = '', created_at = ?
           WHERE id = ?`,
          new Uint8Array(mergedPdf),
          mergedPdf.length,
          mergedNote,
          now,
          existing.id
        );

        res.status(200).json({
          appended: true,
          convertedJpgCount,
          rotatedPagesCount,
          submission: await formatSubmissionRow({
            id: existing.id,
            account_number: req.user!.account_number,
            app_id: appId,
            section_id: sectionId,
            section_title: sectionTitle,
            original_filename: existing.original_filename,
            size_bytes: mergedPdf.length,
            student_note: mergedNote,
            created_at: now,
          }),
        });
        return;
      }

      const id = `pdf-${crypto.randomBytes(6).toString('hex')}`;
      await db.run(
        `INSERT INTO pdf_submissions (id, account_number, app_id, section_id, section_title, original_filename, size_bytes, pdf_data, student_note, ocr_text, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)`,
        id,
        req.user!.account_number,
        appId,
        sectionId,
        sectionTitle,
        filename,
        convertedPdf.length,
        new Uint8Array(convertedPdf),
        studentNote,
        now
      );

      res.status(201).json({
        appended: false,
        convertedJpgCount,
        rotatedPagesCount,
        submission: await formatSubmissionRow({
          id,
          account_number: req.user!.account_number,
          app_id: appId,
          section_id: sectionId,
          section_title: sectionTitle,
          original_filename: filename,
          size_bytes: convertedPdf.length,
          student_note: studentNote,
          created_at: now,
        }),
      });
    }
  );

  app.get('/api/submissions/mine', requireAuth, async (req: AuthedRequest, res) => {
    const appId = req.query.appId ? String(req.query.appId) : null;
    const sectionId = req.query.sectionId ? String(req.query.sectionId) : null;

    let sql = `
      SELECT id, account_number, app_id, section_id, section_title, original_filename, size_bytes, student_note, created_at
      FROM pdf_submissions
      WHERE account_number = ?
    `;
    const params: string[] = [req.user!.account_number];
    if (appId) {
      sql += ' AND app_id = ?';
      params.push(appId);
    }
    if (sectionId) {
      sql += ' AND section_id = ?';
      params.push(sectionId);
    }
    sql += ' ORDER BY created_at DESC';

    const rows = await db.all<{
      id: string;
      account_number: string;
      app_id: string;
      section_id: string;
      section_title: string;
      original_filename: string;
      size_bytes: number;
      student_note: string;
      created_at: string;
    }>(sql, ...params);

    const submissions = await Promise.all(rows.map(formatSubmissionRow));
    res.json({ submissions });
  });

  app.get('/api/submissions/class/:classId', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const cls = await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', String(req.params.classId));
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    if (!canManageClass(req.user!, cls)) {
      res.status(403).json({ error: 'You do not manage this class.' });
      return;
    }

    const appId = req.query.appId ? String(req.query.appId) : null;
    const sectionId = req.query.sectionId ? String(req.query.sectionId) : null;

    let sql = `
      SELECT p.id, p.account_number, p.app_id, p.section_id, p.section_title, p.original_filename, p.size_bytes, p.student_note, p.created_at
      FROM pdf_submissions p
      INNER JOIN users u ON u.account_number = p.account_number
      WHERE u.class_id = ?
    `;
    const params: string[] = [cls.id];
    if (appId) {
      sql += ' AND p.app_id = ?';
      params.push(appId);
    }
    if (sectionId) {
      sql += ' AND p.section_id = ?';
      params.push(sectionId);
    }
    sql += ' ORDER BY p.created_at DESC';

    const rows = await db.all<{
      id: string;
      account_number: string;
      app_id: string;
      section_id: string;
      section_title: string;
      original_filename: string;
      size_bytes: number;
      student_note: string;
      created_at: string;
    }>(sql, ...params);

    const formatted = await Promise.all(rows.map(formatSubmissionRow));
    const groupMap = new Map<
      string,
      { sectionId: string; sectionTitle: string; appId: string; submissionCount: number; studentSet: Set<string> }
    >();
    for (const s of formatted) {
      const key = `${s.appId}::${s.sectionId}`;
      const existing = groupMap.get(key) ?? {
        sectionId: s.sectionId,
        sectionTitle: s.sectionTitle,
        appId: s.appId,
        submissionCount: 0,
        studentSet: new Set<string>(),
      };
      existing.submissionCount += 1;
      existing.studentSet.add(s.accountNumber);
      groupMap.set(key, existing);
    }

    const bySection = Array.from(groupMap.values())
      .map((g) => ({
        sectionId: g.sectionId,
        sectionTitle: g.sectionTitle,
        appId: g.appId,
        submissionCount: g.submissionCount,
        studentAccounts: Array.from(g.studentSet).sort(),
      }))
      .sort((a, b) => a.sectionTitle.localeCompare(b.sectionTitle));

    res.json({ submissions: formatted, bySection });
  });

  app.get('/api/submissions/:submissionId/file', requireAuth, async (req: AuthedRequest, res) => {
    const row = await db.get<{ account_number: string; original_filename: string; pdf_data: Uint8Array }>(
      'SELECT account_number, original_filename, pdf_data FROM pdf_submissions WHERE id = ?',
      String(req.params.submissionId)
    );
    if (!row) {
      res.status(404).json({ error: 'PDF submission not found.' });
      return;
    }
    if (!(await canAccessSubmission(req.user!, row.account_number))) {
      res.status(403).json({ error: 'You do not have access to this PDF.' });
      return;
    }

    const buf = Buffer.from(row.pdf_data);
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `${disposition}; filename="${sanitizePdfFilename(row.original_filename)}"`);
    res.send(buf);
  });

  app.get('/api/submissions/:submissionId/messages', requireAuth, async (req: AuthedRequest, res) => {
    const sub = await db.get<{ id: string; account_number: string }>(
      'SELECT id, account_number FROM pdf_submissions WHERE id = ?',
      String(req.params.submissionId)
    );
    if (!sub) {
      res.status(404).json({ error: 'PDF submission not found.' });
      return;
    }
    if (!(await canAccessSubmission(req.user!, sub.account_number))) {
      res.status(403).json({ error: 'You do not have access to this feedback thread.' });
      return;
    }

    const rows = await db.all<{
      id: string;
      submission_id: string;
      sender_account_number: string;
      sender_role: string;
      body: string;
      created_at: string;
    }>(
      'SELECT id, submission_id, sender_account_number, sender_role, body, created_at FROM submission_messages WHERE submission_id = ? ORDER BY created_at ASC',
      sub.id
    );

    res.json({
      messages: rows.map((m) => ({
        id: m.id,
        submissionId: m.submission_id,
        senderAccountNumber: m.sender_account_number,
        senderRole: m.sender_role,
        body: m.body,
        createdAt: m.created_at,
      })),
    });
  });

  app.post('/api/submissions/:submissionId/messages', requireAuth, async (req: AuthedRequest, res) => {
    const sub = await db.get<{ id: string; account_number: string }>(
      'SELECT id, account_number FROM pdf_submissions WHERE id = ?',
      String(req.params.submissionId)
    );
    if (!sub) {
      res.status(404).json({ error: 'PDF submission not found.' });
      return;
    }
    if (!(await canAccessSubmission(req.user!, sub.account_number))) {
      res.status(403).json({ error: 'You cannot send messages on this submission.' });
      return;
    }

    const body = String(req.body?.body ?? '').trim();
    if (!body || body.length > 2000) {
      res.status(400).json({ error: 'Message must be between 1 and 2,000 characters.' });
      return;
    }

    const id = `msg-${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO submission_messages (id, submission_id, sender_account_number, sender_role, body, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      id,
      sub.id,
      req.user!.account_number,
      req.user!.role,
      body,
      now
    );

    res.status(201).json({
      message: {
        id,
        submissionId: sub.id,
        senderAccountNumber: req.user!.account_number,
        senderRole: req.user!.role,
        body,
        createdAt: now,
      },
    });
  });

  app.delete('/api/submissions/class/:classId', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const classId = String(req.params.classId);
    const cls = await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', classId);
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    const del = await db.run(
      `DELETE FROM pdf_submissions
       WHERE account_number IN (SELECT account_number FROM users WHERE class_id = ?)`,
      classId
    );
    res.json({ ok: true, classId, deletedCount: del.changes });
  });

  // Bulk PDF Export: Entire class notes for one chapter/mod section
  app.get(
    '/api/submissions/export/class/:classId/section/:sectionId.pdf',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthedRequest, res) => {
      await purgeExpiredClassNotes(db);
      const classId = String(req.params.classId);
      const sectionId = String(req.params.sectionId);
      const appId = req.query.appId ? String(req.query.appId) : null;

      const cls = await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', classId);
      if (!cls) {
        res.status(404).json({ error: 'Class not found.' });
        return;
      }
      if (!canManageClass(req.user!, cls)) {
        res.status(403).json({ error: 'You do not manage this class.' });
        return;
      }

      let sql = `
        SELECT p.account_number, p.section_title, p.original_filename, p.created_at, p.pdf_data
        FROM pdf_submissions p
        INNER JOIN users u ON u.account_number = p.account_number
        WHERE u.class_id = ? AND p.section_id = ?
      `;
      const params: string[] = [classId, sectionId];
      if (appId) {
        sql += ' AND p.app_id = ?';
        params.push(appId);
      }
      sql += ' ORDER BY u.account_number ASC, p.created_at ASC';

      const rows = await db.all<{
        account_number: string;
        section_title: string;
        original_filename: string;
        created_at: string;
        pdf_data: Uint8Array;
      }>(sql, ...params);

      if (rows.length === 0) {
        res.status(404).json({ error: 'No notes uploaded for this section yet.' });
        return;
      }

      const merged = await mergeSubmissionsToPdf(
        rows.map((r) => ({
          accountNumber: r.account_number,
          sectionTitle: r.section_title,
          originalFilename: r.original_filename,
          createdAt: r.created_at,
          pdfData: Buffer.from(r.pdf_data),
        })),
        `${cls.name} — ${rows[0].section_title}`
      );
      const fname = sanitizePdfFilename(`class-${cls.id}-section-${sectionId}-notes.pdf`);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
      res.send(merged);
    }
  );

  // Bulk PDF Export: All chapters/mods uploaded by one student
  app.get(
    '/api/submissions/export/student/:accountNumber.pdf',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthedRequest, res) => {
      await purgeExpiredClassNotes(db);
      const accountNumber = String(req.params.accountNumber).trim();
      const appId = req.query.appId ? String(req.query.appId) : null;

      const student = await db.get<UserRow>('SELECT * FROM users WHERE account_number = ?', accountNumber);
      if (!student) {
        res.status(404).json({ error: 'Student account not found.' });
        return;
      }
      if (!(await canAccessSubmission(req.user!, student.account_number))) {
        res.status(403).json({ error: 'You do not have access to this student’s notes.' });
        return;
      }

      let sql = `
        SELECT account_number, section_title, original_filename, created_at, pdf_data
        FROM pdf_submissions
        WHERE account_number = ?
      `;
      const params: string[] = [accountNumber];
      if (appId) {
        sql += ' AND app_id = ?';
        params.push(appId);
      }
      sql += ' ORDER BY app_id ASC, section_id ASC, created_at ASC';

      const rows = await db.all<{
        account_number: string;
        section_title: string;
        original_filename: string;
        created_at: string;
        pdf_data: Uint8Array;
      }>(sql, ...params);

      if (rows.length === 0) {
        res.status(404).json({ error: 'This student has not uploaded any notes yet.' });
        return;
      }

      const merged = await mergeSubmissionsToPdf(
        rows.map((r) => ({
          accountNumber: r.account_number,
          sectionTitle: r.section_title,
          originalFilename: r.original_filename,
          createdAt: r.created_at,
          pdfData: Buffer.from(r.pdf_data),
        })),
        `Student #${accountNumber} — Complete Notes`
      );
      const fname = sanitizePdfFilename(`student-${accountNumber}-all-notes.pdf`);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
      res.send(merged);
    }
  );

  // Bulk PDF Export: Entire class comprehensive notes sequentially by student & section
  app.get(
    '/api/submissions/export/class/:classId/all.pdf',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthedRequest, res) => {
      await purgeExpiredClassNotes(db);
      const classId = String(req.params.classId);
      const appId = req.query.appId ? String(req.query.appId) : null;

      const cls = await db.get<ClassRow>('SELECT * FROM classes WHERE id = ?', classId);
      if (!cls) {
        res.status(404).json({ error: 'Class not found.' });
        return;
      }
      if (!canManageClass(req.user!, cls)) {
        res.status(403).json({ error: 'You do not manage this class.' });
        return;
      }

      let sql = `
        SELECT p.account_number, p.section_title, p.original_filename, p.created_at, p.pdf_data
        FROM pdf_submissions p
        INNER JOIN users u ON u.account_number = p.account_number
        WHERE u.class_id = ?
      `;
      const params: string[] = [classId];
      if (appId) {
        sql += ' AND p.app_id = ?';
        params.push(appId);
      }
      sql += ' ORDER BY u.account_number ASC, p.app_id ASC, p.section_id ASC, p.created_at ASC';

      const rows = await db.all<{
        account_number: string;
        section_title: string;
        original_filename: string;
        created_at: string;
        pdf_data: Uint8Array;
      }>(sql, ...params);

      if (rows.length === 0) {
        res.status(404).json({ error: 'No notes uploaded for this class yet.' });
        return;
      }

      const merged = await mergeSubmissionsToPdf(
        rows.map((r) => ({
          accountNumber: r.account_number,
          sectionTitle: r.section_title,
          originalFilename: r.original_filename,
          createdAt: r.created_at,
          pdfData: Buffer.from(r.pdf_data),
        })),
        `${cls.name} — Complete Class Notes`
      );
      const fname = sanitizePdfFilename(`class-${cls.id}-all-notes.pdf`);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
      res.send(merged);
    }
  );

  app.post('/api/submissions/:submissionId/rotate', requireAuth, async (req: AuthedRequest, res) => {
    const sub = await db.get<{ id: string; account_number: string; pdf_data: Uint8Array }>(
      'SELECT id, account_number, pdf_data FROM pdf_submissions WHERE id = ?',
      String(req.params.submissionId)
    );
    if (!sub) {
      res.status(404).json({ error: 'PDF submission not found.' });
      return;
    }
    if (!(await canAccessSubmission(req.user!, sub.account_number))) {
      res.status(403).json({ error: 'You do not have access to this PDF.' });
      return;
    }
    const rawDeg = Number(req.body?.degrees ?? 90);
    const deltaDeg: 90 | 180 | 270 =
      rawDeg === 180 || rawDeg === 270 ? rawDeg : 90;
    try {
      const rotated = await rotatePdfPagesClockwise(Buffer.from(sub.pdf_data), deltaDeg);
      await db.run(
        'UPDATE pdf_submissions SET pdf_data = ?, size_bytes = ? WHERE id = ?',
        new Uint8Array(rotated),
        rotated.length,
        sub.id
      );
      res.json({ ok: true, sizeBytes: rotated.length, rotatedDegrees: deltaDeg });
    } catch {
      res.status(400).json({ error: 'Could not rotate this PDF.' });
    }
  });

  app.delete('/api/submissions/:submissionId', requireAuth, async (req: AuthedRequest, res) => {
    const sub = await db.get<{ id: string; account_number: string }>(
      'SELECT id, account_number FROM pdf_submissions WHERE id = ?',
      String(req.params.submissionId)
    );
    if (!sub) {
      res.status(404).json({ error: 'PDF submission not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && req.user!.account_number !== sub.account_number) {
      res.status(403).json({ error: 'Only the student who uploaded this PDF can remove it.' });
      return;
    }
    await db.run('DELETE FROM pdf_submissions WHERE id = ?', sub.id);
    res.json({ ok: true });
  });

  // ---- Granular JSON Backup Exports ----
  const sendJsonBackup = (res: express.Response, filename: string, payload: unknown) => {
    const safeName = filename.replace(/[^A-Za-z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.send(JSON.stringify(payload, null, 2));
  };

  const dateStamp = () => new Date().toISOString().slice(0, 10);

  // Student (or any signed-in user): export everything linked to their own account
  app.get('/api/exports/me.json', requireAuth, async (req: AuthedRequest, res) => {
    const includePdfs = req.query.includePdfs !== '0';
    const me = req.user!;
    const payload = await buildBackupExport(db, {
      scope: me.role === 'student' ? 'student' : 'individual',
      exportedBy: { accountNumber: me.account_number, role: me.role },
      accountNumbers: [me.account_number],
      includePdfs,
    });
    sendJsonBackup(res, `fennlandia-backup-account-${me.account_number}-${dateStamp()}.json`, payload);
  });

  // Teacher (own class) or Admin (any class): export full class backup
  app.get('/api/exports/class/:classId.json', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const classId = String(req.params.classId);
    const cls = await db.get<{ id: string; name: string; teacher_account_number: string }>(
      'SELECT id, name, teacher_account_number FROM classes WHERE id = ?',
      classId
    );
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && cls.teacher_account_number !== req.user!.account_number) {
      res.status(403).json({ error: 'You can only export backups for your own classes.' });
      return;
    }
    const studentRows = await db.all<{ account_number: string }>(
      "SELECT account_number FROM users WHERE class_id = ? AND role = 'student' ORDER BY account_number ASC",
      classId
    );
    const includePdfs = req.query.includePdfs !== '0';
    const payload = await buildBackupExport(db, {
      scope: 'class',
      exportedBy: { accountNumber: req.user!.account_number, role: req.user!.role },
      accountNumbers: studentRows.map((r) => r.account_number),
      classIds: [classId],
      teacherAccountNumbers: [cls.teacher_account_number],
      includePdfs,
      scopeMetadata: {
        classId: cls.id,
        className: cls.name,
        teacherAccountNumber: cls.teacher_account_number,
      },
    });
    sendJsonBackup(res, `fennlandia-backup-class-${classId}-${dateStamp()}.json`, payload);
  });

  // Teacher (own roster) or Admin (any teacher's roster via ?teacher=): export all students across classes
  app.get('/api/exports/teacher/roster.json', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const requestedTeacher = typeof req.query.teacher === 'string' ? req.query.teacher.trim() : '';
    const targetTeacher =
      req.user!.role === 'admin' && requestedTeacher ? requestedTeacher : req.user!.account_number;

    const teacherRow = await db.get<{ account_number: string; role: UserRole }>(
      'SELECT account_number, role FROM users WHERE account_number = ?',
      targetTeacher
    );
    if (!teacherRow || (teacherRow.role !== 'teacher' && teacherRow.role !== 'admin')) {
      res.status(404).json({ error: 'Teacher account not found.' });
      return;
    }

    const classRows = await db.all<{ id: string }>(
      'SELECT id FROM classes WHERE teacher_account_number = ? ORDER BY created_at ASC',
      targetTeacher
    );
    const classIds = classRows.map((c) => c.id);

    const accountSet = new Set<string>();
    for (const cid of classIds) {
      const rows = await db.all<{ account_number: string }>(
        "SELECT account_number FROM users WHERE class_id = ? AND role = 'student'",
        cid
      );
      for (const r of rows) accountSet.add(r.account_number);
    }
    const createdByTeacher = await db.all<{ account_number: string }>(
      "SELECT account_number FROM users WHERE created_by = ? AND role = 'student'",
      targetTeacher
    );
    for (const r of createdByTeacher) accountSet.add(r.account_number);

    const includePdfs = req.query.includePdfs !== '0';
    const payload = await buildBackupExport(db, {
      scope: 'teacher_roster',
      exportedBy: { accountNumber: req.user!.account_number, role: req.user!.role },
      accountNumbers: Array.from(accountSet),
      classIds,
      teacherAccountNumbers: [targetTeacher],
      includePdfs,
      scopeMetadata: {
        teacherAccountNumber: targetTeacher,
        classCount: classIds.length,
      },
    });
    sendJsonBackup(res, `fennlandia-backup-roster-${targetTeacher}-${dateStamp()}.json`, payload);
  });

  // Teacher (own student) or Admin (any individual user): export one account
  app.get('/api/exports/account/:accountNumber.json', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedRequest, res) => {
    const accountNumber = String(req.params.accountNumber).trim();
    const target = await db.get<{
      account_number: string;
      role: UserRole;
      class_id: string | null;
      created_by: string | null;
    }>('SELECT account_number, role, class_id, created_by FROM users WHERE account_number = ?', accountNumber);
    if (!target) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (req.user!.role !== 'admin') {
      const cls = target.class_id
        ? await db.get<{ teacher_account_number: string }>(
            'SELECT teacher_account_number FROM classes WHERE id = ?',
            target.class_id
          )
        : undefined;
      const owned =
        target.role === 'student' &&
        (cls?.teacher_account_number === req.user!.account_number || target.created_by === req.user!.account_number);
      if (!owned) {
        res.status(403).json({ error: 'You can only export backups for students in your classes.' });
        return;
      }
    }
    const includePdfs = req.query.includePdfs !== '0';
    const payload = await buildBackupExport(db, {
      scope: 'individual',
      exportedBy: { accountNumber: req.user!.account_number, role: req.user!.role },
      accountNumbers: [target.account_number],
      includePdfs,
      scopeMetadata: { targetAccountNumber: target.account_number, targetRole: target.role },
    });
    sendJsonBackup(res, `fennlandia-backup-account-${target.account_number}-${dateStamp()}.json`, payload);
  });

  // Admin only: export the entire site of users and platform data
  app.get('/api/exports/admin/all.json', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const allUsers = await db.all<{ account_number: string }>(
      'SELECT account_number FROM users ORDER BY role ASC, account_number ASC'
    );
    const includePdfs = req.query.includePdfs !== '0';
    const payload = await buildBackupExport(db, {
      scope: 'all_users',
      exportedBy: { accountNumber: req.user!.account_number, role: req.user!.role },
      accountNumbers: allUsers.map((u) => u.account_number),
      includeAllPlatformRecords: true,
      includePdfs,
      scopeMetadata: { scope: 'entire_site' },
    });
    sendJsonBackup(res, `fennlandia-backup-all-users-${dateStamp()}.json`, payload);
  });

  mountBankingAndSimRoutes(app, db, requireAuth, requireRole);
  mountWorldMapRoutes(app, db, requireAuth, requireRole);
  mountGovernanceRoutes(app, db, requireAuth, requireRole);

  return app;
}
