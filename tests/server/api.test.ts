// @vitest-environment node
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase } from '../../server/db';

let server: http.Server;
let baseUrl: string;

async function req(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json: json as Record<string, unknown>, text };
}

describe('Full-Stack Zero-PII Platform API (Express + SQLite)', () => {
  beforeAll(async () => {
    const db = createDatabase(':memory:');
    const app = createApp(db);
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('enforces RBAC, class creation, batch student generation, app toggles, points, store & CSV export', async () => {
    // 1. Login as seeded Admin (900001 / Admin2026)
    const adminLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { accountNumber: '900001', password: 'Admin2026' },
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.json.token as string;

    // Admin updates point rule for game-24 easy -> 12 pts
    const prUpdate = await req('/api/admin/point-rules', {
      method: 'PUT',
      token: adminToken,
      body: { rules: [{ rule_key: 'g24_easy', points: 12 }] },
    });
    expect(prUpdate.status).toBe(200);

    // Admin generates 1 teacher account
    const tCreate = await req('/api/admin/teachers', {
      method: 'POST',
      token: adminToken,
      body: { count: 1 },
    });
    expect(tCreate.status).toBe(201);
    const createdTeacher = (tCreate.json.created as Array<{ accountNumber: string; password: string }>)[0];
    expect(/^\d+$/.test(createdTeacher.accountNumber)).toBe(true);
    expect(/^[A-Za-z0-9]+$/.test(createdTeacher.password)).toBe(true);

    // 2. Login as new Teacher
    const teacherLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { accountNumber: createdTeacher.accountNumber, password: createdTeacher.password },
    });
    expect(teacherLogin.status).toBe(200);
    const teacherToken = teacherLogin.json.token as string;

    // Teacher CANNOT access Admin-only routes
    expect((await req('/api/admin/teachers', { token: teacherToken })).status).toBe(403);
    expect((await req('/api/admin/point-rules', { method: 'PUT', token: teacherToken, body: { rules: [] } })).status).toBe(403);

    // Teacher creates a class with 2 generated student accounts (Financial Algebra + 24 Game ON, Algebra 2 OFF)
    const clsRes = await req('/api/classes', {
      method: 'POST',
      token: teacherToken,
      body: {
        name: 'Period 2 Zero-PII',
        classSize: 2,
        prefix: '2602',
        sequential: true,
        enabledApps: ['financial-algebra', 'game-24'],
      },
    });
    expect(clsRes.status).toBe(201);
    const classId = (clsRes.json.class as { id: string }).id;
    const students = clsRes.json.createdAccounts as Array<{ accountNumber: string; password: string }>;
    expect(students).toHaveLength(2);
    expect(students[0].accountNumber).toBe('2602001');
    expect(students[1].accountNumber).toBe('2602002');

    // Teacher exports offline CSV key
    const csvRes = await req(`/api/classes/${classId}/accounts.csv`, { token: teacherToken });
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('class_name,account_number,initial_password,password_changed,created_at,offline_student_name');
    expect(csvRes.text).toContain('2602001');

    // 3. Student 1 logs in and checks enabled apps
    const s1Login = await req('/api/auth/login', {
      method: 'POST',
      body: { accountNumber: students[0].accountNumber, password: students[0].password },
    });
    expect(s1Login.status).toBe(200);
    const s1Token = s1Login.json.token as string;
    const s1User = s1Login.json.user as { enabledApps: string[] };
    expect(s1User.enabledApps).toEqual(['financial-algebra', 'game-24']);

    // Student CANNOT access teacher endpoints or disabled app state
    expect((await req('/api/classes', { token: s1Token })).status).toBe(403);
    expect(
      (await req('/api/apps/algebra2-practice/state', { method: 'PUT', token: s1Token, body: { state: {} } })).status
    ).toBe(403);

    // Teacher turns Algebra 2 ON individually for student 1 (per-user override!)
    const ovRes = await req(`/api/accounts/${students[0].accountNumber}/apps`, {
      method: 'PUT',
      token: teacherToken,
      body: { appId: 'algebra2-practice', enabled: true },
    });
    expect(ovRes.status).toBe(200);
    expect((ovRes.json.user as { enabledApps: string[] }).enabledApps).toContain('algebra2-practice');

    // Student 1 changes password (account number stays immutable)
    const pwBad = await req('/api/auth/change-password', {
      method: 'POST',
      token: s1Token,
      body: { currentPassword: students[0].password, newPassword: 'Bad!Sym' },
    });
    expect(pwBad.status).toBe(400);
    const pwOk = await req('/api/auth/change-password', {
      method: 'POST',
      token: s1Token,
      body: { currentPassword: students[0].password, newPassword: 'Student2026' },
    });
    expect(pwOk.status).toBe(200);

    // Student 1 earns updated 12 pts from 24 Game
    const award1 = await req('/api/apps/game-24/award', {
      method: 'POST',
      token: s1Token,
      body: { ruleKey: 'g24_easy', reason: 'Solved 1,2,3,4' },
    });
    expect(award1.status).toBe(200);
    expect(award1.json.awarded).toBe(12);
    expect(award1.json.platformPoints).toBe(12);

    // Teacher creates a store item (10 pts, stock 1)
    const itemRes = await req('/api/store/items', {
      method: 'POST',
      token: teacherToken,
      body: { title: 'Sticker Pack', description: 'Pick 1 math sticker', costPoints: 10, stock: 1 },
    });
    expect(itemRes.status).toBe(201);
    const itemId = (itemRes.json.item as { id: string }).id;

    // Student redeems item -> 2 pts left, stock 0
    const rdmRes = await req(`/api/store/redeem/${itemId}`, { method: 'POST', token: s1Token });
    expect(rdmRes.status).toBe(201);
    expect(rdmRes.json.platformPoints).toBe(2);
    const rdmId = (rdmRes.json.redemption as { id: string }).id;

    // Redeeming out-of-stock item fails
    expect((await req(`/api/store/redeem/${itemId}`, { method: 'POST', token: s1Token })).status).toBe(400);

    // Teacher cancels redemption -> points refunded back to 12!
    const cancelRes = await req(`/api/store/redemptions/${rdmId}`, {
      method: 'PUT',
      token: teacherToken,
      body: { status: 'cancelled' },
    });
    expect(cancelRes.status).toBe(200);
    const meAfter = await req('/api/auth/me', { token: s1Token });
    expect((meAfter.json.user as { platformPoints: number }).platformPoints).toBe(12);
  });

  it('supports multi-currency wallets, auctions, exchange, EC resale market dip, caps & Set multiplayer rooms', async () => {
    const adminLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { accountNumber: '900001', password: 'Admin2026' },
    });
    const adminToken = adminLogin.json.token as string;

    const clsRes = await req('/api/classes', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Market Test Class',
        classSize: 1,
        prefix: '2777',
        sequential: true,
        enabledApps: ['financial-algebra', 'algebra2-practice', 'game-24', 'set-game'],
      },
    });
    const student = (clsRes.json.createdAccounts as Array<{ accountNumber: string; password: string }>)[0];
    const sLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { accountNumber: student.accountNumber, password: student.password },
    });
    const sToken = sLogin.json.token as string;

    // Earn Zeta from solo Set game (competitive scoring: base + remaining seconds)
    const soloRes = await req('/api/set/solo/score', {
      method: 'POST',
      token: sToken,
      body: { secondsRemaining: 50, setsInBoard: 1 },
    });
    expect(soloRes.status).toBe(200);
    expect((soloRes.json.wallets as Record<string, number>).zeta).toBeGreaterThanOrEqual(60);

    // Exchange 12 Zeta -> Phi at live rate
    const exRes = await req('/api/market/exchange', {
      method: 'POST',
      token: sToken,
      body: { fromCurrency: 'zeta', toCurrency: 'phi', amount: 12 },
    });
    expect(exRes.status).toBe(200);
    expect((exRes.json.wallets as Record<string, number>).phi).toBeGreaterThan(0);

    // Admin opens Formative EC auction; student bids in Zeta; Admin settles
    const aucRes = await req('/api/market/auctions', {
      method: 'POST',
      token: adminToken,
      body: { ecType: 'formative', quantity: 1 },
    });
    expect(aucRes.status).toBe(201);
    const auctionId = (aucRes.json.auction as { id: string }).id;

    const bidRes = await req(`/api/market/auctions/${auctionId}/bid`, {
      method: 'POST',
      token: sToken,
      body: { currencyCode: 'zeta', amount: 40 },
    });
    expect(bidRes.status).toBe(201);

    const settleRes = await req(`/api/market/auctions/${auctionId}/settle`, {
      method: 'POST',
      token: adminToken,
    });
    expect(settleRes.status).toBe(200);
    expect(settleRes.json.winner).toBe(student.accountNumber);

    // Student sells 1 held Formative EC for Alpha -> market multiplier must dip slightly!
    const beforeMkt = await req('/api/market/overview', { token: sToken });
    const multBefore = (beforeMkt.json.ecMarket as { formative: { marketMultiplier: number } }).formative.marketMultiplier;

    const sellRes = await req('/api/market/ec/sell', {
      method: 'POST',
      token: sToken,
      body: { ecType: 'formative', quantity: 1, receiveCurrency: 'alpha' },
    });
    expect(sellRes.status).toBe(200);
    expect(sellRes.json.newMarketMultiplier as number).toBeLessThan(multBefore);
    expect((sellRes.json.wallets as Record<string, number>).alpha).toBeGreaterThan(0);

    // Configurable EC caps (default 100 / 20 -> update to 150 / 30)
    const capRes = await req(`/api/accounts/${student.accountNumber}/ec-caps`, {
      method: 'PUT',
      token: adminToken,
      body: { formativeCap: 150, summativeCap: 30 },
    });
    expect(capRes.status).toBe(200);
    expect((capRes.json.holdings as { formativeCap: number; summativeCap: number }).formativeCap).toBe(150);
    expect((capRes.json.holdings as { formativeCap: number; summativeCap: number }).summativeCap).toBe(30);

    // Multiplayer Set room create -> start -> verify guaranteed valid set on table
    const roomRes = await req('/api/set/rooms', {
      method: 'POST',
      token: sToken,
      body: { name: 'Live Room', mode: 'timed_infinite', durationSeconds: 300, minTableSize: 18 },
    });
    expect(roomRes.status).toBe(201);
    const room = roomRes.json.room as { id: string; tableCards: number[]; validSetsOnTable: number };
    expect(room.tableCards.length).toBeGreaterThanOrEqual(18);
    expect(room.validSetsOnTable).toBeGreaterThanOrEqual(1);

    const startRes = await req(`/api/set/rooms/${room.id}/start`, { method: 'POST', token: sToken });
    expect(startRes.status).toBe(200);
  });
});
