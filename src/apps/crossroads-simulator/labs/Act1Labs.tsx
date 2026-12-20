import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Compass, Landmark, Wallet } from 'lucide-react';
import {
  D,
  calculateFederalTax2026Single,
  calculateFica2026,
  fmtUsd,
  parseMonetaryInput,
  round2,
  simulateOverdraftCascade,
  type PostHsPathId,
} from '../engine';
import type { LabComponentProps } from './types';

// ---------------------------------------------------------------------------
// Chapter 1: First Paycheck, First Choices
// ---------------------------------------------------------------------------
export const Chapter1Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance, isCompleted }) => {
  const [salaryInput, setSalaryInput] = useState('$32,000');
  const [choice, setChoice] = useState<'save' | 'buy-now' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const annual = parseMonetaryInput(salaryInput) ?? D('32000');
  const tax = useMemo(() => calculateFederalTax2026Single(annual), [annual]);
  const fica = useMemo(() => calculateFica2026(annual), [annual]);
  const netAnnual = round2(DecimalMax(annual.minus(tax.federalTax).minus(fica.totalFica)));
  const netBiweekly = round2(netAnnual.dividedBy(26));
  const grossBiweekly = round2(annual.dividedBy(26));

  function DecimalMax(v: ReturnType<typeof D>) {
    return v.isNegative() ? D(0) : v;
  }

  const handleSubmit = () => {
    if (!choice) return;
    setSubmitted(true);
    const isOptimal = choice === 'save';
    onComplete({
      chapterId: chapter.id,
      ageAfter: 18,
      stepTitle: 'Paycheck & Impulse Check',
      choiceLabel: isOptimal
        ? 'Routed $200 to savings and paused 48 hours'
        : 'Bought the $220 sneaker drop right away',
      skillId: 'taxes-paychecks',
      secondarySkillId: 'behavioral-consumer',
      isOptimal,
      mistakeTag: isOptimal ? undefined : 'impulse-spend',
      cashCheckingDelta: isOptimal ? netBiweekly.minus(200).toFixed(2) : netBiweekly.minus(220).toFixed(2),
      cashSavingsDelta: isOptimal ? '200.00' : '0.00',
      debriefNote: isOptimal
        ? `Great move! You kept ${fmtUsd(netBiweekly.minus(200))} in checking and built a $200 starter cushion right away.`
        : `You grabbed the sneakers for $220, leaving ${fmtUsd(netBiweekly.minus(220))} for bills and $0 added to savings.`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <Wallet className="w-4 h-4 text-emerald-600" />
            Interactive Biweekly Pay Stub
          </div>
          <label className="text-xs text-slate-600 flex items-center gap-2">
            Annual Salary:
            <input
              type="text"
              value={salaryInput}
              onChange={(e) => setSalaryInput(e.target.value)}
              className="w-28 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-mono text-xs text-slate-900"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-2.5">
            <div className="text-slate-500">Gross / Year</div>
            <div className="font-mono font-bold text-slate-900 mt-0.5">{fmtUsd(annual)}</div>
            <div className="text-[10px] text-slate-400">{fmtUsd(grossBiweekly)} / paycheck</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-2.5">
            <div className="text-slate-500">Federal Tax</div>
            <div className="font-mono font-bold text-rose-700 mt-0.5">-{fmtUsd(tax.federalTax)}</div>
            <div className="text-[10px] text-slate-400">Taxable: {fmtUsd(tax.taxableIncome)}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-2.5">
            <div className="text-slate-500">SS + Medicare</div>
            <div className="font-mono font-bold text-amber-700 mt-0.5">-{fmtUsd(fica.totalFica)}</div>
            <div className="text-[10px] text-slate-400">6.2% + 1.45%</div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
            <div className="text-emerald-800 font-semibold">Take-Home Pay</div>
            <div className="font-mono font-bold text-emerald-900 mt-0.5">{fmtUsd(netAnnual)}</div>
            <div className="text-[10px] text-emerald-700 font-semibold">{fmtUsd(netBiweekly)} / paycheck</div>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="text-sm font-bold text-slate-900">
          Your phone buzzes: “LIMITED DROP — Only 3 pairs left! $220.” What do you do?
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setChoice('save')}
            className={`text-left p-3.5 rounded-xl border-2 transition cursor-pointer ${
              choice === 'save'
                ? 'border-emerald-600 bg-emerald-50'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="font-bold text-sm text-slate-900">Pause 48 Hours & Save $200</div>
            <p className="text-xs text-slate-600 mt-1">
              Move $200 into savings automatically first. Revisit the sneakers after the countdown hype fades.
            </p>
          </button>
          <button
            type="button"
            onClick={() => setChoice('buy-now')}
            className={`text-left p-3.5 rounded-xl border-2 transition cursor-pointer ${
              choice === 'buy-now'
                ? 'border-amber-500 bg-amber-50'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="font-bold text-sm text-slate-900">Buy Now Before They Sell Out</div>
            <p className="text-xs text-slate-600 mt-1">
              Spend $220 immediately from your first paycheck and wait until next paycheck to start saving.
            </p>
          </button>
        </div>
      </div>

      {!submitted ? (
        <button
          type="button"
          disabled={!choice}
          onClick={handleSubmit}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          Lock In Chapter 1 Decision
          <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-emerald-950">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Chapter 1 Recorded!</div>
              <p className="text-xs text-emerald-900 mt-0.5">{chapter.debriefTakeaway}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAdvance}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-600 cursor-pointer"
          >
            Next Chapter <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {isCompleted && !submitted && (
        <button
          type="button"
          onClick={onAdvance}
          className="text-xs font-bold text-emerald-700 underline cursor-pointer"
        >
          Already completed — jump to Chapter 2 →
        </button>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Chapter 2: The Crossroads Path (4 Post-High School Paths)
// ---------------------------------------------------------------------------
const PATH_OPTIONS: ReadonlyArray<{
  id: PostHsPathId;
  title: string;
  debt: string;
  startSalary: string;
  tenYrNet: string;
  studentLoan: string;
  summary: string;
  optimal: boolean;
}> = [
  {
    id: 'community-to-state',
    title: 'Community College → State U',
    debt: '$11,500',
    startSalary: '$56,000',
    tenYrNet: '$348,000',
    studentLoan: '11500.00',
    summary: '2 low-cost years + 2 university years. Strong bachelor’s earnings with modest loans.',
    optimal: true,
  },
  {
    id: 'four-year-public',
    title: '4-Year Public University',
    debt: '$29,000',
    startSalary: '$58,000',
    tenYrNet: '$331,000',
    studentLoan: '29000.00',
    summary: 'Full 4-year campus experience right away, higher tuition debt at graduation.',
    optimal: true,
  },
  {
    id: 'trade-apprenticeship',
    title: 'Paid Trade Apprenticeship',
    debt: '$2,000',
    startSalary: '$54,000',
    tenYrNet: '$412,000',
    studentLoan: '2000.00',
    summary: 'Earn while training from Day 1. Almost zero debt and strong skilled-trade pay.',
    optimal: true,
  },
  {
    id: 'direct-workforce',
    title: 'Direct Full-Time Workforce',
    debt: '$0',
    startSalary: '$32,000',
    tenYrNet: '$318,000',
    studentLoan: '0.00',
    summary: 'Immediate paycheck with no loans, slower salary growth without a credential.',
    optimal: false,
  },
];

export const Chapter2Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance }) => {
  const [selected, setSelected] = useState<PostHsPathId | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    const chosen = PATH_OPTIONS.find((p) => p.id === selected);
    if (!chosen) return;
    setSubmitted(true);
    onComplete({
      chapterId: chapter.id,
      ageAfter: 18,
      stepTitle: 'Post-High School Path',
      choiceLabel: `Chose ${chosen.title} (${chosen.debt} debt)`,
      skillId: 'college-career-roi',
      isOptimal: chosen.optimal,
      mistakeTag: chosen.optimal ? undefined : 'skipped-skill-credential',
      studentLoanBalanceSet: chosen.studentLoan,
      postHsPath: chosen.id,
      debriefNote: `10-year projected net earnings: ${chosen.tenYrNet}. Your starting loan balance is now ${chosen.debt}.`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <Compass className="w-4 h-4 text-emerald-600" />
        Compare 10-Year Total Earnings Minus Loans
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {PATH_OPTIONS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelected(p.id)}
            className={`text-left p-4 rounded-xl border-2 transition cursor-pointer ${
              selected === p.id ? 'border-emerald-600 bg-emerald-50/70' : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="font-bold text-sm text-slate-900">{p.title}</div>
            <p className="text-xs text-slate-600 mt-1">{p.summary}</p>
            <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-100 text-[11px]">
              <div>
                <div className="text-slate-400">Est. Debt</div>
                <div className="font-mono font-bold text-slate-900">{p.debt}</div>
              </div>
              <div>
                <div className="text-slate-400">Start Pay</div>
                <div className="font-mono font-bold text-slate-900">{p.startSalary}</div>
              </div>
              <div>
                <div className="text-slate-400">10-Yr Net</div>
                <div className="font-mono font-bold text-emerald-700">{p.tenYrNet}</div>
              </div>
            </div>
          </button>
        ))}
      </div>

      {!submitted ? (
        <button
          type="button"
          disabled={!selected}
          onClick={handleSubmit}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          Commit to This Path <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-emerald-950 font-medium">{chapter.debriefTakeaway}</p>
          <button
            type="button"
            onClick={onAdvance}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-600 cursor-pointer"
          >
            Next Chapter <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Chapter 3: Keeping Cash Afloat (Overdraft Cascade Lab)
// ---------------------------------------------------------------------------
const OVERDRAFT_TXS = [
  { label: 'Groceries', amount: 25 },
  { label: 'Streaming', amount: 18 },
  { label: 'Coffee', amount: 12 },
  { label: 'Textbook', amount: 115 },
];

export const Chapter3Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance }) => {
  const [order, setOrder] = useState<'chronological' | 'high-to-low'>('high-to-low');
  const [choice, setChoice] = useState<'opt-out' | 'stay-in' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const sim = useMemo(() => simulateOverdraftCascade(120, OVERDRAFT_TXS, 35, order), [order]);

  const handleSubmit = () => {
    if (!choice) return;
    setSubmitted(true);
    const isOptimal = choice === 'opt-out';
    onComplete({
      chapterId: chapter.id,
      ageAfter: 19,
      stepTitle: 'Overdraft Protection Setting',
      choiceLabel: isOptimal
        ? 'Opted out of debit overdraft & turned on low-balance alerts'
        : 'Left bank overdraft coverage turned on',
      skillId: 'cashflow-banking',
      isOptimal,
      mistakeTag: isOptimal ? undefined : 'overdraft-fee-cascade',
      cashCheckingDelta: isOptimal ? '0.00' : '-105.00',
      bonusRuleKey: isOptimal ? 'crossroads_overdraft_avoided' : undefined,
      bonusReason: 'Avoided the overdraft fee cascade in Chapter 3',
      debriefNote: isOptimal
        ? 'Smart! You saved $105 in cascading overdraft fees.'
        : 'With overdraft left on under high-to-low posting, 3 separate $35 fees drained $105.',
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <Landmark className="w-4 h-4 text-blue-600" />
            Starting Balance: <span className="font-mono">$120.00</span> • Fee: <span className="font-mono">$35.00</span>
          </div>
          <div className="inline-flex rounded-lg border border-slate-300 bg-white overflow-hidden text-xs font-bold">
            <button
              type="button"
              onClick={() => setOrder('chronological')}
              className={`px-3 py-1.5 cursor-pointer ${order === 'chronological' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
            >
              In Order
            </button>
            <button
              type="button"
              onClick={() => setOrder('high-to-low')}
              className={`px-3 py-1.5 cursor-pointer ${order === 'high-to-low' ? 'bg-rose-600 text-white' : 'text-slate-600'}`}
            >
              High-to-Low
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-1.5 pr-2">#</th>
                <th className="py-1.5 pr-2">Purchase</th>
                <th className="py-1.5 pr-2 text-right">Amount</th>
                <th className="py-1.5 pr-2 text-right">After Debit</th>
                <th className="py-1.5 pr-2 text-right">Fee</th>
                <th className="py-1.5 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {sim.ledgerRows.map((row) => (
                <tr key={row.index} className="border-b border-slate-100">
                  <td className="py-1.5 pr-2 text-slate-400">{row.index}</td>
                  <td className="py-1.5 pr-2 font-sans text-slate-800">{row.label}</td>
                  <td className="py-1.5 pr-2 text-right">-{fmtUsd(row.debit)}</td>
                  <td className={`py-1.5 pr-2 text-right ${row.balanceAfterDebit.isNegative() ? 'text-rose-700 font-bold' : ''}`}>
                    {fmtUsd(row.balanceAfterDebit)}
                  </td>
                  <td className={`py-1.5 pr-2 text-right ${row.feeCharged.gt(0) ? 'text-rose-700 font-bold' : 'text-slate-400'}`}>
                    {row.feeCharged.gt(0) ? `-${fmtUsd(row.feeCharged)}` : '$0.00'}
                  </td>
                  <td className={`py-1.5 text-right font-bold ${row.endingBalance.isNegative() ? 'text-rose-700' : 'text-slate-900'}`}>
                    {fmtUsd(row.endingBalance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
            <AlertTriangle className={`w-4 h-4 ${sim.feeCount > 1 ? 'text-rose-600' : 'text-amber-500'}`} />
            {sim.feeCount} fee{sim.feeCount === 1 ? '' : 's'} triggered ({fmtUsd(sim.totalFees)} total)
          </span>
          <span className="font-mono font-bold text-rose-800">Ending Balance: {fmtUsd(sim.endingBalance)}</span>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setChoice('opt-out')}
          className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${
            choice === 'opt-out' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="font-bold text-sm text-slate-900">Opt Out & Set $50 Alert</div>
          <p className="text-xs text-slate-600 mt-1">Decline charges you can’t cover for $0 instead of risking $35 fees.</p>
        </button>
        <button
          type="button"
          onClick={() => setChoice('stay-in')}
          className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${
            choice === 'stay-in' ? 'border-rose-500 bg-rose-50' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="font-bold text-sm text-slate-900">Keep Overdraft Enabled</div>
          <p className="text-xs text-slate-600 mt-1">Let charges go through even when the account dips below $0.</p>
        </button>
      </div>

      {!submitted ? (
        <button
          type="button"
          disabled={!choice}
          onClick={handleSubmit}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          Save Account Setting <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-emerald-950 font-medium">{chapter.debriefTakeaway}</p>
          <button
            type="button"
            onClick={onAdvance}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-600 cursor-pointer"
          >
            Enter Act II <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
