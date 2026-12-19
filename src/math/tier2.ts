import {
  FICA_2026,
  SINGLE_TAX_BRACKETS_2026,
  STANDARD_DEDUCTION_2026,
  TaxBracket2026,
} from './constants2026';
import { D, Decimal, DecimalInput, roundTo, truncateTo } from './decimalConfig';
import type { ShadowCheck } from './evaluator';

export interface FederalTaxResult {
  agi: Decimal;
  standardDeduction: Decimal;
  taxableIncome: Decimal;
  taxOwed: Decimal;
  marginalRate: Decimal;
  effectiveRate: Decimal; // Effective rate on taxable income
  effectiveRateOfAgi: Decimal; // Effective rate on AGI
  activeBracket: TaxBracket2026;
}

/**
 * Compute 2026 Single-Filer Federal Income Tax directly from taxable income.
 * Continuous piecewise linear function: f(x) = baseTax + rate * (x - min).
 */
export function calcFederalTaxFromTaxable2026Single(taxableIncomeInput: DecimalInput): {
  taxableIncome: Decimal;
  taxOwed: Decimal;
  marginalRate: Decimal;
  effectiveRate: Decimal;
  activeBracket: TaxBracket2026;
} {
  const taxable = Decimal.max(D(0), D(taxableIncomeInput));
  let active = SINGLE_TAX_BRACKETS_2026[0];
  for (const bracket of SINGLE_TAX_BRACKETS_2026) {
    if (taxable.gt(bracket.min) && taxable.lte(bracket.max)) {
      active = bracket;
      break;
    }
    if (taxable.eq(0)) {
      active = SINGLE_TAX_BRACKETS_2026[0];
      break;
    }
    if (bracket.max === Infinity && taxable.gt(bracket.min)) {
      active = bracket;
    }
  }
  const taxOwed = D(active.baseTax).add(D(active.rate).mul(taxable.sub(active.min)));
  const effectiveRate = taxable.gt(0) ? taxOwed.div(taxable) : D(0);
  return {
    taxableIncome: taxable,
    taxOwed,
    marginalRate: D(active.rate),
    effectiveRate,
    activeBracket: active,
  };
}

/**
 * Compute 2026 Single-Filer Federal Income Tax from AGI (subtracts $16,100 standard deduction).
 * IRS Rev. Proc. 2025-32 (Cengage Ch. 6-1 to 6-5).
 */
export function calcFederalTax2026Single(agiInput: DecimalInput): FederalTaxResult {
  const agi = Decimal.max(D(0), D(agiInput));
  const standardDeduction = D(STANDARD_DEDUCTION_2026.single);
  const taxableIncome = Decimal.max(D(0), agi.sub(standardDeduction));
  const inner = calcFederalTaxFromTaxable2026Single(taxableIncome);
  const effectiveRateOfAgi = agi.gt(0) ? inner.taxOwed.div(agi) : D(0);
  return {
    agi,
    standardDeduction,
    ...inner,
    effectiveRateOfAgi,
  };
}

export interface FicaEmployeeResult {
  grossWages: Decimal;
  oasdiWages: Decimal;
  oasdiTax: Decimal;
  medicareBaseTax: Decimal;
  additionalMedicareTax: Decimal;
  totalMedicareTax: Decimal;
  totalFicaTax: Decimal;
  effectiveFicaRate: Decimal;
}

/**
 * 2026 Employee FICA Payroll Tax (Cengage Ch. 5-5):
 * - OASDI: 6.2% up to $184,500 wage base (max $11,439.00)
 * - Medicare: 1.45% uncapped
 * - Additional Medicare: 0.9% on single wages over $200,000
 */
export function calcFicaEmployee2026(grossWagesInput: DecimalInput): FicaEmployeeResult {
  const grossWages = Decimal.max(D(0), D(grossWagesInput));
  const oasdiWages = Decimal.min(grossWages, D(FICA_2026.oasdiCap));
  const oasdiTax = oasdiWages.mul(FICA_2026.oasdiEmployeeRate);
  const medicareBaseTax = grossWages.mul(FICA_2026.medicareEmployeeRate);
  const excessOver200k = Decimal.max(D(0), grossWages.sub(FICA_2026.additionalMedicareThresholdSingle));
  const additionalMedicareTax = excessOver200k.mul(FICA_2026.additionalMedicareRate);
  const totalMedicareTax = medicareBaseTax.add(additionalMedicareTax);
  const totalFicaTax = oasdiTax.add(totalMedicareTax);
  const effectiveFicaRate = grossWages.gt(0) ? totalFicaTax.div(grossWages) : D(0);
  return {
    grossWages,
    oasdiWages,
    oasdiTax,
    medicareBaseTax,
    additionalMedicareTax,
    totalMedicareTax,
    totalFicaTax,
    effectiveFicaRate,
  };
}

/**
 * Discrete compound interest formula (Cengage Ch. 2-3 to 2-6):
 * B = P * (1 + r/n)^(n*t)
 */
export function calcCompoundInterest(
  principal: DecimalInput,
  annualRate: DecimalInput,
  compoundingPerYear: DecimalInput,
  years: DecimalInput
): Decimal {
  const P = D(principal);
  const r = D(annualRate);
  const n = D(compoundingPerYear);
  const t = D(years);
  const base = D(1).add(r.div(n));
  return P.mul(base.pow(n.mul(t)));
}

/** Precomputed shadow checks where r/n or (1 + r/n) was rounded/truncated to 3, 4, or 5 decimal places. */
export function calcCompoundInterestShadows(
  principal: DecimalInput,
  annualRate: DecimalInput,
  compoundingPerYear: DecimalInput,
  years: DecimalInput
): ShadowCheck[] {
  const P = D(principal);
  const r = D(annualRate);
  const n = D(compoundingPerYear);
  const t = D(years);
  const exp = n.mul(t);
  const periodic = r.div(n);
  const exact = calcCompoundInterest(P, r, n, t);
  const shadows: ShadowCheck[] = [];
  for (const places of [3, 4, 5] as const) {
    const rRounded = roundTo(periodic, places);
    const valR = P.mul(D(1).add(rRounded).pow(exp));
    if (valR.sub(exact).abs().gt('0.02')) {
      shadows.push({ label: `r/${n.toString()}`, places, value: valR });
    }
    const rTrunc = truncateTo(periodic, places);
    const valT = P.mul(D(1).add(rTrunc).pow(exp));
    if (valT.sub(exact).abs().gt('0.02')) {
      shadows.push({ label: `r/${n.toString()}`, places, value: valT });
    }
  }
  return shadows;
}

/**
 * Continuous compound interest formula (Cengage Ch. 2-6):
 * B = P * e^(r*t)
 */
export function calcContinuousCompound(
  principal: DecimalInput,
  annualRate: DecimalInput,
  years: DecimalInput
): Decimal {
  return D(principal).mul(D(annualRate).mul(years).exp());
}

export interface AdbResult {
  days: number;
  sumOfDailyBalances: Decimal;
  averageDailyBalance: Decimal;
  monthlyPeriodicRate: Decimal;
  financeCharge: Decimal;
}

/**
 * Credit card Average Daily Balance & monthly finance charge (Cengage Ch. 3-5 to 3-7):
 * ADB = (1/n) * Σ d_i
 * FC = (APR / 12) * ADB
 */
export function calcCreditCardAdbFinanceCharge(
  dailyBalances: DecimalInput[],
  apr: DecimalInput
): AdbResult {
  const days = dailyBalances.length;
  const sumOfDailyBalances = dailyBalances.reduce<Decimal>((acc, b) => acc.add(D(b)), D(0));
  const averageDailyBalance = days > 0 ? sumOfDailyBalances.div(days) : D(0);
  const monthlyPeriodicRate = D(apr).div(12);
  const financeCharge = averageDailyBalance.mul(monthlyPeriodicRate);
  return {
    days,
    sumOfDailyBalances,
    averageDailyBalance,
    monthlyPeriodicRate,
    financeCharge,
  };
}

/** Shadow checks for credit card finance charge when APR/12 is rounded early. */
export function calcAdbFinanceChargeShadows(
  averageDailyBalance: DecimalInput,
  apr: DecimalInput
): ShadowCheck[] {
  const adb = D(averageDailyBalance);
  const r12 = D(apr).div(12);
  const exact = adb.mul(r12);
  const shadows: ShadowCheck[] = [];
  for (const places of [3, 4, 5] as const) {
    const valR = adb.mul(roundTo(r12, places));
    if (valR.sub(exact).abs().gt('0.02')) {
      shadows.push({ label: 'APR/12', places, value: valR });
    }
    const valT = adb.mul(truncateTo(r12, places));
    if (valT.sub(exact).abs().gt('0.02')) {
      shadows.push({ label: 'APR/12', places, value: valT });
    }
  }
  return shadows;
}
