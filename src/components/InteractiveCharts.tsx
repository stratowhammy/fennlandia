import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../math/decimalConfig';
import { calcFederalTaxFromTaxable2026Single } from '../math/tier2';
import {
  calcExponentialDepreciation,
  calcLinearDepreciation,
  calcMonthlyAmortization,
} from '../math/tier3';
import { buildQuadraticProfitModel, evaluateProfitAtPrice } from '../math/tier6';

type LabChart = 'tax' | 'amort' | 'profit';

export const InteractiveCharts: React.FC = () => {
  const [chartTab, setChartTab] = useState<LabChart>('tax');

  // Tier 2 Tax Slider (Taxable Income)
  const [taxableIncome, setTaxableIncome] = useState(256225);

  // Tier 3 Loan / Depreciation Sliders
  const [loanPrincipal, setLoanPrincipal] = useState(320000);
  const [loanApr, setLoanApr] = useState(6.75);

  // Tier 6 Quadratic Profit Slider (PDF Benchmark: q = -25p + 1200, F = 4500, v = 12)
  const [unitPrice, setUnitPrice] = useState(30);

  const taxData = useMemo(() => {
    const pts: Array<{
      income: number;
      tax: number;
      marginalPct: number;
      effectivePct: number;
    }> = [];
    for (let x = 0; x <= 260000; x += 4000) {
      const r = calcFederalTaxFromTaxable2026Single(x);
      pts.push({
        income: x,
        tax: Number(r.taxOwed.toFixed(0)),
        marginalPct: Number(r.marginalRate.mul(100).toFixed(1)),
        effectivePct: Number(r.effectiveRate.mul(100).toFixed(2)),
      });
    }
    return pts;
  }, []);

  const currentTax = useMemo(
    () => calcFederalTaxFromTaxable2026Single(taxableIncome),
    [taxableIncome]
  );

  const amortAndDepData = useMemo(() => {
    const payment = calcMonthlyAmortization(loanPrincipal, loanApr / 100, 30);
    const i = loanApr / 100 / 12;
    let bal = loanPrincipal;
    const rows: Array<{
      year: number;
      interestPaidYr: number;
      principalPaidYr: number;
      linearCar: number;
      expCar: number;
    }> = [];

    for (let yr = 1; yr <= 10; yr++) {
      let intYr = 0;
      let prinYr = 0;
      for (let m = 1; m <= 12; m++) {
        const interest = bal * i;
        const pmt = payment.toNumber();
        const principal = pmt - interest;
        intYr += interest;
        prinYr += principal;
        bal = Math.max(0, bal - principal);
      }
      rows.push({
        year: yr,
        interestPaidYr: Math.round(intYr),
        principalPaidYr: Math.round(prinYr),
        linearCar: Math.round(calcLinearDepreciation(30000, 5000, 10, yr).valueAtYear.toNumber()),
        expCar: Math.round(calcExponentialDepreciation(30000, 0.16, yr).toNumber()),
      });
    }
    return { rows, payment };
  }, [loanPrincipal, loanApr]);

  const profitModel = useMemo(
    () => buildQuadraticProfitModel(-25, 1200, 4500, 12),
    []
  );

  const profitData = useMemo(() => {
    const pts: Array<{ p: number; revenue: number; expense: number; profit: number }> = [];
    for (let p = 10; p <= 48; p += 1) {
      const e = evaluateProfitAtPrice(profitModel, p);
      pts.push({
        p,
        revenue: Math.round(e.revenue.toNumber()),
        expense: Math.round(e.expense.toNumber()),
        profit: Math.round(e.profit.toNumber()),
      });
    }
    return pts;
  }, [profitModel]);

  const activeProfit = useMemo(
    () => evaluateProfitAtPrice(profitModel, unitPrice),
    [profitModel, unitPrice]
  );

  return (
    <div className="max-w-[1366px] mx-auto px-4 py-3 space-y-3">
      {/* Lab selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900">Interactive Algebraic Lab</h2>
          <p className="text-xs text-slate-600">
            Explore piecewise tax cusps, amortization vs. depreciation curves, and quadratic profit maximization live.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {[
            { id: 'tax' as const, label: 'Tier 2: 2026 Piecewise Tax' },
            { id: 'amort' as const, label: 'Tier 3: Amortization & Decay' },
            { id: 'profit' as const, label: 'Tier 6: Quadratic Profit' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setChartTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                chartTab === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TIER 2: 2026 PIECEWISE FEDERAL TAX */}
      {chartTab === 'tax' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
              <div className="text-[10px] uppercase font-bold text-slate-500">Taxable Income (x)</div>
              <div className="text-base font-black tabular-nums text-slate-900">{formatCurrency(taxableIncome)}</div>
            </div>
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-2.5 md:col-span-2">
              <div className="text-[10px] uppercase font-bold text-indigo-600">Active Piecewise Equation</div>
              <div className="text-xs font-mono font-bold text-indigo-900 mt-1">
                f(x) = {formatCurrency(currentTax.activeBracket.baseTax)} + {currentTax.activeBracket.rate}(x − {currentTax.activeBracket.min.toLocaleString()})
              </div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
              <div className="text-[10px] uppercase font-bold text-emerald-700">Total Tax Owed</div>
              <div className="text-base font-black tabular-nums text-emerald-800">{formatCurrency(currentTax.taxOwed)}</div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5">
              <div className="text-[10px] uppercase font-bold text-amber-700">Marginal vs Effective</div>
              <div className="text-sm font-black tabular-nums text-amber-900">
                {currentTax.marginalRate.mul(100).toFixed(0)}% / {currentTax.effectiveRate.mul(100).toFixed(2)}%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-slate-700">Slide Taxable Income ($0–$260k):</label>
            <input
              type="range"
              min={0}
              max={260000}
              step={1000}
              value={taxableIncome}
              onChange={(e) => setTaxableIncome(Number(e.target.value))}
              className="flex-1 min-w-[200px] accent-indigo-600"
            />
            <div className="flex gap-1">
              {[12400, 50400, 105700, 201775, 256225].map((cusp) => (
                <button
                  key={cusp}
                  type="button"
                  onClick={() => setTaxableIncome(cusp)}
                  className="px-2 py-0.5 text-[10px] font-mono bg-slate-100 hover:bg-indigo-100 rounded border border-slate-200 cursor-pointer"
                >
                  ${(cusp / 1000).toFixed(1)}k
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-[270px]">
              <div className="text-xs font-bold text-slate-700 mb-1">Panel 1: Cumulative Tax Liability (Continuous Piecewise)</div>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={taxData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="income" tickFormatter={(v) => `$${Math.round(v / 1000)}k`} fontSize={11} />
                  <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} fontSize={11} />
                  <Tooltip formatter={(val: number) => formatCurrency(val)} labelFormatter={(l) => `Taxable: ${formatCurrency(l)}`} />
                  <ReferenceLine x={taxableIncome} stroke="#4f46e5" strokeDasharray="4 4" />
                  <Area type="monotone" dataKey="tax" stroke="#2563eb" fill="#bfdbfe" strokeWidth={2} name="Tax Owed" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="h-[270px]">
              <div className="text-xs font-bold text-slate-700 mb-1">Panel 2: Marginal Step Function vs. Effective Tax Rate</div>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={taxData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="income" tickFormatter={(v) => `$${Math.round(v / 1000)}k`} fontSize={11} />
                  <YAxis tickFormatter={(v) => `${v}%`} domain={[0, 36]} fontSize={11} />
                  <Tooltip formatter={(val: number) => `${val}%`} labelFormatter={(l) => `Taxable: ${formatCurrency(l)}`} />
                  <ReferenceLine x={taxableIncome} stroke="#4f46e5" strokeDasharray="4 4" />
                  <Line type="stepAfter" dataKey="marginalPct" stroke="#ea580c" strokeWidth={2} dot={false} name="Marginal Rate" />
                  <Line type="monotone" dataKey="effectivePct" stroke="#2563eb" strokeWidth={2} dot={false} name="Effective Rate" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TIER 3: AMORTIZATION & DEPRECIATION */}
      {chartTab === 'amort' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="text-xs">
              <label className="font-semibold text-slate-700 mr-2">Principal: {formatCurrency(loanPrincipal)}</label>
              <input
                type="range"
                min={150000}
                max={500000}
                step={10000}
                value={loanPrincipal}
                onChange={(e) => setLoanPrincipal(Number(e.target.value))}
                className="accent-indigo-600 align-middle"
              />
            </div>
            <div className="text-xs">
              <label className="font-semibold text-slate-700 mr-2">APR: {loanApr.toFixed(2)}%</label>
              <input
                type="range"
                min={3.5}
                max={9.5}
                step={0.25}
                value={loanApr}
                onChange={(e) => setLoanApr(Number(e.target.value))}
                className="accent-indigo-600 align-middle"
              />
            </div>
            <div className="ml-auto bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-1.5 text-xs">
              <span className="text-indigo-700 font-semibold">Exact 30-yr Payment: </span>
              <span className="font-black text-indigo-900 tabular-nums">{formatCurrency(amortAndDepData.payment)}/mo</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-[280px]">
              <div className="text-xs font-bold text-slate-700 mb-1">First 10 Years: Annual Interest vs. Principal Paid</div>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={amortAndDepData.rows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="year" tickFormatter={(v) => `Yr ${v}`} fontSize={11} />
                  <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} fontSize={11} />
                  <Tooltip formatter={(val: number) => formatCurrency(val)} />
                  <Bar dataKey="interestPaidYr" stackId="a" fill="#f97316" name="Interest Paid" />
                  <Bar dataKey="principalPaidYr" stackId="a" fill="#10b981" name="Principal Paid" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="h-[280px]">
              <div className="text-xs font-bold text-slate-700 mb-1">Auto Value ($30k): Straight-Line vs. Exponential (16%/yr)</div>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={amortAndDepData.rows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="year" tickFormatter={(v) => `Yr ${v}`} fontSize={11} />
                  <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} fontSize={11} />
                  <Tooltip formatter={(val: number) => formatCurrency(val)} />
                  <Line type="monotone" dataKey="linearCar" stroke="#64748b" strokeWidth={2} name="Linear Depreciation" />
                  <Line type="monotone" dataKey="expCar" stroke="#ef4444" strokeWidth={2} name="Exponential Decay" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TIER 6: QUADRATIC PROFIT OPTIMIZATION */}
      {chartTab === 'profit' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
              <div className="text-[10px] uppercase font-bold text-slate-500">Unit Price p</div>
              <div className="text-base font-black tabular-nums">{formatCurrency(unitPrice)}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
              <div className="text-[10px] uppercase font-bold text-slate-500">Units q(p)</div>
              <div className="text-base font-black tabular-nums">{activeProfit.quantity.toFixed(0)}</div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-2">
              <div className="text-[10px] uppercase font-bold text-blue-700">Revenue R(p)</div>
              <div className="text-base font-black tabular-nums text-blue-800">{formatCurrency(activeProfit.revenue)}</div>
            </div>
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-2">
              <div className="text-[10px] uppercase font-bold text-orange-700">Expense E(p)</div>
              <div className="text-base font-black tabular-nums text-orange-800">{formatCurrency(activeProfit.expense)}</div>
            </div>
            <div className={`border rounded-lg p-2 ${activeProfit.profit.gte(0) ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
              <div className={`text-[10px] uppercase font-bold ${activeProfit.profit.gte(0) ? 'text-emerald-700' : 'text-rose-700'}`}>Net Profit P(p)</div>
              <div className={`text-base font-black tabular-nums ${activeProfit.profit.gte(0) ? 'text-emerald-800' : 'text-rose-800'}`}>{formatCurrency(activeProfit.profit)}</div>
            </div>
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-2">
              <div className="text-[10px] uppercase font-bold text-indigo-700">Status</div>
              <div className="text-xs font-black text-indigo-900 mt-1">
                {unitPrice === 30 ? 'OPTIMAL!' : unitPrice === 24 ? 'MAX REV ≠ PROFIT' : activeProfit.profit.eq(0) ? 'BREAKEVEN' : activeProfit.profit.gt(0) ? 'Profitable' : 'Operating Loss'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-slate-700">Test Unit Price ($10–$48):</label>
            <input
              type="range"
              min={10}
              max={48}
              step={1}
              value={unitPrice}
              onChange={(e) => setUnitPrice(Number(e.target.value))}
              className="flex-1 min-w-[200px] accent-indigo-600"
            />
            <div className="flex gap-1.5">
              {[
                { p: 18, label: 'Lower BE ($18)' },
                { p: 24, label: 'Max Rev ($24)' },
                { p: 30, label: 'Optimal ($30)' },
                { p: 42, label: 'Upper BE ($42)' },
              ].map((b) => (
                <button
                  key={b.p}
                  type="button"
                  onClick={() => setUnitPrice(b.p)}
                  className={`px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                    unitPrice === b.p
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-[270px]">
              <div className="text-xs font-bold text-slate-700 mb-1">Panel 1: Revenue R(p) = −25p² + 1200p vs. Expense E(p) = −300p + 18,900</div>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={profitData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="p" tickFormatter={(v) => `$${v}`} fontSize={11} />
                  <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} fontSize={11} />
                  <Tooltip formatter={(val: number) => formatCurrency(val)} labelFormatter={(l) => `Price: $${l}`} />
                  <ReferenceLine x={unitPrice} stroke="#4f46e5" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2.5} dot={false} name="Revenue R(p)" />
                  <Line type="monotone" dataKey="expense" stroke="#f97316" strokeWidth={2.5} dot={false} name="Expense E(p)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="h-[270px]">
              <div className="text-xs font-bold text-slate-700 mb-1">Panel 2: Net Profit P(p) = −25p² + 1500p − 18,900 (Roots: $18, $42 | Vertex: $30)</div>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={profitData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="p" tickFormatter={(v) => `$${v}`} fontSize={11} />
                  <YAxis tickFormatter={(v) => `$${Math.round(v / 1000)}k`} fontSize={11} />
                  <Tooltip formatter={(val: number) => formatCurrency(val)} labelFormatter={(l) => `Price: $${l}`} />
                  <ReferenceLine y={0} stroke="#0f172a" strokeWidth={1.5} />
                  <ReferenceLine x={unitPrice} stroke="#4f46e5" strokeDasharray="4 4" />
                  <Area type="monotone" dataKey="profit" stroke="#059669" fill="#a7f3d0" strokeWidth={2.5} name="Net Profit P(p)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
