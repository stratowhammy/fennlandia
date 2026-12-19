import { D, Decimal, DecimalInput } from './decimalConfig';

export type PayPeriod = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly';

export interface OvertimePayResult {
  regularHours: Decimal;
  overtimeHours: Decimal;
  regularPay: Decimal;
  overtimePay: Decimal;
  grossPay: Decimal;
}

/**
 * Piecewise hourly gross pay (Cengage Ch. 5-1, 5-2):
 * Regular hours h <= 40 at rate w; overtime hours h > 40 at 1.5w (or custom multiplier).
 */
export function calcOvertimeGrossPay(
  hourlyRate: DecimalInput,
  totalHours: DecimalInput,
  overtimeMultiplier: DecimalInput = '1.5'
): OvertimePayResult {
  const w = D(hourlyRate);
  const h = D(totalHours);
  const regularHours = Decimal.min(h, D(40));
  const overtimeHours = Decimal.max(h.sub(40), D(0));
  const regularPay = regularHours.mul(w);
  const overtimePay = overtimeHours.mul(w).mul(D(overtimeMultiplier));
  return {
    regularHours,
    overtimeHours,
    regularPay,
    overtimePay,
    grossPay: regularPay.add(overtimePay),
  };
}

/**
 * Normalize a recurring paycheck into average monthly income using annualization:
 * weekly = 52/12, biweekly = 26/12, semimonthly = 24/12 (2), monthly = 1.
 */
export function normalizeMonthlyPay(paycheckAmount: DecimalInput, period: PayPeriod): Decimal {
  const p = D(paycheckAmount);
  switch (period) {
    case 'weekly':
      return p.mul(52).div(12);
    case 'biweekly':
      return p.mul(26).div(12);
    case 'semimonthly':
      return p.mul(24).div(12);
    case 'monthly':
      return p;
  }
}

export interface BankReconciliationResult {
  adjustedBankBalance: Decimal;
  adjustedCheckbookBalance: Decimal;
  isReconciled: boolean;
  discrepancy: Decimal;
}

/**
 * Bank statement reconciliation (Cengage Ch. 2-1, 2-2).
 * Adjusted Bank Balance = Statement + Deposits in Transit - Outstanding Checks
 * Adjusted Register Balance = Register - Unrecorded Fees + Interest Earned
 */
export function reconcileBankStatement(
  statementBalance: DecimalInput,
  depositsInTransit: DecimalInput,
  outstandingChecks: DecimalInput,
  registerBalance: DecimalInput = statementBalance,
  unrecordedFees: DecimalInput = 0,
  interestEarned: DecimalInput = 0
): BankReconciliationResult {
  const adjustedBankBalance = D(statementBalance).add(depositsInTransit).sub(outstandingChecks);
  const adjustedCheckbookBalance = D(registerBalance).sub(unrecordedFees).add(interestEarned);
  const discrepancy = adjustedBankBalance.sub(adjustedCheckbookBalance).abs();
  return {
    adjustedBankBalance,
    adjustedCheckbookBalance,
    isReconciled: discrepancy.lte('0.01'),
    discrepancy,
  };
}

export interface CentralTendencyResult {
  mean: Decimal;
  median: Decimal;
  mode: Decimal[];
  sum: Decimal;
  count: number;
}

/** Measures of central tendency for discretionary spending (Cengage Ch. 1-1 to 1-5). */
export function calcCentralTendency(values: DecimalInput[]): CentralTendencyResult {
  if (values.length === 0) {
    return { mean: D(0), median: D(0), mode: [], sum: D(0), count: 0 };
  }
  const sorted = values.map(D).sort((a, b) => a.cmp(b));
  const sum = sorted.reduce((acc, v) => acc.add(v), D(0));
  const count = sorted.length;
  const mean = sum.div(count);
  const mid = Math.floor(count / 2);
  const median = count % 2 === 1 ? sorted[mid] : sorted[mid - 1].add(sorted[mid]).div(2);

  const counts = new Map<string, { val: Decimal; freq: number }>();
  for (const v of sorted) {
    const key = v.toString();
    const prev = counts.get(key);
    counts.set(key, { val: v, freq: (prev?.freq ?? 0) + 1 });
  }
  let maxFreq = 0;
  for (const entry of counts.values()) {
    if (entry.freq > maxFreq) maxFreq = entry.freq;
  }
  const mode = maxFreq > 1 ? [...counts.values()].filter((e) => e.freq === maxFreq).map((e) => e.val) : [];
  return { mean, median, mode, sum, count };
}

/**
 * Linear budget inequality: fixedCost + unitCost * x <= budget.
 * Returns exact continuous bound and maximum whole units affordable.
 */
export function calcMaxBudgetUnits(
  budget: DecimalInput,
  fixedCost: DecimalInput,
  unitCost: DecimalInput
): { exactMax: Decimal; maxWholeUnits: number } {
  const exactMax = D(budget).sub(fixedCost).div(unitCost);
  const maxWholeUnits = Math.max(0, exactMax.floor().toNumber());
  return { exactMax, maxWholeUnits };
}

/** Central angle in degrees for a circle-graph budget category (360° × category share). */
export function calcCircleGraphAngle(categoryAmount: DecimalInput, totalBudget: DecimalInput): Decimal {
  return D(categoryAmount).div(totalBudget).mul(360);
}
