import { D, Decimal, DecimalInput, roundTo, truncateTo } from './decimalConfig';
import type { ShadowCheck } from './evaluator';

/**
 * Cengage monthly payment amortization formula (Ch. 4-2, Ch. 7-4):
 * M = [P * (r/12) * (1 + r/12)^(12t)] / [(1 + r/12)^(12t) - 1]
 */
export function calcMonthlyAmortization(
  principal: DecimalInput,
  annualRate: DecimalInput,
  years: DecimalInput
): Decimal {
  const P = D(principal);
  const r = D(annualRate);
  const n = D(years).mul(12);
  if (r.eq(0)) {
    return P.div(n);
  }
  const i = r.div(12);
  const factor = D(1).add(i).pow(n);
  return P.mul(i).mul(factor).div(factor.sub(1));
}

/**
 * Compute amortization shadow values when monthly rate i = r/12 is rounded or truncated
 * to 3, 4, or 5 decimal places mid-calculation (the exact PDF drift trap).
 */
export function calcAmortizationShadows(
  principal: DecimalInput,
  annualRate: DecimalInput,
  years: DecimalInput
): ShadowCheck[] {
  const P = D(principal);
  const r = D(annualRate);
  const n = D(years).mul(12);
  const i = r.div(12);
  const exact = calcMonthlyAmortization(P, r, years);
  const shadows: ShadowCheck[] = [];

  for (const places of [3, 4, 5] as const) {
    const iRounded = roundTo(i, places);
    if (iRounded.gt(0)) {
      const fR = D(1).add(iRounded).pow(n);
      const valR = P.mul(iRounded).mul(fR).div(fR.sub(1));
      if (valR.sub(exact).abs().gt('0.02')) {
        shadows.push({ label: 'r/12', places, value: valR });
      }
    }
    const iTrunc = truncateTo(i, places);
    if (iTrunc.gt(0)) {
      const fT = D(1).add(iTrunc).pow(n);
      const valT = P.mul(iTrunc).mul(fT).div(fT.sub(1));
      if (valT.sub(exact).abs().gt('0.02')) {
        shadows.push({ label: 'r/12', places, value: valT });
      }
    }
  }
  return shadows;
}

export interface AmortizationRow {
  month: number;
  beginningBalance: Decimal;
  payment: Decimal;
  interestPaid: Decimal;
  principalPaid: Decimal;
  endingBalance: Decimal;
}

/** Construct a month-by-month recursive amortization ledger (e.g., 3-month paper check). */
export function buildRecursiveAmortization(
  principal: DecimalInput,
  annualRate: DecimalInput,
  years: DecimalInput,
  monthsToBuild = 3
): AmortizationRow[] {
  const i = D(annualRate).div(12);
  const payment = calcMonthlyAmortization(principal, annualRate, years);
  let balance = D(principal);
  const rows: AmortizationRow[] = [];

  for (let m = 1; m <= monthsToBuild; m++) {
    const interestPaid = balance.mul(i);
    const principalPaid = payment.sub(interestPaid);
    const endingBalance = Decimal.max(D(0), balance.sub(principalPaid));
    rows.push({
      month: m,
      beginningBalance: balance,
      payment,
      interestPaid,
      principalPaid,
      endingBalance,
    });
    balance = endingBalance;
  }
  return rows;
}

/** Straight-line depreciation (Cengage Ch. 4-5): y = -m*x + b. */
export function calcLinearDepreciation(
  purchasePrice: DecimalInput,
  salvageValue: DecimalInput,
  lifeYears: DecimalInput,
  year: DecimalInput
): { annualDrop: Decimal; valueAtYear: Decimal } {
  const annualDrop = D(purchasePrice).sub(salvageValue).div(lifeYears);
  const valueAtYear = Decimal.max(D(salvageValue), D(purchasePrice).sub(annualDrop.mul(year)));
  return { annualDrop, valueAtYear };
}

/** Historical exponential depreciation (Cengage Ch. 4-6): y = A * (1 - r)^x. */
export function calcExponentialDepreciation(
  initialValue: DecimalInput,
  depreciationRate: DecimalInput,
  years: DecimalInput
): Decimal {
  return D(initialValue).mul(D(1).sub(depreciationRate).pow(years));
}

export interface DtiResult {
  grossMonthlyIncome: Decimal;
  frontEndRatio: Decimal; // decimal (e.g. 0.28)
  backEndRatio: Decimal; // decimal (e.g. 0.36)
  frontEndPercent: Decimal;
  backEndPercent: Decimal;
  meetsFrontEnd28: boolean;
  meetsBackEnd36: boolean;
}

/**
 * Cengage front-end and back-end Debt-to-Income (DTI) rational functions (Ch. 7-4):
 * f = (h + p + m + x) / (a / 12)
 * b = (d + c + h + p + m) / (a / 12)
 */
export function calcDtiRatios(
  annualGrossIncome: DecimalInput,
  housingMonthly: DecimalInput,
  otherDebtMonthly: DecimalInput
): DtiResult {
  const grossMonthlyIncome = D(annualGrossIncome).div(12);
  const frontEndRatio = D(housingMonthly).div(grossMonthlyIncome);
  const backEndRatio = D(housingMonthly).add(otherDebtMonthly).div(grossMonthlyIncome);
  return {
    grossMonthlyIncome,
    frontEndRatio,
    backEndRatio,
    frontEndPercent: frontEndRatio.mul(100),
    backEndPercent: backEndRatio.mul(100),
    meetsFrontEnd28: frontEndRatio.lte('0.28'),
    meetsBackEnd36: backEndRatio.lte('0.36'),
  };
}

/** Months required for upfront mortgage discount points to break even. */
export function calcMortgagePointsBreakeven(
  pointsCost: DecimalInput,
  monthlyPaymentSavings: DecimalInput
): Decimal {
  return D(pointsCost).div(monthlyPaymentSavings);
}
