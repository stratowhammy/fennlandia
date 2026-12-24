import http from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { closeDatabase, createDatabase } from '../../server/db';
import {
  calculateNextAssetPrice,
  computeSentimentTick,
  computeTrafficTick,
  estimatePrvTransferWait,
  runDailySettlement,
} from '../../server/marketSim';

function stdDev(nums: number[]): number {
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length;
  return Math.sqrt(variance);
}

describe('Fennlandia 0xExchange & Market Simulator Engine', () => {
  let db: DatabaseSync;
  let srv: { url: string; close: () => Promise<void> };

  beforeEach(async () => {
    db = createDatabase(':memory:');
    const app = createApp(db);
    srv = await new Promise((resolve) => {
      const server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        resolve({
          url: `http://127.0.0.1:${addr.port}`,
          close: () => new Promise<void>((res) => server.close(() => res())),
        });
      });
    });
  });

  afterEach(async () => {
    await srv.close();
    closeDatabase(db);
  });

  async function req(path: string, options: RequestInit = {}) {
    const res = await fetch(`${srv.url}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  async function login(accountNumber: string, password: string) {
    const { data } = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ accountNumber, password }),
    });
    return data.token as string;
  }

  it('keeps turnover strictly in [30%, 80%], hits wave extremes, and gives metals lower volatility than digital assets over 140 days', () => {
    let eps = 0;
    let noise = 0;
    let minT = 1;
    let maxT = 0;
    let prevS = 0;
    let goldP = 100;
    let prvP = 25;
    const goldReturns: number[] = [];
    const prvReturns: number[] = [];

    let seed = 42;
    const nextZ = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      const u1 = Math.max(1e-6, seed / 4294967296);
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      const u2 = seed / 4294967296;
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    };

    const ticks = 140 * 16;
    for (let i = 1; i <= ticks; i++) {
      const dt = 1 / 96;
      const s = computeSentimentTick(eps, i * dt, dt, 0.4, 1.1, nextZ());
      eps = s.eps;
      const t = computeTrafficTick(noise, i * 15, 360, 0.5, dt, nextZ());
      noise = t.noise;
      expect(t.turnoverRatio).toBeGreaterThanOrEqual(0.30);
      expect(t.turnoverRatio).toBeLessThanOrEqual(0.80);
      minT = Math.min(minT, t.traffic);
      maxT = Math.max(maxT, t.traffic);

      const dS = s.sentiment - prevS;
      prevS = s.sentiment;
      const nextGold = calculateNextAssetPrice({
        prevPrice: goldP, anchorPrice: 100, beta: 0.30, alpha: 0.15, lambda: 0.10, gamma: 0.02, maxTickMove: 0.025,
        deltaS: dS, liquidSupply: 1000, studentBuy: 0, studentSell: 0, supplyChangeRatio: 0,
        totalVolume: 550, baselineVolume: 550, dtDays: dt, zRand: nextZ(),
      });
      const nextPrv = calculateNextAssetPrice({
        prevPrice: prvP, anchorPrice: 25, beta: 1.85, alpha: 0.65, lambda: 0.30, gamma: 0.09, maxTickMove: 0.12,
        deltaS: dS, liquidSupply: 2000, studentBuy: 0, studentSell: 0, supplyChangeRatio: 0,
        totalVolume: 1100, baselineVolume: 1100, dtDays: dt, zRand: nextZ(),
      });
      goldReturns.push((nextGold - goldP) / goldP);
      prvReturns.push((nextPrv - prvP) / prvP);
      goldP = nextGold;
      prvP = nextPrv;
    }

    expect(minT).toBeLessThan(0.05);
    expect(maxT).toBeGreaterThan(0.95);
    expect(stdDev(goldReturns)).toBeLessThan(stdDev(prvReturns));

    const wait = estimatePrvTransferWait(180, 360, 0, 4.0);
    expect(wait.minMinutes).toBeGreaterThan(0);
    expect(wait.maxMinutes).toBeGreaterThanOrEqual(wait.minMinutes);
  });

  it('lists ONLY the 6 metal/digital securities (zero stocks/ETFs/news) and runs 0xExchange SimpleOrderBook LIMIT/MARKET/cancel/+/-5% band', async () => {
    const adminAuth = { Authorization: `Bearer ${await login('900001', 'Admin2026')}` };
    const teacherAuth = { Authorization: `Bearer ${await login('800001', 'Teach2026')}` };

    const gen = await req('/api/classes/cls-starter-1/accounts', {
      method: 'POST',
      headers: teacherAuth,
      body: JSON.stringify({ count: 2 }),
    });
    const [s1, s2] = gen.data.accounts ?? gen.data.created ?? gen.data.createdAccounts;
    const s1Auth = { Authorization: `Bearer ${await login(s1.accountNumber, s1.password)}` };
    const s2Auth = { Authorization: `Bearer ${await login(s2.accountNumber, s2.password)}` };

    // Verify strictly 6 tradeable securities (DELTA is the quote currency, never a stock/ETF/news)
    const mkt = await req('/api/sim/market', { headers: s1Auth });
    expect(mkt.status).toBe(200);
    const tradeableSymbols = mkt.data.assets
      .filter((a: { symbol: string }) => a.symbol !== 'DELTA')
      .map((a: { symbol: string }) => a.symbol)
      .sort();
    expect(tradeableSymbols).toEqual(['BRONZE', 'ELM', 'GOLD', 'OHM', 'PRV', 'SILVER']);
    const goldAsset = mkt.data.assets.find((a: { symbol: string }) => a.symbol === 'GOLD');
    const goldPrice = Number(goldAsset.current_price);

    // Grant DELTA to s1 and s2
    await req('/api/admin/sim/grant', { method: 'POST', headers: adminAuth, body: JSON.stringify({ accountNumber: s1.accountNumber, symbol: 'DELTA', amount: 5000 }) });
    await req('/api/admin/sim/grant', { method: 'POST', headers: adminAuth, body: JSON.stringify({ accountNumber: s2.accountNumber, symbol: 'DELTA', amount: 5000 }) });
    await req('/api/admin/sim/grant', { method: 'POST', headers: adminAuth, body: JSON.stringify({ accountNumber: s2.accountNumber, symbol: 'GOLD', amount: 5 }) });

    // Transparent +/-5% order book returns bids & asks inside +/-5% band
    const bookRes = await req('/api/sim/book/GOLD', { headers: s1Auth });
    expect(bookRes.status).toBe(200);
    expect(bookRes.data.bids.length).toBeGreaterThan(0);
    expect(bookRes.data.asks.length).toBeGreaterThan(0);
    for (const o of [...bookRes.data.bids, ...bookRes.data.asks]) {
      expect(Math.abs(o.pctFromPrice)).toBeLessThanOrEqual(5.05);
    }

    // Reject LIMIT order outside +/-5% band
    const outOfBand = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ symbol: 'GOLD', side: 'BUY', type: 'LIMIT', price: Number((goldPrice * 0.8).toFixed(2)), quantity: 1 }),
    });
    expect(outOfBand.status).toBe(400);

    // Place resting LIMIT BUY inside +/-5% band (-2%) -> escrows DELTA
    const restPrice = Number((goldPrice * 0.98).toFixed(2));
    const limBuy = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ symbol: 'GOLD', side: 'BUY', type: 'LIMIT', price: restPrice, quantity: 2 }),
    });
    expect(limBuy.status).toBe(201);
    expect(limBuy.data.order.status).toBe('OPEN');
    const orderId = limBuy.data.order.orderId;

    // Cancel order -> refunds escrowed DELTA
    const cancelRes = await req(`/api/sim/orders/${orderId}`, { method: 'DELETE', headers: s1Auth });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.data.ok).toBe(true);

    // Resting FIFO match between s1 (resting BUY @ +0.2%) and s2 (MARKET SELL)
    const matchPrice = Number((goldPrice * 1.002).toFixed(2));
    const s1Rest = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ symbol: 'GOLD', side: 'BUY', type: 'LIMIT', price: matchPrice, quantity: 1 }),
    });
    expect(s1Rest.status).toBe(201);
    expect(s1Rest.data.order.status).toBe('OPEN');

    const s2MktSell = await req('/api/sim/orders', {
      method: 'POST',
      headers: s2Auth,
      body: JSON.stringify({ symbol: 'GOLD', side: 'SELL', type: 'MARKET', quantity: 1 }),
    });
    expect(s2MktSell.status).toBe(201);
    expect(s2MktSell.data.filledQuantity).toBeCloseTo(1, 2);

    // Export CSV candles endpoint works
    const csvRes = await fetch(`${srv.url}/api/sim/candles/GOLD/csv`, { headers: s1Auth });
    expect(csvRes.status).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain('tick_index,day_number,open,high,low,close,sim_volume,student_volume,timestamp');
  });

  it('enforces the Conversion & Tax Matrix, PRV quote privacy, ELM burn toggle, and OHM staking + zero-inflation governor', async () => {
    const adminAuth = { Authorization: `Bearer ${await login('900001', 'Admin2026')}` };
    const teacherAuth = { Authorization: `Bearer ${await login('800001', 'Teach2026')}` };

    const gen = await req('/api/classes/cls-starter-1/accounts', {
      method: 'POST',
      headers: teacherAuth,
      body: JSON.stringify({ count: 2 }),
    });
    const [s1, s2] = gen.data.accounts ?? gen.data.created ?? gen.data.createdAccounts;
    const s1Auth = { Authorization: `Bearer ${await login(s1.accountNumber, s1.password)}` };

    await req('/api/admin/sim/grant', { method: 'POST', headers: adminAuth, body: JSON.stringify({ accountNumber: s1.accountNumber, symbol: 'DELTA', amount: 2000 }) });
    await req('/api/admin/sim/grant', { method: 'POST', headers: adminAuth, body: JSON.stringify({ accountNumber: s1.accountNumber, symbol: 'ELM', amount: 100 }) });
    await req('/api/admin/sim/grant', { method: 'POST', headers: adminAuth, body: JSON.stringify({ accountNumber: s1.accountNumber, symbol: 'OHM', amount: 20 }) });
    await req('/api/admin/sim/grant', { method: 'POST', headers: adminAuth, body: JSON.stringify({ accountNumber: s1.accountNumber, symbol: 'PRV', amount: 5 }) });

    // Metal buy: 0% tax, 0% fee
    const metalBuy = await req('/api/sim/trade', { method: 'POST', headers: s1Auth, body: JSON.stringify({ symbol: 'GOLD', side: 'buy', quantity: 2 }) });
    expect(metalBuy.status).toBe(200);
    expect(metalBuy.data.entryTaxDelta).toBe(0);
    expect(metalBuy.data.protocolFeeAmount).toBe(0);

    // Digital buy (OHM): 1% DELTA entry tax + 1% OHM fee to OHM_MAIN_WALLET
    const ohmBuy = await req('/api/sim/trade', { method: 'POST', headers: s1Auth, body: JSON.stringify({ symbol: 'OHM', side: 'buy', quantity: 10 }) });
    expect(ohmBuy.status).toBe(200);
    expect(ohmBuy.data.entryTaxDelta).toBeGreaterThan(0);
    expect(ohmBuy.data.protocolFeeAmount).toBeCloseTo(0.1, 4);

    // Digital sell (OHM): 0% exit tax
    const ohmSell = await req('/api/sim/trade', { method: 'POST', headers: s1Auth, body: JSON.stringify({ symbol: 'OHM', side: 'sell', quantity: 2 }) });
    expect(ohmSell.status).toBe(200);
    expect(ohmSell.data.entryTaxDelta).toBe(0);

    // PRV quote ONLY returns fee & trend (never reveals T(t) history!)
    const quote = await req('/api/sim/prv/quote', { headers: s1Auth });
    expect(Object.keys(quote.data).sort()).toEqual(['currentTransferFeePct', 'trend30m']);

    // Custom fee below 4% rejected
    const badFee = await req('/api/sim/prv/transfer', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ recipientAccount: s2.accountNumber, amount: 1, mode: 'custom', maxFeePct: 2.0 }),
    });
    expect(badFee.status).toBe(400);

    // ELM 0.25% merchant burn toggle
    await req('/api/admin/sim/config', { method: 'PATCH', headers: adminAuth, body: JSON.stringify({ elmMerchantBurnEnabled: true }) });
    const pay = await req('/api/sim/elm/merchant-pay', { method: 'POST', headers: s1Auth, body: JSON.stringify({ amount: 20, itemLabel: 'Pass' }) });
    expect(pay.status).toBe(200);
    expect(pay.data.burned).toBeCloseTo(0.05, 4);

    // OHM stake & daily settlement (verify governor triggers below 15% reserve = 3150 OHM)
    await req('/api/sim/ohm/stake', { method: 'POST', headers: s1Auth, body: JSON.stringify({ amount: 10 }) });
    db.prepare("UPDATE sim_treasuries SET balance = 2000 WHERE account_key = 'OHM_MAIN_WALLET'").run();
    const settle = await runDailySettlement(db);
    expect(settle.governorActive).toBe(true);
    expect(settle.ohmDistributed).toBeGreaterThan(0);
  });
});
