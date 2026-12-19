import { describe, expect, it } from 'vitest';
import {
  calc401kWithMatch,
  calcAmortizationTermShadows,
  calcAmortizationTermYears,
  calcDividendYield,
  calcFutureValuePeriodicDeposits,
  calcFutureValuePeriodicShadows,
  calcMonthlyAmortization,
  calcPercentNetChange,
  calcSimpleMovingAverage,
  calcStockSplit,
  evaluateSubmission,
} from '../../src/math';

describe('Tier 4 Math: Periodic Deposits, Logarithmic Term, Stocks, 2026 Retirement', () => {
  it('calculates future value of periodic deposits and detects rounding drift', () => {
    const fv = calcFutureValuePeriodicDeposits(500, '0.07', 12, 10);
    expect(fv.toFixed(2)).toBe('86542.40');
    const shadows = calcFutureValuePeriodicShadows(500, '0.07', 12, 10);
    const s4 = shadows.find((s) => s.places === 4);
    expect(s4).toBeDefined();
    if (s4) {
      const res = evaluateSubmission(s4.value.toFixed(2), {
        exactValue: fv,
        unit: 'currency',
        shadowChecks: shadows,
        fallbackHint: 'Store r/12.',
      });
      expect(res.status).toBe('ROUNDING_DRIFT');
    }
  });

  it('inverts the amortization formula via natural logs', () => {
    const pmt = calcMonthlyAmortization(200000, '0.065', 30);
    const years = calcAmortizationTermYears(200000, '0.065', pmt);
    expect(years.toFixed(4)).toBe('30.0000');

    const fasterYears = calcAmortizationTermYears(200000, '0.065', pmt.add(250));
    expect(fasterYears.lt(21)).toBe(true);

    const shadows = calcAmortizationTermShadows(200000, '0.065', pmt.add(250));
    expect(shadows.length).toBeGreaterThan(0);
  });

  it('computes traditional and reverse stock splits, dividend yield, net change, and SMA', () => {
    const trad = calcStockSplit(100, 120, 3, 1);
    expect(trad.newShares.toFixed(2)).toBe('300.00');
    expect(trad.newPrice.toFixed(2)).toBe('40.00');
    expect(trad.totalValue.toFixed(2)).toBe('12000.00');

    const rev = calcStockSplit(500, 2, 1, 5);
    expect(rev.newShares.toFixed(2)).toBe('100.00');
    expect(rev.newPrice.toFixed(2)).toBe('10.00');

    expect(calcDividendYield(2.5, 50).toFixed(2)).toBe('5.00');
    expect(calcPercentNetChange(110, 100).toFixed(2)).toBe('10.00');
    expect(calcSimpleMovingAverage([10, 20, 30, 40, 50], 3).toFixed(2)).toBe('40.00');
  });

  it('enforces the 2026 $24,500 401(k) contribution cap', () => {
    const capped = calc401kWithMatch(200000, '0.15', '0.5', '0.06');
    expect(capped.rawEmployeeContribution.toFixed(2)).toBe('30000.00');
    expect(capped.cappedEmployeeContribution.toFixed(2)).toBe('24500.00');
    expect(capped.employerMatch.toFixed(2)).toBe('6000.00');
    expect(capped.hit2026Cap).toBe(true);
  });
});
