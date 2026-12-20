import React, { useMemo, useState } from 'react';
import { ArrowRight, Award, LineChart as LineChartIcon, Lock, ShieldCheck, TrendingUp } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  computeCfpbScore,
  evaluateCreditScore,
  fmtUsd,
  projectRetirementGrowth,
} from '../engine';
import type { LabComponentProps } from './types';

// ---------------------------------------------------------------------------
// Chapter 10: Market Storms, Fees & Compounding
// ---------------------------------------------------------------------------
export const Chapter10Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance }) => {
  const [fundChoice, setFundChoice] = useState<'etf' | 'active'>('etf');
  const [crashAction, setCrashAction] = useState<'stay' | 'sell' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const lowFee = useMemo(() => projectRetirementGrowth('183.33', '183.34', '8.0', '0.03', 40), []);
  const highFee = useMemo(() => projectRetirementGrowth('183.33', '183.34', '8.0', '1.00', 40), []);
  const drag = lowFee.endingBalance.minus(highFee.endingBalance);

  const chartData = useMemo(
    () =>
      lowFee.yearlySeries
        .filter((_, idx) => idx % 2 === 0 || idx === 40)
        .map((pt) => ({
          year: `Yr ${pt.year}`,
          lowFee: pt.balance,
          highFee: highFee.yearlySeries[pt.year]?.balance ?? 0,
        })),
    [lowFee, highFee]
  );

  const handleSubmit = () => {
    if (!crashAction) return;
    setSubmitted(true);
    const isOptimal = fundChoice === 'etf' && crashAction === 'stay';
    onComplete({
      chapterId: chapter.id,
      ageAfter: 27,
      stepTitle: 'Fund Fee & Market Crash Response',
      choiceLabel: `${fundChoice === 'etf' ? '0.03% Index ETF' : '1.00% Active Fund'} • ${crashAction === 'stay' ? 'Stayed invested' : 'Sold in panic'}`,
      skillId: 'investing-compounding',
      secondarySkillId: 'behavioral-consumer',
      isOptimal,
      mistakeTag: isOptimal ? undefined : fundChoice === 'active' ? 'high-expense-ratio' : 'panic-selling',
      retirementDelta: isOptimal ? '12500.00' : '4000.00',
      brokerageDelta: isOptimal ? '3000.00' : '0.00',
      bonusRuleKey: isOptimal ? 'crossroads_match_and_calm' : undefined,
      bonusReason: 'Chose low-cost index funds and stayed invested during the downturn',
      debriefNote: `Fee drag over 40 years: ${fmtUsd(drag)} lost to just 0.97% in extra annual fees!`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <LineChartIcon className="w-4 h-4 text-emerald-600" />
            40-Year Growth ($366.67/mo @ 8.0% Gross Return)
          </div>
          <span className="text-xs font-bold text-rose-700 font-mono">Fee Drag: -{fmtUsd(drag)}</span>
        </div>

        <div className="h-44 w-full bg-white rounded-lg border border-slate-200 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="year" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={48} />
              <Tooltip formatter={(val: number) => fmtUsd(val)} />
              <Area type="monotone" dataKey="lowFee" name="0.03% Index ETF" stroke="#059669" fill="#d1fae5" strokeWidth={2} />
              <Area type="monotone" dataKey="highFee" name="1.00% Active Fund" stroke="#e11d48" fill="#ffe4e6" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <button type="button" onClick={() => setFundChoice('etf')} className={`text-left p-3 rounded-xl border-2 cursor-pointer ${fundChoice === 'etf' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
            <div className="font-bold text-slate-900">0.03% Low-Cost Index ETF</div>
            <div className="font-mono font-bold text-emerald-700 text-base mt-0.5">{fmtUsd(lowFee.endingBalance)}</div>
          </button>
          <button type="button" onClick={() => setFundChoice('active')} className={`text-left p-3 rounded-xl border-2 cursor-pointer ${fundChoice === 'active' ? 'border-rose-500 bg-rose-50' : 'border-slate-200 bg-white'}`}>
            <div className="font-bold text-slate-900">1.00% Active Mutual Fund</div>
            <div className="font-mono font-bold text-rose-700 text-base mt-0.5">{fmtUsd(highFee.endingBalance)}</div>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-bold text-slate-900">Breaking News: Market drops -30%! What do you do?</div>
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <button type="button" onClick={() => setCrashAction('stay')} className={`text-left p-3 rounded-xl border-2 cursor-pointer ${crashAction === 'stay' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
            <div className="font-bold text-slate-900">Stay Invested & Keep Contributing</div>
            <p className="text-slate-600 mt-0.5">Buy shares at a discount and ride the long-term recovery.</p>
          </button>
          <button type="button" onClick={() => setCrashAction('sell')} className={`text-left p-3 rounded-xl border-2 cursor-pointer ${crashAction === 'sell' ? 'border-rose-500 bg-rose-50' : 'border-slate-200 bg-white'}`}>
            <div className="font-bold text-slate-900">Sell Everything to Cash</div>
            <p className="text-slate-600 mt-0.5">Lock in a -30% loss and try to guess when to buy back in.</p>
          </button>
        </div>
      </div>

      {!submitted ? (
        <button type="button" disabled={!crashAction} onClick={handleSubmit} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold disabled:opacity-40 cursor-pointer">
          Confirm Investment Plan <ArrowRight className="w-4 h-4" />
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
// Chapter 11: Credit Power & Debt War Room
// ---------------------------------------------------------------------------
export const Chapter11Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance }) => {
  const [disputedIds, setDisputedIds] = useState<string[]>([]);
  const [payoffMethod, setPayoffMethod] = useState<'avalanche' | 'snowball'>('avalanche');
  const [submitted, setSubmitted] = useState(false);

  const reportItems = [
    { id: 'fake-col', label: 'Collections — Unknown Medical Agency ($620) — NOT YOURS', error: true },
    { id: 'paid-card', label: 'Campus Card — Shows $1,400 open (actually paid to $0)', error: true },
    { id: 'auto-ok', label: 'Auto Loan — 24/24 on-time payments', error: false },
  ];

  const toggle = (id: string) => setDisputedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const scorePreview = useMemo(
    () =>
      evaluateCreditScore({
        onTimeRatePct: 99,
        utilizationPct: disputedIds.includes('paid-card') ? 8 : 42,
        historyMonths: 72,
        accountMixCount: 3,
        recentInquiries: 1,
        collectionsCount: disputedIds.includes('fake-col') ? 0 : 1,
      }),
    [disputedIds]
  );

  const handleSubmit = () => {
    setSubmitted(true);
    const caughtAll = disputedIds.includes('fake-col') && disputedIds.includes('paid-card') && !disputedIds.includes('auto-ok');
    const isOptimal = caughtAll && payoffMethod === 'avalanche';
    onComplete({
      chapterId: chapter.id,
      ageAfter: 28,
      stepTitle: 'Credit Report Dispute & Payoff Method',
      choiceLabel: `${caughtAll ? 'Disputed both errors' : 'Incomplete dispute'} • ${payoffMethod === 'avalanche' ? 'Debt Avalanche' : 'Debt Snowball'}`,
      skillId: 'credit-health',
      secondarySkillId: 'borrowing-debt',
      isOptimal,
      mistakeTag: isOptimal ? undefined : 'missed-credit-error',
      creditScoreDelta: caughtAll ? 65 : 10,
      autoLoanBalanceSet: '4000.00',
      debriefNote: `Updated estimated credit score: ${scorePreview.score} (${scorePreview.tierLabel}).`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            Credit Report Audit
          </span>
          <span className="font-mono font-bold text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
            Est. Score: {scorePreview.score} ({scorePreview.tierLabel})
          </span>
        </div>
        <div className="space-y-2">
          {reportItems.map((it) => (
            <label key={it.id} className="flex items-center gap-2.5 p-2.5 bg-white border border-slate-200 rounded-lg text-xs cursor-pointer">
              <input type="checkbox" checked={disputedIds.includes(it.id)} onChange={() => toggle(it.id)} className="accent-emerald-600" />
              <span className="text-slate-800">Dispute: {it.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 text-xs">
        <button type="button" onClick={() => setPayoffMethod('avalanche')} className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${payoffMethod === 'avalanche' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
          <div className="font-bold text-sm text-slate-900">Debt Avalanche (Highest APR First)</div>
          <p className="text-slate-600 mt-1">Saves the most total interest dollars mathematically.</p>
        </button>
        <button type="button" onClick={() => setPayoffMethod('snowball')} className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${payoffMethod === 'snowball' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'}`}>
          <div className="font-bold text-sm text-slate-900">Debt Snowball (Smallest Balance First)</div>
          <p className="text-slate-600 mt-1">Fast early wins to stay motivated, slightly more interest.</p>
        </button>
      </div>

      {!submitted ? (
        <button type="button" onClick={handleSubmit} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer">
          Submit Disputes & Plan <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-emerald-950 font-medium">{chapter.debriefTakeaway}</p>
          <button type="button" onClick={onAdvance} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer">
            Final Chapter <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Chapter 12: Fraud Defense & Resilience Capstone
// ---------------------------------------------------------------------------
const INBOX_MESSAGES: ReadonlyArray<{
  id: string;
  sender: string;
  text: string;
  isScam: boolean;
}> = [
  { id: 'm1', sender: 'Bank-Security-Alert99', text: 'URGENT! Account locked. Tap http://bit.ly/verify-now and enter your PIN in 10 minutes.', isScam: true },
  { id: 'm2', sender: 'Unknown Buyer', text: 'I sent $900 by mistake on Zelle. Please refund me $900 right now before my bank reverses it.', isScam: true },
  { id: 'm3', sender: 'Remote Job Offer', text: 'We’re mailing a $2,500 check! Deposit it and buy $1,800 in Apple gift cards for equipment.', isScam: true },
  { id: 'm4', sender: 'Your Credit Union', text: 'Reminder: Your monthly e-statement is ready inside the official app. Never share one-time codes.', isScam: false },
];

export const Chapter12Lab: React.FC<LabComponentProps> = ({ chapter, state, onComplete }) => {
  const [flagged, setFlagged] = useState<string[]>([]);
  const [creditFreeze, setCreditFreeze] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const toggle = (id: string) => setFlagged((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const finalScore = computeCfpbScore({ ...state, completedChapters: [...new Set([...state.completedChapters, 12])] });
  const audit40 = useMemo(() => projectRetirementGrowth('183.33', '183.34', '8.0', '0.03', 40), []);

  const handleSubmit = () => {
    setSubmitted(true);
    const scamIds = ['m1', 'm2', 'm3'];
    const perfect = scamIds.every((id) => flagged.includes(id)) && !flagged.includes('m4') && creditFreeze;
    onComplete({
      chapterId: chapter.id,
      ageAfter: 30,
      stepTitle: 'Scam Shield & Semester Capstone',
      choiceLabel: perfect ? 'Caught all 3 scams & enabled free credit freeze' : 'Completed capstone with some fraud flags missed',
      skillId: 'behavioral-consumer',
      secondarySkillId: 'investing-compounding',
      isOptimal: perfect,
      mistakeTag: perfect ? undefined : 'missed-scam-signal',
      bonusRuleKey: perfect ? 'crossroads_scam_shield' : 'crossroads_semester_capstone',
      bonusReason: 'Completed the Crossroads 12-chapter semester capstone',
      debriefNote: `Capstone complete! Resilience score: ${finalScore}/100 • 40-year projection: ${fmtUsd(audit40.endingBalance)}.`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          Check Every Message That Is a Scam:
        </div>
        <div className="space-y-2">
          {INBOX_MESSAGES.map((m) => (
            <label key={m.id} className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded-lg text-xs cursor-pointer">
              <input type="checkbox" checked={flagged.includes(m.id)} onChange={() => toggle(m.id)} className="mt-0.5 accent-rose-600" />
              <div>
                <span className="font-bold text-slate-900">{m.sender}: </span>
                <span className="text-slate-700">{m.text}</span>
              </div>
            </label>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2.5 p-3.5 bg-white border border-slate-200 rounded-xl text-xs cursor-pointer">
        <input type="checkbox" checked={creditFreeze} onChange={(e) => setCreditFreeze(e.target.checked)} className="accent-emerald-600" />
        <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          <strong>Enable a Free Credit Freeze</strong> — stops identity thieves from opening loans in your name (0 impact on credit score).
        </span>
      </label>

      {!submitted ? (
        <button type="button" onClick={handleSubmit} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-600 cursor-pointer">
          Complete Semester Capstone <Award className="w-4 h-4" />
        </button>
      ) : (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-emerald-900 font-black text-base">
            <Award className="w-5 h-5 text-emerald-600" />
            Crossroads Semester Capstone Complete!
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1 text-xs">
            <div className="bg-white rounded-xl p-3 border border-emerald-200">
              <div className="text-slate-500">Resilience Score</div>
              <div className="text-xl font-black text-emerald-700">{finalScore} / 100</div>
            </div>
            <div className="bg-white rounded-xl p-3 border border-emerald-200">
              <div className="text-slate-500">Credit Score</div>
              <div className="text-xl font-black text-slate-900">{state.creditScore}</div>
            </div>
            <div className="bg-white rounded-xl p-3 border border-emerald-200 col-span-2 sm:col-span-1">
              <div className="text-slate-500">Age 67 Projection</div>
              <div className="text-lg font-black font-mono text-emerald-800">{fmtUsd(audit40.endingBalance)}</div>
            </div>
          </div>
          <p className="text-xs text-emerald-900 pt-1">{chapter.debriefTakeaway}</p>
        </div>
      )}
    </div>
  );
};
