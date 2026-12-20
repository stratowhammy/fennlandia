import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Delete,
  Flame,
  Lightbulb,
  Shuffle,
  Timer,
} from 'lucide-react';
import { apiAwardPoints, apiGetAppState, apiSaveAppState } from '../../api/client';
import {
  createInitialGame24State,
  evaluateGame24Expression,
  pickHand,
  type Game24Difficulty,
  type Game24Hand,
  type Game24State,
} from './deck';

interface Game24AppProps {
  onBack: () => void;
  onPointsUpdated: (newPoints: number) => void;
}

const RULE_BY_DIFF: Record<Game24Difficulty, string> = {
  easy: 'g24_easy',
  medium: 'g24_medium',
  hard: 'g24_hard',
};

export const Game24App: React.FC<Game24AppProps> = ({ onBack, onPointsUpdated }) => {
  const [difficulty, setDifficulty] = useState<Game24Difficulty>('easy');
  const [hand, setHand] = useState<Game24Hand>(() => pickHand('easy'));
  const [expr, setExpr] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [stats, setStats] = useState<Game24State>(() => createInitialGame24State());
  const [solvedCurrent, setSolvedCurrent] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    apiGetAppState<Game24State>('game-24')
      .then((res) => {
        if (res.state && res.state.byDifficulty) {
          setStats({ ...createInitialGame24State(), ...res.state });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (solvedCurrent) return;
    timerRef.current = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [hand, solvedCurrent]);

  const persist = (next: Game24State) => {
    setStats(next);
    apiSaveAppState('game-24', next).catch(() => {});
  };

  const dealNew = (nextDiff: Game24Difficulty = difficulty) => {
    setDifficulty(nextDiff);
    setHand((prev) => pickHand(nextDiff, prev.cards));
    setExpr('');
    setShowHint(false);
    setFeedback(null);
    setSolvedCurrent(false);
    setElapsedSec(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (solvedCurrent) {
      dealNew();
      return;
    }
    const res = evaluateGame24Expression(expr, hand.cards);
    const prevDiff = stats.byDifficulty[difficulty];
    const nextStreak = res.ok ? stats.currentStreak + 1 : 0;

    const nextState: Game24State = {
      totalSolved: stats.totalSolved + (res.ok ? 1 : 0),
      totalAttempts: stats.totalAttempts + 1,
      currentStreak: nextStreak,
      bestStreak: Math.max(stats.bestStreak, nextStreak),
      totalSolveSeconds: stats.totalSolveSeconds + (res.ok ? elapsedSec : 0),
      byDifficulty: {
        ...stats.byDifficulty,
        [difficulty]: {
          solved: prevDiff.solved + (res.ok ? 1 : 0),
          attempts: prevDiff.attempts + 1,
        },
      },
    };
    persist(nextState);

    if (res.ok) {
      setSolvedCurrent(true);
      let msg = `You made 24 in ${elapsedSec}s!`;
      try {
        const award = await apiAwardPoints('game-24', RULE_BY_DIFF[difficulty], `Solved 24 Game (${difficulty}): ${hand.cards.join(', ')}`);
        onPointsUpdated(award.platformPoints);
        msg = `You made 24 in ${elapsedSec}s! +${award.awarded} Platform Points earned.`;
      } catch {
        // Offline fallback
      }
      setFeedback({ ok: true, msg });
    } else {
      setFeedback({ ok: false, msg: res.error });
    }
  };

  const avgTime =
    stats.totalSolved > 0 ? `${Math.round(stats.totalSolveSeconds / stats.totalSolved)}s` : '—';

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
              <h1 className="font-bold text-sm">24 Game Applet</h1>
              <div className="text-[11px] text-slate-400">Use all 4 cards exactly once to equal 24</div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Solved: <strong>{stats.totalSolved}</strong>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700">
              <Timer className="w-3.5 h-3.5 text-sky-400" />
              Avg: <strong>{avgTime}</strong>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-amber-500/40 text-amber-300">
              <Flame className="w-3.5 h-3.5" />
              Streak: <strong>{stats.currentStreak}</strong>
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-[820px] w-full mx-auto p-4 space-y-4">
        {/* Difficulty Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
          <div className="flex items-center gap-1.5">
            {(['easy', 'medium', 'hard'] as Game24Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => dealNew(d)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  difficulty === d
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 text-xs font-mono text-slate-600">
            <span>Timer: <strong>{elapsedSec}s</strong></span>
            <button
              type="button"
              onClick={() => dealNew()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 font-sans font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" /> New Hand
            </button>
          </div>
        </div>

        {/* 4 Dealt Cards */}
        <div className="grid grid-cols-4 gap-3">
          {hand.cards.map((num, idx) => (
            <button
              key={`${idx}-${num}`}
              type="button"
              onClick={() => !solvedCurrent && setExpr((e) => `${e}${num}`)}
              className="aspect-[3/4] max-h-[150px] w-full rounded-2xl bg-white border-2 border-slate-300 hover:border-indigo-500 hover:shadow-md transition flex flex-col items-center justify-center shadow-xs cursor-pointer"
            >
              <span className="text-4xl font-black text-slate-900 tabular-nums">{num}</span>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 mt-1">Click to insert</span>
            </button>
          ))}
        </div>

        {/* Operator Keypad */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {['+', '−', '×', '÷', '(', ')'].map((op) => (
            <button
              key={op}
              type="button"
              onClick={() => !solvedCurrent && setExpr((e) => `${e} ${op} `)}
              className="w-12 h-10 rounded-lg bg-slate-900 hover:bg-slate-700 text-white font-bold text-lg cursor-pointer"
            >
              {op}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setExpr('')}
            className="px-3 h-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <Delete className="w-3.5 h-3.5" /> Clear
          </button>
        </div>

        {/* Expression Input */}
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              placeholder="e.g., (6 - 2) * (4 + 2)"
              aria-label="24 Game expression"
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              disabled={solvedCurrent}
            />
            {!solvedCurrent ? (
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer"
              >
                Check = 24
              </button>
            ) : (
              <button
                type="button"
                onClick={() => dealNew()}
                className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
              >
                Next Hand →
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Hint
            </button>
          </div>

          {showHint && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
              <strong>Hint:</strong> {hand.hint}
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-semibold flex items-center gap-2 ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.ok && <Award className="w-4 h-4 text-emerald-600 shrink-0" />}
              <span>{feedback.msg}</span>
            </div>
          )}
        </form>
      </main>
    </div>
  );
};
