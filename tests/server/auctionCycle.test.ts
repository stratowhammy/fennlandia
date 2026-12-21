// @vitest-environment node
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase } from '../../server/db';
import { creditWallet, tickAuctions } from '../../server/market';

let server: http.Server;
let baseUrl: string;
let db: ReturnType<typeof createDatabase>;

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
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}

describe('Extra Credit 10-Min Auction Cycle, 30s +5% Auto-Bid, Allotments & Store 2-pt Cap', () => {
  beforeAll(async () => {
    db = createDatabase(':memory:');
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

  it('runs full 10m window, 30s +5% auto-bid, top-3 avg price, 5/4/3 allotments, bot overflow, +20/+25% store & 2-pt cap', async () => {
    const teacherLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { accountNumber: '800001', password: 'Teach2026' },
    });
    const teacherToken = teacherLogin.json!.token as string;

    const clsRes = await req('/api/classes', {
      method: 'POST',
      token: teacherToken,
      body: { name: 'Auction Cycle Class', classSize: 3, prefix: '2999', sequential: true, enabledApps: ['financial-algebra'] },
    });
    const students = clsRes.json!.createdAccounts as Array<{ accountNumber: string; password: string }>;

    // Fund all 3 students with φ1000 each
    for (const s of students) {
      creditWallet(db, s.accountNumber, 'phi', 1000);
    }
    const tokens: string[] = [];
    for (const s of students) {
      const lr = await req('/api/auth/login', {
        method: 'POST',
        body: { accountNumber: s.accountNumber, password: s.password },
      });
      tokens.push(lr.json!.token as string);
    }

    // 1. Open auction: must have 10-minute window and quantity = 12
    const openBefore = Date.now();
    const aucRes = await req('/api/market/auctions', {
      method: 'POST',
      token: teacherToken,
      body: { ecType: 'formative' },
    });
    expect(aucRes.status).toBe(201);
    const auc = aucRes.json!.auction as { id: string; quantity: number; ends_at: string };
    expect(auc.quantity).toBe(12);
    const durationMs = new Date(auc.ends_at).getTime() - openBefore;
    expect(durationMs).toBeGreaterThanOrEqual(9 * 60 * 1000);
    expect(durationMs).toBeLessThanOrEqual(11 * 60 * 1000);

    // 2. Reject bidding higher than wallet balance
    const overBid = await req(`/api/market/auctions/${auc.id}/bid`, {
      method: 'POST',
      token: tokens[0],
      body: { currencyCode: 'phi', amount: 5000 },
    });
    expect(overBid.status).toBe(400);

    // 3. Student 0 bids φ50 (1.0 formative), Student 1 bids φ100 (2.0 formative) -> resets 30s timer
    const bid0 = await req(`/api/market/auctions/${auc.id}/bid`, {
      method: 'POST',
      token: tokens[0],
      body: { currencyCode: 'phi', amount: 50 },
    });
    expect(bid0.status).toBe(201);

    const bid1 = await req(`/api/market/auctions/${auc.id}/bid`, {
      method: 'POST',
      token: tokens[1],
      body: { currencyCode: 'phi', amount: 100 },
    });
    expect(bid1.status).toBe(201);
    const nextAutoAt = new Date((bid1.json!.auction as { next_auto_bid_at: string }).next_auto_bid_at).getTime();

    // 4. Advance clock by exactly 31s -> automated +5% bid (φ105 = 2.1 formative) must fire!
    await tickAuctions(db, nextAutoAt + 1000);
    const autoRow = db.prepare('SELECT highest_bidder, highest_bid_amount, highest_bid_formative_eq FROM ec_auctions WHERE id = ?').get(auc.id) as {
      highest_bidder: string;
      highest_bid_amount: number;
      highest_bid_formative_eq: number;
    };
    expect(autoRow.highest_bidder).toBe('AUTO-BOT');
    expect(autoRow.highest_bid_amount).toBe(105);
    expect(autoRow.highest_bid_formative_eq).toBeCloseTo(2.1, 3);

    // 5. Settle auction manually:
    // Top 3 bids: AUTO-BOT (2.1, rank 1 -> 5 to store), Student 1 (2.0, rank 2 -> up to 4), Student 0 (1.0, rank 3 -> up to 3)
    // Closing avg = (2.1 + 2.0 + 1.0) / 3 = 1.70 formative units!
    const settleRes = await req(`/api/market/auctions/${auc.id}/settle`, {
      method: 'POST',
      token: teacherToken,
    });
    expect(settleRes.status).toBe(200);
    expect(settleRes.json!.closingPriceFormative as number).toBeCloseTo(1.7, 3);
    expect(settleRes.json!.retailPriceFormative as number).toBeCloseTo(2.125, 3);

    // Base 20 + AUTO-BOT's 5 = 25 stock in Classroom Store!
    expect(settleRes.json!.storeStockAdded).toBe(25);
    const storeItemId = settleRes.json!.storeItemId as string;

    // 6. Check Student 1's rank-2 allotment (max 4, mandatory 1 already bought)
    const mkt1 = await req('/api/market/overview', { token: tokens[1] });
    const s1Allot = (mkt1.json!.allotments as Array<{ id: string; rank: number; max_allotment: number; purchased_count: number }>)[0];
    expect(s1Allot.rank).toBe(2);
    expect(s1Allot.max_allotment).toBe(4);
    expect(s1Allot.purchased_count).toBe(1);

    // Buy 2 more optional points, then release remaining 1 to the store -> store stock becomes 26!
    const buyOpt = await req(`/api/market/allotments/${s1Allot.id}/buy`, {
      method: 'POST',
      token: tokens[1],
      body: { quantity: 2, currencyCode: 'phi' },
    });
    expect(buyOpt.status).toBe(200);
    expect(buyOpt.json!.remaining).toBe(1);

    const finishOpt = await req(`/api/market/allotments/${s1Allot.id}/finish`, {
      method: 'POST',
      token: tokens[1],
    });
    expect(finishOpt.status).toBe(200);
    expect(finishOpt.json!.releasedToStore).toBe(1);

    const itemRow = db.prepare('SELECT stock FROM store_items WHERE id = ?').get(storeItemId) as { stock: number };
    expect(itemRow.stock).toBe(26);

    // 7. Store 2-point per-cycle limit for Student 2 (who didn't bid)
    const p1 = await req(`/api/store/redeem/${storeItemId}`, {
      method: 'POST',
      token: tokens[2],
      body: { currencyCode: 'phi' },
    });
    expect(p1.status).toBe(201);

    const p2 = await req(`/api/store/redeem/${storeItemId}`, {
      method: 'POST',
      token: tokens[2],
      body: { currencyCode: 'phi' },
    });
    expect(p2.status).toBe(201);

    const p3 = await req(`/api/store/redeem/${storeItemId}`, {
      method: 'POST',
      token: tokens[2],
      body: { currencyCode: 'phi' },
    });
    expect(p3.status).toBe(400);
    expect(String(p3.json!.error)).toContain('at most 2');
  });
});
