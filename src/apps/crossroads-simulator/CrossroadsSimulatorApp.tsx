import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  HelpCircle,
  LayoutGrid,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiAwardPoints, apiGetAppState, apiSaveAppState } from '../../api/client';
import { CROSSROADS_CHAPTERS, getChapterById } from './chapters';
import {
  D,
  PERSONA_PRESETS,
  computeCfpbScore,
  computeTotals,
  createInitialCrossroadsState,
  fmtUsd,
  normalizeCrossroadsState,
  round2,
  shouldAwardMilestone,
  type CrossroadsSimulatorState,
  type PersonaPreset,
} from './engine';
import { Act1Chapter1, Act2Chapter4, Act3Chapter7, Act4Chapter10 } from './labRegistry';
import {
  GUEST_MODE_REMINDER,
  NGPF_RESOURCES,
  getResourcesForChapter,
} from './ngpfResources';
import type { ChapterCompletionPayload } from './labs/types';

interface CrossroadsSimulatorAppProps {
  accountNumber: string;
  onBack: () => void;
  onPointsUpdated: (newPoints: number) => void;
}

export const CrossroadsSimulatorApp: React.FC<CrossroadsSimulatorAppProps> = ({
  accountNumber,
  onBack,
  onPointsUpdated,
}) => {
  const [state, setState] = useState<CrossroadsSimulatorState>(() =>
    createInitialCrossroadsState(accountNumber)
  );
  const [loaded, setLoaded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chapter' | 'all'>('chapter');
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [toast, setToast] = useState<string | null>(null);
  const skipSaveRef = useRef(true);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    let active = true;
    skipSaveRef.current = true;
    apiGetAppState<CrossroadsSimulatorState>('crossroads-simulator')
      .then((res) => {
        if (!active) return;
        const normalized = res.state
          ? normalizeCrossroadsState(res.state, accountNumber)
          : createInitialCrossroadsState(accountNumber);
        setState(normalized);
      })
      .catch(() => {
        if (!active) return;
        setState(createInitialCrossroadsState(accountNumber));
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [accountNumber]);

  useEffect(() => {
    if (!loaded) return;
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    apiSaveAppState('crossroads-simulator', state).catch(() => {});
  }, [state, loaded]);

  const chapter = getChapterById(state.currentChapter);
  const totals = useMemo(() => computeTotals(state), [state]);
  const chapterResources = useMemo(() => getResourcesForChapter(chapter.id), [chapter.id]);
  const drawerResources = drawerTab === 'chapter' ? chapterResources : NGPF_RESOURCES;

  const awardIfNew = async (currentState: CrossroadsSimulatorState, ruleKey: string, scope: string, reason: string) => {
    const check = shouldAwardMilestone(currentState, ruleKey, scope);
    if (!check.awarded) return null;
    try {
      const res = await apiAwardPoints('crossroads-simulator', ruleKey, reason);
      onPointsUpdated(res.platformPoints);
      return { key: check.key, awarded: res.awarded, symbol: res.currencySymbol };
    } catch {
      return null;
    }
  };

  const handleCompleteChapter = (payload: ChapterCompletionPayload) => {
    const prevTotals = computeTotals(state);
    const nextChecking = round2(D(state.cashChecking).plus(payload.cashCheckingDelta ?? '0'));
    const nextSavings = round2(D(state.cashSavings).plus(payload.cashSavingsDelta ?? '0'));
    const nextHsa = round2(D(state.hsaBalance).plus(payload.hsaDelta ?? '0'));
    const next401k = round2(D(state.retirement401k).plus(payload.retirementDelta ?? '0'));
    const nextBrok = round2(D(state.investmentBrokerage).plus(payload.brokerageDelta ?? '0'));
    const nextCc = payload.creditCardBalanceSet ?? state.creditCardBalance;
    const nextAuto = payload.autoLoanBalanceSet ?? state.autoLoanBalance;
    const nextStud = payload.studentLoanBalanceSet ?? state.studentLoanBalance;
    const nextScore = Math.max(300, Math.min(850, state.creditScore + (payload.creditScoreDelta ?? 0)));

    const draftNext: CrossroadsSimulatorState = {
      ...state,
      age: Math.max(state.age, payload.ageAfter),
      cashChecking: nextChecking.toFixed(2),
      cashSavings: nextSavings.toFixed(2),
      hsaBalance: nextHsa.toFixed(2),
      retirement401k: next401k.toFixed(2),
      investmentBrokerage: nextBrok.toFixed(2),
      creditCardBalance: nextCc,
      autoLoanBalance: nextAuto,
      studentLoanBalance: nextStud,
      creditScore: nextScore,
      annualSalary: payload.annualSalarySet ?? state.annualSalary,
      employerMatchPct: payload.employerMatchPctSet ?? state.employerMatchPct,
      postHsPath: payload.postHsPath ?? state.postHsPath,
      healthPlan: payload.healthPlan ?? state.healthPlan,
      completedChapters: [...new Set([...state.completedChapters, payload.chapterId])].sort((a, b) => a - b),
      completedAt: payload.chapterId === 12 ? state.completedAt ?? new Date().toISOString() : state.completedAt,
    };

    const nextTotals = computeTotals(draftNext);
    const cashDelta = round2(nextTotals.cashTotal.minus(prevTotals.cashTotal));
    const nwDelta = round2(nextTotals.netWorth.minus(prevTotals.netWorth));

    // Update skill stats
    const updatedSkills = { ...state.skillStats };
    const touchSkill = (skillId: typeof payload.skillId, isPrimary: boolean) => {
      const cur = updatedSkills[skillId];
      const nextMistakes = { ...cur.mistakes };
      if (!payload.isOptimal && payload.mistakeTag) {
        nextMistakes[payload.mistakeTag] = (nextMistakes[payload.mistakeTag] ?? 0) + 1;
      }
      updatedSkills[skillId] = {
        attempts: cur.attempts + 1,
        optimal: cur.optimal + (payload.isOptimal ? 1 : 0),
        spiralDepth: isPrimary ? Math.max(cur.spiralDepth, Math.ceil(payload.chapterId / 3)) : cur.spiralDepth,
        mistakes: nextMistakes,
      };
    };
    touchSkill(payload.skillId, true);
    if (payload.secondarySkillId) touchSkill(payload.secondarySkillId, false);

    const newLog = [
      ...state.decisionLog,
      {
        chapterId: payload.chapterId,
        stepTitle: payload.stepTitle,
        choiceLabel: payload.choiceLabel,
        skillId: payload.skillId,
        isOptimal: payload.isOptimal,
        mistakeTag: payload.mistakeTag,
        cashDelta: fmtUsd(cashDelta, true),
        netWorthDelta: fmtUsd(nwDelta, true),
        timestamp: new Date().toISOString(),
      },
    ];

    const historyWithoutCh = state.netWorthHistory.filter((p) => p.chapter !== payload.chapterId);
    const newHistory = [
      ...historyWithoutCh,
      {
        chapter: payload.chapterId,
        age: draftNext.age,
        label: `Ch ${payload.chapterId}`,
        netWorth: nextTotals.netWorth.toNumber(),
        cash: nextTotals.cashTotal.toNumber(),
        debt: nextTotals.debtTotal.toNumber(),
        investments: nextTotals.investmentsTotal.toNumber(),
      },
    ].sort((a, b) => a.chapter - b.chapter);

    draftNext.skillStats = updatedSkills;
    draftNext.decisionLog = newLog;
    draftNext.netWorthHistory = newHistory;
    draftNext.cfpbScore = computeCfpbScore(draftNext);

    setState(draftNext);

    // Award Omega (ω) idempotently for chapter completion + optional bonus rule
    void (async () => {
      const gained: string[] = [];
      const awardedKeys: Record<string, boolean> = {};
      const chAward = await awardIfNew(
        state,
        'crossroads_chapter_complete',
        `ch${payload.chapterId}`,
        `Completed Crossroads Chapter ${payload.chapterId}`
      );
      if (chAward) {
        awardedKeys[chAward.key] = true;
        gained.push(`+${chAward.symbol}${chAward.awarded}`);
      }
      if (payload.bonusRuleKey) {
        const bonusAward = await awardIfNew(
          state,
          payload.bonusRuleKey,
          `ch${payload.chapterId}`,
          payload.bonusReason ?? `Crossroads milestone in Chapter ${payload.chapterId}`
        );
        if (bonusAward) {
          awardedKeys[bonusAward.key] = true;
          gained.push(`+${bonusAward.symbol}${bonusAward.awarded}`);
        }
      }
      if (payload.chapterId === 12 && payload.bonusRuleKey !== 'crossroads_semester_capstone') {
        const capAward = await awardIfNew(
          state,
          'crossroads_semester_capstone',
          'all',
          'Completed all 12 Crossroads chapters'
        );
        if (capAward) {
          awardedKeys[capAward.key] = true;
          gained.push(`+${capAward.symbol}${capAward.awarded}`);
        }
      }
      if (Object.keys(awardedKeys).length > 0) {
        setState((prev) => ({
          ...prev,
          awardedMilestones: { ...prev.awardedMilestones, ...awardedKeys },
        }));
        flash(`Earned ${gained.join(' & ')} Omega!`);
      }
    })();
  };

  const handleAdvance = () => {
    setHintLevel(0);
    setState((prev) => ({
      ...prev,
      currentChapter: Math.min(12, prev.currentChapter + 1),
      viewMode: 'story',
    }));
  };

  const selectChapter = (id: number) => {
    setHintLevel(0);
    setState((prev) => ({ ...prev, currentChapter: id, viewMode: 'story' }));
  };

  const setPersona = (p: PersonaPreset) => {
    setState((prev) => ({ ...prev, persona: p }));
  };

  const renderLab = () => {
    const props = {
      chapter,
      state,
      accountNumber,
      onComplete: handleCompleteChapter,
      onAdvance: handleAdvance,
      isCompleted: state.completedChapters.includes(chapter.id),
    };
    if (chapter.id <= 3) return <Act1Chapter1 {...props} />;
    if (chapter.id <= 6) return <Act2Chapter4 {...props} />;
    if (chapter.id <= 9) return <Act3Chapter7 {...props} />;
    return <Act4Chapter10 {...props} />;
  };

  if (!loaded) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-sm text-slate-600">
        Loading your Crossroads journey...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#0f172a] overflow-x-hidden flex flex-col">
      {/* Compact Header */}
      <header className="bg-white border-b border-[#e2e8f0] sticky top-0 z-20">
        <div className="max-w-[1366px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Dashboard
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-black leading-tight">Crossroads</div>
                <div className="text-[11px] text-slate-500 leading-tight">
                  12-Chapter Journey • Earns <span className="font-bold text-emerald-700">ω</span> Omega
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Fictional persona selector */}
            <div className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-xs">
              <span className="text-slate-500 font-medium">Story:</span>
              <select
                value={state.persona}
                onChange={(e) => setPersona(e.target.value as PersonaPreset)}
                className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                {PERSONA_PRESETS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            {/* View mode toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, viewMode: 'story' }))}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  state.viewMode === 'story' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                Spiral Story
              </button>
              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, viewMode: 'unit-map' }))}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md cursor-pointer ${
                  state.viewMode === 'unit-map' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <LayoutGrid className="w-3 h-3" />
                Unit Map
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              NGPF Companion
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-4 right-4 z-40 bg-slate-900 text-emerald-300 text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg border border-emerald-500/40 flex items-center gap-2">
          <Sparkles className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* Main 12-Column Layout (1366x768 Zero Horizontal Scroll) */}
      <main className="flex-1 max-w-[1366px] w-full mx-auto px-4 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 4 Columns: Persistent Life Ledger */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-4 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Persistent Life Ledger
                </div>
                <div className="text-lg font-black text-slate-900">
                  {state.persona} • Age {state.age}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase font-bold text-slate-400">Net Worth</div>
                <div className={`text-lg font-black font-mono ${totals.netWorth.isNegative() ? 'text-rose-700' : 'text-emerald-700'}`}>
                  {fmtUsd(totals.netWorth)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="bg-[#FAF8F5] border border-slate-200 rounded-xl p-2.5">
                <div className="text-slate-500 text-[10px] font-semibold">Cash</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5">{fmtUsd(totals.cashTotal)}</div>
              </div>
              <div className="bg-[#FAF8F5] border border-slate-200 rounded-xl p-2.5">
                <div className="text-slate-500 text-[10px] font-semibold">Invested</div>
                <div className="font-mono font-bold text-emerald-700 mt-0.5">{fmtUsd(totals.investmentsTotal)}</div>
              </div>
              <div className="bg-[#FAF8F5] border border-slate-200 rounded-xl p-2.5">
                <div className="text-slate-500 text-[10px] font-semibold">Debt</div>
                <div className="font-mono font-bold text-rose-700 mt-0.5">{fmtUsd(totals.debtTotal)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="border border-slate-200 rounded-xl p-2.5">
                <div className="flex items-center justify-between text-slate-500 text-[10px] font-semibold">
                  <span>Credit Score</span>
                  <span className="font-mono font-bold text-slate-900">{state.creditScore}</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${Math.max(5, ((state.creditScore - 300) / 550) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="border border-slate-200 rounded-xl p-2.5">
                <div className="flex items-center justify-between text-slate-500 text-[10px] font-semibold">
                  <span>Resilience</span>
                  <span className="font-mono font-bold text-slate-900">{state.cfpbScore}/100</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all"
                    style={{ width: `${state.cfpbScore}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Compact Net Worth Chart */}
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                Net Worth Timeline
              </div>
              <div className="h-28 w-full bg-[#FAF8F5] border border-slate-200 rounded-xl p-1.5">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={state.netWorthHistory}>
                    <XAxis dataKey="label" tick={{ fontSize: 9 }} />
                    <YAxis hide domain={['auto', 'auto']} />
                    <Tooltip formatter={(val: number) => fmtUsd(val)} />
                    <Area type="monotone" dataKey="netWorth" stroke="#059669" fill="#d1fae5" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chapter Progress Pills */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                <span>Chapters Completed</span>
                <span className="font-mono text-emerald-700">{state.completedChapters.length} / 12</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {CROSSROADS_CHAPTERS.map((c) => {
                  const done = state.completedChapters.includes(c.id);
                  const active = state.currentChapter === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectChapter(c.id)}
                      className={`h-8 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : done
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'
                      }`}
                      title={`Ch ${c.id}: ${c.title}`}
                    >
                      {done && !active ? '✓' : c.id}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        {/* Right 8 Columns: Active Chapter Workbench OR Unit Map */}
        <section className="lg:col-span-8">
          {state.viewMode === 'unit-map' ? (
            <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 shadow-sm space-y-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">NGPF Unit Map</h2>
                <p className="text-xs text-slate-600 mt-0.5">Jump directly to any chapter across all four acts.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {CROSSROADS_CHAPTERS.map((c) => {
                  const done = state.completedChapters.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectChapter(c.id)}
                      className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                        done ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200 bg-white hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <span>Chapter {c.id} • Age {c.age}</span>
                        {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                      </div>
                      <div className="font-bold text-sm text-slate-900 mt-1">{c.title}</div>
                      <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">{c.ngpfUnit}</div>
                      <p className="text-xs text-slate-600 mt-1">{c.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#e2e8f0] rounded-2xl p-5 shadow-sm space-y-5">
              {/* Step 1: Briefing */}
              <div className="space-y-2 border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                    {chapter.actTitle} • Chapter {chapter.id} of 12
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">{chapter.ngpfUnit}</span>
                </div>
                <h1 className="text-xl font-black text-slate-900">{chapter.title}</h1>
                <p className="text-sm text-slate-700 leading-relaxed">{chapter.briefing}</p>
                <div className="bg-blue-50 border border-blue-200 rounded-xl px-3.5 py-2.5 text-xs text-blue-950 font-medium">
                  <strong>Think about it:</strong> {chapter.guidingQuestion}
                </div>
              </div>

              {/* 2-Level Non-Spoiling Hints */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHintLevel((prev) => (prev === 0 ? 1 : prev === 1 ? 2 : 0))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  {hintLevel === 0 ? 'Show Hint 1' : hintLevel === 1 ? 'Show Hint 2' : 'Hide Hints'}
                </button>
                {hintLevel >= 1 && (
                  <span className="text-xs text-amber-900 bg-amber-50/70 border border-amber-200/80 rounded-lg px-2.5 py-1">
                    <strong>Hint 1:</strong> {chapter.hints[0]}
                  </span>
                )}
                {hintLevel >= 2 && (
                  <span className="text-xs text-amber-900 bg-amber-50/70 border border-amber-200/80 rounded-lg px-2.5 py-1">
                    <strong>Hint 2:</strong> {chapter.hints[1]}
                  </span>
                )}
              </div>

              {/* Steps 2–4: Interactive Chapter Lab */}
              {renderLab()}
            </div>
          )}
        </section>
      </main>

      {/* Slide-Over NGPF Companion Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-black text-base text-slate-900">NGPF Companion Games</h3>
                <p className="text-xs text-slate-500">Optional practice links aligned to each chapter</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 pt-3 space-y-3">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 font-medium">
                {GUEST_MODE_REMINDER}
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setDrawerTab('chapter')}
                  className={`px-3 py-1 rounded-md cursor-pointer ${drawerTab === 'chapter' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                >
                  Chapter {chapter.id}
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('all')}
                  className={`px-3 py-1 rounded-md cursor-pointer ${drawerTab === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                >
                  All Units
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {drawerResources.map((r) => (
                <div key={r.id} className="border border-slate-200 rounded-xl p-3.5 space-y-1.5 bg-[#FAF8F5]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900">{r.title}</span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                      {r.category}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-700">{r.ngpfUnit}</div>
                  <p className="text-xs text-slate-600">{r.summary}</p>
                  {r.sensitiveTopicNotice && (
                    <div className="flex items-start gap-1.5 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Heads up: This game covers sudden poverty and hard choices. If you prefer another budgeting game, try{' '}
                        <strong>{r.alternativeSuggestion}</strong> instead.
                      </span>
                    </div>
                  )}
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline pt-1"
                  >
                    Open in new tab <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
