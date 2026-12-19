import { describe, expect, it } from 'vitest';
import {
  buildRecursiveAmortization,
  calcAmortizationShadows,
  calcDtiRatios,
  calcExponentialDepreciation,
  calcLinearDepreciation,
  calcMonthlyAmortization,
  calcMortgagePointsBreakeven,
  evaluateSubmission,
} from '../../src/math';

describe('Tier 3 Math: Amortization Drift Benchmarks, Depreciation, DTI', () => {
  it('reproduces all three PDF amortization & 4-decimal rounding drift benchmarks', () => {
    // Auto Loan: $28,000, 6.5%, 5 yr -> Exact $547.85; 4-dec calc $547.59 (-$0.26)
    const autoExact = calcMonthlyAmortization(28000, '0.065', 5);
    expect(autoExact.toFixed(2)).toBe('547.85');
    const autoShadows = calcAmortizationShadows(28000, '0.065', 5);
    const autoEval = evaluateSubmission('547.59', {
      exactValue: autoExact,
      unit: 'currency',
      shadowChecks: autoShadows,
      fallbackHint: 'Keep r/12 unrounded.',
    });
    expect(autoEval.status).toBe('ROUNDING_DRIFT');
    expect(autoEval.matchedPrecision).toBe(4);

    // SBA Business Loan: $150,000, 9.25%, 10 yr -> Exact $1,920.49; 4-dec calc $1,919.67 (-$0.82)
    const sbaExact = calcMonthlyAmortization(150000, '0.0925', 10);
    expect(sbaExact.toFixed(2)).toBe('1920.49');
    const sbaShadows = calcAmortizationShadows(150000, '0.0925', 10);
    const sbaEval = evaluateSubmission('1919.67', {
      exactValue: sbaExact,
      unit: 'currency',
      shadowChecks: sbaShadows,
      fallbackHint: 'Keep r/12 unrounded.',
    });
    expect(sbaEval.status).toBe('ROUNDING_DRIFT');

    // Home Mortgage: $320,000, 6.75%, 30 yr -> Exact $2,075.51; 4-dec calc $2,069.14 (-$6.38)
    const homeExact = calcMonthlyAmortization(320000, '0.0675', 30);
    expect(homeExact.toFixed(2)).toBe('2075.51');
    const homeShadows = calcAmortizationShadows(320000, '0.0675', 30);
    const homeEval = evaluateSubmission('2069.14', {
      exactValue: homeExact,
      unit: 'currency',
      shadowChecks: homeShadows,
      fallbackHint: 'Keep r/12 unrounded.',
    });
    expect(homeEval.status).toBe('ROUNDING_DRIFT');
    expect(homeEval.matchedPrecision).toBe(4);
  });

  it('builds a consistent 3-month recursive amortization ledger', () => {
    const rows = buildRecursiveAmortization(320000, '0.0675', 30, 3);
    expect(rows).toHaveLength(3);
    expect(rows[0].interestPaid.toFixed(2)).toBe('1800.00');
    expect(rows[1].beginningBalance.toFixed(2)).toBe(rows[0].endingBalance.toFixed(2));
    expect(rows[2].endingBalance.lt(rows[1].endingBalance)).toBe(true);
  });

  it('compares linear and exponential depreciation accurately', () => {
    const lin = calcLinearDepreciation(30000, 6000, 8, 3);
    expect(lin.annualDrop.toFixed(2)).toBe('3000.00');
    expect(lin.valueAtYear.toFixed(2)).toBe('21000.00');

    const exp = calcExponentialDepreciation(30000, '0.15', 3);
    expect(exp.toFixed(2)).toBe('18423.75');
  });

  it('computes front-end and back-end DTI rational functions and mortgage point breakeven', () => {
    const dti = calcDtiRatios(96000, 2000, 640);
    expect(dti.grossMonthlyIncome.toFixed(2)).toBe('8000.00');
    expect(dti.frontEndPercent.toFixed(2)).toBe('25.00');
    expect(dti.backEndPercent.toFixed(2)).toBe('33.00');
    expect(dti.meetsFrontEnd28).toBe(true);
    expect(dti.meetsBackEnd36).toBe(true);

    expect(calcMortgagePointsBreakeven(3200, 50).toFixed(2)).toBe('64.00');
  });
});
