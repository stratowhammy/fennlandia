import crypto from 'node:crypto';
import type http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { closeDatabase, createDatabase } from '../../server/db';

const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');

async function jsonReq(
  baseUrl: string,
  path: string,
  opts: { method?: string; token?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    // non-json response
  }
  return { status: res.status, headers: res.headers, data, raw: text };
}

function sha256OfData(data: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

describe('Granular JSON Backup Exports (Student, Teacher, Admin)', () => {
  let db: ReturnType<typeof createDatabase>;
  let server: http.Server;
  let baseUrl = '';

  let adminToken = '';
  let teacher1Token = '';
  let teacher2Token = '';
  let teacher2Account = '';
  let class1Id = 'cls-starter-1';
  let class1bId = '';
  let class2Id = '';
  let student1Account = '';
  let student1Token = '';
  let student1bAccount = '';
  let student2Account = '';

  beforeAll(async () => {
    db = createDatabase(':memory:');
    const app = createApp(db);
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;

    // Login Admin & starter Teacher 800001
    const adminLogin = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { accountNumber: '900001', password: 'Admin2026' },
    });
    adminToken = (adminLogin.data as { token: string }).token;

    const t1Login = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { accountNumber: '800001', password: 'Teach2026' },
    });
    teacher1Token = (t1Login.data as { token: string }).token;

    // Create a second teacher + class + student (for isolation checks)
    const createT2 = await jsonReq(baseUrl, '/api/admin/teachers', {
      method: 'POST',
      token: adminToken,
      body: { count: 1 },
    });
    const t2Created = (createT2.data as { created: Array<{ accountNumber: string; password: string }> }).created[0];
    teacher2Account = t2Created.accountNumber;

    const t2Login = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { accountNumber: t2Created.accountNumber, password: t2Created.password },
    });
    teacher2Token = (t2Login.data as { token: string }).token;

    const c2 = await jsonReq(baseUrl, '/api/classes', {
      method: 'POST',
      token: teacher2Token,
      body: { name: 'Teacher 2 Period 3', classSize: 1 },
    });
    class2Id = (c2.data as { class: { id: string } }).class.id;
    student2Account = (c2.data as { createdAccounts: Array<{ accountNumber: string }> }).createdAccounts[0].accountNumber;

    // Create student in teacher 1's starter class
    const s1Add = await jsonReq(baseUrl, `/api/classes/${class1Id}/accounts`, {
      method: 'POST',
      token: teacher1Token,
      body: { count: 1 },
    });
    const s1Creds = (s1Add.data as { createdAccounts: Array<{ accountNumber: string; password: string }> }).createdAccounts[0];
    student1Account = s1Creds.accountNumber;

    const s1Login = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { accountNumber: s1Creds.accountNumber, password: s1Creds.password },
    });
    student1Token = (s1Login.data as { token: string }).token;

    // Create a second class under teacher 1 to verify entire roster spans multiple classes
    const c1b = await jsonReq(baseUrl, '/api/classes', {
      method: 'POST',
      token: teacher1Token,
      body: { name: 'Teacher 1 Period 4', classSize: 1 },
    });
    class1bId = (c1b.data as { class: { id: string } }).class.id;
    student1bAccount = (c1b.data as { createdAccounts: Array<{ accountNumber: string }> }).createdAccounts[0].accountNumber;

    // Seed rich activity for student 1: app state, currency awards, EC holdings/caps/trophies, redemption, PDF + message, bid + allotment
    await jsonReq(baseUrl, '/api/apps/calculus1-course/state', {
      method: 'PUT',
      token: student1Token,
      body: { state: { watchedChapters: [1, 2], masteredChapters: [1], streak: 3 } },
    });

    await jsonReq(baseUrl, '/api/apps/calculus1-course/award', {
      method: 'POST',
      token: student1Token,
      body: { ruleKey: 'calc1_chapter_mastered', reason: 'Mastered Ch 1: Limits' },
    });

    await jsonReq(baseUrl, '/api/apps/financial-algebra/award', {
      method: 'POST',
      token: student1Token,
      body: { ruleKey: 'fa_artifact_confirm', reason: 'Tier 1 Dossier Verified' },
    });

    // Update student 1 EC caps and holdings/trophies
    await jsonReq(baseUrl, `/api/accounts/${student1Account}/ec-caps`, {
      method: 'PUT',
      token: teacher1Token,
      body: { formativeCap: 120, summativeCap: 25 },
    });
    db.prepare(`
      UPDATE user_ec_holdings
      SET formative_held = 3, summative_held = 1, formative_purchased = 4, summative_purchased = 1, trophies = 2
      WHERE account_number = ?
    `).run(student1Account);

    // Redeem a store item using phi
    await jsonReq(baseUrl, '/api/store/redeem/item-music-pass', {
      method: 'POST',
      token: student1Token,
      body: { currencyCode: 'phi' },
    });

    // Place a student bid + an AUTO-BOT bid directly in DB for the starter auction
    const bidAt = new Date().toISOString();
    db.prepare(`
      INSERT INTO ec_bids (id, auction_id, account_number, currency_code, amount, formative_equivalent, is_automated, created_at)
      VALUES ('bid-s1-1', 'auc-starter-form', ?, 'phi', 40, 0.8, 0, ?)
    `).run(student1Account, bidAt);
    db.prepare(`
      INSERT INTO ec_bids (id, auction_id, account_number, currency_code, amount, formative_equivalent, is_automated, created_at)
      VALUES ('bid-bot-1', 'auc-starter-form', 'AUTO-BOT', 'phi', 42, 0.84, 1, ?)
    `).run(bidAt);
    db.prepare(`
      INSERT INTO ec_auction_allotments (id, auction_id, account_number, ec_type, rank, max_allotment, purchased_count, unit_price_formative, default_currency, status, created_at)
      VALUES ('allot-1', 'auc-starter-form', ?, 'formative', 1, 5, 2, 0.84, 'phi', 'completed', ?)
    `).run(student1Account, bidAt);

    // Upload a PDF and post a teacher feedback message
    const up = await jsonReq(baseUrl, '/api/submissions/pdf', {
      method: 'POST',
      token: student1Token,
      body: {
        appId: 'calculus1-course',
        sectionId: 'ch-1',
        sectionTitle: 'Chapter 1: Limits',
        filename: 'limits-work.pdf',
        dataBase64: SAMPLE_PDF.toString('base64'),
        studentNote: 'Attached page 1',
      },
    });
    const subId = (up.data as { submission: { id: string } }).submission.id;

    await jsonReq(baseUrl, `/api/submissions/${subId}/messages`, {
      method: 'POST',
      token: teacher1Token,
      body: { body: 'Clear algebraic steps!' },
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDatabase(db);
  });

  it('exports a complete granular backup for a student with checksum and zero leaked secrets', async () => {
    const res = await jsonReq(baseUrl, '/api/exports/me.json', { token: student1Token });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain(`fennlandia-backup-account-${student1Account}`);

    const payload = res.data as any;
    expect(payload.schemaVersion).toBe('fennlandia-backup-v1');
    expect(payload.exportScope).toBe('student');
    expect(payload.checksumSha256).toBe(sha256OfData(payload.data));

    // Must never leak credentials or tokens
    expect(res.raw).not.toContain('password_hash');
    expect(res.raw).not.toContain('initial_password');
    expect(res.raw).not.toContain(student1Token);

    expect(payload.data.accounts).toHaveLength(1);
    const acct = payload.data.accounts[0];
    expect(acct.profile.accountNumber).toBe(student1Account);
    expect(acct.wallets.sigma).toBe(20);
    expect(acct.wallets.phi).toBe(50); // 100 earned - 50 store item
    expect(acct.extraCreditHoldings).toEqual({
      formativeHeld: 3,
      summativeHeld: 1,
      formativePurchased: 4,
      summativePurchased: 1,
      formativeCap: 120,
      summativeCap: 25,
      trophies: 2,
    });
    expect(acct.appProgress['calculus1-course'].state.masteredChapters).toEqual([1]);
    expect(acct.pointTransactions.length).toBeGreaterThanOrEqual(3);
    expect(acct.storeRedemptions).toHaveLength(1);
    expect(acct.storeRedemptions[0].itemTitle).toBe('Headphone Day Pass');
    expect(acct.auctionBids).toHaveLength(1);
    expect(acct.auctionAllotments).toHaveLength(1);
    expect(acct.pdfSubmissions).toHaveLength(1);
    expect(Buffer.from(acct.pdfSubmissions[0].dataBase64, 'base64').equals(SAMPLE_PDF)).toBe(true);
    expect(acct.pdfSubmissions[0].messages).toHaveLength(1);
    expect(acct.pdfSubmissions[0].messages[0].body).toBe('Clear algebraic steps!');

    // Lightweight option omits PDF bytes while preserving metadata and messages
    const noPdf = await jsonReq(baseUrl, '/api/exports/me.json?includePdfs=0', { token: student1Token });
    const noPdfAcct = (noPdf.data as any).data.accounts[0];
    expect(noPdfAcct.pdfSubmissions[0].dataBase64).toBeUndefined();
    expect(noPdfAcct.pdfSubmissions[0].messages).toHaveLength(1);
  });

  it('enforces strict role permissions on class, roster, account, and full-site exports', async () => {
    // Student cannot export class, roster, another user, or entire site
    expect((await jsonReq(baseUrl, `/api/exports/class/${class1Id}.json`, { token: student1Token })).status).toBe(403);
    expect((await jsonReq(baseUrl, '/api/exports/teacher/roster.json', { token: student1Token })).status).toBe(403);
    expect((await jsonReq(baseUrl, `/api/exports/account/${student2Account}.json`, { token: student1Token })).status).toBe(403);
    expect((await jsonReq(baseUrl, '/api/exports/admin/all.json', { token: student1Token })).status).toBe(403);

    // Teacher 1 cannot export Teacher 2's class, student, or admin all-site dump
    expect((await jsonReq(baseUrl, `/api/exports/class/${class2Id}.json`, { token: teacher1Token })).status).toBe(403);
    expect((await jsonReq(baseUrl, `/api/exports/account/${student2Account}.json`, { token: teacher1Token })).status).toBe(403);
    expect((await jsonReq(baseUrl, '/api/exports/admin/all.json', { token: teacher1Token })).status).toBe(403);
  });

  it('allows teachers to export a single class or their entire multi-class roster only', async () => {
    const classRes = await jsonReq(baseUrl, `/api/exports/class/${class1Id}.json`, { token: teacher1Token });
    expect(classRes.status).toBe(200);
    const classPayload = classRes.data as any;
    expect(classPayload.exportScope).toBe('class');
    expect(classPayload.checksumSha256).toBe(sha256OfData(classPayload.data));
    expect(classPayload.data.accounts.map((a: any) => a.profile.accountNumber)).toEqual([student1Account]);

    const rosterRes = await jsonReq(baseUrl, '/api/exports/teacher/roster.json', { token: teacher1Token });
    expect(rosterRes.status).toBe(200);
    const rosterPayload = rosterRes.data as any;
    expect(rosterPayload.exportScope).toBe('teacher_roster');
    expect(rosterPayload.data.classes.map((c: any) => c.id).sort()).toEqual([class1Id, class1bId].sort());
    expect(rosterPayload.data.accounts.map((a: any) => a.profile.accountNumber).sort()).toEqual(
      [student1Account, student1bAccount].sort()
    );
    expect(rosterPayload.data.accounts.some((a: any) => a.profile.accountNumber === student2Account)).toBe(false);
  });

  it('allows admin to export individual, class, any teacher roster, or the entire site', async () => {
    const indivRes = await jsonReq(baseUrl, `/api/exports/account/${student2Account}.json`, { token: adminToken });
    expect(indivRes.status).toBe(200);
    expect((indivRes.data as any).data.accounts.map((a: any) => a.profile.accountNumber)).toEqual([student2Account]);

    const t2RosterRes = await jsonReq(baseUrl, `/api/exports/teacher/roster.json?teacher=${teacher2Account}`, {
      token: adminToken,
    });
    expect(t2RosterRes.status).toBe(200);
    expect((t2RosterRes.data as any).data.accounts.map((a: any) => a.profile.accountNumber)).toEqual([student2Account]);

    const allRes = await jsonReq(baseUrl, '/api/exports/admin/all.json', { token: adminToken });
    expect(allRes.status).toBe(200);
    const allPayload = allRes.data as any;
    expect(allPayload.exportScope).toBe('all_users');
    expect(allPayload.checksumSha256).toBe(sha256OfData(allPayload.data));
    const allAccts = allPayload.data.accounts.map((a: any) => a.profile.accountNumber);
    expect(allAccts).toContain('900001');
    expect(allAccts).toContain('800001');
    expect(allAccts).toContain(teacher2Account);
    expect(allAccts).toContain(student1Account);
    expect(allAccts).toContain(student1bAccount);
    expect(allAccts).toContain(student2Account);

    // Entire-site auction export includes both student and AUTO-BOT bids
    const starterAuction = allPayload.data.auctions.find((a: any) => a.id === 'auc-starter-form');
    expect(starterAuction.bids.map((b: any) => b.accountNumber).sort()).toEqual([student1Account, 'AUTO-BOT'].sort());
  });
});
