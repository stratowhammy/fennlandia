import { describe, expect, it } from 'vitest';
import {
  calcMarketEquilibrium,
  calcPartnershipAllocation,
  calcSbaDscr,
  calcSelfEmploymentFica2026,
  calcTotalExpense,
} from '../../src/math';

describe('Tier 5 Math: Partnership Ratios, 2026 SE FICA, SBA DSCR, Equilibrium', () => {
  it('allocates partnership capital proportionally', () => {
    const p = calcPartnershipAllocation([2, 3, 5], 100000);
    expect(p.allocations.map((a) => a.toFixed(2))).toEqual(['20000.00', '30000.00', '50000.00']);
    expect(p.percentages.map((x) => x.toFixed(0))).toEqual(['20', '30', '50']);
  });

  it('calculates 2026 self-employed FICA (15.3%, $22,878 OASDI cap)', () => {
    const under = calcSelfEmploymentFica2026(100000);
    expect(under.oasdiTax.toFixed(2)).toBe('12400.00');
    expect(under.medicareBaseTax.toFixed(2)).toBe('2900.00');
    expect(under.totalSeFica.toFixed(2)).toBe('15300.00');

    const over = calcSelfEmploymentFica2026(200000);
    expect(over.oasdiTax.toFixed(2)).toBe('22878.00');
    expect(over.medicareBaseTax.toFixed(2)).toBe('5800.00');
    expect(over.totalSeFica.toFixed(2)).toBe('28678.00');
  });

  it('enforces Oct 2026 SBA 7(a) DSCR floors (1.25x acquisition, 1.15x expansion)', () => {
    const failAcq = calcSbaDscr(120000, 100000, 'acquisition');
    expect(failAcq.dscr.toFixed(2)).toBe('1.20');
    expect(failAcq.qualifies).toBe(false);

    const passExp = calcSbaDscr(120000, 100000, 'expansion');
    expect(passExp.qualifies).toBe(true);

    const passAcq = calcSbaDscr(130000, 100000, 'acquisition');
    expect(passAcq.qualifies).toBe(true);
  });

  it('solves linear market equilibrium and expense function', () => {
    const eq = calcMarketEquilibrium(-10, 500, 15, 0);
    expect(eq.equilibriumPrice.toFixed(2)).toBe('20.00');
    expect(eq.equilibriumQuantity.toFixed(2)).toBe('300.00');
    expect(calcTotalExpense(4500, 12, 450).toFixed(2)).toBe('9900.00');
  });
});
