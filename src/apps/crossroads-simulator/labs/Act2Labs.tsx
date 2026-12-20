import React, { useMemo, useState } from 'react';
import { ArrowRight, Car, CreditCard, GraduationCap, ShieldAlert } from 'lucide-react';
import {
  calculateAmortizedLoan,
  calculateStudentLoanComparison,
  fmtUsd,
  simulateCreditCardPayoff,
} from '../engine';
import type { LabComponentProps } from './types';

// ---------------------------------------------------------------------------
// Chapter 4: The Fine Print of Aid & Loans
// ---------------------------------------------------------------------------
export const Chapter4Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance }) => {
  const [choice, setChoice] = useState<'sub-first' | 'unsub-ignore' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const comp = useMemo(() => calculateStudentLoanComparison(5500, '6.52', 54, 120), []);

  const handleSubmit = () => {
    if (!choice) return;
    setSubmitted(true);
    const isOptimal = choice === 'sub-first';
    onComplete({
      chapterId: chapter.id,
      ageAfter: 20,
      stepTitle: 'Financial Aid & Loan Strategy',
      choiceLabel: isOptimal
        ? 'Accepted grants + Subsidized loan first (skipped Unsubsidized)'
        : 'Borrowed Unsubsidized loan and deferred all interest',
      skillId: 'college-career-roi',
      secondarySkillId: 'borrowing-debt',
      isOptimal,
      mistakeTag: isOptimal ? undefined : 'loan-capitalization-cost',
      debriefNote: `Capitalizing ${fmtUsd(comp.accruedInterest)} of in-school interest raises the lifetime cost by ${fmtUsd(comp.extraLifetimeCost)}.`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
          <GraduationCap className="w-4 h-4 text-blue-600" />
          $5,500 Student Loan @ 6.52% APR (54 mo School + Grace → 120 mo Repay)
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div className="bg-white border border-emerald-200 rounded-xl p-3 space-y-1">
            <div className="font-bold text-emerald-800">Direct Subsidized (No In-School Interest)</div>
            <div>Balance at repayment: <span className="font-mono font-bold">$5,500.00</span></div>
            <div>Monthly payment: <span className="font-mono font-bold">{fmtUsd(comp.subsidized.monthlyPayment)}</span></div>
            <div>Total interest: <span className="font-mono font-bold">{fmtUsd(comp.subsidized.totalInterest)}</span></div>
            <div>Total repaid: <span className="font-mono font-bold text-emerald-700">{fmtUsd(comp.subsidized.totalPaid)}</span></div>
          </div>
          <div className="bg-white border border-rose-200 rounded-xl p-3 space-y-1">
            <div className="font-bold text-rose-800">Direct Unsubsidized (Interest Capitalizes)</div>
            <div>In-school interest added: <span className="font-mono font-bold text-rose-700">+{fmtUsd(comp.accruedInterest)}</span></div>
            <div>Capitalized balance: <span className="font-mono font-bold">{fmtUsd(comp.capitalizedPrincipal)}</span></div>
            <div>Monthly payment: <span className="font-mono font-bold">{fmtUsd(comp.unsubsidized.monthlyPayment)}</span></div>
            <div>Total repaid: <span className="font-mono font-bold text-rose-700">{fmtUsd(comp.unsubsidized.totalPaid)}</span></div>
          </div>
        </div>
        <div className="text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
          Extra lifetime cost from Unsubsidized capitalization: {fmtUsd(comp.extraLifetimeCost)}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setChoice('sub-first')}
          className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${choice === 'sub-first' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}
        >
          <div className="font-bold text-sm text-slate-900">Grants → Subsidized First</div>
          <p className="text-xs text-slate-600 mt-1">Take all free grants first, then Subsidized before touching Unsubsidized loans.</p>
        </button>
        <button
          type="button"
          onClick={() => setChoice('unsub-ignore')}
          className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${choice === 'unsub-ignore' ? 'border-rose-500 bg-rose-50' : 'border-slate-200 bg-white'}`}
        >
          <div className="font-bold text-sm text-slate-900">Accept Full Unsubsidized Package</div>
          <p className="text-xs text-slate-600 mt-1">Borrow extra now and ignore interest until graduation.</p>
        </button>
      </div>

      {!submitted ? (
        <button type="button" disabled={!choice} onClick={handleSubmit} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold disabled:opacity-40 cursor-pointer">
          Confirm Aid Decision <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-emerald-950 font-medium">{chapter.debriefTakeaway}</p>
          <button type="button" onClick={onAdvance} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer">
            Next Chapter <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Chapter 5: Plastic, Anchors & Dark Patterns
// ---------------------------------------------------------------------------
export const Chapter5Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance }) => {
  const [strategy, setStrategy] = useState<'minimum' | 'fixed120' | 'fixed30'>('minimum');
  const [darkCaught, setDarkCaught] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const minRes = useMemo(() => simulateCreditCardPayoff(2400, '22.36', { type: 'minimum', minFloor: 35, minPct: '0.02' }), []);
  const fix120 = useMemo(() => simulateCreditCardPayoff(2400, '22.36', { type: 'fixed', monthlyPayment: 120 }), []);
  const fix30 = useMemo(() => simulateCreditCardPayoff(2400, '22.36', { type: 'fixed', monthlyPayment: 30 }), []);
  const active = strategy === 'minimum' ? minRes : strategy === 'fixed120' ? fix120 : fix30;

  const darkPatterns = [
    { id: 'timer', label: 'Fake 02:14 countdown timer claiming "Price doubles soon!"' },
    { id: 'addon', label: 'Pre-checked $19.99 "VIP Protection" box hidden in cart' },
  ];

  const toggleDark = (id: string) => {
    setDarkCaught((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = () => {
    setSubmitted(true);
    const isOptimal = strategy === 'fixed120' && darkCaught.length === 2;
    onComplete({
      chapterId: chapter.id,
      ageAfter: 21,
      stepTitle: 'Credit Card Strategy & Dark Patterns',
      choiceLabel: strategy === 'fixed120' ? 'Chose $120/mo fixed payoff & flagged dark patterns' : `Chose ${strategy} payment`,
      skillId: 'borrowing-debt',
      secondarySkillId: 'behavioral-consumer',
      isOptimal,
      mistakeTag: isOptimal ? undefined : 'minimum-payment-anchor',
      creditCardBalanceSet: strategy === 'fixed120' ? '0.00' : '2400.00',
      creditScoreDelta: isOptimal ? 25 : -10,
      bonusRuleKey: isOptimal ? 'crossroads_credit_anchor_broken' : undefined,
      bonusReason: 'Broke the minimum-payment anchor in Chapter 5',
      debriefNote: `Paying $120/mo instead of the minimum saves ${fmtUsd(minRes.totalInterest.minus(fix120.totalInterest))} in interest.`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <CreditCard className="w-4 h-4 text-rose-600" />
            $2,400 Balance @ 22.36% APR
          </div>
          <div className="flex gap-1.5 text-xs font-bold">
            <button type="button" onClick={() => setStrategy('minimum')} className={`px-3 py-1.5 rounded-lg border cursor-pointer ${strategy === 'minimum' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white border-slate-300 text-slate-700'}`}>Minimum</button>
            <button type="button" onClick={() => setStrategy('fixed120')} className={`px-3 py-1.5 rounded-lg border cursor-pointer ${strategy === 'fixed120' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-slate-300 text-slate-700'}`}>Fixed $120/mo</button>
            <button type="button" onClick={() => setStrategy('fixed30')} className={`px-3 py-1.5 rounded-lg border cursor-pointer ${strategy === 'fixed30' ? 'bg-rose-600 text-white border-rose-600' : 'bg-white border-slate-300 text-slate-700'}`}>Fixed $30/mo</button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <div className="text-slate-500">Time to Pay Off</div>
            <div className="font-mono font-bold text-lg text-slate-900">
              {active.negativeAmortization ? 'Never!' : `${active.months} mo`}
            </div>
            <div className="text-[10px] text-slate-400">
              {active.negativeAmortization ? 'Balance grows monthly' : `${(active.months / 12).toFixed(1)} years`}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <div className="text-slate-500">Total Interest</div>
            <div className="font-mono font-bold text-lg text-rose-700">
              {active.negativeAmortization ? 'Endless' : fmtUsd(active.totalInterest)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <div className="text-slate-500">Total Paid</div>
            <div className="font-mono font-bold text-lg text-slate-900">
              {active.negativeAmortization ? 'Growing' : fmtUsd(active.totalPaid)}
            </div>
          </div>
        </div>
        {active.negativeAmortization && (
          <div className="flex items-center gap-2 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 font-semibold">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            Warning: $30/mo does not even cover month 1’s ~$44.72 interest charge!
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
        <div className="text-xs font-bold text-slate-800">Uncheck both deceptive checkout tricks before submitting:</div>
        {darkPatterns.map((dp) => (
          <label key={dp.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={darkCaught.includes(dp.id)} onChange={() => toggleDark(dp.id)} className="accent-emerald-600" />
            <span>Flagged: {dp.label}</span>
          </label>
        ))}
      </div>

      {!submitted ? (
        <button type="button" onClick={handleSubmit} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer">
          Lock In Payoff Plan <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-emerald-950 font-medium">{chapter.debriefTakeaway}</p>
          <button type="button" onClick={onAdvance} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer">
            Next Chapter <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Chapter 6: Wheels, Leases & Renters Insurance
// ---------------------------------------------------------------------------
export const Chapter6Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance }) => {
  const [term, setTerm] = useState<48 | 72>(48);
  const [renters, setRenters] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const l48 = useMemo(() => calculateAmortizedLoan(18000, '7.54', 48), []);
  const l72 = useMemo(() => calculateAmortizedLoan(18000, '7.54', 72), []);
  const extraInterest = l72.totalInterest.minus(l48.totalInterest);

  const handleSubmit = () => {
    setSubmitted(true);
    const isOptimal = term === 48 && renters;
    onComplete({
      chapterId: chapter.id,
      ageAfter: 22,
      stepTitle: 'Auto Loan & Renters Protection',
      choiceLabel: `${term}-month auto loan • ${renters ? 'Added' : 'Skipped'} renters insurance`,
      skillId: 'borrowing-debt',
      secondarySkillId: 'insurance-risk',
      isOptimal,
      mistakeTag: isOptimal ? undefined : 'stretched-auto-term',
      autoLoanBalanceSet: term === 48 ? '12000.00' : '16000.00',
      cashCheckingDelta: renters ? '-180.00' : '0.00',
      debriefNote: `48 months saves ${fmtUsd(extraInterest)} in total interest compared to 72 months.`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
          <Car className="w-4 h-4 text-blue-600" />
          $18,000 Auto Loan @ 7.54% APR
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <button
            type="button"
            onClick={() => setTerm(48)}
            className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${term === 48 ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}
          >
            <div className="font-bold text-sm text-slate-900">48 Months (4 Years)</div>
            <div className="mt-1">Monthly: <span className="font-mono font-bold">{fmtUsd(l48.monthlyPayment)}</span></div>
            <div>Total Interest: <span className="font-mono font-bold text-emerald-700">{fmtUsd(l48.totalInterest)}</span></div>
            <div>Total Cost: <span className="font-mono font-bold">{fmtUsd(l48.totalPaid)}</span></div>
          </button>
          <button
            type="button"
            onClick={() => setTerm(72)}
            className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${term === 72 ? 'border-amber-500 bg-amber-50' : 'border-slate-200 bg-white'}`}
          >
            <div className="font-bold text-sm text-slate-900">72 Months (6 Years)</div>
            <div className="mt-1">Monthly: <span className="font-mono font-bold">{fmtUsd(l72.monthlyPayment)}</span></div>
            <div>Total Interest: <span className="font-mono font-bold text-rose-700">{fmtUsd(l72.totalInterest)}</span></div>
            <div>Total Cost: <span className="font-mono font-bold">{fmtUsd(l72.totalPaid)}</span></div>
          </button>
        </div>
        <div className="text-xs font-bold text-slate-700">
          Difference: The 72-month loan costs <span className="font-mono text-rose-700">{fmtUsd(extraInterest)}</span> more in interest!
        </div>
      </div>

      <label className="flex items-start gap-3 p-3.5 bg-white border border-slate-200 rounded-xl text-xs cursor-pointer">
        <input type="checkbox" checked={renters} onChange={(e) => setRenters(e.target.checked)} className="mt-0.5 accent-emerald-600" />
        <div>
          <div className="font-bold text-slate-900">Add Renters Insurance ($15/month, $180/year)</div>
          <p className="text-slate-600 mt-0.5">Covers $25,000 of belongings (laptop, bike, clothes) against theft or fire.</p>
        </div>
      </label>

      {!submitted ? (
        <button type="button" onClick={handleSubmit} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer">
          Sign & Continue to Act III <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-emerald-950 font-medium">{chapter.debriefTakeaway}</p>
          <button type="button" onClick={onAdvance} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer">
            Enter Act III <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
