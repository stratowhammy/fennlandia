import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Lock,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { ALL_TIERS } from '../curriculum';
import { formatCurrency } from '../math/decimalConfig';
import { evaluateSubmission, type EvaluationResult } from '../math/evaluator';
import type { SimulatorState } from '../state/store';

interface LiveSimulatorProps {
  state: SimulatorState;
  onLiveWin: (eventId: string, mpEarned: number, cashDeltaCents: number, label: string) => void;
  onLiveMiss: (eventId: string, moduleId: string, penaltyCents: number, label: string) => void;
  onJumpToPractice: (tierId: number, moduleId: string) => void;
}

export const LiveSimulator: React.FC<LiveSimulatorProps> = ({
  state,
  onLiveWin,
  onLiveMiss,
  onJumpToPractice,
}) => {
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [feedback, setFeedback] = useState<Record<string, EvaluationResult>>({});

  const allEvents = useMemo(
    () =>
      ALL_TIERS.flatMap((t) =>
        t.liveEvents.map((ev) => ({
          tier: t,
          ev,
          challenge: ev.generateChallenge(state.studentCode),
        }))
      ),
    [state.studentCode]
  );

  const handleAttempt = (
    eventId: string,
    moduleId: string,
    rewardMp: number,
    rewardCashCents: number,
    frictionCostCents: number,
    title: string,
    posMsg: string,
    negMsg: string,
    evalSpec: ReturnType<typeof allEvents[number]['ev']['generateChallenge']>['evaluation']
  ) => {
    const res = evaluateSubmission(inputValue, evalSpec);
    setFeedback((prev) => ({ ...prev, [eventId]: res }));

    if (res.status === 'EXACT_MATCH') {
      onLiveWin(eventId, rewardMp, rewardCashCents, `${title}: ${posMsg}`);
      setInputValue('');
      setActiveEventId(null);
    } else if (res.status === 'CONCEPTUAL_ERROR') {
      onLiveMiss(eventId, moduleId, frictionCostCents, `${title}: ${negMsg}`);
    }
    // ROUNDING_DRIFT incurs zero penalty so students can re-enter unrounded!
  };

  return (
    <div className="max-w-[1366px] mx-auto px-4 py-3 space-y-4">
      {/* Career Progression Overview */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-indigo-600" />
              Six-Tier Career Progression (Personal → Business Finance Algebra)
            </h2>
            <p className="text-xs text-slate-600">
              Advance by clearing each tier’s Mastery Point (MP) gate and exporting its Checkpoint Artifact.
            </p>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Net Worth</div>
            <div className="text-lg font-black text-emerald-700 tabular-nums">
              {formatCurrency(state.netWorthCents, true)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
          {ALL_TIERS.map((t) => {
            const unlocked = state.currentTier >= t.id || state.masteryPoints >= t.mpToUnlock;
            const current = state.currentTier === t.id;
            return (
              <div
                key={t.id}
                className={`rounded-lg border p-2.5 text-xs ${
                  current
                    ? 'border-indigo-500 bg-indigo-50/70'
                    : unlocked
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-slate-200 bg-slate-50 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between font-bold mb-0.5">
                  <span className={current ? 'text-indigo-800' : unlocked ? 'text-emerald-800' : 'text-slate-500'}>
                    {t.name}
                  </span>
                  {unlocked ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </div>
                <div className="font-semibold text-slate-800 leading-tight">{t.roleTitle}</div>
                <div className="text-[10px] text-slate-500 mt-1 tabular-nums">Gate: {t.mpToComplete} MP</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Live Simulation Decision Events */}
        <div className="lg:col-span-7 space-y-2.5">
          <h3 className="text-sm font-bold text-slate-800">Stage 3: Live Simulation Decision Events</h3>
          {allEvents.map(({ tier, ev, challenge }) => {
            const completed = state.completedLiveEvents.includes(ev.id);
            const isOpen = activeEventId === ev.id;
            const res = feedback[ev.id];
            const refresher = state.refresherQueue.find((r) => r.moduleId === ev.moduleId);
            const unlocked = state.currentTier >= tier.id || state.masteryPoints >= tier.mpToUnlock;

            return (
              <div
                key={ev.id}
                className={`bg-white border rounded-xl p-3.5 shadow-xs ${
                  completed ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                        {tier.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[10px] font-bold">
                        Log Entry #{ev.id}
                      </span>
                      <span className="font-bold text-sm text-slate-900">{ev.title}</span>
                      {completed && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Resolved
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{ev.scenario}</p>
                    <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold">
                      <span className="text-emerald-700">
                        Exact: +{formatCurrency(ev.rewardCashCents, true)} & +{ev.rewardMp} MP
                      </span>
                      <span className="text-rose-700">
                        Miss Fee: −{formatCurrency(ev.frictionCostCents, true)}
                      </span>
                    </div>
                  </div>

                  {!completed && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveEventId(isOpen ? null : ev.id);
                        setInputValue('');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        unlocked
                          ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      {isOpen ? 'Cancel' : unlocked ? 'Open Decision' : 'Try Preview'}
                    </button>
                  )}
                </div>

                {refresher && !completed && (
                  <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 flex items-center justify-between text-xs text-amber-900">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      Refresher recommended ({refresher.remaining} left in {ev.moduleId})
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToPractice(tier.id, ev.moduleId)}
                      className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:underline cursor-pointer"
                    >
                      Practice Now <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {isOpen && !completed && (
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
                    <p className="text-xs font-medium text-slate-800">{challenge.prompt}</p>
                    <div className="flex flex-wrap gap-2">
                      {challenge.dataFacts.map((f) => (
                        <div key={f.label} className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[11px]">
                          <span className="text-slate-500">{f.label}: </span>
                          <span className="font-bold text-slate-900">{f.value}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        placeholder={challenge.answerPlaceholder}
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleAttempt(
                            ev.id,
                            ev.moduleId,
                            ev.rewardMp,
                            ev.rewardCashCents,
                            ev.frictionCostCents,
                            ev.title,
                            ev.consequencePositive,
                            ev.consequenceNegative,
                            challenge.evaluation
                          )
                        }
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Submit Decision
                      </button>
                    </div>
                  </div>
                )}

                {res && (
                  <div
                    className={`mt-2.5 rounded-lg p-2.5 border text-xs ${
                      res.status === 'EXACT_MATCH'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : res.status === 'ROUNDING_DRIFT'
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <div className="font-bold">{res.message}</div>
                    {res.hint && <div className="mt-0.5">{res.hint}</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Chronological Transaction Ledger */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-800 mb-2">Live Cash & Mastery Ledger</h3>
          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
            {state.ledger.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="text-slate-800 font-medium leading-snug">{entry.label}</div>
                  <div className="text-[10px] text-slate-400">
                    {new Date(entry.timestamp).toLocaleString()}
                  </div>
                </div>
                <div className="text-right shrink-0 font-mono tabular-nums text-[11px] font-bold">
                  {entry.deltaMp !== 0 && (
                    <div className="text-amber-600">+{entry.deltaMp} MP</div>
                  )}
                  {entry.deltaCashCents !== 0 && (
                    <div
                      className={`inline-flex items-center gap-0.5 ${
                        entry.deltaCashCents > 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {entry.deltaCashCents > 0 ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      {entry.deltaCashCents > 0 ? '+' : ''}
                      {formatCurrency(entry.deltaCashCents, true)}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
