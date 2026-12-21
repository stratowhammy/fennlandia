import React, { useState } from 'react';
import { BookMarked, Layers, ListChecks, Search } from 'lucide-react';
import { ALL_TIERS } from '../curriculum';
import { MathFormula } from './MathText';
import { SINGLE_TAX_BRACKETS_2026, STANDARD_DEDUCTION_2026 } from '../math/constants2026';
import { formatCurrency } from '../math/decimalConfig';

export const FormulaPlaybook: React.FC = () => {
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<number | 'all'>('all');

  const q = query.trim().toLowerCase();
  const filteredTiers = ALL_TIERS.filter((t) => tierFilter === 'all' || t.id === tierFilter)
    .map((t) => ({
      ...t,
      modules: t.modules.filter(
        (m) =>
          !q ||
          m.title.toLowerCase().includes(q) ||
          m.formulaDisplay.toLowerCase().includes(q) ||
          m.algebraBridge.algebra1Anchor.toLowerCase().includes(q) ||
          m.algebraBridge.algebra2Leap.toLowerCase().includes(q) ||
          m.proceduralSteps.some((s) => s.title.toLowerCase().includes(q) || s.instruction.toLowerCase().includes(q))
      ),
    }))
    .filter((t) => t.modules.length > 0);

  return (
    <div className="max-w-[1366px] mx-auto px-4 py-3 space-y-3">
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-indigo-600" />
            Course Formula Playbook & Algebra 1 → Algebra 2 Reference Sheet
          </h2>
          <p className="text-xs text-slate-600">
            Use this procedural guide alongside your Paper Audit Log for every formula from Tier 1 through Tier 6.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search formula, concept..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs w-52 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
          >
            <option value="all">All 6 Tiers</option>
            {ALL_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}: {t.roleTitle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick 2026 Tax Bracket Reference Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h3 className="text-sm font-bold text-slate-900">
            2026 IRS Single-Filer Federal Tax Brackets (Standard Deduction: {formatCurrency(STANDARD_DEDUCTION_2026.single)})
          </h3>
          <span className="text-[11px] font-mono text-slate-500">Tax = Base Tax + Rate × (Taxable − Floor)</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[11px]">
          {SINGLE_TAX_BRACKETS_2026.map((b) => (
            <div key={b.rate} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <div className="font-black text-indigo-700 text-sm">{Math.round(b.rate * 100)}%</div>
              <div className="font-mono text-slate-700">
                {b.max === Infinity ? `Over $${b.min.toLocaleString()}` : `$${b.min.toLocaleString()}–$${b.max.toLocaleString()}`}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Base: {formatCurrency(b.baseTax)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {filteredTiers.map((tier) => (
          <div key={tier.id} className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold">{tier.name}</span>
              <span className="font-bold text-sm text-slate-800">{tier.roleTitle}</span>
              <span className="text-xs text-slate-500">({tier.cengageChapters})</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {tier.modules.map((mod) => (
                <div key={mod.id} className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs flex flex-col gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">
                        {mod.code}
                      </span>
                      <span className="text-[10px] text-slate-500">{mod.cengageRef}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">{mod.title}</h3>
                    <div className="mt-1.5 rounded-lg bg-slate-900 text-emerald-300 px-2.5 py-2 leading-snug overflow-x-auto">
                      <MathFormula value={mod.formulaDisplay} displayMode className="text-sm" />
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">{mod.variablesLegend}</p>
                  </div>

                  <div className="rounded-lg bg-indigo-50 border border-indigo-100 p-2 text-[11px] space-y-1">
                    <div className="font-bold text-indigo-900 flex items-center gap-1">
                      <Layers className="w-3 h-3" /> Algebra 1 → Algebra 2
                    </div>
                    <div className="text-slate-700">
                      <strong>Alg 1:</strong> {mod.algebraBridge.algebra1Anchor}
                    </div>
                    <div className="text-indigo-900">
                      <strong>Alg 2:</strong> {mod.algebraBridge.algebra2Leap}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                      <ListChecks className="w-3 h-3 text-emerald-600" /> Step-by-Step Procedure
                    </div>
                    <ol className="space-y-1 text-[11px] text-slate-600">
                      {mod.proceduralSteps.map((s) => (
                        <li key={s.stepNumber} className="flex gap-1.5">
                          <span className="font-bold text-emerald-700 shrink-0">{s.stepNumber}.</span>
                          <span>
                            <strong className="text-slate-800">{s.title}:</strong> {s.instruction}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
