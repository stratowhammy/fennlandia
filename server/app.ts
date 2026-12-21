import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  ALL_APP_IDS,
  APP_CATALOG,
  CURRENCY_BY_APP,
  CURRENCY_BY_CODE,
  escapeCsvCell,
  generateAlphanumericPassword,
  generateSessionToken,
  generateUniqueNumericAccount,
  hashPassword,
  isValidAccountNumber,
  isValidAlphanumericPassword,
  verifyPassword,
  type AppId,
  type CurrencyCode,
  type UserRole,
} from './db';
import {
  AUCTION_DURATION_MS,
  AUTO_BID_INTERVAL_MS,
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
  getWallets,
  isValidCurrencyCode,
  sellExtraCredit,
  settleAuction,
  tickAuctions,
  toFormativeEquivalent,
  type EcType,
} from './market';
import { createSetRoomManager, type SetRoomMode } from './setRooms';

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
  enabled_apps_json: string;
  created_at: string;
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

function resolveEnabledApps(db: DatabaseSync, user: UserRow): {
  enabledApps: AppId[];
  classApps: AppId[];
  overrides: Record<string, boolean>;
} {
  if (user.role !== 'student') {
    return { enabledApps: [...ALL_APP_IDS], classApps: [...ALL_APP_IDS], overrides: {} };
  }
  let classApps: AppId[] = [...ALL_APP_IDS];
  if (user.class_id) {
    const cls = db.prepare('SELECT enabled_apps_json FROM classes WHERE id = ?').get(user.class_id) as
      | { enabled_apps_json: string }
      | undefined;
    if (cls) {
      classApps = parseAppList(cls.enabled_apps_json);
    }
  }
  const overrideRows = db
    .prepare('SELECT app_id, enabled FROM user_app_overrides WHERE account_number = ?')
    .all(user.account_number) as Array<{ app_id: string; enabled: number }>;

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

function sanitizeUser(db: DatabaseSync, user: UserRow) {
  const { enabledApps, classApps, overrides } = resolveEnabledApps(db, user);
  let className: string | null = null;
  let teacherAccountNumber: string | null = null;
  if (user.class_id) {
    const cls = db
      .prepare('SELECT name, teacher_account_number FROM classes WHERE id = ?')
      .get(user.class_id) as { name: string; teacher_account_number: string } | undefined;
    if (cls) {
      className = cls.name;
      teacherAccountNumber = cls.teacher_account_number;
    }
  }
  return {
    accountNumber: user.account_number,
    role: user.role,
    classId: user.class_id,
    className,
    teacherAccountNumber,
    platformPoints: user.platform_points,
    wallets: getWallets(db, user.account_number),
    ecHoldings: ensureUserHoldings(db, user.account_number),
    enabledApps,
    classApps,
    appOverrides: overrides,
    passwordChanged: Boolean(user.password_changed_at),
    createdAt: user.created_at,
    lastLoginAt: user.last_login_at,
    loginCount: user.login_count,
  };
}

export function createApp(db: DatabaseSync) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  const setRooms = createSetRoomManager(db);

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const session = db
      .prepare('SELECT account_number, expires_at FROM sessions WHERE token = ?')
      .get(token) as { account_number: string; expires_at: string } | undefined;
    if (!session || new Date(session.expires_at).getTime() < Date.now()) {
      if (session) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    const user = db
      .prepare('SELECT * FROM users WHERE account_number = ?')
      .get(session.account_number) as UserRow | undefined;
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

  function canManageStudent(user: UserRow, student: UserRow): boolean {
    if (student.role !== 'student') return false;
    if (user.role === 'admin') return true;
    if (user.role !== 'teacher' || !student.class_id) return false;
    const cls = db
      .prepare('SELECT teacher_account_number FROM classes WHERE id = ?')
      .get(student.class_id) as { teacher_account_number: string } | undefined;
    return cls?.teacher_account_number === user.account_number;
  }

  // ---- Health & App Catalog ----
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, apps: APP_CATALOG });
  });

  // ---- Auth ----
  app.post('/api/auth/login', (req, res) => {
    const accountNumber = String(req.body?.accountNumber ?? '').trim().replace(/^#/, '').replace(/\s+/g, '');
    const password = String(req.body?.password ?? '').trim();
    if (!/^\d+$/.test(accountNumber)) {
      res.status(400).json({ error: 'Account number must contain digits only.' });
      return;
    }
    const user = db
      .prepare('SELECT * FROM users WHERE account_number = ?')
      .get(accountNumber) as UserRow | undefined;
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid account number or password.' });
      return;
    }

    const now = new Date().toISOString();
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const token = generateSessionToken();

    db.prepare('INSERT INTO sessions (token, account_number, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
      token,
      user.account_number,
      now,
      expires
    );
    db.prepare('UPDATE users SET last_login_at = ?, login_count = login_count + 1 WHERE account_number = ?').run(
      now,
      user.account_number
    );
    const updated = db.prepare('SELECT * FROM users WHERE account_number = ?').get(user.account_number) as unknown as UserRow;

    res.json({
      token,
      user: sanitizeUser(db, updated),
      apps: APP_CATALOG,
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.token) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(req.token);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      user: sanitizeUser(db, req.user!),
      apps: APP_CATALOG,
    });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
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
    // Account number is immutable; clear initial_password once user sets their own password
    db.prepare(
      'UPDATE users SET password_hash = ?, initial_password = NULL, password_changed_at = ? WHERE account_number = ?'
    ).run(hashPassword(newPassword), now, user.account_number);

    res.json({ ok: true, passwordChangedAt: now });
  });

  // ---- Admin-Only Endpoints ----
  app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
    const teachers = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'teacher'").get() as { c: number }).c;
    const students = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student'").get() as { c: number }).c;
    const classes = (db.prepare('SELECT COUNT(*) as c FROM classes').get() as { c: number }).c;
    const totalPointsAwarded = (
      db.prepare('SELECT COALESCE(SUM(delta_points), 0) as s FROM point_transactions WHERE delta_points > 0').get() as {
        s: number;
      }
    ).s;
    const totalRedemptions = (db.prepare('SELECT COUNT(*) as c FROM store_redemptions').get() as { c: number }).c;
    res.json({ teachers, students, classes, totalPointsAwarded, totalRedemptions });
  });

  app.get('/api/admin/teachers', requireAuth, requireRole('admin'), (_req, res) => {
    const rows = db
      .prepare("SELECT * FROM users WHERE role = 'teacher' ORDER BY created_at DESC")
      .all() as unknown as UserRow[];
    const classCountStmt = db.prepare('SELECT COUNT(*) as c FROM classes WHERE teacher_account_number = ?');
    const studentCountStmt = db.prepare(`
      SELECT COUNT(*) as c FROM users u
      JOIN classes c ON u.class_id = c.id
      WHERE c.teacher_account_number = ? AND u.role = 'student'
    `);
    res.json({
      teachers: rows.map((t) => ({
        accountNumber: t.account_number,
        initialPassword: t.initial_password,
        passwordChanged: Boolean(t.password_changed_at),
        classCount: (classCountStmt.get(t.account_number) as { c: number }).c,
        studentCount: (studentCountStmt.get(t.account_number) as { c: number }).c,
        createdAt: t.created_at,
        lastLoginAt: t.last_login_at,
        loginCount: t.login_count,
      })),
    });
  });

  app.post('/api/admin/teachers', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
    const count = Math.max(1, Math.min(25, Math.floor(Number(req.body?.count) || 1)));
    const prefix = String(req.body?.prefix ?? '8').replace(/\D/g, '').slice(0, 4);
    const created: Array<{ accountNumber: string; password: string; createdAt: string }> = [];
    const now = new Date().toISOString();

    const insert = db.prepare(`
      INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
      VALUES (?, 'teacher', ?, ?, NULL, 0, ?, ?)
    `);

    for (let i = 0; i < count; i++) {
      const accountNumber = generateUniqueNumericAccount(db, { prefix, sequential: false });
      const password = generateAlphanumericPassword(8);
      insert.run(accountNumber, hashPassword(password), password, req.user!.account_number, now);
      created.push({ accountNumber, password, createdAt: now });
    }

    res.status(201).json({ created });
  });

  app.get('/api/admin/teachers.csv', requireAuth, requireRole('admin'), (_req, res) => {
    const rows = db
      .prepare("SELECT * FROM users WHERE role = 'teacher' ORDER BY created_at DESC")
      .all() as unknown as UserRow[];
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

  app.get('/api/admin/point-rules', requireAuth, (_req, res) => {
    const rules = db.prepare('SELECT * FROM point_rules ORDER BY app_id, rule_key').all();
    res.json({ rules });
  });

  app.put('/api/admin/point-rules', requireAuth, requireRole('admin'), (req, res) => {
    const rules = Array.isArray(req.body?.rules) ? req.body.rules : [];
    const stmt = db.prepare('UPDATE point_rules SET points = ? WHERE rule_key = ?');
    for (const r of rules) {
      const key = String(r?.rule_key ?? '');
      const pts = Math.max(0, Math.min(10000, Math.floor(Number(r?.points) || 0)));
      if (key) stmt.run(pts, key);
    }
    const updated = db.prepare('SELECT * FROM point_rules ORDER BY app_id, rule_key').all();
    res.json({ rules: updated });
  });

  // ---- Classes & Student Accounts (Teacher scoped to own classes; Admin sees all) ----
  app.get('/api/classes', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const rows =
      req.user!.role === 'admin'
        ? (db.prepare('SELECT * FROM classes ORDER BY created_at DESC').all() as unknown as ClassRow[])
        : (db
            .prepare('SELECT * FROM classes WHERE teacher_account_number = ? ORDER BY created_at DESC')
            .all(req.user!.account_number) as unknown as ClassRow[]);

    const countStmt = db.prepare("SELECT COUNT(*) as c FROM users WHERE class_id = ? AND role = 'student'");
    res.json({
      classes: rows.map((c) => ({
        id: c.id,
        name: c.name,
        teacherAccountNumber: c.teacher_account_number,
        enabledApps: parseAppList(c.enabled_apps_json),
        studentCount: (countStmt.get(c.id) as { c: number }).c,
        createdAt: c.created_at,
      })),
    });
  });

  app.post('/api/classes', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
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
    const classId = `cls-${crypto.randomBytes(6).toString('hex')}`;
    db.prepare(`
      INSERT INTO classes (id, name, teacher_account_number, enabled_apps_json, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(classId, name, req.user!.account_number, JSON.stringify(enabledApps), now);

    const createdAccounts: Array<{ accountNumber: string; password: string }> = [];
    const insertUser = db.prepare(`
      INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
      VALUES (?, 'student', ?, ?, ?, 0, ?, ?)
    `);
    const cursor = { value: prefix ? 1 : 100001 };

    for (let i = 0; i < classSize; i++) {
      const accountNumber = generateUniqueNumericAccount(db, { prefix, sequential, cursor });
      const password = generateAlphanumericPassword(8);
      insertUser.run(accountNumber, hashPassword(password), password, classId, req.user!.account_number, now);
      createdAccounts.push({ accountNumber, password });
    }

    res.status(201).json({
      class: {
        id: classId,
        name,
        teacherAccountNumber: req.user!.account_number,
        enabledApps,
        studentCount: createdAccounts.length,
        createdAt: now,
      },
      createdAccounts,
    });
  });

  app.put('/api/classes/:classId/apps', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(String(req.params.classId)) as ClassRow | undefined;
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
    db.prepare('UPDATE classes SET enabled_apps_json = ? WHERE id = ?').run(JSON.stringify(enabledApps), cls.id);
    res.json({ ok: true, enabledApps });
  });

  app.get('/api/classes/:classId/accounts', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(String(req.params.classId)) as ClassRow | undefined;
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    if (!canManageClass(req.user!, cls)) {
      res.status(403).json({ error: 'You do not manage this class.' });
      return;
    }
    const users = db
      .prepare("SELECT * FROM users WHERE class_id = ? AND role = 'student' ORDER BY account_number ASC")
      .all(cls.id) as unknown as UserRow[];

    const progStmt = db.prepare('SELECT app_id, state_json, updated_at FROM app_progress WHERE account_number = ?');

    res.json({
      class: {
        id: cls.id,
        name: cls.name,
        enabledApps: parseAppList(cls.enabled_apps_json),
      },
      accounts: users.map((u) => {
        const sanitized = sanitizeUser(db, u);
        const progRows = progStmt.all(u.account_number) as Array<{
          app_id: string;
          state_json: string;
          updated_at: string;
        }>;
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
        return {
          ...sanitized,
          initialPassword: u.initial_password,
          progressSummary,
        };
      }),
    });
  });

  app.post('/api/classes/:classId/accounts', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(String(req.params.classId)) as ClassRow | undefined;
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

    const insertUser = db.prepare(`
      INSERT INTO users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at)
      VALUES (?, 'student', ?, ?, ?, 0, ?, ?)
    `);
    const cursor = { value: prefix ? 1 : 100001 };
    const createdAccounts: Array<{ accountNumber: string; password: string }> = [];

    for (let i = 0; i < count; i++) {
      const accountNumber = generateUniqueNumericAccount(db, { prefix, sequential, cursor });
      const password = generateAlphanumericPassword(8);
      insertUser.run(accountNumber, hashPassword(password), password, cls.id, req.user!.account_number, now);
      createdAccounts.push({ accountNumber, password });
    }
    res.status(201).json({ createdAccounts });
  });

  app.get('/api/classes/:classId/accounts.csv', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(String(req.params.classId)) as ClassRow | undefined;
    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }
    if (!canManageClass(req.user!, cls)) {
      res.status(403).json({ error: 'You do not manage this class.' });
      return;
    }
    const users = db
      .prepare("SELECT * FROM users WHERE class_id = ? AND role = 'student' ORDER BY account_number ASC")
      .all(cls.id) as unknown as UserRow[];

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
        '', // Blank column for offline teacher matching spreadsheet
      ].join(',')
    );
    const safeName = cls.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="class-${safeName}-accounts-key.csv"`);
    res.send([header, ...lines].join('\r\n'));
  });

  app.put('/api/accounts/:accountNumber/apps', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    if (!isValidAccountNumber(num)) {
      res.status(400).json({ error: 'Invalid account number.' });
      return;
    }
    const student = db.prepare('SELECT * FROM users WHERE account_number = ?').get(num) as UserRow | undefined;
    if (!student || !canManageStudent(req.user!, student)) {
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
      db.prepare('DELETE FROM user_app_overrides WHERE account_number = ? AND app_id = ?').run(num, appId);
    } else {
      db.prepare(`
        INSERT INTO user_app_overrides (account_number, app_id, enabled)
        VALUES (?, ?, ?)
        ON CONFLICT(account_number, app_id) DO UPDATE SET enabled = excluded.enabled
      `).run(num, appId, enabled ? 1 : 0);
    }
    const updated = db.prepare('SELECT * FROM users WHERE account_number = ?').get(num) as unknown as UserRow;
    res.json({ user: sanitizeUser(db, updated) });
  });

  app.post('/api/accounts/:accountNumber/reset-password', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    const student = db.prepare('SELECT * FROM users WHERE account_number = ?').get(num) as UserRow | undefined;
    if (!student) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && !canManageStudent(req.user!, student)) {
      res.status(403).json({ error: 'Cannot reset this account password.' });
      return;
    }
    const newPassword = generateAlphanumericPassword(8);
    db.prepare(
      'UPDATE users SET password_hash = ?, initial_password = ?, password_changed_at = NULL WHERE account_number = ?'
    ).run(hashPassword(newPassword), newPassword, num);
    res.json({ accountNumber: num, newPassword });
  });

  app.delete('/api/accounts/:accountNumber', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    const student = db.prepare('SELECT * FROM users WHERE account_number = ?').get(num) as UserRow | undefined;
    if (!student) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && !canManageStudent(req.user!, student)) {
      res.status(403).json({ error: 'Cannot delete this account.' });
      return;
    }
    if (student.role === 'admin') {
      res.status(400).json({ error: 'Cannot delete admin accounts.' });
      return;
    }
    db.prepare('DELETE FROM users WHERE account_number = ?').run(num);
    res.json({ ok: true });
  });

  app.get('/api/accounts/:accountNumber/analytics', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    const student = db.prepare('SELECT * FROM users WHERE account_number = ?').get(num) as UserRow | undefined;
    if (!student || !canManageStudent(req.user!, student)) {
      res.status(403).json({ error: 'Cannot view analytics for this account.' });
      return;
    }
    const progRows = db
      .prepare('SELECT app_id, state_json, updated_at FROM app_progress WHERE account_number = ?')
      .all(num) as Array<{ app_id: string; state_json: string; updated_at: string }>;
    const apps: Record<string, { state: unknown; updatedAt: string }> = {};
    for (const p of progRows) {
      try {
        apps[p.app_id] = { state: JSON.parse(p.state_json), updatedAt: p.updated_at };
      } catch {
        // Skip invalid JSON
      }
    }
    const transactions = db
      .prepare('SELECT * FROM point_transactions WHERE account_number = ? ORDER BY created_at DESC LIMIT 50')
      .all(num);
    const redemptions = db
      .prepare('SELECT * FROM store_redemptions WHERE student_account_number = ? ORDER BY created_at DESC LIMIT 50')
      .all(num);

    res.json({
      user: sanitizeUser(db, student),
      apps,
      transactions,
      redemptions,
    });
  });

  // ---- App Progress & Platform Points ----
  app.get('/api/apps/:appId/state', requireAuth, (req: AuthedRequest, res) => {
    const appId = String(req.params.appId);
    if (!(ALL_APP_IDS as readonly string[]).includes(appId)) {
      res.status(400).json({ error: 'Unknown app.' });
      return;
    }
    const row = db
      .prepare('SELECT state_json, updated_at FROM app_progress WHERE account_number = ? AND app_id = ?')
      .get(req.user!.account_number, appId) as { state_json: string; updated_at: string } | undefined;
    if (!row) {
      res.json({ state: null, updatedAt: null });
      return;
    }
    res.json({ state: JSON.parse(row.state_json), updatedAt: row.updated_at });
  });

  app.put('/api/apps/:appId/state', requireAuth, (req: AuthedRequest, res) => {
    const appId = String(req.params.appId);
    if (!(ALL_APP_IDS as readonly string[]).includes(appId)) {
      res.status(400).json({ error: 'Unknown app.' });
      return;
    }
    if (req.user!.role === 'student') {
      const { enabledApps } = resolveEnabledApps(db, req.user!);
      if (!enabledApps.includes(appId as AppId)) {
        res.status(403).json({ error: 'This app is disabled for your account.' });
        return;
      }
    }
    const now = new Date().toISOString();
    const stateJson = JSON.stringify(req.body?.state ?? {});
    db.prepare(`
      INSERT INTO app_progress (account_number, app_id, state_json, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(account_number, app_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at
    `).run(req.user!.account_number, appId, stateJson, now);
    res.json({ ok: true, updatedAt: now });
  });

  app.post('/api/apps/:appId/award', requireAuth, (req: AuthedRequest, res) => {
    const appId = String(req.params.appId);
    const ruleKey = String(req.body?.ruleKey ?? '');
    const reason = String(req.body?.reason ?? 'Task completed').slice(0, 160);

    const rule = db
      .prepare('SELECT * FROM point_rules WHERE rule_key = ? AND app_id = ?')
      .get(ruleKey, appId) as { points: number; label: string } | undefined;
    if (!rule) {
      res.status(404).json({ error: 'Point rule not found for this app.' });
      return;
    }

    const now = new Date().toISOString();
    const txId = `pt-${crypto.randomBytes(6).toString('hex')}`;
    const currency = CURRENCY_BY_APP[appId as AppId];
    const currencyCode: CurrencyCode = currency?.code ?? 'phi';
    if (rule.points > 0) {
      db.prepare('UPDATE users SET platform_points = platform_points + ? WHERE account_number = ?').run(
        rule.points,
        req.user!.account_number
      );
      creditWallet(db, req.user!.account_number, currencyCode, rule.points);
      db.prepare(`
        INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(txId, req.user!.account_number, appId, ruleKey, currencyCode, rule.points, reason, now);
    }

    const updated = db
      .prepare('SELECT platform_points FROM users WHERE account_number = ?')
      .get(req.user!.account_number) as { platform_points: number };
    res.json({
      awarded: rule.points,
      currencyCode,
      currencySymbol: CURRENCY_BY_CODE[currencyCode].symbol,
      wallets: getWallets(db, req.user!.account_number),
      platformPoints: updated.platform_points,
    });
  });

  app.get('/api/points/history', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM point_transactions WHERE account_number = ? ORDER BY created_at DESC LIMIT 50')
      .all(req.user!.account_number);
    res.json({
      platformPoints: req.user!.platform_points,
      wallets: getWallets(db, req.user!.account_number),
      ecHoldings: ensureUserHoldings(db, req.user!.account_number),
      transactions: rows,
    });
  });

  // ---- Classroom Store ----
  app.get('/api/store/items', requireAuth, (req: AuthedRequest, res) => {
    tickAuctions(db);
    const user = req.user!;
    let rows: unknown[] = [];
    if (user.role === 'student') {
      if (!user.class_id) {
        res.json({ items: [] });
        return;
      }
      const cls = db
        .prepare('SELECT teacher_account_number FROM classes WHERE id = ?')
        .get(user.class_id) as { teacher_account_number: string } | undefined;
      if (!cls) {
        res.json({ items: [] });
        return;
      }
      rows = db
        .prepare('SELECT * FROM store_items WHERE teacher_account_number = ? AND active = 1 ORDER BY cost_points ASC')
        .all(cls.teacher_account_number);
    } else if (user.role === 'teacher') {
      rows = db
        .prepare('SELECT * FROM store_items WHERE teacher_account_number = ? ORDER BY created_at DESC')
        .all(user.account_number);
    } else {
      rows = db.prepare('SELECT * FROM store_items ORDER BY created_at DESC').all();
    }
    res.json({ items: rows });
  });

  app.post('/api/store/items', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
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
    db.prepare(`
      INSERT INTO store_items (id, teacher_account_number, title, description, cost_points, stock, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `).run(id, req.user!.account_number, title, description, costPoints, stock, now);
    const item = db.prepare('SELECT * FROM store_items WHERE id = ?').get(id);
    res.status(201).json({ item });
  });

  app.put('/api/store/items/:itemId', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const item = db.prepare('SELECT * FROM store_items WHERE id = ?').get(String(req.params.itemId)) as
      | { id: string; teacher_account_number: string; title: string; description: string; cost_points: number; stock: number | null; active: number }
      | undefined;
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

    db.prepare('UPDATE store_items SET title = ?, description = ?, cost_points = ?, stock = ?, active = ? WHERE id = ?').run(
      title,
      description,
      costPoints,
      stock,
      active,
      item.id
    );
    res.json({ item: db.prepare('SELECT * FROM store_items WHERE id = ?').get(item.id) });
  });

  app.delete('/api/store/items/:itemId', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const item = db.prepare('SELECT * FROM store_items WHERE id = ?').get(String(req.params.itemId)) as
      | { id: string; teacher_account_number: string }
      | undefined;
    if (!item) {
      res.status(404).json({ error: 'Store item not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && item.teacher_account_number !== req.user!.account_number) {
      res.status(403).json({ error: 'You do not own this store item.' });
      return;
    }
    db.prepare('DELETE FROM store_items WHERE id = ?').run(item.id);
    res.json({ ok: true });
  });

  app.post('/api/store/redeem/:itemId', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
    tickAuctions(db);
    const student = req.user!;
    const item = db.prepare('SELECT * FROM store_items WHERE id = ? AND active = 1').get(String(req.params.itemId)) as
      | { id: string; teacher_account_number: string; title: string; cost_points: number; stock: number | null; ec_type?: EcType | null; auction_cycle_id?: string | null }
      | undefined;
    if (!item) {
      res.status(404).json({ error: 'Store item not available.' });
      return;
    }
    // Verify student belongs to this teacher's class
    const cls = student.class_id
      ? (db.prepare('SELECT teacher_account_number FROM classes WHERE id = ?').get(student.class_id) as
          | { teacher_account_number: string }
          | undefined)
      : undefined;
    if (!cls || cls.teacher_account_number !== item.teacher_account_number) {
      res.status(403).json({ error: 'This item belongs to another teacher’s store.' });
      return;
    }

    if (item.stock !== null && item.stock <= 0) {
      res.status(400).json({ error: 'This item is out of stock.' });
      return;
    }

    // Enforce 2-point per-cycle store purchase cap & overall EC cap on auction-cycle EC items
    if (item.ec_type && item.auction_cycle_id) {
      const cycleRow = db
        .prepare('SELECT quantity_bought FROM ec_store_cycle_purchases WHERE auction_cycle_id = ? AND account_number = ?')
        .get(item.auction_cycle_id, student.account_number) as { quantity_bought: number } | undefined;
      if ((cycleRow?.quantity_bought ?? 0) >= STORE_MAX_PER_CYCLE) {
        res.status(400).json({
          error: `Limit reached: you can buy at most ${STORE_MAX_PER_CYCLE} extra credit points from the store per auction cycle.`,
        });
        return;
      }
      const holdings = ensureUserHoldings(db, student.account_number);
      const purchased = item.ec_type === 'formative' ? holdings.formativePurchased : holdings.summativePurchased;
      const cap = item.ec_type === 'formative' ? holdings.formativeCap : holdings.summativeCap;
      if (purchased + 1 > cap) {
        res.status(400).json({ error: `You have reached your ${item.ec_type} extra credit limit (${cap}).` });
        return;
      }
    }

    const rawCurrency = req.body?.currencyCode;
    const useWalletCurrency = typeof rawCurrency === 'string' && isValidCurrencyCode(rawCurrency);
    let paidCurrency: CurrencyCode = 'phi';
    let paidAmount = item.cost_points;

    if (useWalletCurrency) {
      paidCurrency = rawCurrency as CurrencyCode;
      const rates = getCurrencyRates(db);
      // Base store prices are denominated in Phi (φ); convert into chosen currency via live Formative EC pair rate
      paidAmount = convertCurrency(rates, item.cost_points, 'phi', paidCurrency);
      const deb = debitWallet(db, student.account_number, paidCurrency, paidAmount);
      if (!deb.ok) {
        res.status(400).json({ error: deb.error });
        return;
      }
      db.prepare('UPDATE users SET platform_points = MAX(0, platform_points - ?) WHERE account_number = ?').run(
        item.cost_points,
        student.account_number
      );
    } else {
      // Legacy fallback: atomic deduction from combined platform_points
      const deduct = db
        .prepare('UPDATE users SET platform_points = platform_points - ? WHERE account_number = ? AND platform_points >= ?')
        .run(item.cost_points, student.account_number, item.cost_points);
      if (deduct.changes === 0) {
        res.status(400).json({ error: 'Not enough points for this reward.' });
        return;
      }
    }

    if (item.stock !== null) {
      db.prepare('UPDATE store_items SET stock = stock - 1 WHERE id = ? AND stock > 0').run(item.id);
    }

    const now = new Date().toISOString();
    const redemptionId = `rdm-${crypto.randomBytes(6).toString('hex')}`;
    const isEcItem = Boolean(item.ec_type && item.auction_cycle_id);
    const initialStatus = isEcItem ? 'fulfilled' : 'pending';

    if (item.ec_type && item.auction_cycle_id) {
      db.prepare(`
        INSERT INTO ec_store_cycle_purchases (auction_cycle_id, account_number, quantity_bought)
        VALUES (?, ?, 1)
        ON CONFLICT(auction_cycle_id, account_number)
        DO UPDATE SET quantity_bought = quantity_bought + 1
      `).run(item.auction_cycle_id, student.account_number);
      if (item.ec_type === 'formative') {
        db.prepare(
          'UPDATE user_ec_holdings SET formative_held = formative_held + 1, formative_purchased = formative_purchased + 1 WHERE account_number = ?'
        ).run(student.account_number);
      } else {
        db.prepare(
          'UPDATE user_ec_holdings SET summative_held = summative_held + 1, summative_purchased = summative_purchased + 1 WHERE account_number = ?'
        ).run(student.account_number);
      }
    }

    db.prepare(`
      INSERT INTO store_redemptions (id, item_id, item_title, cost_points, currency_code, paid_amount, student_account_number, teacher_account_number, status, created_at, resolved_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(redemptionId, item.id, item.title, item.cost_points, paidCurrency, paidAmount, student.account_number, item.teacher_account_number, initialStatus, now, isEcItem ? now : null);

    const sym = CURRENCY_BY_CODE[paidCurrency].symbol;
    db.prepare(`
      INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
      VALUES (?, ?, 'store', NULL, ?, ?, ?, ?)
    `).run(`pt-${crypto.randomBytes(6).toString('hex')}`, student.account_number, paidCurrency, -paidAmount, `Redeemed: ${item.title} (${sym}${paidAmount})`, now);

    const updatedUser = db
      .prepare('SELECT platform_points FROM users WHERE account_number = ?')
      .get(student.account_number) as { platform_points: number };
    const redemption = db.prepare('SELECT * FROM store_redemptions WHERE id = ?').get(redemptionId);
    res.status(201).json({
      redemption,
      platformPoints: updatedUser.platform_points,
      wallets: getWallets(db, student.account_number),
    });
  });

  app.get('/api/store/redemptions', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    let rows: unknown[] = [];
    if (user.role === 'student') {
      rows = db
        .prepare('SELECT * FROM store_redemptions WHERE student_account_number = ? ORDER BY created_at DESC')
        .all(user.account_number);
    } else if (user.role === 'teacher') {
      rows = db
        .prepare('SELECT * FROM store_redemptions WHERE teacher_account_number = ? ORDER BY created_at DESC')
        .all(user.account_number);
    } else {
      rows = db.prepare('SELECT * FROM store_redemptions ORDER BY created_at DESC').all();
    }
    res.json({ redemptions: rows });
  });

  app.put('/api/store/redemptions/:redemptionId', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const status = String(req.body?.status ?? '');
    if (status !== 'fulfilled' && status !== 'cancelled') {
      res.status(400).json({ error: 'Status must be fulfilled or cancelled.' });
      return;
    }
    const rdm = db.prepare('SELECT * FROM store_redemptions WHERE id = ?').get(String(req.params.redemptionId)) as
      | {
          id: string;
          item_id: string;
          item_title: string;
          cost_points: number;
          student_account_number: string;
          teacher_account_number: string;
          status: string;
        }
      | undefined;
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
    db.prepare('UPDATE store_redemptions SET status = ?, resolved_at = ? WHERE id = ?').run(status, now, rdm.id);

    if (status === 'cancelled') {
      // Refund Platform Points, wallet currency (if paid via currency), and restore stock
      db.prepare('UPDATE users SET platform_points = platform_points + ? WHERE account_number = ?').run(
        rdm.cost_points,
        rdm.student_account_number
      );
      const rdmFull = db
        .prepare('SELECT currency_code, paid_amount FROM store_redemptions WHERE id = ?')
        .get(rdm.id) as { currency_code?: string; paid_amount?: number };
      if (rdmFull?.currency_code && isValidCurrencyCode(rdmFull.currency_code) && (rdmFull.paid_amount ?? 0) > 0) {
        creditWallet(db, rdm.student_account_number, rdmFull.currency_code, rdmFull.paid_amount!);
      }
      db.prepare('UPDATE store_items SET stock = stock + 1 WHERE id = ? AND stock IS NOT NULL').run(rdm.item_id);
      db.prepare(`
        INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
        VALUES (?, ?, 'store', NULL, ?, ?, ?, ?)
      `).run(
        `pt-${crypto.randomBytes(6).toString('hex')}`,
        rdm.student_account_number,
        rdmFull?.currency_code ?? 'phi',
        rdmFull?.paid_amount || rdm.cost_points,
        `Refunded: ${rdm.item_title}`,
        now
      );
    }

    res.json({ redemption: db.prepare('SELECT * FROM store_redemptions WHERE id = ?').get(rdm.id) });
  });

  // ---- Multi-Currency Extra Credit Market & Auctions ----
  app.get('/api/market/overview', requireAuth, (req: AuthedRequest, res) => {
    tickAuctions(db);
    const user = req.user!;
    const { rates, ecMarket } = getEcMarketPrices(db);
    const wallets = getWallets(db, user.account_number);
    const holdings = ensureUserHoldings(db, user.account_number);

    let auctions: unknown[] = [];
    if (user.role === 'student' && user.class_id) {
      const cls = db
        .prepare('SELECT teacher_account_number FROM classes WHERE id = ?')
        .get(user.class_id) as { teacher_account_number: string } | undefined;
      if (cls) {
        auctions = db
          .prepare('SELECT * FROM ec_auctions WHERE teacher_account_number = ? ORDER BY created_at DESC LIMIT 30')
          .all(cls.teacher_account_number);
      }
    } else if (user.role === 'teacher') {
      auctions = db
        .prepare('SELECT * FROM ec_auctions WHERE teacher_account_number = ? ORDER BY created_at DESC LIMIT 30')
        .all(user.account_number);
    } else {
      auctions = db.prepare('SELECT * FROM ec_auctions ORDER BY created_at DESC LIMIT 50').all();
    }

    const allotments = db
      .prepare('SELECT * FROM ec_auction_allotments WHERE account_number = ? ORDER BY created_at DESC LIMIT 20')
      .all(user.account_number);

    const priceHistory = db
      .prepare('SELECT * FROM ec_price_history ORDER BY created_at DESC LIMIT 40')
      .all()
      .reverse();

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

  app.post('/api/market/exchange', requireAuth, (req: AuthedRequest, res) => {
    const fromCode = String(req.body?.fromCurrency ?? '');
    const toCode = String(req.body?.toCurrency ?? '');
    const amount = Number(req.body?.amount);
    if (!isValidCurrencyCode(fromCode) || !isValidCurrencyCode(toCode)) {
      res.status(400).json({ error: 'Invalid currency selected.' });
      return;
    }
    const result = exchangeCurrency(db, req.user!.account_number, fromCode, toCode, amount);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/market/auctions', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const ecType: EcType = req.body?.ecType === 'summative' ? 'summative' : 'formative';
    const id = `auc-${crypto.randomBytes(5).toString('hex')}`;
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const endsAt = new Date(nowMs + AUCTION_DURATION_MS).toISOString();
    // 12 extra credit points opened per auction (1st: up to 5, 2nd: up to 4, 3rd: up to 3)
    db.prepare(`
      INSERT INTO ec_auctions (id, teacher_account_number, ec_type, quantity, status, created_at, ends_at)
      VALUES (?, ?, ?, 12, 'open', ?, ?)
    `).run(id, req.user!.account_number, ecType, now, endsAt);
    res.status(201).json({ auction: db.prepare('SELECT * FROM ec_auctions WHERE id = ?').get(id) });
  });

  app.post('/api/market/auctions/:id/bid', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
    tickAuctions(db);
    const auctionId = String(req.params.id);
    const currencyCode = String(req.body?.currencyCode ?? '');
    const amount = Math.round(Number(req.body?.amount) * 100) / 100;

    if (!isValidCurrencyCode(currencyCode) || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Enter a positive bid amount and valid currency.' });
      return;
    }

    const auction = db.prepare('SELECT * FROM ec_auctions WHERE id = ?').get(auctionId) as
      | {
          id: string;
          teacher_account_number: string;
          ec_type: EcType;
          quantity: number;
          status: string;
          highest_bid_formative_eq: number | null;
        }
      | undefined;
    if (!auction || auction.status !== 'open') {
      res.status(404).json({ error: 'Auction is not open for bidding.' });
      return;
    }

    // Check student extra credit purchase limit (cap) for mandatory 1 point
    const holdings = ensureUserHoldings(db, req.user!.account_number);
    const purchased = auction.ec_type === 'formative' ? holdings.formativePurchased : holdings.summativePurchased;
    const cap = auction.ec_type === 'formative' ? holdings.formativeCap : holdings.summativeCap;
    if (purchased + 1 > cap) {
      res.status(400).json({ error: `You have reached your ${auction.ec_type} extra credit limit (${cap}).` });
      return;
    }

    // No player may bid higher than they have in their account
    const wallets = getWallets(db, req.user!.account_number);
    if (wallets[currencyCode] + 0.0001 < amount) {
      const sym = CURRENCY_BY_CODE[currencyCode].symbol;
      res.status(400).json({ error: `You cannot bid higher than your ${CURRENCY_BY_CODE[currencyCode].name} (${sym}) balance.` });
      return;
    }

    const rates = getCurrencyRates(db);
    const formativeEq = toFormativeEquivalent(rates, amount, currencyCode);
    const currentHigh = auction.highest_bid_formative_eq ?? 0;
    if (formativeEq <= currentHigh) {
      res.status(400).json({
        error: `Your bid must exceed the current highest bid (${currentHigh.toFixed(2)} Formative value).`,
      });
      return;
    }

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const nextAutoBidAt = new Date(nowMs + AUTO_BID_INTERVAL_MS).toISOString();

    db.prepare(`
      INSERT INTO ec_bids (id, auction_id, account_number, currency_code, amount, formative_equivalent, is_automated, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `).run(`bid-${crypto.randomBytes(5).toString('hex')}`, auctionId, req.user!.account_number, currencyCode, amount, formativeEq, now);

    // Reset 30-second auto-bid timer after every bid
    db.prepare(`
      UPDATE ec_auctions
      SET highest_bid_currency = ?, highest_bid_amount = ?, highest_bid_formative_eq = ?, highest_bidder = ?, next_auto_bid_at = ?
      WHERE id = ?
    `).run(currencyCode, amount, formativeEq, req.user!.account_number, nextAutoBidAt, auctionId);

    res.status(201).json({
      auction: db.prepare('SELECT * FROM ec_auctions WHERE id = ?').get(auctionId),
    });
  });

  app.post('/api/market/auctions/:id/settle', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    tickAuctions(db);
    const auctionId = String(req.params.id);
    const auc = db.prepare('SELECT teacher_account_number FROM ec_auctions WHERE id = ?').get(auctionId) as
      | { teacher_account_number: string }
      | undefined;
    if (!auc) {
      res.status(404).json({ error: 'Auction not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && auc.teacher_account_number !== req.user!.account_number) {
      res.status(403).json({ error: 'You do not manage this auction.' });
      return;
    }
    const result = settleAuction(db, auctionId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/market/allotments/:id/buy', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
    const qty = Number(req.body?.quantity);
    const currencyCode = String(req.body?.currencyCode ?? 'phi');
    if (!isValidCurrencyCode(currencyCode)) {
      res.status(400).json({ error: 'Invalid currency selected.' });
      return;
    }
    const result = buyAuctionAllotment(db, String(req.params.id), req.user!.account_number, qty, currencyCode);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/market/allotments/:id/finish', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
    const result = finishAuctionAllotment(db, String(req.params.id), req.user!.account_number);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/market/ec/sell', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
    const ecType: EcType = req.body?.ecType === 'summative' ? 'summative' : 'formative';
    const quantity = Number(req.body?.quantity);
    const receiveCurrency = String(req.body?.receiveCurrency ?? 'phi');
    if (!isValidCurrencyCode(receiveCurrency)) {
      res.status(400).json({ error: 'Invalid currency selected.' });
      return;
    }
    const result = sellExtraCredit(db, req.user!.account_number, ecType, quantity, receiveCurrency);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.put('/api/accounts/:accountNumber/ec-caps', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const num = String(req.params.accountNumber);
    const student = db.prepare('SELECT * FROM users WHERE account_number = ?').get(num) as UserRow | undefined;
    if (!student || !canManageStudent(req.user!, student)) {
      res.status(403).json({ error: 'Cannot update limits for this student.' });
      return;
    }
    const cur = ensureUserHoldings(db, num);
    const formativeCap = req.body?.formativeCap !== undefined ? Math.max(0, Math.floor(Number(req.body.formativeCap))) : cur.formativeCap;
    const summativeCap = req.body?.summativeCap !== undefined ? Math.max(0, Math.floor(Number(req.body.summativeCap))) : cur.summativeCap;
    db.prepare('UPDATE user_ec_holdings SET formative_cap = ?, summative_cap = ? WHERE account_number = ?').run(
      formativeCap,
      summativeCap,
      num
    );
    res.json({ holdings: ensureUserHoldings(db, num) });
  });

  // ---- SET Card Game Multiplayer Rooms & Solo Competitive Scoring ----
  app.get('/api/set/rooms', requireAuth, (_req, res) => {
    res.json({ rooms: setRooms.listRooms() });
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

  app.get('/api/set/rooms/:id', requireAuth, (req, res) => {
    const room = setRooms.getRoom(String(req.params.id));
    if (!room) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    res.json({ room: setRooms.serialize(room) });
  });

  app.post('/api/set/rooms/:id/join', requireAuth, (req: AuthedRequest, res) => {
    const room = setRooms.joinRoom(String(req.params.id), req.user!.account_number);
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

  app.post('/api/set/rooms/:id/claim', requireAuth, (req: AuthedRequest, res) => {
    const result = setRooms.claimSet(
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
      wallets: getWallets(db, req.user!.account_number),
      room: setRooms.serialize(result.room),
    });
  });

  app.post('/api/set/solo/score', requireAuth, (req: AuthedRequest, res) => {
    const secondsRemaining = Math.max(0, Math.min(60, Math.round(Number(req.body?.secondsRemaining) || 0)));
    const setsInBoard = Math.max(1, Math.min(3, Math.floor(Number(req.body?.setsInBoard) || 1)));
    const baseRow = db.prepare("SELECT points FROM point_rules WHERE rule_key = 'set_solo_win'").get() as
      | { points: number }
      | undefined;
    const basePts = baseRow?.points ?? 10;
    const zetaAwarded = basePts + secondsRemaining;
    const now = new Date().toISOString();

    creditWallet(db, req.user!.account_number, 'zeta', zetaAwarded);
    db.prepare('UPDATE users SET platform_points = platform_points + ? WHERE account_number = ?').run(
      zetaAwarded,
      req.user!.account_number
    );
    db.prepare(`
      INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
      VALUES (?, ?, 'set-game', 'set_solo_win', 'zeta', ?, ?, ?)
    `).run(
      `pt-${crypto.randomBytes(6).toString('hex')}`,
      req.user!.account_number,
      zetaAwarded,
      `Solo Set (${setsInBoard}-set board, ${secondsRemaining}s left)`,
      now
    );

    const updated = db
      .prepare('SELECT platform_points FROM users WHERE account_number = ?')
      .get(req.user!.account_number) as { platform_points: number };
    res.json({
      zetaAwarded,
      platformPoints: updated.platform_points,
      wallets: getWallets(db, req.user!.account_number),
    });
  });

  // ---- Paper Work PDF Submissions & Direct Teacher Feedback ----
  const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

  const canAccessSubmission = (actor: UserRow, ownerAccountNumber: string): boolean => {
    if (actor.role === 'admin') return true;
    if (actor.account_number === ownerAccountNumber) return true;
    if (actor.role === 'teacher') {
      const student = db
        .prepare('SELECT * FROM users WHERE account_number = ?')
        .get(ownerAccountNumber) as UserRow | undefined;
      if (student && canManageStudent(actor, student)) return true;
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

  const formatSubmissionRow = (row: {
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
    const msgStats = db
      .prepare('SELECT COUNT(*) as c FROM submission_messages WHERE submission_id = ?')
      .get(row.id) as { c: number };
    const latestMsg = db
      .prepare(
        'SELECT id, sender_account_number, sender_role, body, created_at FROM submission_messages WHERE submission_id = ? ORDER BY created_at DESC LIMIT 1'
      )
      .get(row.id) as
      | {
          id: string;
          sender_account_number: string;
          sender_role: string;
          body: string;
          created_at: string;
        }
      | undefined;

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
      messageCount: msgStats.c,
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
    express.json({ limit: '15mb' }),
    requireAuth,
    (req: AuthedRequest, res) => {
      const appId = String(req.body?.appId ?? '').trim();
      const sectionId = String(req.body?.sectionId ?? '').trim().slice(0, 80);
      const sectionTitle = String(req.body?.sectionTitle ?? '').trim().slice(0, 160);
      const filename = sanitizePdfFilename(String(req.body?.filename ?? 'paper-work.pdf'));
      const studentNote = String(req.body?.studentNote ?? '').trim().slice(0, 1000);
      let dataBase64 = String(req.body?.dataBase64 ?? '').trim();

      if (!appId || !sectionId || !sectionTitle) {
        res.status(400).json({ error: 'App, section, and section title are required.' });
        return;
      }
      if (!dataBase64) {
        res.status(400).json({ error: 'Please select a PDF file to upload.' });
        return;
      }
      if (dataBase64.includes(',')) {
        dataBase64 = dataBase64.slice(dataBase64.indexOf(',') + 1);
      }

      const buf = Buffer.from(dataBase64, 'base64');
      if (buf.length === 0) {
        res.status(400).json({ error: 'Uploaded file appears to be empty.' });
        return;
      }
      if (buf.length > MAX_PDF_BYTES) {
        res.status(400).json({ error: 'PDF file must be 10 MB or smaller.' });
        return;
      }
      if (buf.length < 5 || buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({ error: 'Only valid PDF documents (.pdf) are allowed.' });
        return;
      }

      const id = `pdf-${crypto.randomBytes(6).toString('hex')}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO pdf_submissions (id, account_number, app_id, section_id, section_title, original_filename, size_bytes, pdf_data, student_note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        req.user!.account_number,
        appId,
        sectionId,
        sectionTitle,
        filename,
        buf.length,
        new Uint8Array(buf),
        studentNote,
        now
      );

      res.status(201).json({
        submission: formatSubmissionRow({
          id,
          account_number: req.user!.account_number,
          app_id: appId,
          section_id: sectionId,
          section_title: sectionTitle,
          original_filename: filename,
          size_bytes: buf.length,
          student_note: studentNote,
          created_at: now,
        }),
      });
    }
  );

  app.get('/api/submissions/mine', requireAuth, (req: AuthedRequest, res) => {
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

    const rows = db.prepare(sql).all(...params) as Array<{
      id: string;
      account_number: string;
      app_id: string;
      section_id: string;
      section_title: string;
      original_filename: string;
      size_bytes: number;
      student_note: string;
      created_at: string;
    }>;

    res.json({ submissions: rows.map(formatSubmissionRow) });
  });

  app.get('/api/submissions/class/:classId', requireAuth, requireRole('teacher', 'admin'), (req: AuthedRequest, res) => {
    const cls = db
      .prepare('SELECT * FROM classes WHERE id = ?')
      .get(String(req.params.classId)) as ClassRow | undefined;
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

    const rows = db.prepare(sql).all(...params) as Array<{
      id: string;
      account_number: string;
      app_id: string;
      section_id: string;
      section_title: string;
      original_filename: string;
      size_bytes: number;
      student_note: string;
      created_at: string;
    }>;

    const formatted = rows.map(formatSubmissionRow);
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

  app.get('/api/submissions/:submissionId/file', requireAuth, (req: AuthedRequest, res) => {
    const row = db
      .prepare('SELECT account_number, original_filename, pdf_data FROM pdf_submissions WHERE id = ?')
      .get(String(req.params.submissionId)) as
      | { account_number: string; original_filename: string; pdf_data: Uint8Array }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'PDF submission not found.' });
      return;
    }
    if (!canAccessSubmission(req.user!, row.account_number)) {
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

  app.get('/api/submissions/:submissionId/messages', requireAuth, (req: AuthedRequest, res) => {
    const sub = db
      .prepare('SELECT id, account_number FROM pdf_submissions WHERE id = ?')
      .get(String(req.params.submissionId)) as { id: string; account_number: string } | undefined;
    if (!sub) {
      res.status(404).json({ error: 'PDF submission not found.' });
      return;
    }
    if (!canAccessSubmission(req.user!, sub.account_number)) {
      res.status(403).json({ error: 'You do not have access to this feedback thread.' });
      return;
    }

    const rows = db
      .prepare(
        'SELECT id, submission_id, sender_account_number, sender_role, body, created_at FROM submission_messages WHERE submission_id = ? ORDER BY created_at ASC'
      )
      .all(sub.id) as Array<{
      id: string;
      submission_id: string;
      sender_account_number: string;
      sender_role: string;
      body: string;
      created_at: string;
    }>;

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

  app.post('/api/submissions/:submissionId/messages', requireAuth, (req: AuthedRequest, res) => {
    const sub = db
      .prepare('SELECT id, account_number FROM pdf_submissions WHERE id = ?')
      .get(String(req.params.submissionId)) as { id: string; account_number: string } | undefined;
    if (!sub) {
      res.status(404).json({ error: 'PDF submission not found.' });
      return;
    }
    if (!canAccessSubmission(req.user!, sub.account_number)) {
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
    db.prepare(`
      INSERT INTO submission_messages (id, submission_id, sender_account_number, sender_role, body, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, sub.id, req.user!.account_number, req.user!.role, body, now);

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

  app.delete('/api/submissions/:submissionId', requireAuth, (req: AuthedRequest, res) => {
    const sub = db
      .prepare('SELECT id, account_number FROM pdf_submissions WHERE id = ?')
      .get(String(req.params.submissionId)) as { id: string; account_number: string } | undefined;
    if (!sub) {
      res.status(404).json({ error: 'PDF submission not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && req.user!.account_number !== sub.account_number) {
      res.status(403).json({ error: 'Only the student who uploaded this PDF can remove it.' });
      return;
    }
    db.prepare('DELETE FROM pdf_submissions WHERE id = ?').run(sub.id);
    res.json({ ok: true });
  });

  return app;
}
