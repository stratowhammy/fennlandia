import Decimal from 'decimal.js';
import { createSeededRng, randInt, type Rng } from '../../math/prng';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export type CrossroadsSkillId =
  | 'cashflow-banking'
  | 'taxes-paychecks'
  | 'behavioral-consumer'
  | 'borrowing-debt'
  | 'credit-health'
  | 'college-career-roi'
  | 'insurance-risk'
  | 'investing-compounding';

export const ALL_CROSSROADS_SKILLS: readonly CrossroadsSkillId[] = [
  'cashflow-banking',
  'taxes-paychecks',
  'behavioral-consumer',
  'borrowing-debt',
  'credit-health',
  'college-career-roi',
  'insurance-risk',
  'investing-compounding',
] as const;

export const CROSSROADS_SKILL_LABELS: Record<CrossroadsSkillId, string> = {
  'cashflow-banking': 'Cash Flow & Banking',
  'taxes-paychecks': 'Taxes & Paychecks',
  'behavioral-consumer': 'Spending Habits & Scam Defense',
  'borrowing-debt': 'Borrowing & Debt Payoff',
  'credit-health': 'Credit Scores & Reports',
  'college-career-roi': 'College & Career Value',
  'insurance-risk': 'Insurance & Risk Protection',
  'investing-compounding': 'Investing & Compounding',
};

export type PersonaPreset = 'Alex' | 'Jordan' | 'Maya' | 'Sam';
export const PERSONA_PRESETS: readonly PersonaPreset[] = ['Alex', 'Jordan', 'Maya', 'Sam'] as const;

export type PostHsPathId =
  | 'community-to-state'
  | 'four-year-public'
  | 'trade-apprenticeship'
  | 'direct-workforce';

export type HealthPlanChoice = 'ppo' | 'hdhp-hsa';

export interface DecisionLogEntry {
  chapterId: number;
  stepTitle: string;
  choiceLabel: string;
  skillId: CrossroadsSkillId;
  isOptimal: boolean;
  mistakeTag?: string;
  cashDelta: string;
  netWorthDelta: string;
  timestamp: string;
}

export interface SkillStats {
  attempts: number;
  optimal: number;
  spiralDepth: number;
  mistakes: Record<string, number>;
}

export interface NetWorthPoint {
  chapter: number;
  age: number;
  label: string;
  netWorth: number;
  cash: number;
  debt: number;
  investments: number;
}

export interface CrossroadsSimulatorState {
  version: 1;
  persona: PersonaPreset;
  viewMode: 'story' | 'unit-map';
  currentChapter: number;
  completedChapters: number[];
  age: number;
  postHsPath: PostHsPathId | null;
  healthPlan: HealthPlanChoice | null;
  cashChecking: string;
  cashSavings: string;
  hsaBalance: string;
  retirement401k: string;
  investmentBrokerage: string;
  creditCardBalance: string;
  autoLoanBalance: string;
  studentLoanBalance: string;
  creditScore: number;
  annualSalary: string;
  employerMatchPct: string;
  emergencyFundGoal: string;
  cfpbScore: number;
  skillStats: Record<CrossroadsSkillId, SkillStats>;
  decisionLog: DecisionLogEntry[];
  netWorthHistory: NetWorthPoint[];
  awardedMilestones: Record<string, boolean>;
  chapterDrafts: Record<number, Record<string, unknown>>;
  completedAt: string | null;
}

export const D = (value: Decimal.Value): Decimal => new Decimal(value);

export const round2 = (d: Decimal): Decimal =>
  d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

export const fmtUsd = (value: Decimal.Value, showSign = false): string => {
  const d = round2(D(value));
  const neg = d.isNegative();
  const abs = d.abs();
  const [intPart, decPart] = abs.toFixed(2).split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (neg) return `-$${withCommas}.${decPart}`;
  return `${showSign && d.gt(0) ? '+' : ''}$${withCommas}.${decPart}`;
};

// ---------------------------------------------------------------------------
// 1. Safe Monetary Input Parser (NO eval, NO scientific notation, NO injection)
// ---------------------------------------------------------------------------
export function parseMonetaryInput(
  raw: string,
  options: { allowPercent?: boolean } = {}
): Decimal | null {
  if (typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  if (cleaned.length === 0) return null;

  // Reject HTML/script characters, letters (including scientific 'e'/'E'), NaN, Infinity
  if (options.allowPercent && cleaned.endsWith('%')) {
    cleaned = cleaned.slice(0, -1).trim();
  }
  cleaned = cleaned.replace(/[$,\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;

  try {
    const val = new Decimal(cleaned);
    if (!val.isFinite()) return null;
    return val;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 2. 2026 Federal Income Tax (Single Filer, Standard Deduction $16,100)
// ---------------------------------------------------------------------------
export const FEDERAL_STD_DEDUCTION_2026_SINGLE = D('16100');

export const FEDERAL_BRACKETS_2026_SINGLE: ReadonlyArray<{
  min: Decimal;
  max: Decimal | null;
  ratePct: Decimal;
}> = [
  { min: D('0'), max: D('12400'), ratePct: D('10') },
  { min: D('12400'), max: D('50400'), ratePct: D('12') },
  { min: D('50400'), max: D('105700'), ratePct: D('22') },
  { min: D('105700'), max: D('201775'), ratePct: D('24') },
  { min: D('201775'), max: D('256225'), ratePct: D('32') },
  { min: D('256225'), max: D('640600'), ratePct: D('35') },
  { min: D('640600'), max: null, ratePct: D('37') },
];

export interface TaxBracketSlice {
  ratePct: Decimal;
  min: Decimal;
  max: Decimal | null;
  taxableInBracket: Decimal;
  taxInBracket: Decimal;
}

export interface FederalTaxResult {
  agi: Decimal;
  taxableIncome: Decimal;
  federalTax: Decimal;
  marginalRatePct: Decimal;
  effectiveGrossRatePct: Decimal;
  bracketSlices: TaxBracketSlice[];
}

export function calculateFederalTax2026Single(
  grossAnnual: Decimal.Value,
  preTaxDeductions: Decimal.Value = D(0)
): FederalTaxResult {
  const gross = Decimal.max(D(0), D(grossAnnual));
  const preTax = Decimal.max(D(0), D(preTaxDeductions));
  const agi = Decimal.max(D(0), gross.minus(preTax));
  const taxableIncome = Decimal.max(D(0), agi.minus(FEDERAL_STD_DEDUCTION_2026_SINGLE));

  let federalTax = D(0);
  let marginalRatePct = D(0);
  const bracketSlices: TaxBracketSlice[] = [];

  for (const b of FEDERAL_BRACKETS_2026_SINGLE) {
    if (taxableIncome.lte(b.min)) {
      bracketSlices.push({
        ratePct: b.ratePct,
        min: b.min,
        max: b.max,
        taxableInBracket: D(0),
        taxInBracket: D(0),
      });
      continue;
    }
    const upper = b.max ? Decimal.min(taxableIncome, b.max) : taxableIncome;
    const taxableInBracket = Decimal.max(D(0), upper.minus(b.min));
    const taxInBracket = round2(taxableInBracket.times(b.ratePct).dividedBy(100));
    if (taxableInBracket.gt(0)) {
      marginalRatePct = b.ratePct;
    }
    federalTax = federalTax.plus(taxInBracket);
    bracketSlices.push({
      ratePct: b.ratePct,
      min: b.min,
      max: b.max,
      taxableInBracket: round2(taxableInBracket),
      taxInBracket,
    });
  }

  federalTax = round2(federalTax);
  const effectiveGrossRatePct = gross.gt(0)
    ? round2(federalTax.dividedBy(gross).times(100))
    : D(0);

  return {
    agi: round2(agi),
    taxableIncome: round2(taxableIncome),
    federalTax,
    marginalRatePct,
    effectiveGrossRatePct,
    bracketSlices,
  };
}

// ---------------------------------------------------------------------------
// 3. 2026 FICA Payroll Taxes (SS 6.2% capped at $184,500; Medicare 1.45%)
// ---------------------------------------------------------------------------
export const SS_WAGE_BASE_2026 = D('184500');
export const SS_RATE = D('0.062');
export const MEDICARE_RATE = D('0.0145');

export interface FicaResult {
  socialSecurity: Decimal;
  medicare: Decimal;
  totalFica: Decimal;
}

export function calculateFica2026(grossAnnual: Decimal.Value): FicaResult {
  const gross = Decimal.max(D(0), D(grossAnnual));
  const ssTaxable = Decimal.min(gross, SS_WAGE_BASE_2026);
  const socialSecurity = round2(ssTaxable.times(SS_RATE));
  const medicare = round2(gross.times(MEDICARE_RATE));
  return {
    socialSecurity,
    medicare,
    totalFica: round2(socialSecurity.plus(medicare)),
  };
}

// ---------------------------------------------------------------------------
// 4. Overdraft Cascade Simulator
// ---------------------------------------------------------------------------
export interface OverdraftTransaction {
  label: string;
  amount: Decimal.Value;
}

export interface OverdraftLedgerRow {
  index: number;
  label: string;
  debit: Decimal;
  balanceAfterDebit: Decimal;
  feeCharged: Decimal;
  endingBalance: Decimal;
}

export interface OverdraftResult {
  endingBalance: Decimal;
  feeCount: number;
  totalFees: Decimal;
  ledgerRows: OverdraftLedgerRow[];
}

export function simulateOverdraftCascade(
  startingBalance: Decimal.Value,
  transactions: OverdraftTransaction[],
  feeAmount: Decimal.Value = D(35),
  order: 'chronological' | 'high-to-low' = 'chronological'
): OverdraftResult {
  const fee = Decimal.max(D(0), D(feeAmount));
  const normalized = transactions.map((tx, origIdx) => ({
    label: tx.label,
    debit: Decimal.max(D(0), D(tx.amount)),
    origIdx,
  }));

  const ordered =
    order === 'high-to-low'
      ? [...normalized].sort((a, b) => {
          const diff = b.debit.cmp(a.debit);
          return diff !== 0 ? diff : a.origIdx - b.origIdx;
        })
      : normalized;

  let running = round2(D(startingBalance));
  let feeCount = 0;
  let totalFees = D(0);
  const ledgerRows: OverdraftLedgerRow[] = [];

  ordered.forEach((tx, idx) => {
    const balanceAfterDebit = round2(running.minus(tx.debit));
    let feeCharged = D(0);
    if (balanceAfterDebit.isNegative()) {
      feeCharged = round2(fee);
      feeCount += 1;
      totalFees = round2(totalFees.plus(feeCharged));
    }
    running = round2(balanceAfterDebit.minus(feeCharged));
    ledgerRows.push({
      index: idx + 1,
      label: tx.label,
      debit: round2(tx.debit),
      balanceAfterDebit,
      feeCharged,
      endingBalance: running,
    });
  });

  return {
    endingBalance: running,
    feeCount,
    totalFees,
    ledgerRows,
  };
}

// ---------------------------------------------------------------------------
// 5. Credit Card Payoff Simulator (Minimum vs Fixed, Negative Amortization Flag)
// ---------------------------------------------------------------------------
export type CreditCardStrategy =
  | { type: 'minimum'; minFloor?: Decimal.Value; minPct?: Decimal.Value }
  | { type: 'fixed'; monthlyPayment: Decimal.Value };

export interface CreditCardMonthRow {
  month: number;
  startingBalance: Decimal;
  interest: Decimal;
  payment: Decimal;
  principalPaid: Decimal;
  endingBalance: Decimal;
}

export interface CreditCardPayoffResult {
  months: number;
  totalInterest: Decimal;
  totalPaid: Decimal;
  endingBalance: Decimal;
  negativeAmortization: boolean;
  schedulePreview: CreditCardMonthRow[];
}

export function simulateCreditCardPayoff(
  balance: Decimal.Value,
  aprPct: Decimal.Value,
  paymentStrategy: CreditCardStrategy
): CreditCardPayoffResult {
  let bal = round2(Decimal.max(D(0), D(balance)));
  const monthlyRate = Decimal.max(D(0), D(aprPct)).dividedBy(100).dividedBy(12);
  const maxMonths = 600;

  let totalInterest = D(0);
  let totalPaid = D(0);
  let months = 0;
  let negativeAmortization = false;
  const schedulePreview: CreditCardMonthRow[] = [];

  if (bal.isZero()) {
    return { months: 0, totalInterest: D(0), totalPaid: D(0), endingBalance: D(0), negativeAmortization: false, schedulePreview };
  }

  for (let m = 1; m <= maxMonths && bal.gt(0); m++) {
    const startBal = bal;
    const interest = round2(bal.times(monthlyRate));
    let scheduledPayment: Decimal;

    if (paymentStrategy.type === 'minimum') {
      const floor = D(paymentStrategy.minFloor ?? 35);
      const pct = D(paymentStrategy.minPct ?? '0.02');
      scheduledPayment = Decimal.max(floor, round2(bal.times(pct)));
    } else {
      scheduledPayment = round2(Decimal.max(D(0), D(paymentStrategy.monthlyPayment)));
    }

    const totalDue = round2(bal.plus(interest));
    if (scheduledPayment.lte(interest) && totalDue.gt(scheduledPayment)) {
      negativeAmortization = true;
      if (schedulePreview.length < 12) {
        schedulePreview.push({
          month: m,
          startingBalance: startBal,
          interest,
          payment: scheduledPayment,
          principalPaid: round2(scheduledPayment.minus(interest)),
          endingBalance: round2(totalDue.minus(scheduledPayment)),
        });
      }
      months = m;
      bal = round2(totalDue.minus(scheduledPayment));
      totalInterest = round2(totalInterest.plus(interest));
      totalPaid = round2(totalPaid.plus(scheduledPayment));
      break;
    }

    const payment = Decimal.min(scheduledPayment, totalDue);
    const principalPaid = round2(payment.minus(interest));
    bal = round2(totalDue.minus(payment));
    totalInterest = round2(totalInterest.plus(interest));
    totalPaid = round2(totalPaid.plus(payment));
    months = m;

    if (m <= 12 || bal.isZero()) {
      schedulePreview.push({
        month: m,
        startingBalance: startBal,
        interest,
        payment,
        principalPaid,
        endingBalance: bal,
      });
    }
  }

  return {
    months,
    totalInterest,
    totalPaid,
    endingBalance: bal,
    negativeAmortization,
    schedulePreview,
  };
}

// ---------------------------------------------------------------------------
// 6. Standard Amortized Loan (Penny-Reconciled Schedule)
// ---------------------------------------------------------------------------
export interface LoanScheduleRow {
  month: number;
  payment: Decimal;
  interest: Decimal;
  principal: Decimal;
  remainingBalance: Decimal;
}

export interface AmortizedLoanResult {
  monthlyPayment: Decimal;
  totalInterest: Decimal;
  totalPaid: Decimal;
  schedule: LoanScheduleRow[];
}

export function calculateAmortizedLoan(
  principal: Decimal.Value,
  aprPct: Decimal.Value,
  termMonths: number
): AmortizedLoanResult {
  const P = round2(Decimal.max(D(0), D(principal)));
  const n = Math.max(1, Math.floor(termMonths));
  const r = Decimal.max(D(0), D(aprPct)).dividedBy(100).dividedBy(12);

  if (P.isZero()) {
    return { monthlyPayment: D(0), totalInterest: D(0), totalPaid: D(0), schedule: [] };
  }

  let monthlyPayment: Decimal;
  if (r.isZero()) {
    monthlyPayment = round2(P.dividedBy(n));
  } else {
    const factor = D(1).plus(r).pow(n);
    monthlyPayment = round2(P.times(r.times(factor)).dividedBy(factor.minus(1)));
  }

  let bal = P;
  let totalInterest = D(0);
  let totalPaid = D(0);
  const schedule: LoanScheduleRow[] = [];

  for (let m = 1; m <= n; m++) {
    const interest = round2(bal.times(r));
    let payment: Decimal;
    let princPaid: Decimal;

    if (m === n) {
      princPaid = bal;
      payment = round2(princPaid.plus(interest));
      bal = D(0);
    } else {
      payment = monthlyPayment;
      princPaid = round2(payment.minus(interest));
      if (princPaid.gt(bal)) {
        princPaid = bal;
        payment = round2(princPaid.plus(interest));
      }
      bal = round2(bal.minus(princPaid));
    }

    totalInterest = round2(totalInterest.plus(interest));
    totalPaid = round2(totalPaid.plus(payment));
    schedule.push({ month: m, payment, interest, principal: princPaid, remainingBalance: bal });
  }

  return {
    monthlyPayment,
    totalInterest,
    totalPaid,
    schedule,
  };
}

// ---------------------------------------------------------------------------
// 7. Student Loan Comparison (Subsidized vs Unsubsidized Capitalization)
// ---------------------------------------------------------------------------
export interface StudentLoanComparisonResult {
  subsidized: AmortizedLoanResult;
  unsubsidized: AmortizedLoanResult;
  accruedInterest: Decimal;
  capitalizedPrincipal: Decimal;
  extraLifetimeCost: Decimal;
}

export function calculateStudentLoanComparison(
  principal: Decimal.Value,
  aprPct: Decimal.Value = D('6.52'),
  monthsBeforeRepayment = 54,
  repaymentMonths = 120
): StudentLoanComparisonResult {
  const P = round2(Decimal.max(D(0), D(principal)));
  const apr = Decimal.max(D(0), D(aprPct));

  const subsidized = calculateAmortizedLoan(P, apr, repaymentMonths);

  const accruedInterest = round2(
    P.times(apr.dividedBy(100)).times(D(monthsBeforeRepayment).dividedBy(12))
  );
  const capitalizedPrincipal = round2(P.plus(accruedInterest));
  const unsubsidized = calculateAmortizedLoan(capitalizedPrincipal, apr, repaymentMonths);

  return {
    subsidized,
    unsubsidized,
    accruedInterest,
    capitalizedPrincipal,
    extraLifetimeCost: round2(unsubsidized.totalPaid.minus(subsidized.totalPaid)),
  };
}

// ---------------------------------------------------------------------------
// 8. Health Insurance Claim & Out-of-Pocket Max Calculator
// ---------------------------------------------------------------------------
export interface HealthPlanSpec {
  deductible: Decimal.Value;
  coinsurancePct: Decimal.Value;
  oopMax: Decimal.Value;
  copay?: Decimal.Value;
}

export interface HealthClaimResult {
  deductiblePaid: Decimal;
  coinsurancePaid: Decimal;
  patientPays: Decimal;
  insurerPays: Decimal;
  hitOopMax: boolean;
}

export function calculateHealthInsuranceClaim(
  billedInNetwork: Decimal.Value,
  plan: HealthPlanSpec,
  priorYtdOop: Decimal.Value = D(0)
): HealthClaimResult {
  const billed = round2(Decimal.max(D(0), D(billedInNetwork)));
  const deductible = round2(Decimal.max(D(0), D(plan.deductible)));
  const coinsPct = Decimal.max(D(0), D(plan.coinsurancePct));
  const oopMax = round2(Decimal.max(D(0), D(plan.oopMax)));
  const copay = round2(Decimal.max(D(0), D(plan.copay ?? 0)));
  const prior = round2(Decimal.max(D(0), D(priorYtdOop)));

  const deductiblePaid = round2(Decimal.min(billed, deductible));
  const remainingAfterDed = Decimal.max(D(0), billed.minus(deductiblePaid));
  const coinsurancePaid = round2(remainingAfterDed.times(coinsPct).dividedBy(100));
  const rawPatient = round2(deductiblePaid.plus(coinsurancePaid).plus(copay));

  const remainingOop = round2(Decimal.max(D(0), oopMax.minus(prior)));
  const patientPays = round2(Decimal.min(rawPatient, remainingOop, billed));
  const insurerPays = round2(Decimal.max(D(0), billed.minus(patientPays)));
  const hitOopMax = rawPatient.gte(remainingOop) && remainingOop.gt(0);

  return {
    deductiblePaid,
    coinsurancePaid,
    patientPays,
    insurerPays,
    hitOopMax,
  };
}

// ---------------------------------------------------------------------------
// 9. Retirement Growth & Expense Ratio Fee Drag Projector
// ---------------------------------------------------------------------------
export interface RetirementYearPoint {
  year: number;
  balance: number;
  employeeTotal: number;
  matchTotal: number;
  growthTotal: number;
}

export interface RetirementProjectionResult {
  endingBalance: Decimal;
  totalEmployeeContrib: Decimal;
  totalEmployerMatch: Decimal;
  totalGrowth: Decimal;
  yearlySeries: RetirementYearPoint[];
}

export function projectRetirementGrowth(
  monthlyEmployee: Decimal.Value,
  monthlyMatch: Decimal.Value,
  annualGrossReturnPct: Decimal.Value,
  expenseRatioPct: Decimal.Value,
  years: number
): RetirementProjectionResult {
  const emp = D(monthlyEmployee);
  const match = D(monthlyMatch);
  const netAnnual = D(annualGrossReturnPct).minus(D(expenseRatioPct)).dividedBy(100);
  const r = netAnnual.dividedBy(12);
  const totalYears = Math.max(1, Math.floor(years));

  let bal = D(0);
  let totalEmp = D(0);
  let totalMatch = D(0);
  const yearlySeries: RetirementYearPoint[] = [
    { year: 0, balance: 0, employeeTotal: 0, matchTotal: 0, growthTotal: 0 },
  ];

  for (let y = 1; y <= totalYears; y++) {
    for (let m = 1; m <= 12; m++) {
      bal = bal.times(D(1).plus(r)).plus(emp).plus(match);
      totalEmp = totalEmp.plus(emp);
      totalMatch = totalMatch.plus(match);
    }
    const rBal = round2(bal);
    const rEmp = round2(totalEmp);
    const rMatch = round2(totalMatch);
    const rGrowth = round2(rBal.minus(rEmp).minus(rMatch));
    yearlySeries.push({
      year: y,
      balance: rBal.toNumber(),
      employeeTotal: rEmp.toNumber(),
      matchTotal: rMatch.toNumber(),
      growthTotal: rGrowth.toNumber(),
    });
  }

  const endingBalance = round2(bal);
  const totalEmployeeContrib = round2(totalEmp);
  const totalEmployerMatch = round2(totalMatch);
  const totalGrowth = round2(endingBalance.minus(totalEmployeeContrib).minus(totalEmployerMatch));

  return {
    endingBalance,
    totalEmployeeContrib,
    totalEmployerMatch,
    totalGrowth,
    yearlySeries,
  };
}

// ---------------------------------------------------------------------------
// 10. Transparent Educational Credit Score Model (300–850)
// ---------------------------------------------------------------------------
export interface CreditScoreFactors {
  onTimeRatePct: number;
  utilizationPct: number;
  historyMonths: number;
  accountMixCount: number;
  recentInquiries: number;
  collectionsCount?: number;
}

export interface CreditScoreResult {
  score: number;
  tierLabel: 'Exceptional' | 'Very Good' | 'Good' | 'Fair' | 'Needs Work';
  breakdown: {
    paymentHistory: number;
    utilization: number;
    historyLength: number;
    creditMix: number;
    newCredit: number;
    collectionPenalty: number;
  };
}

export function evaluateCreditScore(factors: CreditScoreFactors): CreditScoreResult {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

  const onTime = clamp(factors.onTimeRatePct, 0, 100);
  const util = clamp(factors.utilizationPct, 0, 100);
  const hist = clamp(factors.historyMonths, 0, 180);
  const mix = clamp(factors.accountMixCount, 0, 6);
  const inq = clamp(factors.recentInquiries, 0, 10);
  const collections = Math.max(0, Math.floor(factors.collectionsCount ?? 0));

  // Total available gain above 300 is 550 points weighted 35/30/15/10/10
  const paymentHistory = Math.round((onTime / 100) * 550 * 0.35);

  let utilRatio = 1.0;
  if (util <= 10) utilRatio = 1.0;
  else if (util <= 30) utilRatio = 0.85 - ((util - 10) / 20) * 0.15;
  else if (util <= 50) utilRatio = 0.70 - ((util - 30) / 20) * 0.25;
  else if (util <= 75) utilRatio = 0.45 - ((util - 50) / 25) * 0.25;
  else utilRatio = Math.max(0.05, 0.20 - ((util - 75) / 25) * 0.15);
  const utilization = Math.round(utilRatio * 550 * 0.30);

  const historyLength = Math.round(Math.min(1, hist / 120) * 550 * 0.15);
  const creditMix = Math.round(Math.min(1, mix / 4) * 550 * 0.10);
  const newCredit = Math.round(Math.max(0, 1 - inq * 0.18) * 550 * 0.10);
  const collectionPenalty = collections * 55;

  const raw = 300 + paymentHistory + utilization + historyLength + creditMix + newCredit - collectionPenalty;
  const score = clamp(Math.round(raw), 300, 850);

  let tierLabel: CreditScoreResult['tierLabel'] = 'Needs Work';
  if (score >= 800) tierLabel = 'Exceptional';
  else if (score >= 740) tierLabel = 'Very Good';
  else if (score >= 670) tierLabel = 'Good';
  else if (score >= 580) tierLabel = 'Fair';

  return {
    score,
    tierLabel,
    breakdown: {
      paymentHistory,
      utilization,
      historyLength,
      creditMix,
      newCredit,
      collectionPenalty,
    },
  };
}

// ---------------------------------------------------------------------------
// State Lifecycle, Seeded Variants, Net Worth & CFPB 4-Pillar Score
// ---------------------------------------------------------------------------
export function createChapterRng(accountNumber: string, chapterId: number, variantKey: string): Rng {
  return createSeededRng(accountNumber || '000000', `CROSSROADS-CH${chapterId}-${variantKey}`, chapterId);
}

export function getStudentVariantOffset(accountNumber: string, chapterId: number, min: number, max: number): number {
  const rng = createChapterRng(accountNumber, chapterId, 'VAR');
  return randInt(rng, min, max);
}

export function shouldAwardMilestone(
  state: CrossroadsSimulatorState,
  ruleKey: string,
  scope: string
): { awarded: boolean; key: string } {
  const key = `${ruleKey}:${scope}`;
  if (state.awardedMilestones[key]) {
    return { awarded: false, key };
  }
  return { awarded: true, key };
}

export function computeTotals(state: CrossroadsSimulatorState): {
  cashTotal: Decimal;
  investmentsTotal: Decimal;
  debtTotal: Decimal;
  netWorth: Decimal;
} {
  const cashTotal = round2(D(state.cashChecking || '0').plus(D(state.cashSavings || '0')));
  const investmentsTotal = round2(
    D(state.hsaBalance || '0').plus(D(state.retirement401k || '0')).plus(D(state.investmentBrokerage || '0'))
  );
  const debtTotal = round2(
    D(state.creditCardBalance || '0').plus(D(state.autoLoanBalance || '0')).plus(D(state.studentLoanBalance || '0'))
  );
  return {
    cashTotal,
    investmentsTotal,
    debtTotal,
    netWorth: round2(cashTotal.plus(investmentsTotal).minus(debtTotal)),
  };
}

export function computeNetWorth(state: CrossroadsSimulatorState): Decimal {
  return computeTotals(state).netWorth;
}

export function computeCfpbScore(state: CrossroadsSimulatorState): number {
  const { cashTotal, investmentsTotal, debtTotal } = computeTotals(state);
  const totalDecisions = state.decisionLog.length;
  const optimalDecisions = state.decisionLog.filter((d) => d.isOptimal).length;
  const accuracy = totalDecisions > 0 ? optimalDecisions / totalDecisions : 0.6;

  // 4 pillars (0–25 each): Day-to-day control, Shock absorption, On-track goals, Financial freedom
  const control = Math.min(25, Math.round(accuracy * 20 + (D(state.creditCardBalance || '0').lte(500) ? 5 : 1)));
  const goal = Decimal.max(D(1000), D(state.emergencyFundGoal || '3000'));
  const shockRatio = Decimal.min(D(1), cashTotal.plus(D(state.hsaBalance || '0')).dividedBy(goal)).toNumber();
  const shock = Math.min(25, Math.round(shockRatio * 20 + (state.healthPlan ? 5 : 0)));
  const progressRatio = Math.min(1, state.completedChapters.length / 12);
  const goals = Math.min(25, Math.round(progressRatio * 12 + (investmentsTotal.gt(0) ? 13 : 3)));
  const creditBonus = state.creditScore >= 720 ? 12 : state.creditScore >= 660 ? 8 : 4;
  const debtPenalty = debtTotal.gt(25000) ? 4 : debtTotal.gt(10000) ? 2 : 0;
  const freedom = Math.max(0, Math.min(25, creditBonus + (state.retirement401k !== '0.00' ? 13 : 5) - debtPenalty));

  return Math.max(0, Math.min(100, control + shock + goals + freedom));
}

function emptySkillStats(): Record<CrossroadsSkillId, SkillStats> {
  const out = {} as Record<CrossroadsSkillId, SkillStats>;
  for (const id of ALL_CROSSROADS_SKILLS) {
    out[id] = { attempts: 0, optimal: 0, spiralDepth: 0, mistakes: {} };
  }
  return out;
}

export function createInitialCrossroadsState(
  _accountNumber: string,
  persona: PersonaPreset = 'Alex'
): CrossroadsSimulatorState {
  const base: CrossroadsSimulatorState = {
    version: 1,
    persona,
    viewMode: 'story',
    currentChapter: 1,
    completedChapters: [],
    age: 18,
    postHsPath: null,
    healthPlan: null,
    cashChecking: '500.00',
    cashSavings: '300.00',
    hsaBalance: '0.00',
    retirement401k: '0.00',
    investmentBrokerage: '0.00',
    creditCardBalance: '0.00',
    autoLoanBalance: '0.00',
    studentLoanBalance: '0.00',
    creditScore: 650,
    annualSalary: '32000.00',
    employerMatchPct: '0.00',
    emergencyFundGoal: '3000.00',
    cfpbScore: 42,
    skillStats: emptySkillStats(),
    decisionLog: [],
    netWorthHistory: [
      {
        chapter: 0,
        age: 18,
        label: 'Start',
        netWorth: 800,
        cash: 800,
        debt: 0,
        investments: 0,
      },
    ],
    awardedMilestones: {},
    chapterDrafts: {},
    completedAt: null,
  };
  base.cfpbScore = computeCfpbScore(base);
  return base;
}

export function normalizeCrossroadsState(
  raw: unknown,
  accountNumber: string
): CrossroadsSimulatorState {
  const fallback = createInitialCrossroadsState(accountNumber);
  if (!raw || typeof raw !== 'object') return fallback;
  const r = raw as Partial<CrossroadsSimulatorState>;
  const mergedSkills = emptySkillStats();
  if (r.skillStats && typeof r.skillStats === 'object') {
    for (const id of ALL_CROSSROADS_SKILLS) {
      const s = r.skillStats[id];
      if (s && typeof s === 'object') {
        mergedSkills[id] = {
          attempts: Number(s.attempts) || 0,
          optimal: Number(s.optimal) || 0,
          spiralDepth: Number(s.spiralDepth) || 0,
          mistakes: s.mistakes && typeof s.mistakes === 'object' ? { ...s.mistakes } : {},
        };
      }
    }
  }
  const merged: CrossroadsSimulatorState = {
    ...fallback,
    ...r,
    version: 1,
    persona: PERSONA_PRESETS.includes(r.persona as PersonaPreset) ? (r.persona as PersonaPreset) : fallback.persona,
    viewMode: r.viewMode === 'unit-map' ? 'unit-map' : 'story',
    currentChapter: Math.max(1, Math.min(12, Number(r.currentChapter) || 1)),
    completedChapters: Array.isArray(r.completedChapters) ? [...new Set(r.completedChapters.map(Number))].filter((n) => n >= 1 && n <= 12) : [],
    skillStats: mergedSkills,
    decisionLog: Array.isArray(r.decisionLog) ? r.decisionLog : [],
    netWorthHistory: Array.isArray(r.netWorthHistory) && r.netWorthHistory.length > 0 ? r.netWorthHistory : fallback.netWorthHistory,
    awardedMilestones: r.awardedMilestones && typeof r.awardedMilestones === 'object' ? { ...r.awardedMilestones } : {},
    chapterDrafts: r.chapterDrafts && typeof r.chapterDrafts === 'object' ? { ...r.chapterDrafts } : {},
  };
  merged.cfpbScore = computeCfpbScore(merged);
  return merged;
}
