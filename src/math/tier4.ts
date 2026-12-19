import { RETIREMENT_LIMITS_2026 } from './constants2026';
import { D, Decimal, DecimalInput, roundTo, truncateTo } from './decimalConfig';
import type { ShadowCheck } from './evaluator';

/**
 * Future value of periodic deposits (Cengage Ch. 2-7 to 2-10):
 * B = P * [((1 + r/n)^(n*t) - 1) / (r/n)]
 */
export function calcFutureValuePeriodicDeposits(
  periodicDeposit: DecimalInput,
  annualRate: DecimalInput,
  compoundingPerYear: DecimalInput,
  years: DecimalInput
): Decimal {
  const P = D(periodicDeposit);
  const r = D(annualRate);
  const n = D(compoundingPerYear);
  const t = D(years);
  if (r.eq(0)) {
    return P.mul(n).mul(t);
  }
  const i = r.div(n);
  const exp = n.mul(t);
  return P.mul(D(1).add(i).pow(exp).sub(1)).div(i);
}

/** Shadow checks when periodic rate r/n is rounded or truncated to 3, 4, or 5 decimals. */
export function calcFutureValuePeriodicShadows(
  periodicDeposit: DecimalInput,
  annualRate: DecimalInput,
  compoundingPerYear: DecimalInput,
  years: DecimalInput
): ShadowCheck[] {
  const P = D(periodicDeposit);
  const r = D(annualRate);
  const n = D(compoundingPerYear);
  const t = D(years);
  const i = r.div(n);
  const exp = n.mul(t);
  const exact = calcFutureValuePeriodicDeposits(P, r, n, t);
  const shadows: ShadowCheck[] = [];
  for (const places of [3, 4, 5] as const) {
    for (const iApprox of [roundTo(i, places), truncateTo(i, places)]) {
      if (iApprox.gt(0)) {
        const val = P.mul(D(1).add(iApprox).pow(exp).sub(1)).div(iApprox);
        if (val.sub(exact).abs().gt('0.02')) {
          shadows.push({ label: `r/${n.toString()}`, places, value: val });
        }
      }
    }
  }
  return shadows;
}

/**
 * Natural-log amortization term equation (Cengage Ch. 2-10, Ch. 4):
 * t = ln(M / (M - P*r/12)) / (12 * ln(1 + r/12))
 * Returns term in years. Throws if monthlyPayment <= P * r / 12 (loan never pays off).
 */
export function calcAmortizationTermYears(
  principal: DecimalInput,
  annualRate: DecimalInput,
  monthlyPayment: DecimalInput
): Decimal {
  const P = D(principal);
  const r = D(annualRate);
  const M = D(monthlyPayment);
  const i = r.div(12);
  const monthlyInterest = P.mul(i);
  if (M.lte(monthlyInterest)) {
    throw new Error('Monthly payment must exceed first-month interest to amortize the loan.');
  }
  const num = M.div(M.sub(monthlyInterest)).ln();
  const den = D(12).mul(D(1).add(i).ln());
  return num.div(den);
}

/** Shadow checks for amortization term solving when r/12 is rounded early. */
export function calcAmortizationTermShadows(
  principal: DecimalInput,
  annualRate: DecimalInput,
  monthlyPayment: DecimalInput
): ShadowCheck[] {
  const P = D(principal);
  const r = D(annualRate);
  const M = D(monthlyPayment);
  const i = r.div(12);
  const exact = calcAmortizationTermYears(P, r, M);
  const shadows: ShadowCheck[] = [];
  for (const places of [3, 4, 5] as const) {
    for (const iApprox of [roundTo(i, places), truncateTo(i, places)]) {
      const mInt = P.mul(iApprox);
      if (iApprox.gt(0) && M.gt(mInt)) {
        const val = M.div(M.sub(mInt)).ln().div(D(12).mul(D(1).add(iApprox).ln()));
        if (val.sub(exact).abs().gt('0.02')) {
          shadows.push({ label: 'r/12', places, value: val });
        }
      }
    }
  }
  return shadows;
}

/** Traditional or reverse a-for-b stock split (Cengage Ch. 8-6):
 * newPrice = (b/a) * P, newShares = (a/b) * D
 */
export function calcStockSplit(
  shares: DecimalInput,
  sharePrice: DecimalInput,
  a: DecimalInput,
  b: DecimalInput
): { newShares: Decimal; newPrice: Decimal; totalValue: Decimal } {
  const newShares = D(shares).mul(a).div(b);
  const newPrice = D(sharePrice).mul(b).div(a);
  return { newShares, newPrice, totalValue: newShares.mul(newPrice) };
}

/** Dividend yield as a percentage (Cengage Ch. 8-7): (A / C) * 100 */
export function calcDividendYield(annualDividend: DecimalInput, sharePrice: DecimalInput): Decimal {
  return D(annualDividend).div(sharePrice).mul(100);
}

/** Stock percent net change (Cengage Ch. 8-3): ((current - prior) / prior) * 100 */
export function calcPercentNetChange(currentClose: DecimalInput, priorClose: DecimalInput): Decimal {
  return D(currentClose).sub(priorClose).div(priorClose).mul(100);
}

/** Simple Moving Average over the most recent `window` closing prices. */
export function calcSimpleMovingAverage(prices: DecimalInput[], window: number): Decimal {
  const slice = prices.slice(-window);
  if (slice.length === 0) return D(0);
  return slice.reduce<Decimal>((acc, p) => acc.add(D(p)), D(0)).div(slice.length);
}

/**
 * 2026 401(k) employee contribution & employer match model (Cengage Ch. 10-1 to 10-5).
 * Respects the 2026 $24,500 employee elective deferral cap.
 */
export function calc401kWithMatch(
  salary: DecimalInput,
  employeeContribRate: DecimalInput,
  employerMatchRate: DecimalInput,
  employerMatchCapRate: DecimalInput
): {
  rawEmployeeContribution: Decimal;
  cappedEmployeeContribution: Decimal;
  employerMatch: Decimal;
  totalAnnualContribution: Decimal;
  hit2026Cap: boolean;
} {
  const s = D(salary);
  const rawEmployeeContribution = s.mul(employeeContribRate);
  const cap = D(RETIREMENT_LIMITS_2026.plan401k);
  const cappedEmployeeContribution = Decimal.min(rawEmployeeContribution, cap);
  const effectiveMatchableRate = Decimal.min(D(employeeContribRate), D(employerMatchCapRate));
  const employerMatch = s.mul(effectiveMatchableRate).mul(employerMatchRate);
  return {
    rawEmployeeContribution,
    cappedEmployeeContribution,
    employerMatch,
    totalAnnualContribution: cappedEmployeeContribution.add(employerMatch),
    hit2026Cap: rawEmployeeContribution.gt(cap),
  };
}
