import { PDFDocument } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, closeDatabase } from '../../server/db';
import { signQrPayload } from '../../server/banking';
import type { DatabaseSync } from 'node:sqlite';
import http from 'node:http';

function startTestServer(db: DatabaseSync): Promise<{ url: string; close: () => Promise<void> }> {
  const app = createApp(db);
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((res) => server.close(() => res())),
      });
    });
  });
}

async function jsonReq(url: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('Classroom Multi-Bank & Fractional-Reserve Currency System', () => {
  let db: DatabaseSync;
  let srv: { url: string; close: () => Promise<void> };

  beforeEach(async () => {
    db = createDatabase(':memory:');
    srv = await startTestServer(db);
  });

  afterEach(async () => {
    await srv.close();
    closeDatabase(db);
  });

  async function login(accountNumber: string, password: string): Promise<string> {
    const { status, data } = await jsonReq(`${srv.url}/api/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ accountNumber, password }),
    });
    expect(status).toBe(200);
    return data.token;
  }

  it('auto-seeds 6 National Banks, toggles currencies, toggles Banker role on teacher & students, and auto-deposits earned app currency', async () => {
    const adminToken = await login('900001', 'Admin2026');
    const teacherToken = await login('800001', 'Teach2026');
    const adminAuth = { Authorization: `Bearer ${adminToken}` };
    const teacherAuth = { Authorization: `Bearer ${teacherToken}` };

    const { data: banksRes } = await jsonReq(`${srv.url}/api/banking/banks`, { headers: adminAuth });
    const nationalBanks = banksRes.banks.filter((b: { isNational: boolean }) => b.isNational);
    expect(nationalBanks.length).toBe(6);

    // Toggle individual currency OFF on National Bank of Phi
    const patchRes = await jsonReq(`${srv.url}/api/admin/banks/bank-nat-phi`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ currencyCode: 'zeta', enabled: false }),
    });
    expect(patchRes.status).toBe(200);
    const afterPatch = await jsonReq(`${srv.url}/api/banking/banks`, { headers: adminAuth });
    const phiBank = afterPatch.data.banks.find((b: { id: string }) => b.id === 'bank-nat-phi');
    expect(phiBank.currencies.find((c: { currencyCode: string }) => c.currencyCode === 'zeta').enabled).toBe(false);

    // Generate 2 students in starter class
    const gen = await jsonReq(`${srv.url}/api/classes/cls-starter-1/accounts`, {
      method: 'POST',
      headers: teacherAuth,
      body: JSON.stringify({ count: 2 }),
    });
    expect(gen.status).toBe(201);
    const [s1, s2] = gen.data.accounts ?? gen.data.created ?? gen.data.createdAccounts;

    // Admin toggles Banker ON for teacher 800001
    expect(
      (
        await jsonReq(`${srv.url}/api/admin/banks/bank-nat-phi/staff`, {
          method: 'POST',
          headers: adminAuth,
          body: JSON.stringify({ accountNumber: '800001', active: true }),
        })
      ).status
    ).toBe(200);

    // Teacher toggles Banker ON for student s1 and s2
    expect(
      (
        await jsonReq(`${srv.url}/api/admin/banks/bank-nat-phi/staff`, {
          method: 'POST',
          headers: teacherAuth,
          body: JSON.stringify({ accountNumber: s1.accountNumber, active: true }),
        })
      ).status
    ).toBe(200);
    expect(
      (
        await jsonReq(`${srv.url}/api/admin/banks/bank-nat-phi/staff`, {
          method: 'POST',
          headers: teacherAuth,
          body: JSON.stringify({ accountNumber: s2.accountNumber, active: true }),
        })
      ).status
    ).toBe(200);

    // Student picks National Bank of Phi and earns phi -> auto-deposited!
    const s1Token = await login(s1.accountNumber, s1.password);
    const s1Auth = { Authorization: `Bearer ${s1Token}` };
    const sel = await jsonReq(`${srv.url}/api/me/banking/select-bank`, {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ bankId: 'bank-nat-phi' }),
    });
    expect(sel.status).toBe(200);

    const aw = await jsonReq(`${srv.url}/api/apps/financial-algebra/award`, {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ ruleKey: 'fa_practice_stage1', reason: 'Stage 1 earned' }),
    });
    expect(aw.status).toBe(200);

    const myBank = await jsonReq(`${srv.url}/api/me/banking`, { headers: s1Auth });
    const phiAcc = myBank.data.accounts.find((a: { currency_code: string }) => a.currency_code === 'phi');
    expect(phiAcc.balance).toBeGreaterThanOrEqual(15);
  });

  it('enforces 5:1 fractional reserve, multi-denomination 8-up PDF, QR anti-counterfeit, paper-only withdrawals, dual-control cycle, and public serial privacy', async () => {
    const adminToken = await login('900001', 'Admin2026');
    const teacherToken = await login('800001', 'Teach2026');
    const adminAuth = { Authorization: `Bearer ${adminToken}` };
    const teacherAuth = { Authorization: `Bearer ${teacherToken}` };

    const gen = await jsonReq(`${srv.url}/api/classes/cls-starter-1/accounts`, {
      method: 'POST',
      headers: teacherAuth,
      body: JSON.stringify({ count: 2 }),
    });
    const [b1, b2] = gen.data.accounts ?? gen.data.created ?? gen.data.createdAccounts;
    await jsonReq(`${srv.url}/api/admin/banks/bank-nat-delta/staff`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ accountNumber: b1.accountNumber, active: true }),
    });
    await jsonReq(`${srv.url}/api/admin/banks/bank-nat-delta/staff`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ accountNumber: b2.accountNumber, active: true }),
    });

    const b1Auth = { Authorization: `Bearer ${await login(b1.accountNumber, b1.password)}` };
    const b2Auth = { Authorization: `Bearer ${await login(b2.accountNumber, b2.password)}` };

    // Seed 10 physical BRONZE coins -> 5:1 cap = 50 total value
    await jsonReq(`${srv.url}/api/banks/bank-nat-delta/reserves/seed`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ metal: 'BRONZE', coinCount: 10 }),
    });

    // Mint 1 sheet (8 bills) × 5 BRONZE = 40 value -> ALLOWED
    const mintOk = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/mint`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ metal: 'BRONZE', denomination: 5, sheetCount: 1, issueImmediately: true }),
    });
    expect(mintOk.status).toBe(201);
    expect(mintOk.data.billCount).toBe(8);
    expect(mintOk.data.totalValue).toBe(40);

    // Mint another 1 sheet × 5 BRONZE = 40 more (80 > 50 cap) -> REJECTED!
    const mintFail = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/mint`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ metal: 'BRONZE', denomination: 5, sheetCount: 1 }),
    });
    expect(mintFail.status).toBe(400);

    // Verify 8-up PDF binary has 1 page and starts with %PDF-
    const pdfRes = await fetch(`${srv.url}${mintOk.data.downloadUrl}`, { headers: b1Auth });
    expect(pdfRes.status).toBe(200);
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    expect(Buffer.from(pdfBytes.slice(0, 5)).toString('ascii')).toBe('%PDF-');
    const parsedPdf = await PDFDocument.load(pdfBytes);
    expect(parsedPdf.getPageCount()).toBe(1);

    // Public serial verification reports stamped value & NEVER exposes qr_serial / hmac / owner
    const sampleBill = mintOk.data.bills[0];
    const pubVerify = await jsonReq(`${srv.url}/api/currency/verify/${sampleBill.publicSerial}`);
    expect(pubVerify.status).toBe(200);
    expect(pubVerify.data.legitimateInCirculation).toBe(true);
    expect(pubVerify.data.valueLabel).toBe('5 BRONZE');
    expect(pubVerify.data.qr_serial).toBeUndefined();
    expect(pubVerify.data.hmac_signature).toBeUndefined();

    // Physical coin withdrawal is strictly forbidden
    const coinWd = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/withdrawals`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ customerAccount: b2.accountNumber, metal: 'BRONZE', withdrawalType: 'COIN', billIds: [] }),
    });
    expect(coinWd.status).toBe(400);
    expect(String(coinWd.data.error)).toMatch(/coins stay/i);

    // Dual-control deposit cycle + counterfeit + duplicate scan checks
    const cycRes = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/cycles`, { method: 'POST', headers: b1Auth });
    const cycleId = cycRes.data.cycle.id;

    // Tampered QR signature -> COUNTERFEIT
    const badScan = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/cycles/${cycleId}/scan-bill`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ qrPayload: signQrPayload('NBDEL', 'BRONZE', 5, '0000') + 'TAMPER', depositorAccount: b2.accountNumber }),
    });
    expect(badScan.status).toBe(400);
    expect(badScan.data.code).toBe('COUNTERFEIT');

    // Valid QR scan -> ACCEPTED (5 BRONZE)
    const goodScan = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/cycles/${cycleId}/scan-bill`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ qrPayload: sampleBill.qrPayload, depositorAccount: b2.accountNumber }),
    });
    expect(goodScan.status).toBe(200);
    expect(goodScan.data.denomination).toBe(5);

    // Duplicate scan -> BLOCKED
    const dupScan = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/cycles/${cycleId}/scan-bill`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ qrPayload: sampleBill.qrPayload, depositorAccount: b2.accountNumber }),
    });
    expect(dupScan.status).toBe(400);
    expect(dupScan.data.code).toBe('DUPLICATE_SCAN');

    // Submit & enforce dual-control (opener gets 403!)
    await jsonReq(`${srv.url}/api/banks/bank-nat-delta/cycles/${cycleId}/submit`, { method: 'POST', headers: b1Auth });
    const selfVerify = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/cycles/${cycleId}/verify`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({
        verifiedCoins: { BRONZE: 0, SILVER: 0, GOLD: 0 },
        verifiedBills: { BRONZE: 1, SILVER: 0, GOLD: 0 },
      }),
    });
    expect(selfVerify.status).toBe(403);

    // Second banker verifies with exact match -> commits HELD_BY_BANK + balance!
    const okVerify = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/cycles/${cycleId}/verify`, {
      method: 'POST',
      headers: b2Auth,
      body: JSON.stringify({
        verifiedCoins: { BRONZE: 0, SILVER: 0, GOLD: 0 },
        verifiedBills: { BRONZE: 1, SILVER: 0, GOLD: 0 },
      }),
    });
    expect(okVerify.status).toBe(200);
    expect(okVerify.data.status).toBe('VERIFIED_CLOSED');

    // Re-scanning HELD_BY_BANK triggers REPLAY_PHOTOCOPY alert
    const cyc2 = (await jsonReq(`${srv.url}/api/banks/bank-nat-delta/cycles`, { method: 'POST', headers: b1Auth })).data.cycle.id;
    const replay = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/cycles/${cyc2}/scan-bill`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ qrPayload: sampleBill.qrPayload, depositorAccount: b2.accountNumber }),
    });
    expect(replay.data.code).toBe('REPLAY_PHOTOCOPY');

    // Mark bill #2 as SPENT (purchase tracking)
    const spentBill = mintOk.data.bills[1];
    const spentRes = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/bills/mark-spent`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ qrPayload: spentBill.qrPayload, note: 'Snack pass' }),
    });
    expect(spentRes.status).toBe(200);
    const verifySpent = await jsonReq(`${srv.url}/api/currency/verify/${spentBill.publicSerial}`);
    expect(verifySpent.data.status).toBe('SPENT');
    expect(verifySpent.data.legitimateInCirculation).toBe(false);

    // Idempotent APR accrual
    await jsonReq(`${srv.url}/api/banks/bank-nat-delta/apr`, {
      method: 'PATCH',
      headers: b1Auth,
      body: JSON.stringify({ currencyCode: 'BRONZE', aprPercent: 12, compoundingFrequency: 'MANUAL', enabled: true }),
    });
    const run1 = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/apr/run`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ currencyCode: 'BRONZE', periodKey: '2026-12-24' }),
    });
    const run2 = await jsonReq(`${srv.url}/api/banks/bank-nat-delta/apr/run`, {
      method: 'POST',
      headers: b1Auth,
      body: JSON.stringify({ currencyCode: 'BRONZE', periodKey: '2026-12-24' }),
    });
    expect(run1.data.alreadyRan).toBe(false);
    expect(run1.data.totalInterestCredited).toBeGreaterThan(0);
    expect(run2.data.alreadyRan).toBe(true);
  });

  it('enforces 6 custom active banks cap and executes atomic bank merger preserving QR scannability', async () => {
    const adminAuth = { Authorization: `Bearer ${await login('900001', 'Admin2026')}` };
    const createdIds: string[] = [];
    for (let i = 1; i <= 6; i++) {
      const r = await jsonReq(`${srv.url}/api/admin/banks`, {
        method: 'POST',
        headers: adminAuth,
        body: JSON.stringify({ name: `Guild Bank ${i}`, shortCode: `GB${i}`, reserveMultiplier: 5.0 }),
      });
      expect(r.status).toBe(201);
      createdIds.push(r.data.bank.id);
    }

    // 7th custom active bank must be rejected
    const seventh = await jsonReq(`${srv.url}/api/admin/banks`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ name: 'Guild Bank 7', shortCode: 'GB7', reserveMultiplier: 5.0 }),
    });
    expect(seventh.status).toBe(400);

    // Seed reserves & mint a bill in Guild Bank 1 before merging
    await jsonReq(`${srv.url}/api/banks/${createdIds[0]}/reserves/seed`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ metal: 'GOLD', coinCount: 5 }),
    });
    await jsonReq(`${srv.url}/api/banks/${createdIds[1]}/reserves/seed`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ metal: 'GOLD', coinCount: 4 }),
    });
    const minted = await jsonReq(`${srv.url}/api/banks/${createdIds[0]}/mint`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ metal: 'GOLD', denomination: 1, sheetCount: 1, issueImmediately: true }),
    });
    expect(minted.status, JSON.stringify(minted.data)).toBe(201);
    const serial = minted.data.bills[0].publicSerial;

    // Merge Guild Bank 1 + 2 into United Guild Reserve
    const merged = await jsonReq(`${srv.url}/api/admin/banks/merge`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        sourceBankIds: [createdIds[0], createdIds[1]],
        newName: 'United Guild Reserve',
        newShortCode: 'UGR',
        newReserveMultiplier: 5.0,
      }),
    });
    expect(merged.status).toBe(200);

    // Previously printed bill remains scannable & shows new current bank name!
    const v = await jsonReq(`${srv.url}/api/currency/verify/${serial}`);
    expect(v.data.legitimateInCirculation).toBe(true);
    expect(v.data.currentBankName).toBe('United Guild Reserve');
    expect(v.data.issuingBankName).toBe('Guild Bank 1');

    // Merged reserves equal 5 + 4 = 9 GOLD coins
    const ov = await jsonReq(`${srv.url}/api/banks/${merged.data.bank.id}/overview`, { headers: adminAuth });
    const goldRes = ov.data.reserves.find((r: { metal: string }) => r.metal === 'GOLD');
    expect(goldRes.verifiedCoinCount).toBe(9);
  });
});
