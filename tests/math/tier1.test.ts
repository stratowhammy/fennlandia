import { describe, expect, it } from 'vitest';
import {
  calcCentralTendency,
  calcCircleGraphAngle,
  calcMaxBudgetUnits,
  calcOvertimeGrossPay,
  normalizeMonthlyPay,
  reconcileBankStatement,
} from '../../src/math/tier1';

describe('Tier 1 Math: Hourly Pay, Reconciliation, Central Tendency, Budget Inequalities', () => {
  it('computes piecewise overtime gross pay accurately', () => {
    const under = calcOvertimeGrossPay(18, 36);
    expect(under.overtimeHours.toNumber()).toBe(0);
    expect(under.grossPay.toFixed(2)).toBe('648.00');

    const over = calcOvertimeGrossPay(18, 46);
    expect(over.regularHours.toNumber()).toBe(40);
    expect(over.overtimeHours.toNumber()).toBe(6);
    expect(over.regularPay.toFixed(2)).toBe('720.00');
    expect(over.overtimePay.toFixed(2)).toBe('162.00');
    expect(over.grossPay.toFixed(2)).toBe('882.00');
  });

  it('normalizes weekly, biweekly, semimonthly, and monthly paychecks', () => {
    expect(normalizeMonthlyPay(600, 'weekly').toFixed(2)).toBe('2600.00');
    expect(normalizeMonthlyPay(1200, 'biweekly').toFixed(2)).toBe('2600.00');
    expect(normalizeMonthlyPay(1300, 'semimonthly').toFixed(2)).toBe('2600.00');
    expect(normalizeMonthlyPay(2600, 'monthly').toFixed(2)).toBe('2600.00');
  });

  it('reconciles bank statement and register balances', () => {
    const res = reconcileBankStatement(1450.25, 320.00, 175.50, 1609.75, 15.00, 0);
    expect(res.adjustedBankBalance.toFixed(2)).toBe('1594.75');
    expect(res.adjustedCheckbookBalance.toFixed(2)).toBe('1594.75');
    expect(res.isReconciled).toBe(true);
  });

  it('computes mean, median, and mode', () => {
    const stats = calcCentralTendency([45, 60, 45, 80, 70]);
    expect(stats.mean.toFixed(2)).toBe('60.00');
    expect(stats.median.toFixed(2)).toBe('60.00');
    expect(stats.mode.map((m) => m.toNumber())).toEqual([45]);
  });

  it('solves linear budget inequality and circle graph angle', () => {
    const units = calcMaxBudgetUnits(250, 40, 18.5);
    expect(units.maxWholeUnits).toBe(11); // 40 + 18.5*11 = 243.50 <= 250
    expect(calcCircleGraphAngle(450, 1800).toFixed(1)).toBe('90.0');
  });
});
