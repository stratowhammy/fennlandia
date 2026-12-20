import React, { useMemo, useState } from 'react';
import { ArrowRight, Briefcase, FileText, HeartPulse } from 'lucide-react';
import {
  D,
  calculateFederalTax2026Single,
  calculateFica2026,
  calculateHealthInsuranceClaim,
  fmtUsd,
  type HealthPlanChoice,
} from '../engine';
import type { LabComponentProps } from './types';

// ---------------------------------------------------------------------------
// Chapter 7: Career Launch & Total Compensation
// ---------------------------------------------------------------------------
export const Chapter7Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance }) => {
  const [matchPct, setMatchPct] = useState<'4' | '0'>('4');
  const [healthPlan, setHealthPlan] = useState<HealthPlanChoice>('ppo');
  const [submitted, setSubmitted] = useState(false);

  const annualMatchDollars = matchPct === '4' ? D('55000').times('0.04') : D(0);

  const handleSubmit = () => {
    setSubmitted(true);
    const isOptimal = matchPct === '4';
    onComplete({
      chapterId: chapter.id,
      ageAfter: 23,
      stepTitle: 'Benefits & Open Enrollment',
      choiceLabel: `${matchPct}% 401(k) contribution • ${healthPlan === 'ppo' ? 'PPO' : 'HDHP + HSA'} plan`,
      skillId: 'investing-compounding',
      secondarySkillId: 'insurance-risk',
      isOptimal,
      mistakeTag: isOptimal ? undefined : 'skipped-employer-match',
      annualSalarySet: '55000.00',
      employerMatchPctSet: matchPct === '4' ? '4.00' : '0.00',
      retirementDelta: matchPct === '4' ? '4400.00' : '0.00',
      hsaDelta: healthPlan === 'hdhp-hsa' ? '1000.00' : '0.00',
      healthPlan,
      debriefNote: isOptimal
        ? `Locked in ${fmtUsd(annualMatchDollars)}/yr of free employer match and saved your ${healthPlan.toUpperCase()} health plan for Chapter 9.`
        : 'Skipping the 4% match leaves $2,200/yr of free compensation on the table.',
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
          <Briefcase className="w-4 h-4 text-emerald-600" />
          Job Offer: $55,000 Base Salary + 4% Employer 401(k) Match
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <button
            type="button"
            onClick={() => setMatchPct('4')}
            className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${matchPct === '4' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}
          >
            <div className="font-bold text-sm text-slate-900">Contribute 4% ($2,200/yr)</div>
            <p className="text-slate-600 mt-1">Company matches 100% — adds <strong>+$2,200/yr free</strong> and cuts federal tax by $264!</p>
          </button>
          <button
            type="button"
            onClick={() => setMatchPct('0')}
            className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${matchPct === '0' ? 'border-amber-500 bg-amber-50' : 'border-slate-200 bg-white'}`}
          >
            <div className="font-bold text-sm text-slate-900">Contribute 0% for Now</div>
            <p className="text-slate-600 mt-1">Slightly higher biweekly cash, but you forfeit $2,200/yr in employer matching.</p>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-bold text-slate-900">Choose Your Health Plan (used in Chapter 9!)</div>
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <button
            type="button"
            onClick={() => setHealthPlan('ppo')}
            className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${healthPlan === 'ppo' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'}`}
          >
            <div className="font-bold text-sm text-slate-900">PPO Plan</div>
            <div className="mt-1 text-slate-700">$1,000 Deductible • 20% Coinsurance • $5,000 OOP Max</div>
          </button>
          <button
            type="button"
            onClick={() => setHealthPlan('hdhp-hsa')}
            className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${healthPlan === 'hdhp-hsa' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'}`}
          >
            <div className="font-bold text-sm text-slate-900">HDHP + HSA (+$1,000 Seed)</div>
            <div className="mt-1 text-slate-700">$3,500 Deductible • 20% Coinsurance • $6,500 OOP Max</div>
          </button>
        </div>
      </div>

      {!submitted ? (
        <button type="button" onClick={handleSubmit} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer">
          Lock In Benefits <ArrowRight className="w-4 h-4" />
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
// Chapter 8: The Tax Raise Myth & Form 1040
// ---------------------------------------------------------------------------
export const Chapter8Lab: React.FC<LabComponentProps> = ({ chapter, onComplete, onAdvance }) => {
  const [answer, setAnswer] = useState<'take-raise' | 'decline' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const t66 = useMemo(() => calculateFederalTax2026Single(66000), []);
  const f66 = useMemo(() => calculateFica2026(66000), []);
  const net66 = D(66000).minus(t66.federalTax).minus(f66.totalFica);

  const t70 = useMemo(() => calculateFederalTax2026Single(70000), []);
  const f70 = useMemo(() => calculateFica2026(70000), []);
  const net70 = D(70000).minus(t70.federalTax).minus(f70.totalFica);

  const t55 = useMemo(() => calculateFederalTax2026Single(55000, 0), []);
  const t55k = useMemo(() => calculateFederalTax2026Single(55000, 2200), []);

  const handleSubmit = () => {
    if (!answer) return;
    setSubmitted(true);
    const isOptimal = answer === 'take-raise';
    onComplete({
      chapterId: chapter.id,
      ageAfter: 24,
      stepTitle: 'Tax Raise Myth & Form 1040',
      choiceLabel: isOptimal
        ? 'Accepted the $70,000 raise (+$2,864.00 more take-home)'
        : 'Declined the raise due to bracket confusion',
      skillId: 'taxes-paychecks',
      isOptimal,
      mistakeTag: isOptimal ? undefined : 'marginal-vs-effective-tax',
      annualSalarySet: isOptimal ? '70000.00' : '66000.00',
      cashCheckingDelta: isOptimal ? '2864.00' : '0.00',
      bonusRuleKey: isOptimal ? 'crossroads_tax_myth_busted' : undefined,
      bonusReason: 'Busted the marginal tax bracket raise myth in Chapter 8',
      debriefNote: `Only $3,500 of the raise hits the 22% bracket. Net pay jumps by +${fmtUsd(net70.minus(net66))}.`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
          <FileText className="w-4 h-4 text-blue-600" />
          Side-by-Side: $66,000 vs $70,000 Raise (2026 IRS Single)
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1 font-mono">
            <div className="font-sans font-bold text-slate-900">$66,000 Salary (12% Top Bracket)</div>
            <div>Fed Tax: -{fmtUsd(t66.federalTax)}</div>
            <div>FICA: -{fmtUsd(f66.totalFica)}</div>
            <div className="font-bold text-slate-900 pt-1 border-t">Net Pay: {fmtUsd(net66)}</div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 space-y-1 font-mono">
            <div className="font-sans font-bold text-emerald-900">$70,000 Salary (22% Top Bracket)</div>
            <div>Fed Tax: -{fmtUsd(t70.federalTax)} (+{fmtUsd(t70.federalTax.minus(t66.federalTax))})</div>
            <div>FICA: -{fmtUsd(f70.totalFica)} (+{fmtUsd(f70.totalFica.minus(f66.totalFica))})</div>
            <div className="font-bold text-emerald-900 pt-1 border-t border-emerald-200">
              Net Pay: {fmtUsd(net70)} (+{fmtUsd(net70.minus(net66))})
            </div>
          </div>
        </div>
        <div className="text-xs text-slate-700 bg-white border border-slate-200 rounded-lg p-2.5">
          <strong>Guided Form 1040 Check ($55,000 salary):</strong> Contributing $2,200 pre-tax to your 401(k) drops federal tax from{' '}
          <span className="font-mono">{fmtUsd(t55.federalTax)}</span> to <span className="font-mono">{fmtUsd(t55k.federalTax)}</span> — saving{' '}
          <span className="font-mono font-bold text-emerald-700">{fmtUsd(t55.federalTax.minus(t55k.federalTax))}</span> immediately!
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setAnswer('take-raise')}
          className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${answer === 'take-raise' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}
        >
          <div className="font-bold text-sm text-slate-900">Accept the Raise (+$2,864 Net)</div>
          <p className="text-xs text-slate-600 mt-1">Only the dollars above $50,400 taxable are taxed at 22%.</p>
        </button>
        <button
          type="button"
          onClick={() => setAnswer('decline')}
          className={`text-left p-3.5 rounded-xl border-2 cursor-pointer ${answer === 'decline' ? 'border-rose-500 bg-rose-50' : 'border-slate-200 bg-white'}`}
        >
          <div className="font-bold text-sm text-slate-900">Turn Down the Raise</div>
          <p className="text-xs text-slate-600 mt-1">Stay at $66,000 to avoid entering the 22% bracket.</p>
        </button>
      </div>

      {!submitted ? (
        <button type="button" disabled={!answer} onClick={handleSubmit} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold disabled:opacity-40 cursor-pointer">
          File Return & Continue <ArrowRight className="w-4 h-4" />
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
// Chapter 9: When Life Hits (EOB Claim Stepper + Billing Error Spotter)
// ---------------------------------------------------------------------------
export const Chapter9Lab: React.FC<LabComponentProps> = ({ chapter, state, onComplete, onAdvance }) => {
  const planType = state.healthPlan ?? 'ppo';
  const plan = planType === 'hdhp-hsa'
    ? { deductible: 3500, coinsurancePct: 20, oopMax: 6500 }
    : { deductible: 1000, coinsurancePct: 20, oopMax: 5000 };

  const [billAmount, setBillAmount] = useState<12000 | 45000>(12000);
  const [flaggedError, setFlaggedError] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const claim = useMemo(() => calculateHealthInsuranceClaim(billAmount, plan), [billAmount, plan]);

  const handleSubmit = () => {
    setSubmitted(true);
    const isOptimal = flaggedError;
    onComplete({
      chapterId: chapter.id,
      ageAfter: 25,
      stepTitle: 'EOB Claim & Error Review',
      choiceLabel: isOptimal
        ? `Reviewed ${planType.toUpperCase()} EOB & disputed duplicate $450 charge`
        : `Paid itemized bill without catching duplicate $450 charge`,
      skillId: 'insurance-risk',
      isOptimal,
      mistakeTag: isOptimal ? undefined : 'missed-eob-error',
      cashSavingsDelta: isOptimal ? '-1000.00' : '-1450.00',
      bonusRuleKey: isOptimal ? 'crossroads_eob_error_caught' : undefined,
      bonusReason: 'Caught the duplicate procedure charge on the EOB in Chapter 9',
      debriefNote: `On your ${planType.toUpperCase()}, the insurer covered ${fmtUsd(claim.insurerPays)} of the ${fmtUsd(billAmount)} bill.`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <HeartPulse className="w-4 h-4 text-rose-600" />
            Your Plan: {planType === 'hdhp-hsa' ? 'HDHP + HSA ($3,500 / 20% / $6,500)' : 'PPO ($1,000 / 20% / $5,000)'}
          </div>
          <div className="flex gap-1.5 text-xs font-bold">
            <button type="button" onClick={() => setBillAmount(12000)} className={`px-3 py-1.5 rounded-lg border cursor-pointer ${billAmount === 12000 ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-300'}`}>$12,000 ER</button>
            <button type="button" onClick={() => setBillAmount(45000)} className={`px-3 py-1.5 rounded-lg border cursor-pointer ${billAmount === 45000 ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-300'}`}>$45,000 Surgery</button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
          <div className="bg-white border border-slate-200 rounded-lg p-2.5">
            <div className="font-sans text-slate-500">1. Deductible</div>
            <div className="font-bold text-slate-900 mt-0.5">{fmtUsd(claim.deductiblePaid)}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-2.5">
            <div className="font-sans text-slate-500">2. Coinsurance</div>
            <div className="font-bold text-slate-900 mt-0.5">{fmtUsd(claim.coinsurancePaid)}</div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5">
            <div className="font-sans text-amber-800">3. You Pay</div>
            <div className="font-bold text-amber-900 mt-0.5">{fmtUsd(claim.patientPays)}</div>
            {claim.hitOopMax && <div className="font-sans text-[10px] text-amber-700 font-bold">Hit OOP Max!</div>}
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
            <div className="font-sans text-emerald-800">4. Insurer Pays</div>
            <div className="font-bold text-emerald-900 mt-0.5">{fmtUsd(claim.insurerPays)}</div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
        <div className="font-bold text-slate-900">Spot the Error on Your Itemized Bill:</div>
        <div className="font-mono bg-slate-50 rounded-lg p-2.5 space-y-1 border border-slate-200">
          <div>CPT 99284 — ER Visit Level 4 ............... $1,800.00</div>
          <div>CPT 71046 — Chest X-Ray (2 views) .......... $450.00</div>
          <div className="text-rose-700 font-bold">CPT 71046 — Chest X-Ray (2 views) [DUPLICATE] $450.00</div>
        </div>
        <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
          <input type="checkbox" checked={flaggedError} onChange={(e) => setFlaggedError(e.target.checked)} className="accent-emerald-600" />
          Request a corrected bill before paying (removes duplicate $450 charge)
        </label>
      </div>

      {!submitted ? (
        <button type="button" onClick={handleSubmit} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer">
          Finalize Claim Review <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-emerald-950 font-medium">{chapter.debriefTakeaway}</p>
          <button type="button" onClick={onAdvance} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer">
            Enter Act IV <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
