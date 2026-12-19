import { D, Decimal, DecimalInput } from './decimalConfig';

export interface QuadraticProfitModel {
  demandSlope: Decimal; // m (negative)
  demandIntercept: Decimal; // d (positive)
  fixedCost: Decimal; // F
  variableCost: Decimal; // v
  // Revenue R(p) = m*p^2 + d*p
  revenueA: Decimal;
  revenueB: Decimal;
  // Expense E(p) = (v*m)*p + (v*d + F)
  expenseSlope: Decimal;
  expenseIntercept: Decimal;
  // Profit P(p) = R(p) - E(p) = a*p^2 + b*p + c
  profitA: Decimal;
  profitB: Decimal;
  profitC: Decimal;
  discriminant: Decimal;
  lowerBreakeven: Decimal | null;
  upperBreakeven: Decimal | null;
  maxRevenuePrice: Decimal;
  maxRevenue: Decimal;
  optimalPrice: Decimal;
  optimalQuantity: Decimal;
  maxProfit: Decimal;
}

/**
 * Quadratic Profit Optimization Model (Cengage Ch. 9-5 to 9-8):
 * Given q(p) = m*p + d, E(q) = v*q + F, R(p) = p*q(p):
 * P(p) = R(p) - E(p) = m*p^2 + (d - v*m)*p - (v*d + F)
 */
export function buildQuadraticProfitModel(
  demandSlope: DecimalInput,
  demandIntercept: DecimalInput,
  fixedCost: DecimalInput,
  variableCost: DecimalInput
): QuadraticProfitModel {
  const m = D(demandSlope);
  const d = D(demandIntercept);
  const F = D(fixedCost);
  const v = D(variableCost);

  const revenueA = m;
  const revenueB = d;
  const expenseSlope = v.mul(m);
  const expenseIntercept = v.mul(d).add(F);

  const profitA = m;
  const profitB = d.sub(expenseSlope);
  const profitC = expenseIntercept.neg();

  const discriminant = profitB.pow(2).sub(D(4).mul(profitA).mul(profitC));
  let lowerBreakeven: Decimal | null = null;
  let upperBreakeven: Decimal | null = null;

  if (discriminant.gte(0)) {
    const sqrtDisc = discriminant.sqrt();
    const denom = D(2).mul(profitA);
    const root1 = profitB.neg().add(sqrtDisc).div(denom);
    const root2 = profitB.neg().sub(sqrtDisc).div(denom);
    lowerBreakeven = Decimal.min(root1, root2);
    upperBreakeven = Decimal.max(root1, root2);
  }

  const maxRevenuePrice = revenueB.neg().div(D(2).mul(revenueA));
  const maxRevenue = revenueA.mul(maxRevenuePrice.pow(2)).add(revenueB.mul(maxRevenuePrice));

  const optimalPrice = profitB.neg().div(D(2).mul(profitA));
  const optimalQuantity = m.mul(optimalPrice).add(d);
  const maxProfit = profitA.mul(optimalPrice.pow(2)).add(profitB.mul(optimalPrice)).add(profitC);

  return {
    demandSlope: m,
    demandIntercept: d,
    fixedCost: F,
    variableCost: v,
    revenueA,
    revenueB,
    expenseSlope,
    expenseIntercept,
    profitA,
    profitB,
    profitC,
    discriminant,
    lowerBreakeven,
    upperBreakeven,
    maxRevenuePrice,
    maxRevenue,
    optimalPrice,
    optimalQuantity,
    maxProfit,
  };
}

/** Evaluate revenue, expense, quantity, and profit at any given unit price p. */
export function evaluateProfitAtPrice(
  model: QuadraticProfitModel,
  price: DecimalInput
): { price: Decimal; quantity: Decimal; revenue: Decimal; expense: Decimal; profit: Decimal } {
  const p = D(price);
  const quantity = Decimal.max(D(0), model.demandSlope.mul(p).add(model.demandIntercept));
  const revenue = p.mul(quantity);
  const expense = model.variableCost.mul(quantity).add(model.fixedCost);
  return {
    price: p,
    quantity,
    revenue,
    expense,
    profit: revenue.sub(expense),
  };
}

export interface LpVertex {
  x: number;
  y: number;
  label?: string;
}

/** Evaluate an objective function Z = cx*x + cy*y across feasible-region vertices (Cengage Ch. 9-9). */
export function evaluateLinearProgrammingVertices(
  vertices: LpVertex[],
  profitX: DecimalInput,
  profitY: DecimalInput
): {
  evaluated: Array<LpVertex & { value: Decimal }>;
  optimalVertex: LpVertex & { value: Decimal };
} {
  const evaluated = vertices.map((v) => ({
    ...v,
    value: D(profitX).mul(v.x).add(D(profitY).mul(v.y)),
  }));
  let optimalVertex = evaluated[0];
  for (const item of evaluated) {
    if (item.value.gt(optimalVertex.value)) {
      optimalVertex = item;
    }
  }
  return { evaluated, optimalVertex };
}

export interface ThreeStatementSnapshot {
  revenue: Decimal;
  cogs: Decimal;
  grossProfit: Decimal;
  sga: Decimal;
  netIncome: Decimal;
  cashEnding: Decimal;
  totalAssets: Decimal;
  totalLiabilities: Decimal;
  ownerEquity: Decimal;
  cashProfitDivergence: Decimal;
}

/**
 * Simplified 3-Statement Business Accounting Snapshot:
 * - Income Statement: Revenue - COGS = Gross Profit; Gross Profit - SG&A = Net Income
 * - Cash Flow: Beginning Cash + Net Income - Principal Debt Service
 * - Balance Sheet: Assets = Liabilities + Equity
 */
export function calcThreeStatementSnapshot(
  revenue: DecimalInput,
  cogs: DecimalInput,
  sga: DecimalInput,
  debtServicePrincipal: DecimalInput,
  cashStart: DecimalInput,
  otherAssets: DecimalInput,
  totalLiabilities: DecimalInput
): ThreeStatementSnapshot {
  const rev = D(revenue);
  const costGoods = D(cogs);
  const grossProfit = rev.sub(costGoods);
  const opEx = D(sga);
  const netIncome = grossProfit.sub(opEx);
  const cashEnding = D(cashStart).add(netIncome).sub(debtServicePrincipal);
  const totalAssets = cashEnding.add(otherAssets);
  const liabilities = D(totalLiabilities);
  const ownerEquity = totalAssets.sub(liabilities);
  return {
    revenue: rev,
    cogs: costGoods,
    grossProfit,
    sga: opEx,
    netIncome,
    cashEnding,
    totalAssets,
    totalLiabilities: liabilities,
    ownerEquity,
    cashProfitDivergence: cashEnding.sub(D(cashStart)).sub(netIncome),
  };
}
