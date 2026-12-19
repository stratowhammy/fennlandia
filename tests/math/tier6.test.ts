import { describe, expect, it } from 'vitest';
import {
  buildQuadraticProfitModel,
  calcThreeStatementSnapshot,
  evaluateLinearProgrammingVertices,
  evaluateProfitAtPrice,
} from '../../src/math';

describe('Tier 6 Math: Quadratic Profit Optimization, LP Vertices, 3-Statement Links', () => {
  it('matches the exact PDF Chapter 9 profit optimization benchmark', () => {
    // q(p) = -25p + 1200, F = $4,500, v = $12/unit
    const model = buildQuadraticProfitModel(-25, 1200, 4500, 12);

    // Revenue R(p) = -25p^2 + 1200p
    expect(model.revenueA.toNumber()).toBe(-25);
    expect(model.revenueB.toNumber()).toBe(1200);

    // Expense E(p) = -300p + 18900
    expect(model.expenseSlope.toNumber()).toBe(-300);
    expect(model.expenseIntercept.toNumber()).toBe(18900);

    // Profit P(p) = -25p^2 + 1500p - 18900
    expect(model.profitA.toNumber()).toBe(-25);
    expect(model.profitB.toNumber()).toBe(1500);
    expect(model.profitC.toNumber()).toBe(-18900);

    // Breakevens $18 and $42
    expect(model.lowerBreakeven?.toFixed(2)).toBe('18.00');
    expect(model.upperBreakeven?.toFixed(2)).toBe('42.00');

    // Max Revenue $14,400 at p = $24 (NOT max profit!)
    expect(model.maxRevenuePrice.toFixed(2)).toBe('24.00');
    expect(model.maxRevenue.toFixed(2)).toBe('14400.00');

    // Max Profit $3,600 at p = $30, 450 units sold
    expect(model.optimalPrice.toFixed(2)).toBe('30.00');
    expect(model.optimalQuantity.toFixed(0)).toBe('450');
    expect(model.maxProfit.toFixed(2)).toBe('3600.00');

    // Verify evaluation at optimal price
    const at30 = evaluateProfitAtPrice(model, 30);
    expect(at30.revenue.toFixed(2)).toBe('13500.00');
    expect(at30.expense.toFixed(2)).toBe('9900.00');
    expect(at30.profit.toFixed(2)).toBe('3600.00');
  });

  it('finds the optimal vertex in linear programming', () => {
    const res = evaluateLinearProgrammingVertices(
      [
        { x: 0, y: 0 },
        { x: 0, y: 40 },
        { x: 20, y: 30 },
        { x: 35, y: 0 },
      ],
      40,
      30
    );
    expect(res.optimalVertex.x).toBe(20);
    expect(res.optimalVertex.y).toBe(30);
    expect(res.optimalVertex.value.toFixed(2)).toBe('1700.00');
  });

  it('links Income Statement, Cash Flow, and Balance Sheet identities', () => {
    const snap = calcThreeStatementSnapshot(50000, 22000, 15000, 8000, 10000, 40000, 25000);
    expect(snap.grossProfit.toFixed(2)).toBe('28000.00');
    expect(snap.netIncome.toFixed(2)).toBe('13000.00');
    expect(snap.cashEnding.toFixed(2)).toBe('15000.00'); // 10000 + 13000 - 8000
    expect(snap.totalAssets.toFixed(2)).toBe('55000.00'); // 15000 + 40000
    expect(snap.ownerEquity.toFixed(2)).toBe('30000.00'); // 55000 - 25000
  });
});
