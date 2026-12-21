import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  HelpCircle,
  Layers,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import { getTierById } from '../curriculum';
import { MathFormula, MathText } from './MathText';
import { evaluateSubmission, type EvaluationResult } from '../math/evaluator';
import type { SimulatorState } from '../state/store';

interface PracticeArenaProps {
  state: SimulatorState;
  selectedTierId: number;
  selectedModuleId: string;
  onSelectModule: (moduleId: string) => void;
  onAttempt: (details: {
    moduleId: string;
    problemIndex: number;
    isRoundingDrift: boolean;
    isCheckpointError?: boolean;
    enteredValue?: string;
    hint?: string;
  }) => void;
  onAddTime: (moduleId: string, seconds: number) => void;
  onPracticeWin: (moduleId: string, problemIndex: number, mpEarned: number, label: string) => void;
}

export const PracticeArena: React.FC<PracticeArenaProps> = ({
  state,
  selectedTierId,
  selectedModuleId,
  onSelectModule,
  onAttempt,
  onAddTime,
  onPracticeWin,
}) => {
  const tier = getTierById(selectedTierId);
  const activeModule =
    tier.modules.find((m) => m.id === selectedModuleId) ?? tier.modules[0];

  const [problemIndex, setProblemIndex] = useState(0);
  const [answerInput, setAnswerInput] = useState('');
  const [checkpointInput, setCheckpointInput] = useState('');
  const [paperChecked, setPaperChecked] = useState(false);
  const [exampleExpanded, setExampleExpanded] = useState(true);
  const [showBridge, setShowBridge] = useState(true);
  const [evalResult, setEvalResult] = useState<EvaluationResult | null>(null);
  const [checkpointResult, setCheckpointResult] = useState<EvaluationResult | null>(null);
  const [paperWarning, setPaperWarning] = useState(false);

  // Reset form when switching module or problem index
  useEffect(() => {
    setAnswerInput('');
    setCheckpointInput('');
    setPaperChecked(false);
    setEvalResult(null);
    setCheckpointResult(null);
    setPaperWarning(false);
    setExampleExpanded(problemIndex === 0);
  }, [activeModule.id, problemIndex]);

  useEffect(() => {
    setProblemIndex(0);
  }, [activeModule.id]);

  // Track active practice time spent on this skill (5-second ticks while tab visible)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        onAddTime(activeModule.id, 5);
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [activeModule.id, onAddTime]);

  const problem = useMemo(
    () => activeModule.generateProblem(state.studentCode, problemIndex),
    [activeModule, state.studentCode, problemIndex]
  );

  const progress = state.moduleProgress[activeModule.id];
  const isSolved = progress?.solvedIndices.includes(problemIndex) ?? false;
  const refresher = state.refresherQueue.find((r) => r.moduleId === activeModule.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!paperChecked) {
      setPaperWarning(true);
      return;
    }
    setPaperWarning(false);

    // If Stage 2 requires an intermediate checkpoint, validate it first
    if (problem.checkpointField) {
      const cpEval = evaluateSubmission(checkpointInput, problem.checkpointField.evaluation);
      setCheckpointResult(cpEval);
      if (cpEval.status === 'CONCEPTUAL_ERROR') {
        onAttempt({
          moduleId: activeModule.id,
          problemIndex,
          isRoundingDrift: false,
          isCheckpointError: true,
          enteredValue: checkpointInput.trim(),
          hint: cpEval.hint,
        });
        setEvalResult({
          status: 'CONCEPTUAL_ERROR',
          parsedInput: null,
          delta: null,
          message: 'Check your Intermediate Checkpoint before your final answer.',
          hint: cpEval.hint,
        });
        return;
      }
    } else {
      setCheckpointResult(null);
    }

    const res = evaluateSubmission(answerInput, problem.evaluation);
    setEvalResult(res);

    if (res.status === 'EXACT_MATCH') {
      onPracticeWin(
        activeModule.id,
        problemIndex,
        problem.masteryPointsReward,
        `Cleared ${problem.logEntryId} (${activeModule.title})`
      );
    } else {
      onAttempt({
        moduleId: activeModule.id,
        problemIndex,
        isRoundingDrift: res.status === 'ROUNDING_DRIFT',
        enteredValue: answerInput.trim(),
        hint: res.hint,
      });
    }
  };

  return (
    <div className="max-w-[1366px] mx-auto px-4 py-3 space-y-3">
      {/* Refresher Alert if missed in Live Simulator */}
      {refresher && (
        <div className="rounded-lg bg-amber-50 border border-amber-300 px-3.5 py-2 flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Targeted Refresher Active:</strong> {refresher.reason}. Complete{' '}
              <strong>{refresher.remaining}</strong> faded practice check(s) here to rebuild fluency.
            </span>
          </div>
        </div>
      )}

      {/* Module Selector + 3-Stage Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {tier.modules.map((mod) => {
            const mProg = state.moduleProgress[mod.id];
            const active = mod.id === activeModule.id;
            const solvedCount = mProg?.solvedIndices.length ?? 0;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectModule(mod.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span className="font-mono opacity-80">{mod.code}</span>
                <span className="hidden sm:inline">{mod.title}</span>
                <span
                  className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] ${
                    active ? 'bg-indigo-500 text-white' : solvedCount >= 3 ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {Math.min(solvedCount, 3)}/3
                </span>
              </button>
            );
          })}
        </div>

        {/* Problem Progression Tabs (P1 Full Example, P2 Partial Fade, P3 Paper Proof) */}
        <div className="flex items-center gap-1 text-[11px] font-semibold">
          {[
            { idx: 0, label: 'P1: Worked Pair' },
            { idx: 1, label: 'P2: Backward Fade' },
            { idx: 2, label: 'P3: Paper Proof' },
          ].map(({ idx, label }) => {
            const done = progress?.solvedIndices.includes(idx);
            const active = problemIndex === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setProblemIndex(idx)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : done
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {done && <CheckCircle2 className="w-3 h-3" />}
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 1366x768 two-column split: Data/Scaffolding Left, Paper-Proof Entry Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* LEFT COLUMN (7 cols): Bridge, Procedural Steps, Problem Data, Worked Example */}
        <div className="lg:col-span-7 space-y-3 min-w-0">
          {/* Algebra 1 -> Algebra 2 Bridge Card */}
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowBridge((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-2 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                <Layers className="w-4 h-4 text-indigo-600" />
                Algebra 1 → Algebra 2 Concept Bridge
                <span className="font-normal text-indigo-700">({activeModule.cengageRef} • {activeModule.ngpfRef})</span>
              </div>
              {showBridge ? <ChevronUp className="w-4 h-4 text-indigo-600" /> : <ChevronDown className="w-4 h-4 text-indigo-600" />}
            </button>
            {showBridge && (
              <div className="px-4 pb-3 pt-1 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                <div className="bg-white rounded-lg p-2.5 border border-indigo-100">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                    What You Know (Algebra 1)
                  </div>
                  <p className="text-slate-700">{activeModule.algebraBridge.algebra1Anchor}</p>
                </div>
                <div className="bg-white rounded-lg p-2.5 border border-indigo-200">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 mb-0.5">
                    The New Leap (Algebra 2)
                  </div>
                  <p className="text-slate-800">{activeModule.algebraBridge.algebra2Leap}</p>
                </div>
              </div>
            )}
          </div>

          {/* Problem Prompt & Individualized Data Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                  {problem.stage === 1 ? 'Stage 1: Guided Practice' : 'Stage 2: Independent Paper Proof'}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  +{problem.masteryPointsReward} MP on Exact Match
                </span>
              </div>
              <span className="text-xs bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-slate-800">
                <MathFormula value={activeModule.formulaDisplay} />
              </span>
            </div>

            <p className="text-sm font-medium text-slate-900 leading-relaxed">
              <MathText text={problem.prompt} />
            </p>

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {problem.dataFacts.map((fact) => (
                <div key={fact.label} className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                    {fact.label}
                  </div>
                  <div className="text-xs font-bold text-slate-900 tabular-nums mt-0.5">
                    {fact.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Reference Lookup Table (e.g., 2026 IRS Tax Brackets) */}
            {problem.referenceTable && (
              <div className="mt-3 border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-800">
                  {problem.referenceTable.title}
                </div>
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 text-left">
                      {problem.referenceTable.columns.map((col) => (
                        <th key={col} className="px-2.5 py-1 border-t border-slate-200 font-semibold">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {problem.referenceTable.rows.map((row, idx) => (
                      <tr key={idx} className="border-t border-slate-100">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-2.5 py-1 tabular-nums ${cIdx === 0 ? 'font-bold text-indigo-700' : 'text-slate-800 font-mono'}`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Procedural Step-by-Step Playbook */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-2">
              <ListChecks className="w-4 h-4 text-emerald-600" />
              Procedural Recipe — Copy & Follow on Paper
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeModule.proceduralSteps.map((step) => (
                <div key={step.stepNumber} className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {step.stepNumber}
                  </span>
                  <div className="text-xs leading-snug">
                    <span className="font-semibold text-slate-900">{step.title}: </span>
                    <span className="text-slate-600">{step.instruction}</span>
                    {step.formulaHint && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-200/70 text-[11px] text-slate-900 inline-block">
                        <MathFormula value={step.formulaHint} />
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Worked Example Pair (Full on P1, Collapsible on P2, Hidden on P3+) */}
          {problem.stage === 1 && (
            <div className="bg-amber-50/60 border border-amber-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setExampleExpanded((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <BookOpen className="w-4 h-4 text-amber-600" />
                  {problem.workedExample.title}
                  {problemIndex === 1 && (
                    <span className="text-[10px] font-normal bg-amber-200/70 text-amber-900 px-1.5 py-0.5 rounded">
                      Backward-Faded: Try first before expanding!
                    </span>
                  )}
                </div>
                {exampleExpanded ? <ChevronUp className="w-4 h-4 text-amber-700" /> : <ChevronDown className="w-4 h-4 text-amber-700" />}
              </button>
              {exampleExpanded && (
                <div className="px-4 pb-3 pt-1 text-xs space-y-1.5">
                  <div className="text-slate-700 italic">{problem.workedExample.scenario}</div>
                  <div className="space-y-1">
                    {problem.workedExample.steps.map((s) => (
                      <div key={s.label} className="bg-white rounded border border-amber-100 px-2.5 py-1.5 flex gap-2">
                        <span className="font-bold text-amber-800 shrink-0">{s.label}:</span>
                        <span className="font-mono text-slate-800">{s.work}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (5 cols): Paper Audit Log Badge & Answer Entry */}
        <div className="lg:col-span-5 space-y-3 min-w-0">
          <div className="bg-white border-2 border-slate-200 rounded-xl p-4 shadow-xs">
            {/* Prominent Paper Audit Log Badge */}
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 text-amber-300 font-mono text-xs font-bold">
                <ClipboardCheck className="w-3.5 h-3.5" />
                Log Entry #{problem.logEntryId}
              </div>
              {isSolved ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                  <CheckCircle2 className="w-4 h-4" />
                  Mastered
                </span>
              ) : (
                <span className="text-[11px] font-medium text-slate-500">
                  Label your notebook page!
                </span>
              )}
            </div>

            {/* Backward-Faded Pre-filled Steps */}
            {problem.prefilledSteps.length > 0 && (
              <div className="mb-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                  Pre-Filled Scaffold (Copy to Paper & Finish)
                </div>
                {problem.prefilledSteps.map((ps) => (
                  <div key={ps.label} className="rounded-lg bg-indigo-50 border border-indigo-100 px-3 py-1.5 text-xs">
                    <span className="font-bold text-indigo-800">{ps.label}: </span>
                    <span className="font-mono text-slate-800">{ps.work}</span>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {/* Intermediate Checkpoint input for Stage 2 Independent Paper Proof */}
              {problem.checkpointField && (
                <div>
                  <label htmlFor="checkpointInput" className="block text-xs font-semibold text-slate-700 mb-1">
                    {problem.checkpointField.label}
                  </label>
                  <input
                    id="checkpointInput"
                    type="text"
                    value={checkpointInput}
                    onChange={(e) => setCheckpointInput(e.target.value)}
                    placeholder={problem.checkpointField.placeholder}
                    className={`w-full rounded-lg border px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      checkpointResult?.status === 'EXACT_MATCH'
                        ? 'border-emerald-400 bg-emerald-50/40'
                        : checkpointResult?.status === 'CONCEPTUAL_ERROR'
                          ? 'border-rose-400 bg-rose-50/40'
                          : 'border-slate-300'
                    }`}
                  />
                </div>
              )}

              <div>
                <label htmlFor="finalAnswerInput" className="block text-xs font-semibold text-slate-700 mb-1">
                  {problem.answerLabel}
                </label>
                <input
                  id="finalAnswerInput"
                  type="text"
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  placeholder={problem.answerPlaceholder}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base font-mono font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Tip: Keep fractions like <code className="bg-slate-100 px-1 rounded">r/12</code> unrounded in calculator memory until the final answer.
                </p>
              </div>

              <label className={`flex items-start gap-2 text-xs cursor-pointer select-none p-2 rounded-lg border ${
                paperWarning
                  ? 'bg-amber-50 border-amber-400 text-amber-900'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}>
                <input
                  type="checkbox"
                  checked={paperChecked}
                  onChange={(e) => {
                    setPaperChecked(e.target.checked);
                    if (e.target.checked) setPaperWarning(false);
                  }}
                  className="mt-0.5 rounded border-slate-300 text-indigo-600"
                />
                <span>
                  I wrote out my work on paper under{' '}
                  <strong className="font-mono">#{problem.logEntryId}</strong> in my Paper Audit Log.
                </span>
              </label>
              {paperWarning && (
                <p className="text-[11px] font-semibold text-amber-700">
                  Check the box above first to confirm you wrote your steps in your Paper Audit Log!
                </p>
              )}

              {/* NO "Show Answer" button per project constitution */}
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 text-sm shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                Verify Paper Solution
                <Sparkles className="w-4 h-4" />
              </button>
            </form>

            {/* 3-Tier Diagnostic Feedback Banner */}
            {evalResult && (
              <div
                className={`mt-3 rounded-xl p-3 border text-xs space-y-1 ${
                  evalResult.status === 'EXACT_MATCH'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : evalResult.status === 'ROUNDING_DRIFT'
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  {evalResult.status === 'EXACT_MATCH' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  {evalResult.status === 'ROUNDING_DRIFT' && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />}
                  {evalResult.status === 'CONCEPTUAL_ERROR' && <HelpCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                  <span>
                    {evalResult.status === 'EXACT_MATCH'
                      ? 'Spot On! Exact Match'
                      : evalResult.status === 'ROUNDING_DRIFT'
                        ? 'Almost There — Early Rounding (No Penalty)'
                        : 'Check Your Setup on Paper'}
                  </span>
                </div>
                <p>{evalResult.message}</p>
                {evalResult.hint && (
                  <p className="pt-1 border-t border-current/15 font-medium">
                    Hint: {evalResult.hint}
                  </p>
                )}

                {evalResult.status === 'EXACT_MATCH' && problemIndex < 2 && (
                  <button
                    type="button"
                    onClick={() => setProblemIndex((i) => i + 1)}
                    className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                  >
                    Next: {problemIndex === 0 ? 'P2 Backward Fade' : 'P3 Paper Proof'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {evalResult.status === 'EXACT_MATCH' && problemIndex === 2 && (() => {
                  const modIdx = tier.modules.findIndex((m) => m.id === activeModule.id);
                  const nextMod = modIdx >= 0 && modIdx < tier.modules.length - 1 ? tier.modules[modIdx + 1] : null;
                  if (nextMod) {
                    return (
                      <button
                        type="button"
                        onClick={() => onSelectModule(nextMod.id)}
                        className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                      >
                        Next Module: {nextMod.code} ({nextMod.title})
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    );
                  }
                  return (
                    <div className="mt-2 pt-2 border-t border-emerald-200 font-semibold text-emerald-800">
                      Module complete! Head to <strong>Live Simulator</strong> for real-world decisions{state.masteryPoints >= tier.mpToComplete ? ' or open Checkpoints to print your dossier!' : '.'}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Grading Band Legend */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 grid grid-cols-3 gap-2">
            <div>
              <div className="font-bold text-emerald-700">EXACT (±$0.02)</div>
              <div>100% MP awarded</div>
            </div>
            <div>
              <div className="font-bold text-amber-700">ROUNDING DRIFT</div>
              <div>0 penalty + coaching</div>
            </div>
            <div>
              <div className="font-bold text-rose-700">CONCEPTUAL</div>
              <div>Targeted hint, retry</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
