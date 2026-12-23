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

  it('runs Brown Pound (brownie) auctions starting at 80%, with 30s +5% auto-bids and live FX rate updates', async () => {
    const teacherLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { accountNumber: '800001', password: 'Teach2026' },
    });
    const teacherToken = teacherLogin.json!.token as string;

    const clsRes = await req('/api/classes', {
      method: 'POST',
      token: teacherToken,
      body: { name: 'Brown Pound Class', classSize: 3, prefix: '2888', sequential: true, enabledApps: ['financial-algebra'] },
    });
    const students = clsRes.json!.createdAccounts as Array<{ accountNumber: string; password: string }>;

    for (const s of students) {
      await creditWallet(db, s.accountNumber, 'phi', 1000);
      await creditWallet(db, s.accountNumber, 'zeta', 1000);
    }
    const tokens: string[] = [];
    for (const s of students) {
      const lr = await req('/api/auth/login', {
        method: 'POST',
        body: { accountNumber: s.accountNumber, password: s.password },
      });
      tokens.push(lr.json!.token as string);
    }

    // 1. Open all 6 currency Brown Pound auctions at once — each must start at 80% of current value
    const allBpRes = await req('/api/market/auctions', {
      method: 'POST',
      token: teacherToken,
      body: { ecType: 'brown_pound', allCurrencies: true },
    });
    expect(allBpRes.status).toBe(201);
    const createdAll = allBpRes.json!.auctions as Array<{
      id: string;
      ec_type: string;
      auction_currency: string;
      starting_price: number;
      quantity: number;
    }>;
    expect(createdAll).toHaveLength(6);
    expect(createdAll.every((a) => a.ec_type === 'brown_pound' && a.quantity === 1)).toBe(true);

    // Check phi & zeta starting prices against their current rates
    const mktBefore = await req('/api/market/overview', { token: teacherToken });
    const ratesBefore = mktBefore.json!.rates as Array<{ currency_code: string; rate_per_formative: number }>;
    const phiRateBefore = ratesBefore.find((r) => r.currency_code === 'phi')!.rate_per_formative;
    const zetaRateBefore = ratesBefore.find((r) => r.currency_code === 'zeta')!.rate_per_formative;

    const phiBp = createdAll.find((a) => a.auction_currency === 'phi')!;
    const zetaBp = createdAll.find((a) => a.auction_currency === 'zeta')!;
    expect(phiBp.starting_price).toBeCloseTo(Math.round(phiRateBefore * 0.8 * 100) / 100, 2);
    expect(zetaBp.starting_price).toBeCloseTo(Math.round(zetaRateBefore * 0.8 * 100) / 100, 2);

    // 2. Reject wrong currency bid and bid below 80% starting price
    const wrongCur = await req(`/api/market/auctions/${phiBp.id}/bid`, {
      method: 'POST',
      token: tokens[0],
      body: { currencyCode: 'zeta', amount: 500 },
    });
    expect(wrongCur.status).toBe(400);

    const lowBid = await req(`/api/market/auctions/${phiBp.id}/bid`, {
      method: 'POST',
      token: tokens[0],
      body: { currencyCode: 'phi', amount: phiBp.starting_price - 1 },
    });
    expect(lowBid.status).toBe(400);

    // 3. Test 30s +5% automated bidding rule on a separate single Brown Pound auction
    const singleBpRes = await req('/api/market/auctions', {
      method: 'POST',
      token: teacherToken,
      body: { ecType: 'brown_pound', currencyCode: 'phi' },
    });
    expect(singleBpRes.status).toBe(201);
    const singleBp = singleBpRes.json!.auction as { id: string; starting_price: number };
    const openBid = await req(`/api/market/auctions/${singleBp.id}/bid`, {
      method: 'POST',
      token: tokens[0],
      body: { currencyCode: 'phi', amount: singleBp.starting_price },
    });
    expect(openBid.status).toBe(201);
    const nextAutoAt = new Date((openBid.json!.auction as { next_auto_bid_at: string }).next_auto_bid_at).getTime();
    await tickAuctions(db, nextAutoAt + 1000);
    const afterAuto = db
      .prepare('SELECT highest_bidder, highest_bid_amount FROM ec_auctions WHERE id = ?')
      .get(singleBp.id) as { highest_bidder: string; highest_bid_amount: number };
    expect(afterAuto.highest_bidder).toBe('AUTO-BOT');
    expect(afterAuto.highest_bid_amount).toBeCloseTo(Math.round(singleBp.starting_price * 1.05 * 100) / 100, 2);

    // 4. Bid on phiBp and zetaBp above their 80% starting prices -> top-3 avg establishes live FX rate
    const pBase = Math.ceil(phiBp.starting_price) + 10;
    const zBase = Math.ceil(zetaBp.starting_price) + 10;
    const p1 = await req(`/api/market/auctions/${phiBp.id}/bid`, { method: 'POST', token: tokens[0], body: { currencyCode: 'phi', amount: pBase } });
    const p2 = await req(`/api/market/auctions/${phiBp.id}/bid`, { method: 'POST', token: tokens[1], body: { currencyCode: 'phi', amount: pBase + 10 } });
    const p3 = await req(`/api/market/auctions/${phiBp.id}/bid`, { method: 'POST', token: tokens[2], body: { currencyCode: 'phi', amount: pBase + 20 } });
    expect(p1.status).toBe(201);
    expect(p2.status).toBe(201);
    expect(p3.status).toBe(201);

    const z1 = await req(`/api/market/auctions/${zetaBp.id}/bid`, { method: 'POST', token: tokens[0], body: { currencyCode: 'zeta', amount: zBase } });
    const z2 = await req(`/api/market/auctions/${zetaBp.id}/bid`, { method: 'POST', token: tokens[1], body: { currencyCode: 'zeta', amount: zBase + 20 } });
    const z3 = await req(`/api/market/auctions/${zetaBp.id}/bid`, { method: 'POST', token: tokens[2], body: { currencyCode: 'zeta', amount: zBase + 40 } });
    expect(z1.status).toBe(201);
    expect(z2.status).toBe(201);
    expect(z3.status).toBe(201);

    const expectedPhiRate = pBase + 10; // avg(pBase, pBase+10, pBase+20)
    const expectedZetaRate = zBase + 20; // avg(zBase, zBase+20, zBase+40)

    const settlePhi = await req(`/api/market/auctions/${phiBp.id}/settle`, { method: 'POST', token: teacherToken });
    expect(settlePhi.status).toBe(200);
    expect(settlePhi.json!.closingPriceCurrency).toBeCloseTo(expectedPhiRate, 2);
    expect(settlePhi.json!.newCurrencyRate).toBeCloseTo(expectedPhiRate, 2);
    expect(settlePhi.json!.winner).toBe(students[2].accountNumber);

    const settleZeta = await req(`/api/market/auctions/${zetaBp.id}/settle`, { method: 'POST', token: teacherToken });
    expect(settleZeta.status).toBe(200);
    expect(settleZeta.json!.closingPriceCurrency).toBeCloseTo(expectedZetaRate, 2);
    expect(settleZeta.json!.newCurrencyRate).toBeCloseTo(expectedZetaRate, 2);

    // 5. Verify pending redemption record created for brownie winner
    const redemptions = await req('/api/store/redemptions', { token: teacherToken });
    const brownieRdm = (redemptions.json!.redemptions as Array<{ item_title: string; student_account_number: string; status: string }>).find(
      (r) => r.item_title === 'Brown Pound (Brownie Auction Winner)' && r.student_account_number === students[2].accountNumber
    );
    expect(brownieRdm).toBeDefined();
    expect(brownieRdm!.status).toBe('pending');

    // 6. Verify currency exchange now reflects the Brown Pound rates
    const expectedReceived = Math.round(((10 / expectedPhiRate) * expectedZetaRate) * 100) / 100;
    const exRes = await req('/api/market/exchange', {
      method: 'POST',
      token: tokens[0],
      body: { fromCurrency: 'phi', toCurrency: 'zeta', amount: 10 },
    });
    expect(exRes.status).toBe(200);
    expect(exRes.json!.received).toBeCloseTo(expectedReceived, 2);
  });
});
