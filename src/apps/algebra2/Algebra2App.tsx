import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  HelpCircle,
  Lightbulb,
} from 'lucide-react';
import { apiAwardPoints, apiGetAppState, apiSaveAppState } from '../../api/client';
import { MathFormula, MathText } from '../../components/MathText';
import { safeEvaluateConstant } from '../calculus1-course/mathParser';
import {
  ALGEBRA2_SKILLS,
  createInitialAlgebra2State,
  generateAlgebra2Problem,
  type Algebra2Problem,
  type Algebra2SkillId,
  type Algebra2State,
} from './generators';

interface Algebra2AppProps {
  onBack: () => void;
  onPointsUpdated: (newPoints: number) => void;
}

export const Algebra2App: React.FC<Algebra2AppProps> = ({ onBack, onPointsUpdated }) => {
  const [skillId, setSkillId] = useState<Algebra2SkillId>('quadratics');
  const [problem, setProblem] = useState<Algebra2Problem>(() => generateAlgebra2Problem('quadratics'));
  const [input, setInput] = useState('');
  const [showSteps, setShowSteps] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [stats, setStats] = useState<Algebra2State>(() => createInitialAlgebra2State());
  const [loading, setLoading] = useState(true);
  const [solvedCurrent, setSolvedCurrent] = useState(false);

  useEffect(() => {
    let active = true;
    apiGetAppState<Algebra2State>('algebra2-practice')
      .then((res) => {
        if (!active) return;
        if (res.state && res.state.skills) {
          setStats({
            ...createInitialAlgebra2State(),
            ...res.state,
            skills: { ...createInitialAlgebra2State().skills, ...res.state.skills },
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const persist = (next: Algebra2State) => {
    setStats(next);
    apiSaveAppState('algebra2-practice', next).catch(() => {});
  };

  const handleSelectSkill = (nextSkill: Algebra2SkillId) => {
    setSkillId(nextSkill);
    setProblem(generateAlgebra2Problem(nextSkill));
    setInput('');
    setShowSteps(false);
    setFeedback(null);
    setSolvedCurrent(false);
  };

  const handleNext = () => {
    setProblem(generateAlgebra2Problem(skillId));
    setInput('');
    setShowSteps(false);
    setFeedback(null);
    setSolvedCurrent(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (solvedCurrent) {
      handleNext();
      return;
    }
    const cleaned = input.trim().replace(/,/g, '');
    const parsed = safeEvaluateConstant(cleaned);
    if (!cleaned || parsed === null) {
      setFeedback({ ok: false, msg: 'Enter a valid number or fraction (for example: 3.5 or -3/4).' });
      return;
    }

    const diff = Math.abs(parsed - problem.exactAnswer);
    const ok = diff <= problem.tolerance;
    const closeRounding = !ok && diff <= Math.max(0.15, problem.tolerance * 3);
    const now = new Date().toISOString();
    const prevSkill = stats.skills[skillId];
    const nextStreak = ok ? stats.currentStreak + 1 : 0;
    const nextSkillStreak = ok ? prevSkill.currentStreak + 1 : 0;

    const nextState: Algebra2State = {
      totalSolved: stats.totalSolved + (ok ? 1 : 0),
      totalAttempts: stats.totalAttempts + 1,
      currentStreak: nextStreak,
      bestStreak: Math.max(stats.bestStreak, nextStreak),
      skills: {
        ...stats.skills,
        [skillId]: {
          attempts: prevSkill.attempts + 1,
          correct: prevSkill.correct + (ok ? 1 : 0),
          currentStreak: nextSkillStreak,
          bestStreak: Math.max(prevSkill.bestStreak, nextSkillStreak),
          lastAttemptAt: now,
        },
      },
    };
    persist(nextState);

    if (ok) {
      setSolvedCurrent(true);
      let msg = 'Correct! Nice work.';
      try {
        const award = await apiAwardPoints('algebra2-practice', 'a2_solve', `Algebra 2 (${skillId}) solved`);
        onPointsUpdated(award.platformPoints);
        msg = `Correct! +${award.awarded} Platform Points earned.`;
        if (nextStreak > 0 && nextStreak % 5 === 0) {
          const bonus = await apiAwardPoints('algebra2-practice', 'a2_streak5', '5-in-a-row Algebra 2 streak!');
          onPointsUpdated(bonus.platformPoints);
          msg += ` 🔥 5-streak bonus: +${bonus.awarded} Points!`;
        }
      } catch {
        // Offline fallback message
      }
      setFeedback({ ok: true, msg });
    } else {
      setFeedback({
        ok: false,
        msg: closeRounding
          ? 'Very close! Check your rounding (keep 2 decimal places) and try again.'
          : 'Not quite — check the steps or try a hint, then submit again!',
      });
    }
  };

  const accuracy =
    stats.totalAttempts > 0 ? Math.round((stats.totalSolved / stats.totalAttempts) * 100) : 0;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white px-4 py-3 border-b border-slate-800">
        <div className="max-w-[1366px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Hub
            </button>
            <div>
              <h1 className="font-bold text-sm">Algebra 2 Practice</h1>
              <div className="text-[11px] text-slate-400">Step-by-Step Skill Practice • 5 Topics</div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Solved: <strong>{stats.totalSolved}</strong> ({accuracy}%)
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-amber-500/40 text-amber-300">
              <Flame className="w-3.5 h-3.5" />
              Streak: <strong>{stats.currentStreak}</strong>
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-[1100px] w-full mx-auto p-4 space-y-4">
        {/* Skill Track Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {ALGEBRA2_SKILLS.map((sk) => {
            const st = stats.skills[sk.id];
            const active = sk.id === skillId;
            return (
              <button
                key={sk.id}
                type="button"
                onClick={() => handleSelectSkill(sk.id)}
                className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-300'
                }`}
              >
                <div className="font-bold text-xs">{sk.shortLabel}</div>
                <div className={`text-[10px] mt-1 tabular-nums ${active ? 'text-indigo-100' : 'text-slate-500'}`}>
                  {st.correct}/{st.attempts} correct
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Problem Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
              {ALGEBRA2_SKILLS.find((s) => s.id === skillId)?.label}
            </span>
            <span className="text-xs bg-slate-100 border border-slate-200 px-2.5 py-1 rounded text-slate-800">
              <MathFormula value={problem.formulaHint} />
            </span>
          </div>

          {loading ? (
            <div className="text-sm text-slate-500">Loading your saved progress...</div>
          ) : (
            <>
              <p className="text-lg font-semibold text-slate-900 leading-snug">
                <MathText text={problem.prompt} />
              </p>

              <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[200px]">
                  <label htmlFor="a2Answer" className="block text-xs font-semibold text-slate-600 mb-1">
                    {problem.answerLabel}
                  </label>
                  <input
                    id="a2Answer"
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Enter number..."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    disabled={solvedCurrent}
                  />
                </div>

                {!solvedCurrent ? (
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer"
                  >
                    Check Answer
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
                  >
                    Next Problem <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowSteps((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                  {showSteps ? 'Hide Steps' : 'Show Step Guide'}
                </button>
              </form>

              {feedback && (
                <div
                  className={`rounded-xl border p-3 text-sm font-medium flex items-center gap-2 ${
                    feedback.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {feedback.ok ? (
                    <Award className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <HelpCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{feedback.msg}</span>
                </div>
              )}

              {showSteps && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-1.5 text-xs text-amber-950">
                  <div className="font-bold">Step-by-Step Guide (Do the final math on paper!)</div>
                  <ol className="list-decimal list-inside space-y-1">
                    {problem.steps.map((s) => (
                      <li key={s}><MathText text={s} /></li>
                    ))}
                  </ol>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};
