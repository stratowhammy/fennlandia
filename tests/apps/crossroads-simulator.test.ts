import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase } from '../../server/db';
import {
  D,
  calculateAmortizedLoan,
  calculateFederalTax2026Single,
  calculateFica2026,
  calculateHealthInsuranceClaim,
  calculateStudentLoanComparison,
  computeCfpbScore,
  computeNetWorth,
  createChapterRng,
  createInitialCrossroadsState,
  evaluateCreditScore,
  parseMonetaryInput,
  projectRetirementGrowth,
  shouldAwardMilestone,
  simulateCreditCardPayoff,
  simulateOverdraftCascade,
} from '../../src/apps/crossroads-simulator/engine';
import { CROSSROADS_CHAPTERS } from '../../src/apps/crossroads-simulator/chapters';
import { NGPF_RESOURCES } from '../../src/apps/crossroads-simulator/ngpfResources';

describe('Crossroads Financial Simulator — Exact Benchmarks', () => {
  it('1. calculates 2026 federal tax & FICA to the penny', () => {
    const t32 = calculateFederalTax2026Single(32000);
    const f32 = calculateFica2026(32000);
    expect(t32.taxableIncome.toFixed(2)).toBe('15900.00');
    expect(t32.federalTax.toFixed(2)).toBe('1660.00');
    expect(f32.socialSecurity.toFixed(2)).toBe('1984.00');
    expect(f32.medicare.toFixed(2)).toBe('464.00');
    expect(f32.totalFica.toFixed(2)).toBe('2448.00');

    const t55 = calculateFederalTax2026Single(55000, 0);
    const f55 = calculateFica2026(55000);
    expect(t55.taxableIncome.toFixed(2)).toBe('38900.00');
    expect(t55.federalTax.toFixed(2)).toBe('4420.00');
    expect(f55.totalFica.toFixed(2)).toBe('4207.50');

    const t55k = calculateFederalTax2026Single(55000, 2200);
    expect(t55k.taxableIncome.toFixed(2)).toBe('36700.00');
    expect(t55k.federalTax.toFixed(2)).toBe('4156.00');
    expect(t55.federalTax.minus(t55k.federalTax).toFixed(2)).toBe('264.00');

    const t66 = calculateFederalTax2026Single(66000);
    const f66 = calculateFica2026(66000);
    const net66 = D(66000).minus(t66.federalTax).minus(f66.totalFica);
    expect(t66.federalTax.toFixed(2)).toBe('5740.00');
    expect(f66.totalFica.toFixed(2)).toBe('5049.00');
    expect(net66.toFixed(2)).toBe('55211.00');

    const t70 = calculateFederalTax2026Single(70000);
    const f70 = calculateFica2026(70000);
    const net70 = D(70000).minus(t70.federalTax).minus(f70.totalFica);
    expect(t70.federalTax.toFixed(2)).toBe('6570.00');
    expect(f70.totalFica.toFixed(2)).toBe('5355.00');
    expect(net70.toFixed(2)).toBe('58075.00');
    expect(t70.federalTax.minus(t66.federalTax).toFixed(2)).toBe('830.00');
    expect(f70.totalFica.minus(f66.totalFica).toFixed(2)).toBe('306.00');
    expect(net70.minus(net66).toFixed(2)).toBe('2864.00');

    const f200 = calculateFica2026(200000);
    expect(f200.socialSecurity.toFixed(2)).toBe('11439.00');
    expect(f200.medicare.toFixed(2)).toBe('2900.00');

    const t0 = calculateFederalTax2026Single(0);
    const f0 = calculateFica2026(0);
    expect(t0.federalTax.toFixed(2)).toBe('0.00');
    expect(t0.effectiveGrossRatePct.toFixed(2)).toBe('0.00');
    expect(f0.totalFica.toFixed(2)).toBe('0.00');
  });

  it('2. simulates overdraft cascades for chronological vs high-to-low posting', () => {
    const txs = [
      { label: 'Groceries', amount: 25 },
      { label: 'Streaming', amount: 18 },
      { label: 'Coffee', amount: 12 },
      { label: 'Textbook', amount: 115 },
    ];
    const chrono = simulateOverdraftCascade(120, txs, 35, 'chronological');
    expect(chrono.feeCount).toBe(1);
    expect(chrono.totalFees.toFixed(2)).toBe('35.00');
    expect(chrono.endingBalance.toFixed(2)).toBe('-85.00');

    const htl = simulateOverdraftCascade(120, txs, 35, 'high-to-low');
    expect(htl.feeCount).toBe(3);
    expect(htl.totalFees.toFixed(2)).toBe('105.00');
    expect(htl.endingBalance.toFixed(2)).toBe('-155.00');
  });

  it('3. simulates credit card payoff strategies and flags negative amortization', () => {
    const min = simulateCreditCardPayoff(2400, '22.36', { type: 'minimum', minFloor: 35, minPct: '0.02' });
    expect(min.negativeAmortization).toBe(false);
    expect(min.months).toBe(377);
    expect(min.totalInterest.toFixed(2)).toBe('12199.40');
    expect(min.totalPaid.toFixed(2)).toBe('14599.40');

    const fixed120 = simulateCreditCardPayoff(2400, '22.36', { type: 'fixed', monthlyPayment: 120 });
    expect(fixed120.negativeAmortization).toBe(false);
    expect(fixed120.months).toBe(26);
    expect(fixed120.totalInterest.toFixed(2)).toBe('630.98');
    expect(fixed120.totalPaid.toFixed(2)).toBe('3030.98');
    expect(min.totalInterest.minus(fixed120.totalInterest).toFixed(2)).toBe('11568.42');

    const neg = simulateCreditCardPayoff(2400, '22.36', { type: 'fixed', monthlyPayment: 30 });
    expect(neg.negativeAmortization).toBe(true);
  });

  it('4. calculates penny-reconciled auto loans (48 vs 72 months)', () => {
    const loan48 = calculateAmortizedLoan(18000, '7.54', 48);
    expect(loan48.monthlyPayment.toFixed(2)).toBe('435.56');
    expect(loan48.totalInterest.toFixed(2)).toBe('2906.68');
    expect(loan48.totalPaid.toFixed(2)).toBe('20906.68');
    expect(loan48.schedule[loan48.schedule.length - 1].remainingBalance.toFixed(2)).toBe('0.00');

    const loan72 = calculateAmortizedLoan(18000, '7.54', 72);
    expect(loan72.monthlyPayment.toFixed(2)).toBe('311.57');
    expect(loan72.totalInterest.toFixed(2)).toBe('4433.14');
    expect(loan72.totalPaid.toFixed(2)).toBe('22433.14');
    expect(loan72.totalInterest.minus(loan48.totalInterest).toFixed(2)).toBe('1526.46');
  });

  it('5. compares Subsidized vs Unsubsidized student loan capitalization', () => {
    const res = calculateStudentLoanComparison(5500, '6.52', 54, 120);
    expect(res.subsidized.monthlyPayment.toFixed(2)).toBe('62.51');
    expect(res.subsidized.totalInterest.toFixed(2)).toBe('2000.79');
    expect(res.subsidized.totalPaid.toFixed(2)).toBe('7500.79');

    expect(res.accruedInterest.toFixed(2)).toBe('1613.70');
    expect(res.capitalizedPrincipal.toFixed(2)).toBe('7113.70');
    expect(res.unsubsidized.monthlyPayment.toFixed(2)).toBe('80.85');
    expect(res.unsubsidized.totalInterest.toFixed(2)).toBe('2587.81');
    expect(res.unsubsidized.totalPaid.toFixed(2)).toBe('9701.51');
    expect(res.extraLifetimeCost.toFixed(2)).toBe('2200.72');
  });

  it('6. computes PPO and HDHP health insurance claims with OOP max', () => {
    const ppo = { deductible: 1000, coinsurancePct: 20, oopMax: 5000 };
    const ppoEr = calculateHealthInsuranceClaim(12000, ppo);
    expect(ppoEr.patientPays.toFixed(2)).toBe('3200.00');
    expect(ppoEr.insurerPays.toFixed(2)).toBe('8800.00');
    expect(ppoEr.hitOopMax).toBe(false);

    const ppoSurg = calculateHealthInsuranceClaim(45000, ppo);
    expect(ppoSurg.patientPays.toFixed(2)).toBe('5000.00');
    expect(ppoSurg.insurerPays.toFixed(2)).toBe('40000.00');
    expect(ppoSurg.hitOopMax).toBe(true);

    const hdhp = { deductible: 3500, coinsurancePct: 20, oopMax: 6500 };
    const hdhpEr = calculateHealthInsuranceClaim(12000, hdhp);
    expect(hdhpEr.patientPays.toFixed(2)).toBe('5200.00');
    expect(hdhpEr.insurerPays.toFixed(2)).toBe('6800.00');

    const hdhpSurg = calculateHealthInsuranceClaim(45000, hdhp);
    expect(hdhpSurg.patientPays.toFixed(2)).toBe('6500.00');
    expect(hdhpSurg.insurerPays.toFixed(2)).toBe('38500.00');
    expect(hdhpSurg.hitOopMax).toBe(true);
  });

  it('7. projects 40-year retirement growth, fee drag, and lost match', () => {
    const lowFee = projectRetirementGrowth('183.33', '183.34', '8.0', '0.03', 40);
    const highFee = projectRetirementGrowth('183.33', '183.34', '8.0', '1.00', 40);
    const noMatch = projectRetirementGrowth('183.33', '0', '8.0', '0.03', 40);

    expect(lowFee.endingBalance.toFixed(2)).toBe('1268986.34');
    expect(highFee.endingBalance.toFixed(2)).toBe('962440.33');
    expect(lowFee.endingBalance.minus(highFee.endingBalance).toFixed(2)).toBe('306546.01');
    expect(noMatch.endingBalance.toFixed(2)).toBe('634475.87');
    expect(lowFee.endingBalance.minus(noMatch.endingBalance).toFixed(2)).toBe('634510.47');
  });

  it('8. sanitizes inputs, reproduces seeded RNG, guards milestones, and validates catalog', () => {
    expect(parseMonetaryInput('$1,234.50')?.toFixed(2)).toBe('1234.50');
    expect(parseMonetaryInput(' 6.52% ', { allowPercent: true })?.toFixed(2)).toBe('6.52');
    expect(parseMonetaryInput('')).toBeNull();
    expect(parseMonetaryInput('abc')).toBeNull();
    expect(parseMonetaryInput('1e5')).toBeNull();
    expect(parseMonetaryInput('alert(1)')).toBeNull();
    expect(parseMonetaryInput('$12..34')).toBeNull();
    expect(parseMonetaryInput('NaN')).toBeNull();
    expect(parseMonetaryInput('Infinity')).toBeNull();

    const r1 = createChapterRng('100001', 3, 'TX');
    const r2 = createChapterRng('100001', 3, 'TX');
    expect(r1()).toBe(r2());

    const st = createInitialCrossroadsState('100001');
    expect(computeNetWorth(st).toFixed(2)).toBe('800.00');
    expect(computeCfpbScore(st)).toBeGreaterThanOrEqual(0);
    expect(computeCfpbScore(st)).toBeLessThanOrEqual(100);
    expect(shouldAwardMilestone(st, 'crossroads_chapter_complete', 'ch1').awarded).toBe(true);
    st.awardedMilestones['crossroads_chapter_complete:ch1'] = true;
    expect(shouldAwardMilestone(st, 'crossroads_chapter_complete', 'ch1').awarded).toBe(false);

    const score = evaluateCreditScore({
      onTimeRatePct: 100,
      utilizationPct: 8,
      historyMonths: 60,
      accountMixCount: 3,
      recentInquiries: 0,
    });
    expect(score.score).toBeGreaterThanOrEqual(740);
    expect(CROSSROADS_CHAPTERS).toHaveLength(12);
    expect(NGPF_RESOURCES.some((r) => r.id === 'ngpf-spent' && r.sensitiveTopicNotice)).toBe(true);
  });
});

describe('Crossroads Server API & Omega Currency Integration', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const db = createDatabase(':memory:');
    const app = createApp(db);
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  const api = async (path: string, method = 'GET', token?: string, body?: unknown) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: (await res.json()) as Record<string, any> };
  };

  it('supports crossroads-simulator catalog, omega wallet awards, user overrides, and progressSummary', async () => {
    const teacherLogin = await api('/api/auth/login', 'POST', undefined, {
      accountNumber: '800001',
      password: 'Teach2026',
    });
    expect(teacherLogin.status).toBe(200);
    const teacherToken = teacherLogin.data.token as string;
    const apps = teacherLogin.data.apps as Array<{ id: string; currencyCode: string; currencySymbol: string }>;
    const crApp = apps.find((a) => a.id === 'crossroads-simulator');
    expect(crApp).toBeDefined();
    expect(crApp?.currencyCode).toBe('omega');
    expect(crApp?.currencySymbol).toBe('ω');

    const clsRes = await api('/api/classes', 'POST', teacherToken, {
      name: 'Period 5 Crossroads',
      classSize: 1,
      enabledApps: ['crossroads-simulator'],
    });
    expect(clsRes.status).toBe(201);
    const classId = clsRes.data.class.id as string;
    const studentCred = clsRes.data.createdAccounts[0] as { accountNumber: string; password: string };

    const stLogin = await api('/api/auth/login', 'POST', undefined, {
      accountNumber: studentCred.accountNumber,
      password: studentCred.password,
    });
    expect(stLogin.status).toBe(200);
    const stToken = stLogin.data.token as string;
    expect(stLogin.data.user.enabledApps).toEqual(['crossroads-simulator']);

    const award = await api('/api/apps/crossroads-simulator/award', 'POST', stToken, {
      ruleKey: 'crossroads_chapter_complete',
      reason: 'Completed Chapter 1',
    });
    expect(award.status).toBe(200);
    expect(award.data.currencyCode).toBe('omega');
    expect(award.data.awarded).toBe(15);
    expect(award.data.currencySymbol).toBe('ω');
    expect(award.data.wallets.omega).toBe(15);

    const state = createInitialCrossroadsState(studentCred.accountNumber);
    state.completedChapters = [1];
    state.currentChapter = 2;
    state.cashChecking = '1500.00';
    state.decisionLog.push({
      chapterId: 1,
      stepTitle: 'Paycheck & Impulse',
      choiceLabel: 'Paused 48 hours and saved $200',
      skillId: 'taxes-paychecks',
      isOptimal: true,
      cashDelta: '+$1,000.00',
      netWorthDelta: '+$1,000.00',
      timestamp: new Date().toISOString(),
    });
    const saveRes = await api('/api/apps/crossroads-simulator/state', 'PUT', stToken, { state });
    expect(saveRes.status).toBe(200);

    // Check progressSummary from teacher view
    const detail = await api(`/api/classes/${classId}/accounts`, 'GET', teacherToken);
    expect(detail.status).toBe(200);
    const row = detail.data.accounts[0];
    expect(row.progressSummary['crossroads-simulator'].completedChaptersCount).toBe(1);
    expect(row.progressSummary['crossroads-simulator'].netWorth).toBe('1800.00');

    // Override student app access off
    const ov = await api(`/api/accounts/${studentCred.accountNumber}/apps`, 'PUT', teacherToken, {
      appId: 'crossroads-simulator',
      enabled: false,
    });
    expect(ov.status).toBe(200);
    expect(ov.data.user.enabledApps).toEqual([]);
  });
});
