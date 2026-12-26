import http from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { closeDatabase, createDatabase } from '../../server/db';
import {
  calculateLiquidationPrice,
  calculateNextAssetPrice,
  computeAvgEntryPrices,
  computeSentimentTick,
  computeTrafficTick,
  estimatePrvTransferWait,
  evaluateMarginPositions,
  runDailySettlement,
  validateTpSl,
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

  it('unifies Delta across overall account, National Reserve Bank, and Exchange for earnings, trades, cancels, staff grants, and legacy wallets', async () => {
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

    // 1. Earning Delta from apps immediately makes it available on the Exchange with zero manual transfer
    const fa = await req('/api/apps/financial-algebra/award', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ ruleKey: 'fa_practice_stage1', reason: 'Practice stage 1' }),
    });
    expect(fa.status).toBe(200);
    const setRes = await req('/api/set/solo/score', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ secondsRemaining: 10, setsInBoard: 2 }),
    });
    expect(setRes.status).toBe(200);

    const earnedTotal = Number(setRes.data.wallets.delta);
    expect(earnedTotal).toBeGreaterThan(0);

    const mktAfterEarn = await req('/api/sim/market', { headers: s1Auth });
    expect(mktAfterEarn.data.balances.DELTA.balance).toBeCloseTo(earnedTotal, 2);
    const bankAfterEarn = await req('/api/me/banking', { headers: s1Auth });
    const bankDeltaEarn = bankAfterEarn.data.accounts.find((a: { currency_code: string }) => a.currency_code === 'DELTA');
    expect(Number(bankDeltaEarn.balance)).toBeCloseTo(earnedTotal, 2);

    // Can buy directly with earned Delta without any grant or manual bridge
    const buyWithEarned = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ symbol: 'BRONZE', side: 'BUY', type: 'MARKET', quantity: 5 }),
    });
    expect(buyWithEarned.status).toBe(201);
    expect(buyWithEarned.data.filledQuantity).toBeCloseTo(5, 2);

    // Verify deduction reflected equally across overall account, bank, and exchange
    const meAfterBuy = await req('/api/auth/me', { headers: s1Auth });
    const mktAfterBuy = await req('/api/sim/market', { headers: s1Auth });
    const bankAfterBuy = await req('/api/me/banking', { headers: s1Auth });
    const exDeltaAfterBuy = Number(mktAfterBuy.data.balances.DELTA.balance);
    const bankDeltaAfterBuy = Number(
      bankAfterBuy.data.accounts.find((a: { currency_code: string }) => a.currency_code === 'DELTA').balance
    );
    expect(exDeltaAfterBuy).toBeLessThan(earnedTotal);
    expect(meAfterBuy.data.user.wallets.delta).toBeCloseTo(exDeltaAfterBuy, 2);
    expect(meAfterBuy.data.user.platformPoints).toBe(Math.round(exDeltaAfterBuy));
    expect(bankDeltaAfterBuy).toBeCloseTo(exDeltaAfterBuy, 2);

    // Sell BRONZE back -> credit reflected equally across all three
    const sellRes = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ symbol: 'BRONZE', side: 'SELL', type: 'MARKET', quantity: 5 }),
    });
    expect(sellRes.status).toBe(201);
    const meAfterSell = await req('/api/auth/me', { headers: s1Auth });
    const mktAfterSell = await req('/api/sim/market', { headers: s1Auth });
    const bankAfterSell = await req('/api/me/banking', { headers: s1Auth });
    const exDeltaAfterSell = Number(mktAfterSell.data.balances.DELTA.balance);
    const bankDeltaAfterSell = Number(
      bankAfterSell.data.accounts.find((a: { currency_code: string }) => a.currency_code === 'DELTA').balance
    );
    expect(exDeltaAfterSell).toBeGreaterThan(exDeltaAfterBuy);
    expect(meAfterSell.data.user.wallets.delta).toBeCloseTo(exDeltaAfterSell, 2);
    expect(meAfterSell.data.user.platformPoints).toBe(Math.round(exDeltaAfterSell));
    expect(bankDeltaAfterSell).toBeCloseTo(exDeltaAfterSell, 2);

    // Limit buy escrow + cancel refund keeps all three in lockstep
    const bronzePrice = Number(mktAfterSell.data.assets.find((a: { symbol: string }) => a.symbol === 'BRONZE').current_price);
    const limBuy = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ symbol: 'BRONZE', side: 'BUY', type: 'LIMIT', price: Number((bronzePrice * 0.96).toFixed(2)), quantity: 5 }),
    });
    expect(limBuy.status).toBe(201);
    const meEscrow = await req('/api/auth/me', { headers: s1Auth });
    const mktEscrow = await req('/api/sim/market', { headers: s1Auth });
    expect(meEscrow.data.user.wallets.delta).toBeLessThan(meAfterSell.data.user.wallets.delta);
    expect(meEscrow.data.user.wallets.delta).toBeCloseTo(Number(mktEscrow.data.balances.DELTA.balance), 2);

    const cancelRes = await req(`/api/sim/orders/${limBuy.data.order.orderId}`, { method: 'DELETE', headers: s1Auth });
    expect(cancelRes.status).toBe(200);
    const meRefund = await req('/api/auth/me', { headers: s1Auth });
    const mktRefund = await req('/api/sim/market', { headers: s1Auth });
    const bankRefund = await req('/api/me/banking', { headers: s1Auth });
    expect(meRefund.data.user.wallets.delta).toBeCloseTo(exDeltaAfterSell, 2);
    expect(Number(mktRefund.data.balances.DELTA.balance)).toBeCloseTo(exDeltaAfterSell, 2);
    expect(
      Number(bankRefund.data.accounts.find((a: { currency_code: string }) => a.currency_code === 'DELTA').balance)
    ).toBeCloseTo(exDeltaAfterSell, 2);

    // 2. Staff grant of DELTA goes to overall account + bank + exchange + point_transactions
    const grantRes = await req('/api/admin/sim/grant', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ accountNumber: s1.accountNumber, symbol: 'DELTA', amount: 250 }),
    });
    expect(grantRes.status).toBe(200);
    expect(grantRes.data.unifiedDelta).toBe(true);

    const meAfterGrant = await req('/api/auth/me', { headers: s1Auth });
    const mktAfterGrant = await req('/api/sim/market', { headers: s1Auth });
    const bankAfterGrant = await req('/api/me/banking', { headers: s1Auth });
    const histAfterGrant = await req('/api/points/history', { headers: s1Auth });
    const expectedAfterGrant = exDeltaAfterSell + 250;
    expect(meAfterGrant.data.user.wallets.delta).toBeCloseTo(expectedAfterGrant, 2);
    expect(meAfterGrant.data.user.platformPoints).toBe(Math.round(expectedAfterGrant));
    expect(Number(mktAfterGrant.data.balances.DELTA.balance)).toBeCloseTo(expectedAfterGrant, 2);
    expect(
      Number(bankAfterGrant.data.accounts.find((a: { currency_code: string }) => a.currency_code === 'DELTA').balance)
    ).toBeCloseTo(expectedAfterGrant, 2);
    expect(histAfterGrant.data.transactions.some((t: { rule_key: string; delta_points: number }) => t.rule_key === 'staff_delta_grant' && Number(t.delta_points) === 250)).toBe(true);

    // 3. Reject manual DELTA bridge (no longer separate!)
    const bridgeFail = await req('/api/sim/bridge', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ bankId: 'bank-national-reserve', currencyCode: 'DELTA', amount: 10, direction: 'TO_EXCHANGE' }),
    });
    expect(bridgeFail.status).toBe(400);

    // 4. Legacy user with user_wallets.delta > 0 and NO sim_user_balances row auto-syncs on market visit & trade
    db.prepare(
      "INSERT INTO user_wallets (account_number, currency_code, balance) VALUES (?, 'delta', 120) ON CONFLICT (account_number, currency_code) DO UPDATE SET balance = 120"
    ).run(s2.accountNumber);
    db.prepare("DELETE FROM sim_user_balances WHERE account_number = ? AND symbol = 'DELTA'").run(s2.accountNumber);

    const s2Mkt = await req('/api/sim/market', { headers: s2Auth });
    expect(Number(s2Mkt.data.balances.DELTA.balance)).toBeCloseTo(120, 2);
    const s2Buy = await req('/api/sim/orders', {
      method: 'POST',
      headers: s2Auth,
      body: JSON.stringify({ symbol: 'BRONZE', side: 'BUY', type: 'MARKET', quantity: 5 }),
    });
    expect(s2Buy.status).toBe(201);
  });

  it('streams real-time ambient market pulses without polluting sim_trades, respects paused state, and fills crossed student limit orders', async () => {
    const adminAuth = { Authorization: `Bearer ${await login('900001', 'Admin2026')}` };
    const teacherAuth = { Authorization: `Bearer ${await login('800001', 'Teach2026')}` };

    const gen = await req('/api/classes/cls-starter-1/accounts', {
      method: 'POST',
      headers: teacherAuth,
      body: JSON.stringify({ count: 1 }),
    });
    const [s1] = gen.data.accounts ?? gen.data.created ?? gen.data.createdAccounts;
    const s1Auth = { Authorization: `Bearer ${await login(s1.accountNumber, s1.password)}` };

    // Fund s1 with 500 DELTA and place a resting limit BUY right near BRONZE spot price (+0.4%)
    await req('/api/admin/sim/grant', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ accountNumber: s1.accountNumber, symbol: 'DELTA', amount: 500 }),
    });
    const beforeMkt = await req('/api/sim/market', { headers: s1Auth });
    const bronzeStart = Number(beforeMkt.data.assets.find((a: { symbol: string }) => a.symbol === 'BRONZE').current_price);
    const tradesBefore = (db.prepare('SELECT COUNT(*) as c FROM sim_trades').get() as { c: number }).c;

    // Pause prevents automatic unforced pulses
    await req('/api/admin/sim/config', { method: 'PATCH', headers: adminAuth, body: JSON.stringify({ paused: true }) });
    const { simulateLiveMarketPulse } = await import('../../server/marketSim');
    const skipped = await simulateLiveMarketPulse(db);
    expect(skipped.skipped).toBe(true);

    // Resume and fire a live pulse across all 6 securities
    await req('/api/admin/sim/config', { method: 'PATCH', headers: adminAuth, body: JSON.stringify({ paused: false }) });
    const pulseRes = await req('/api/admin/sim/pulse', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ count: 6 }),
    });
    expect(pulseRes.status).toBe(200);
    expect(pulseRes.data.pulseCount).toBe(6);

    // Ambient prints appear in recentTrades (PRV labeled Private) WITHOUT polluting sim_trades or myTrades
    const afterMkt = await req('/api/sim/market', { headers: s1Auth });
    const tradesAfter = (db.prepare('SELECT COUNT(*) as c FROM sim_trades').get() as { c: number }).c;
    expect(tradesAfter).toBe(tradesBefore);
    expect(afterMkt.data.myTrades.length).toBe(0);
    expect(afterMkt.data.recentTrades.length).toBeGreaterThanOrEqual(6);
    const prvPrint = afterMkt.data.recentTrades.find((t: { symbol: string }) => t.symbol === 'PRV');
    expect(prvPrint).toBeDefined();
    expect(prvPrint.traderLabel).toBe('Private');

    // Every pulsed price stays cleanly bounded around anchor
    for (const a of afterMkt.data.assets) {
      if (a.symbol === 'DELTA') continue;
      expect(Number(a.current_price)).toBeGreaterThan(0);
      expect(Number(a.current_price)).toBeLessThanOrEqual(Number(a.anchor_price) * 2.21);
    }

    // Place a resting LIMIT SELL below current BRONZE price? Use -0.5% BUY which won't match MM ask (+0.5%), then move price below it
    const limPrice = Number((bronzeStart * 0.99).toFixed(2));
    const limOrd = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ symbol: 'BRONZE', side: 'BUY', type: 'LIMIT', price: limPrice, quantity: 2 }),
    });
    expect(limOrd.status).toBe(201);
    expect(limOrd.data.order.status).toBe('OPEN');

    // Force BRONZE price to drop below limPrice via DB then pulse BRONZE to trigger organic crossing fill
    db.prepare("UPDATE sim_assets SET current_price = ? WHERE symbol = 'BRONZE'").run(limPrice * 0.9);
    await simulateLiveMarketPulse(db, { force: true, count: 6 });

    const finalMkt = await req('/api/sim/market', { headers: s1Auth });
    const bronzeBal = Number(finalMkt.data.balances.BRONZE?.balance ?? 0);
    expect(bronzeBal).toBeCloseTo(2, 2);
    expect(finalMkt.data.openOrders.length).toBe(0);
    expect(finalMkt.data.avgEntryPrices?.BRONZE).toBeCloseTo(limPrice, 2);
  });

  it('computes weighted average entry prices across buys and partial/full sells', () => {
    const avg = computeAvgEntryPrices([
      { symbol: 'GOLD', side: 'buy', quantity: 10, unit_price_delta: 100 },
      { symbol: 'GOLD', side: 'buy', quantity: 10, unit_price_delta: 120 },
      { symbol: 'GOLD', side: 'sell', quantity: 5, unit_price_delta: 130 },
      { symbol: 'SILVER', side: 'buy', quantity: 4, unit_price_delta: 25 },
      { symbol: 'SILVER', side: 'sell', quantity: 4, unit_price_delta: 30 },
    ]);
    expect(avg.GOLD).toBeCloseTo(110, 4);
    expect(avg.SILVER).toBeUndefined();
  });

  it('computes isolated margin liquidation prices, validates TP/SL, and executes full TP/SL and liquidation closes', async () => {
    // 1. Pure formula & validation checks
    expect(calculateLiquidationPrice(100, 1, 'LONG')).toBe(0);
    expect(calculateLiquidationPrice(100, 5, 'LONG')).toBeCloseTo(81, 4); // 100 * (1 - 0.95/5) = 81
    expect(calculateLiquidationPrice(100, 5, 'SHORT')).toBeCloseTo(119, 4); // 100 * (1 + 0.95/5) = 119
    expect(calculateLiquidationPrice(100, 1, 'SHORT')).toBeCloseTo(195, 4); // 100 * (1 + 0.95/1) = 195

    expect(() => validateTpSl(100, 'LONG', 95, 90)).toThrow(/Long Take Profit/);
    expect(() => validateTpSl(100, 'LONG', 110, 105)).toThrow(/Long Stop Loss/);
    expect(() => validateTpSl(100, 'SHORT', 105, 110)).toThrow(/Short Take Profit/);
    expect(() => validateTpSl(100, 'SHORT', 90, 95)).toThrow(/Short Stop Loss/);
    expect(() => validateTpSl(100, 'LONG', 115, 90)).not.toThrow();
    expect(() => validateTpSl(100, 'SHORT', 85, 110)).not.toThrow();

    // 2. Setup student with Δ1000
    const adminAuth = { Authorization: `Bearer ${await login('900001', 'Admin2026')}` };
    const teacherAuth = { Authorization: `Bearer ${await login('800001', 'Teach2026')}` };
    const gen = await req('/api/classes/cls-starter-1/accounts', {
      method: 'POST',
      headers: teacherAuth,
      body: JSON.stringify({ count: 1 }),
    });
    const [s1] = gen.data.accounts ?? gen.data.created ?? gen.data.createdAccounts;
    const s1Auth = { Authorization: `Bearer ${await login(s1.accountNumber, s1.password)}` };
    await req('/api/admin/sim/grant', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ accountNumber: s1.accountNumber, symbol: 'DELTA', amount: 1000 }),
    });

    // 3. Leveraged / Short order blocked before opt-in
    const blockedShort = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ symbol: 'GOLD', side: 'SELL', type: 'MARKET', quantity: 1, leverage: 2, positionSide: 'SHORT' }),
    });
    expect(blockedShort.status).toBe(400);
    expect(blockedShort.data.error).toMatch(/Margin trading is not enabled/i);

    // 4. Opt in and verify persistence
    const optIn = await req('/api/sim/margin/opt-in', { method: 'POST', headers: s1Auth, body: JSON.stringify({}) });
    expect(optIn.status).toBe(200);
    expect(optIn.data.marginEnabled).toBe(true);

    // Fix GOLD price to 100 for deterministic math
    db.prepare("UPDATE sim_assets SET current_price = 100, prev_price = 100 WHERE symbol = 'GOLD'").run();

    // 5. Open 5x LONG 5 GOLD @ 100 (Notional 500, Initial Margin 100, Liq Price 81) with TP 120, SL 85
    const openLong = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({
        symbol: 'GOLD',
        side: 'BUY',
        type: 'MARKET',
        quantity: 5,
        leverage: 5,
        positionSide: 'LONG',
        takeProfitPrice: 120,
        stopLossPrice: 85,
      }),
    });
    expect(openLong.status).toBe(201);

    const mktAfterOpen = await req('/api/sim/market', { headers: s1Auth });
    expect(mktAfterOpen.data.marginEnabled).toBe(true);
    expect(mktAfterOpen.data.openPositions.length).toBe(1);
    expect(Number(mktAfterOpen.data.openPositions[0].initial_margin_delta)).toBeCloseTo(100, 2);
    expect(Number(mktAfterOpen.data.openPositions[0].liquidation_price)).toBeCloseTo(81, 2);
    const cashAfterOpen = Number(mktAfterOpen.data.balances.DELTA.balance);

    // 6. Trigger TP at 120 -> full close, +100 PnL, returns 200 (100 margin + 100 pnl)
    await evaluateMarginPositions(db, 'GOLD', 120);
    const mktAfterTp = await req('/api/sim/market', { headers: s1Auth });
    expect(mktAfterTp.data.openPositions.length).toBe(0);
    expect(Number(mktAfterTp.data.balances.DELTA.balance)).toBeCloseTo(cashAfterOpen + 200, 2);
    expect(mktAfterTp.data.myTrades.some((t: { event_type: string }) => t.event_type === 'TP_CLOSE')).toBe(true);

    // 7. Open 5x SHORT 5 GOLD @ 100 (Initial Margin 100, Liq Price 119), then gap price to 130 (exceeding 100% loss) -> Liquidation floors equity at 0
    const openShort = await req('/api/sim/orders', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({
        symbol: 'GOLD',
        side: 'SELL',
        type: 'MARKET',
        quantity: 5,
        leverage: 5,
        positionSide: 'SHORT',
      }),
    });
    expect(openShort.status).toBe(201);
    const cashBeforeLiq = Number((await req('/api/sim/market', { headers: s1Auth })).data.balances.DELTA.balance);

    await evaluateMarginPositions(db, 'GOLD', 130);
    const mktAfterLiq = await req('/api/sim/market', { headers: s1Auth });
    expect(mktAfterLiq.data.openPositions.length).toBe(0);
    // Isolated margin: free cash is untouched (residual equity floored at 0)
    expect(Number(mktAfterLiq.data.balances.DELTA.balance)).toBeCloseTo(cashBeforeLiq, 2);
    expect(mktAfterLiq.data.myTrades.some((t: { event_type: string }) => t.event_type === 'LIQUIDATION')).toBe(true);
  });
});
