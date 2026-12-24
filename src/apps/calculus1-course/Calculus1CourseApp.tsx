import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Eye,
  FileUp,
  GripHorizontal,
  HelpCircle,
  ListChecks,
  Minimize2,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  PictureInPicture2,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { apiAwardPoints, apiGetAppState, apiSaveAppState } from '../../api/client';
import { MathFormula, MathText } from '../../components/MathText';
import { StudentPaperWorkPanel } from '../../components/StudentPaperWorkPanel';
import {
  CALCULUS1_CHAPTERS,
  CALCULUS1_UNITS,
  CALCULUS1_VIDEO_ID,
  formatDuration,
  getChapterById,
  getChaptersByUnit,
  type Calculus1UnitId,
} from './chapters';
import {
  applyPracticeResult,
  applyVideoTick,
  createInitialCalculus1State,
  generateChapterProblem,
  gradeProblemSubmission,
  normalizeCalculus1State,
  type Calculus1CourseState,
  type PendingAward,
} from './engine';
import { CALC1_THUMB_MANIFEST } from './thumbManifest';

export interface Calculus1CourseAppProps {
  onBack: () => void;
  onPointsUpdated: (newPoints: number) => void;
  accountNumber?: string;
}

type StudyTab = 'concept' | 'example' | 'practice' | 'paperwork';
type DockSize = 'compact' | 'standard' | 'wide';

interface YoutubePlayerLike {
  cueVideoById: (opts: { videoId: string; startSeconds: number; endSeconds: number }) => void;
  loadVideoById: (opts: { videoId: string; startSeconds: number; endSeconds: number }) => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  pauseVideo: () => void;
  getCurrentTime: () => number;
  setPlaybackRate: (rate: number) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: {
          videoId: string;
          host?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
          };
        }
      ) => YoutubePlayerLike;
      PlayerState?: { PLAYING: number; PAUSED: number; ENDED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const QUICK_INSERTS = ['^', 'sqrt()', 'pi', 'inf', 'DNE', '+ C'];
const SPEEDS = [0.75, 1, 1.25, 1.5];

const DOCK_GRID_CLASSES: Record<DockSize, { player: string; study: string }> = {
  compact: { player: 'xl:col-span-4', study: 'xl:col-span-8' },
  standard: { player: 'xl:col-span-5', study: 'xl:col-span-7' },
  wide: { player: 'xl:col-span-6', study: 'xl:col-span-6' },
};

function isProseAnswer(text: string): boolean {
  return /\b(?!lim\b|sin\b|cos\b|tan\b|sec\b|csc\b|cot\b|ln\b|log\b|exp\b|inf\b|pi\b|DNE\b)[a-zA-Z]{2,}\s+[a-zA-Z]{2,}/.test(text);
}

function clampFloatPos(x: number, y: number, width: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(8, window.innerWidth - width - 12);
  const maxY = Math.max(56, window.innerHeight - 200);
  return {
    x: Math.max(8, Math.min(maxX, x)),
    y: Math.max(56, Math.min(maxY, y)),
  };
}

export const Calculus1CourseApp: React.FC<Calculus1CourseAppProps> = ({
  onBack,
  onPointsUpdated,
  accountNumber,
}) => {
  const [state, setState] = useState<Calculus1CourseState>(() => createInitialCalculus1State());
  const [loaded, setLoaded] = useState(false);
  const [activeChapterId, setActiveChapterId] = useState('u1-ch01');
  const [studyTab, setStudyTab] = useState<StudyTab>('concept');
  const [railOpen, setRailOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 1024
  );
  const [expandedUnits, setExpandedUnits] = useState<Record<Calculus1UnitId, boolean>>({
    'unit-1': true,
    'unit-2': false,
    'unit-3': false,
    'unit-4': false,
    'unit-5': false,
  });
  const [search, setSearch] = useState('');
  const [thumbFallback, setThumbFallback] = useState(false);

  // Resizable & floating pop-out video player state
  const [dockSize, setDockSize] = useState<DockSize>('standard');
  const [isPoppedOut, setIsPoppedOut] = useState(false);
  const [floatWidth, setFloatWidth] = useState(460);
  const [floatPos, setFloatPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 800, y: 360 };
    return clampFloatPos(window.innerWidth - 488, window.innerHeight - 390, 460);
  });
  const [isInteracting, setIsInteracting] = useState(false);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
  } | null>(null);

  // Practice state
  const [answerInput, setAnswerInput] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad' | 'warn'; text: string } | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [attemptCountHere, setAttemptCountHere] = useState(0);
  const [solutionRevealed, setSolutionRevealed] = useState(false);
  const [chapterFinishedBanner, setChapterFinishedBanner] = useState(false);
  const [paperBadge, setPaperBadge] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Video player refs (single persistent DOM node across docked/floating toggles)
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YoutubePlayerLike | null>(null);
  const playerReadyRef = useRef(false);
  const isPlayingRef = useRef(false);
  const pendingSeekGuardRef = useRef<number | null>(null);
  const activeChapterRef = useRef(getChapterById('u1-ch01'));
  const playbackRateRef = useRef(1);
  const skipSaveRef = useRef(true);

  const chapter = useMemo(() => getChapterById(activeChapterId), [activeChapterId]);
  activeChapterRef.current = chapter;
  playbackRateRef.current = state.playbackRate;

  const skill = state.skills[chapter.id] ?? {
    attempts: 0,
    correct: 0,
    currentStreak: 0,
    bestStreak: 0,
    mastered: false,
    problemCursor: 0,
    errorHistory: [],
  };
  const videoProg = state.videoProgress[chapter.id] ?? {
    watched: false,
    watchedSeconds: 0,
    lastPositionSeconds: chapter.startSeconds,
  };
  const chapterDuration = Math.max(1, chapter.endSeconds - chapter.startSeconds);
  const watchPct = videoProg.watched
    ? 100
    : Math.min(99, Math.round((videoProg.watchedSeconds / Math.max(10, Math.floor(chapterDuration * 0.8))) * 100));

  const problem = useMemo(
    () => generateChapterProblem(chapter.id, accountNumber, skill.problemCursor),
    [chapter.id, accountNumber, skill.problemCursor]
  );

  const thumbEntry = CALC1_THUMB_MANIFEST[chapter.id] ?? {
    primary: `/assets/calculus1/thumbs/ch-${String(chapter.chapterNumber).padStart(2, '0')}.svg`,
    fallbackSvg: `/assets/calculus1/thumbs/ch-${String(chapter.chapterNumber).padStart(2, '0')}.svg`,
  };

  // Drag & corner resize listeners for the floating video dialog
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (d.mode === 'move') {
        const next = clampFloatPos(d.origX + (e.clientX - d.startX), d.origY + (e.clientY - d.startY), floatWidth);
        setFloatPos(next);
      } else {
        const maxW = typeof window === 'undefined' ? 900 : Math.min(900, window.innerWidth - 24);
        const nextW = Math.max(320, Math.min(maxW, Math.round(d.origW + (e.clientX - d.startX))));
        setFloatWidth(nextW);
        setFloatPos((prev) => clampFloatPos(prev.x, prev.y, nextW));
      }
    };
    const onUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        setIsInteracting(false);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [floatWidth]);

  const startDragMove = (e: React.PointerEvent) => {
    if (!isPoppedOut) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    dragRef.current = {
      mode: 'move',
      startX: e.clientX,
      startY: e.clientY,
      origX: floatPos.x,
      origY: floatPos.y,
      origW: floatWidth,
    };
    setIsInteracting(true);
  };

  const startDragResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      mode: 'resize',
      startX: e.clientX,
      startY: e.clientY,
      origX: floatPos.x,
      origY: floatPos.y,
      origW: floatWidth,
    };
    setIsInteracting(true);
  };

  const adjustFloatWidth = (delta: number) => {
    const maxW = typeof window === 'undefined' ? 900 : Math.min(900, window.innerWidth - 24);
    const nextW = Math.max(320, Math.min(maxW, floatWidth + delta));
    setFloatWidth(nextW);
    setFloatPos((prev) => clampFloatPos(prev.x, prev.y, nextW));
  };

  const handleTogglePopOut = () => {
    if (!isPoppedOut) {
      setFloatPos(clampFloatPos(window.innerWidth - floatWidth - 28, Math.max(72, window.innerHeight - 400), floatWidth));
      setIsPoppedOut(true);
    } else {
      setIsPoppedOut(false);
    }
  };

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }, []);

  const triggerAwards = useCallback(
    async (awards: PendingAward[]) => {
      if (awards.length === 0) return;
      const markedKeys: Record<string, boolean> = {};
      let gainedTotal = 0;
      for (const a of awards) {
        try {
          const res = await apiAwardPoints('calculus1-course', a.ruleKey, a.reason);
          gainedTotal += res.awarded;
          onPointsUpdated(res.platformPoints);
          if (a.milestoneKey) markedKeys[a.milestoneKey] = true;
        } catch {
          // Ignore network blip
        }
      }
      if (Object.keys(markedKeys).length > 0) {
        setState((prev) => ({
          ...prev,
          awardedMilestones: { ...prev.awardedMilestones, ...markedKeys },
        }));
      }
      if (gainedTotal > 0) {
        flash(`Earned +σ${gainedTotal} Sigma!`);
      }
    },
    [flash, onPointsUpdated]
  );

  useEffect(() => {
    let mounted = true;
    skipSaveRef.current = true;
    apiGetAppState<Calculus1CourseState>('calculus1-course')
      .then((res) => {
        if (!mounted) return;
        const norm = normalizeCalculus1State(res.state);
        setState(norm);
        setActiveChapterId(norm.lastOpenedChapterId);
        const lastCh = getChapterById(norm.lastOpenedChapterId);
        setExpandedUnits((prev) => ({ ...prev, [lastCh.unitId]: true }));
      })
      .catch(() => {
        if (!mounted) return;
        setState(createInitialCalculus1State());
      })
      .finally(() => {
        if (mounted) setLoaded(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    apiSaveAppState('calculus1-course', state).catch(() => {});
  }, [state, loaded]);

  useEffect(() => {
    setThumbFallback(false);
    setAnswerInput('');
    setFeedback(null);
    setHintLevel(0);
    setAttemptCountHere(0);
    setSolutionRevealed(false);
    setChapterFinishedBanner(false);
    pendingSeekGuardRef.current = chapter.startSeconds;

    if (playerReadyRef.current && playerRef.current) {
      try {
        playerRef.current.cueVideoById({
          videoId: CALCULUS1_VIDEO_ID,
          startSeconds: chapter.startSeconds,
          endSeconds: chapter.endSeconds,
        });
      } catch {
        // Ignore if not ready
      }
    }
  }, [chapter.id, chapter.startSeconds, chapter.endSeconds]);

  useEffect(() => {
    if (!loaded || !playerContainerRef.current) return;
    let cancelled = false;

    const initPlayer = () => {
      if (cancelled || !playerContainerRef.current || !window.YT?.Player || playerRef.current) return;
      try {
        playerRef.current = new window.YT.Player(playerContainerRef.current, {
          videoId: CALCULUS1_VIDEO_ID,
          host: 'https://www.youtube-nocookie.com',
          playerVars: {
            rel: 0,
            playsinline: 1,
            start: activeChapterRef.current.startSeconds,
            end: activeChapterRef.current.endSeconds,
          },
          events: {
            onReady: () => {
              playerReadyRef.current = true;
              try {
                playerRef.current?.setPlaybackRate(playbackRateRef.current);
              } catch {
                // Ignore
              }
            },
            onStateChange: (e) => {
              const playing = e.data === 1;
              isPlayingRef.current = playing;
              if (playing && playerRef.current) {
                const target = pendingSeekGuardRef.current;
                const chNow = activeChapterRef.current;
                if (target !== null) {
                  pendingSeekGuardRef.current = null;
                  const cur = playerRef.current.getCurrentTime?.() ?? target;
                  if (cur < target - 2 || cur > chNow.endSeconds) {
                    playerRef.current.seekTo(target, true);
                  }
                }
                try {
                  playerRef.current.setPlaybackRate(playbackRateRef.current);
                } catch {
                  // Ignore
                }
              }
            },
          },
        });
      } catch {
        // Gracefully tolerate offline/blocked video hosts
      }
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const existing = document.getElementById('yt-calc1-loader');
      if (!existing) {
        const tag = document.createElement('script');
        tag.id = 'yt-calc1-loader';
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.body.appendChild(tag);
      }
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        initPlayer();
      };
    }

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
      playerReadyRef.current = false;
    };
  }, [loaded]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!isPlayingRef.current || !playerRef.current) return;
      const chNow = activeChapterRef.current;
      let cur = chNow.startSeconds;
      try {
        cur = playerRef.current.getCurrentTime?.() ?? chNow.startSeconds;
      } catch {
        return;
      }
      if (cur >= chNow.endSeconds) {
        try {
          playerRef.current.pauseVideo();
        } catch {
          // Ignore
        }
        isPlayingRef.current = false;
        setChapterFinishedBanner(true);
      }
      setState((prev) => {
        const res = applyVideoTick(prev, chNow.id, 1, cur, cur >= chNow.endSeconds - 3);
        if (res.award) void triggerAwards([res.award]);
        return res.nextState;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [triggerAwards]);

  const openChapter = (id: string) => {
    const ch = getChapterById(id);
    setActiveChapterId(ch.id);
    setExpandedUnits((prev) => ({ ...prev, [ch.unitId]: true }));
    setState((prev) => ({ ...prev, lastOpenedChapterId: ch.id }));
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setRailOpen(false);
    }
  };

  const handlePlayChapter = () => {
    setChapterFinishedBanner(false);
    pendingSeekGuardRef.current = chapter.startSeconds;
    try {
      playerRef.current?.loadVideoById({
        videoId: CALCULUS1_VIDEO_ID,
        startSeconds: chapter.startSeconds,
        endSeconds: chapter.endSeconds,
      });
    } catch {
      // Offline fallback
    }
  };

  const handleRestartChapter = () => {
    setChapterFinishedBanner(false);
    pendingSeekGuardRef.current = chapter.startSeconds;
    try {
      playerRef.current?.seekTo(chapter.startSeconds, true);
    } catch {
      // Ignore
    }
  };

  const handleSetSpeed = (rate: number) => {
    setState((prev) => ({ ...prev, playbackRate: rate }));
    try {
      playerRef.current?.setPlaybackRate(rate);
    } catch {
      // Ignore
    }
  };

  const handleMarkWatched = () => {
    const res = applyVideoTick(state, chapter.id, 0, chapter.endSeconds, true);
    setState(res.nextState);
    if (res.award) {
      void triggerAwards([res.award]);
    } else {
      flash(`Chapter ${chapter.chapterNumber} marked watched.`);
    }
  };

  const handleCheckAnswer = (submittedOverride?: string) => {
    const value = submittedOverride ?? answerInput;
    const outcome = gradeProblemSubmission(problem, value);
    if (outcome.isParseError) {
      setFeedback({ kind: 'warn', text: outcome.parseMessage ?? outcome.feedback });
      return;
    }

    const res = applyPracticeResult(state, chapter.id, outcome, value, solutionRevealed);
    setState(res.nextState);
    if (res.awards.length > 0) void triggerAwards(res.awards);

    if (outcome.correct) {
      setFeedback({
        kind: 'ok',
        text: solutionRevealed
          ? 'Correct! (Reviewed — does not count toward points.)'
          : outcome.feedback,
      });
      setAttemptCountHere(0);
      setHintLevel(0);
      setSolutionRevealed(false);
      setAnswerInput('');
    } else {
      setAttemptCountHere((c) => c + 1);
      setFeedback({ kind: 'bad', text: outcome.feedback });
    }
  };

  const handleRevealSolution = () => {
    setSolutionRevealed(true);
    setFeedback({
      kind: 'warn',
      text: 'Worked solution shown below. Try a fresh problem to earn mastery points.',
    });
  };

  const handleNextProblem = () => {
    setState((prev) => {
      const cur = prev.skills[chapter.id] ?? {
        attempts: 0,
        correct: 0,
        currentStreak: 0,
        bestStreak: 0,
        mastered: false,
        problemCursor: 0,
        errorHistory: [],
      };
      return {
        ...prev,
        skills: {
          ...prev.skills,
          [chapter.id]: { ...cur, problemCursor: cur.problemCursor + 1 },
        },
      };
    });
    setAnswerInput('');
    setFeedback(null);
    setHintLevel(0);
    setAttemptCountHere(0);
    setSolutionRevealed(false);
  };

  const filteredQuery = search.trim().toLowerCase();
  const prevCh = chapter.chapterNumber > 1 ? CALCULUS1_CHAPTERS[chapter.chapterNumber - 2] : null;
  const nextCh = chapter.chapterNumber < CALCULUS1_CHAPTERS.length ? CALCULUS1_CHAPTERS[chapter.chapterNumber] : null;
  const gridCols = isPoppedOut
    ? { player: '', study: 'xl:col-span-12' }
    : DOCK_GRID_CLASSES[dockSize];

  if (!loaded) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Loading Calculus 1 Video Course...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col overflow-x-hidden">
      {/* Top Header Bar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-[1366px] mx-auto px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold cursor-pointer shrink-0"
              aria-label="Back to Hub"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hub</span>
            </button>
            <button
              type="button"
              onClick={() => setRailOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold cursor-pointer shrink-0"
              title={railOpen ? 'Hide chapters list' : 'Show chapters list'}
              aria-label="Toggle chapter list"
              aria-expanded={railOpen}
            >
              {railOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
              <span className="lg:hidden">Chapters</span>
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <div className="hidden sm:flex w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4 text-white" />
              </div>
              <div className="truncate">
                <div className="text-xs sm:text-sm font-black truncate leading-tight">Calculus 1</div>
                <div className="hidden sm:block text-[10px] text-slate-400 leading-tight">
                  5 Units • 82 Chapters • Earns <span className="text-cyan-300 font-bold">σ</span> Sigma
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2 py-1 rounded-lg bg-slate-800 border border-cyan-500/40 text-[11px] sm:text-xs font-bold text-cyan-200 tabular-nums">
              {state.chaptersMasteredCount}/82<span className="hidden sm:inline"> Mastered</span>
            </span>
            <div className="relative hidden md:block">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter chapters..."
                aria-label="Filter chapters"
                className="w-44 pl-7 pr-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-16 lg:bottom-4 right-4 z-50 bg-slate-900 text-cyan-300 border border-cyan-500/40 rounded-xl px-4 py-2.5 text-xs font-bold shadow-lg flex items-center gap-2">
          <Sparkles className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* Main Split-Pane Workspace */}
      <div className="flex-1 max-w-[1366px] w-full mx-auto flex min-w-0 relative">
        {/* Mobile Overlay Backdrop */}
        {railOpen && (
          <div
            onClick={() => setRailOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
            aria-hidden="true"
          />
        )}

        {railOpen && (
          <aside
            aria-label="Course chapters"
            className="fixed inset-y-0 left-0 z-50 w-[86vw] max-w-[320px] bg-white border-r border-slate-200 shadow-2xl flex flex-col lg:static lg:z-auto lg:w-[272px] lg:shrink-0 lg:shadow-none lg:max-h-[calc(100vh-53px)] lg:sticky lg:top-[53px]"
          >
            {/* Mobile Drawer Header + Search */}
            <div className="p-2.5 border-b border-slate-200 bg-slate-50 space-y-2 lg:hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-slate-900">Chapters (82)</span>
                <button
                  type="button"
                  onClick={() => setRailOpen(false)}
                  aria-label="Close chapters menu"
                  className="p-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter chapters..."
                  aria-label="Filter chapters in menu"
                  className="w-full pl-8 pr-2.5 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {CALCULUS1_UNITS.map((unit) => {
                const unitChapters = getChaptersByUnit(unit.id);
                const visibleChapters = filteredQuery
                  ? unitChapters.filter(
                      (c) =>
                        c.title.toLowerCase().includes(filteredQuery) ||
                        String(c.chapterNumber).includes(filteredQuery)
                    )
                  : unitChapters;
                if (filteredQuery && visibleChapters.length === 0) return null;

                const masteredInUnit = unitChapters.filter((c) => state.skills[c.id]?.mastered).length;
                const isOpen = Boolean(filteredQuery) || expandedUnits[unit.id];
                const pct = Math.round((masteredInUnit / unit.chapterCount) * 100);

                return (
                  <div key={unit.id} className="border border-slate-200 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedUnits((prev) => ({ ...prev, [unit.id]: !prev[unit.id] }))
                      }
                      className="w-full px-2.5 py-2 bg-slate-50 hover:bg-slate-100 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{unit.title}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div className="h-full bg-cyan-600 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                            {masteredInUnit}/{unit.chapterCount}
                          </span>
                        </div>
                      </div>
                      <ChevronDown className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {isOpen && (
                      <div className="divide-y divide-slate-100">
                        {visibleChapters.map((c) => {
                          const isActive = c.id === chapter.id;
                          const isMastered = Boolean(state.skills[c.id]?.mastered);
                          const isWatched = Boolean(state.videoProgress[c.id]?.watched);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => openChapter(c.id)}
                              className={`w-full px-2.5 py-1.5 text-left flex items-start gap-2 text-xs transition cursor-pointer ${
                                isActive ? 'bg-blue-50 text-blue-950 font-bold' : 'hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              {isMastered ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              ) : isWatched ? (
                                <Play className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                              ) : (
                                <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="truncate">{c.chapterNumber}. {c.title}</div>
                                <div className="text-[10px] text-slate-400 font-mono tabular-nums">{c.timestampLabel}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        <main className="flex-1 min-w-0 p-2.5 sm:p-3 pb-20 lg:pb-4 space-y-3">
          {/* Chapter Thumbnail Header Banner */}
          <div className="relative min-h-[76px] rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-900">
            <img
              src={thumbFallback ? thumbEntry.fallbackSvg : thumbEntry.primary}
              alt={`Chapter ${chapter.chapterNumber}: ${chapter.title}`}
              onError={() => setThumbFallback(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-900/75 to-slate-950/55" />
            <div className="relative px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-white">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 uppercase">
                    Unit {chapter.unitNumber}
                  </span>
                  <span className="text-slate-300 tabular-nums">Ch {chapter.chapterNumber}/82</span>
                  <span className="text-slate-400 tabular-nums">
                    • {chapter.timestampLabel} · {formatDuration(chapterDuration)}
                  </span>
                  {videoProg.watched && (
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/30 border border-blue-400/40 text-blue-100">
                      Watched
                    </span>
                  )}
                  {skill.mastered && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/30 border border-emerald-400/40 text-emerald-100">
                      Mastered
                    </span>
                  )}
                </div>
                <h1 className="text-base sm:text-lg font-black leading-snug mt-0.5">{chapter.title}</h1>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={!prevCh}
                  onClick={() => prevCh && openChapter(prevCh.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-35 text-xs font-bold cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={!nextCh}
                  onClick={() => nextCh && openChapter(nextCh.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 disabled:opacity-35 text-xs font-bold cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Two-Column Desktop Workspace */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start">
            {/* SINGLE PERSISTENT VIDEO WRAPPER: Switches seamlessly between Docked and Floating Pop-Out Dialog */}
            <div
              role={isPoppedOut ? 'dialog' : undefined}
              aria-label={isPoppedOut ? 'Floating Calculus 1 Video Player' : undefined}
              style={
                isPoppedOut
                  ? { left: `${floatPos.x}px`, top: `${floatPos.y}px`, width: `${floatWidth}px` }
                  : undefined
              }
              className={
                isPoppedOut
                  ? 'fixed z-40 rounded-2xl border-2 border-slate-700 bg-white shadow-2xl overflow-hidden flex flex-col'
                  : `${gridCols.player} bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col`
              }
            >
              {/* Player Header Bar (Draggable in Pop-Out Mode, Size Selector in Docked Mode) */}
              <div
                onPointerDown={startDragMove}
                className={`px-3 py-1.5 border-b border-slate-200 flex items-center justify-between gap-2 text-[11px] ${
                  isPoppedOut
                    ? 'bg-slate-900 text-white cursor-grab active:cursor-grabbing select-none'
                    : 'bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 font-bold">
                  {isPoppedOut && <GripHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                  <span className="truncate">
                    {isPoppedOut ? `Ch ${chapter.chapterNumber}: ${chapter.title}` : 'Video Size:'}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!isPoppedOut ? (
                    <div className="hidden xl:inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-[10px] font-bold">
                      {(
                        [
                          { id: 'compact', label: 'S' },
                          { id: 'standard', label: 'M' },
                          { id: 'wide', label: 'L' },
                        ] as const
                      ).map((sz) => (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => setDockSize(sz.id)}
                          title={`${sz.id} video size`}
                          className={`px-1.5 py-0.5 rounded cursor-pointer ${
                            dockSize === sz.id ? 'bg-slate-900 text-white' : 'text-slate-600'
                          }`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => adjustFloatWidth(-60)}
                        aria-label="Shrink video"
                        title="Shrink video"
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustFloatWidth(60)}
                        aria-label="Enlarge video"
                        title="Enlarge video"
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleTogglePopOut}
                    aria-label={isPoppedOut ? 'Dock video back into page' : 'Pop out video into floating window'}
                    title={isPoppedOut ? 'Dock video' : 'Pop out floating video'}
                    className={`hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-md font-bold cursor-pointer ${
                      isPoppedOut
                        ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                        : 'bg-slate-900 hover:bg-slate-700 text-white'
                    }`}
                  >
                    {isPoppedOut ? (
                      <>
                        <Minimize2 className="w-3 h-3" />
                        Dock
                      </>
                    ) : (
                      <>
                        <PictureInPicture2 className="w-3 h-3" />
                        Pop Out
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="p-2.5 space-y-2 relative">
                <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-950 relative">
                  <div ref={playerContainerRef} className="w-full h-full" />
                  {/* Pointer shield during drag/resize so the embedded player never steals mouse events */}
                  {isInteracting && <div className="absolute inset-0 z-10 cursor-grabbing" />}
                </div>

                {chapterFinishedBanner && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-900">
                      Chapter finished — Ready to practice or move on?
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStudyTab('practice')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer"
                      >
                        Start Practice
                      </button>
                      {nextCh && (
                        <button
                          type="button"
                          onClick={() => openChapter(nextCh.id)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-bold cursor-pointer"
                        >
                          Next Chapter
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePlayChapter}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Play Chapter
                  </button>
                  <button
                    type="button"
                    onClick={handleRestartChapter}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restart
                  </button>
                  <div className="ml-auto inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                    {SPEEDS.map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => handleSetSpeed(spd)}
                        className={`px-1.5 py-0.5 rounded tabular-nums cursor-pointer ${
                          state.playbackRate === spd ? 'bg-slate-900 text-white' : 'text-slate-600'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${watchPct}%` }} />
                    </div>
                    <span className="font-bold text-slate-600 tabular-nums shrink-0">{watchPct}%</span>
                  </div>
                  <button
                    type="button"
                    disabled={videoProg.watched}
                    onClick={handleMarkWatched}
                    className="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 font-bold text-slate-700 cursor-pointer shrink-0"
                  >
                    {videoProg.watched ? 'Watched ✓' : 'Mark Chapter Watched'}
                  </button>
                </div>

                {/* Bottom-Right Corner Resize Handle (Floating Mode Only) */}
                {isPoppedOut && (
                  <div
                    onPointerDown={startDragResize}
                    aria-label="Drag to resize video window"
                    title="Drag to resize video"
                    className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-slate-400 hover:text-slate-800"
                  >
                    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                      <path d="M2 10L10 2M6 10L10 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </div>
                )}
              </div>
            </div>

            {/* Study & Practice Column (Expands Full Width When Video Is Popped Out) */}
            <div className={`${gridCols.study} bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden`}>
              <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-2 pt-2 gap-1 text-xs font-bold">
                {(
                  [
                    { id: 'concept', label: 'Concept Guide', Icon: BookOpen },
                    { id: 'example', label: 'Worked Example', Icon: Eye },
                    { id: 'practice', label: 'Practice Lab', Icon: ListChecks },
                    { id: 'paperwork', label: paperBadge > 0 ? `Paper Work (${paperBadge})` : 'Paper Work', Icon: FileUp },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStudyTab(id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-xl border-b-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
                      studyTab === id
                        ? 'bg-white text-blue-700 border-blue-600'
                        : 'text-slate-600 border-transparent hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="p-4 space-y-3.5">
                {studyTab === 'concept' && (
                  <>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      <MathText text={chapter.plainSummary} />
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {chapter.conceptBreakdown.map((card, i) => (
                        <div key={i} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                          <div className="text-xs font-bold text-slate-900">{card.heading}</div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            <MathText text={card.explanation} />
                          </p>
                          {card.keyFormula && (
                            <div className="mt-1.5 px-2.5 py-2 rounded-lg bg-white border border-blue-200 text-blue-950 text-sm">
                              <MathFormula value={card.keyFormula} displayMode />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold">Common Mistake to Avoid</div>
                        <p className="mt-0.5">
                          <MathText text={chapter.watchOut} />
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {studyTab === 'example' && (
                  <div className="space-y-3">
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-sm font-bold text-blue-950 leading-relaxed">
                      <MathText text={chapter.workedExample.prompt} />
                    </div>
                    <ol className="space-y-2">
                      {chapter.workedExample.steps.map((st, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                          <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center shrink-0 tabular-nums text-[10px]">
                            {idx + 1}
                          </span>
                          <span className="pt-0.5 leading-relaxed">
                            <MathText text={st} />
                          </span>
                        </li>
                      ))}
                    </ol>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-emerald-950 flex flex-wrap items-center gap-2">
                      <span>Final Answer:</span>
                      {isProseAnswer(chapter.workedExample.finalAnswer) ? (
                        <MathText text={chapter.workedExample.finalAnswer} />
                      ) : (
                        <MathFormula value={chapter.workedExample.finalAnswer} />
                      )}
                    </div>
                  </div>
                )}

                {studyTab === 'practice' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-700 tabular-nums">
                        Mastery Progress: <span className="text-emerald-700">{skill.correct} / {chapter.masteryGoal}</span>
                      </span>
                      <span className="text-slate-500 tabular-nums">
                        Streak: <strong className="text-slate-900">{state.currentStreak}</strong>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${Math.min(100, Math.round((skill.correct / chapter.masteryGoal) * 100))}%` }}
                      />
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-bold text-slate-900 leading-relaxed">
                      <MathText text={problem.prompt} />
                    </div>

                    {problem.inputType === 'multiple-choice' && problem.choices ? (
                      <div className="grid sm:grid-cols-2 gap-2">
                        {problem.choices.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleCheckAnswer(opt)}
                            className="text-left px-3 py-2.5 rounded-xl border border-slate-300 bg-white hover:border-blue-500 hover:bg-blue-50 text-xs font-semibold text-slate-800 cursor-pointer"
                          >
                            <MathText text={opt} />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={answerInput}
                            onChange={(e) => setAnswerInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleCheckAnswer();
                            }}
                            placeholder={
                              problem.inputType === 'antiderivative'
                                ? 'Type your answer (include + C)...'
                                : 'Type your math answer...'
                            }
                            aria-label="Math answer input"
                            className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => handleCheckAnswer()}
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            Check Answer
                          </button>
                        </div>
                        {answerInput.trim().length > 0 && (
                          <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2 text-xs text-slate-700">
                            <span className="font-bold text-slate-500">Preview:</span>
                            <MathFormula value={answerInput} />
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {QUICK_INSERTS.map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onClick={() => setAnswerInput((prev) => `${prev}${prev && sym === '+ C' ? ' ' : ''}${sym}`)}
                              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 font-mono text-[11px] font-bold text-slate-700 cursor-pointer"
                            >
                              {sym}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setHintLevel((h) => (h === 0 ? 1 : h === 1 ? 2 : 0))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900 cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        {hintLevel === 0 ? 'Hint' : hintLevel === 1 ? 'Hint 2' : 'Hide Hints'}
                      </button>
                      {(attemptCountHere >= 2 || feedback?.kind === 'ok') && !solutionRevealed && (
                        <button
                          type="button"
                          onClick={handleRevealSolution}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Show Worked Solution
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleNextProblem}
                        className="ml-auto px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                      >
                        Next Problem
                      </button>
                    </div>

                    {hintLevel >= 1 && (
                      <div className="text-xs bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-amber-950">
                        <strong>Hint 1:</strong> <MathText text={problem.hints[0]} />
                      </div>
                    )}
                    {hintLevel >= 2 && (
                      <div className="text-xs bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-amber-950">
                        <strong>Hint 2:</strong> <MathText text={problem.hints[1]} />
                      </div>
                    )}

                    {feedback && (
                      <div
                        className={`text-xs font-semibold rounded-xl p-3 border ${
                          feedback.kind === 'ok'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : feedback.kind === 'warn'
                            ? 'bg-amber-50 border-amber-200 text-amber-950'
                            : 'bg-rose-50 border-rose-200 text-rose-950'
                        }`}
                      >
                        <MathText text={feedback.text} />
                      </div>
                    )}

                    {solutionRevealed && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs">
                        <div className="font-bold text-slate-900">Worked Solution</div>
                        {problem.workedSolution.map((s, i) => (
                          <div key={i} className="text-slate-700">
                            {i + 1}. <MathText text={s} />
                          </div>
                        ))}
                        <div className="font-bold text-slate-900 pt-1 flex items-center gap-1.5">
                          <span>Answer:</span>
                          {problem.inputType === 'multiple-choice' ? (
                            <MathText text={problem.canonicalAnswer} />
                          ) : (
                            <MathFormula value={problem.canonicalAnswer} />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {studyTab === 'paperwork' && (
                  <StudentPaperWorkPanel
                    appId="calculus1-course"
                    sectionId={chapter.id}
                    sectionTitle={`Ch ${chapter.chapterNumber}: ${chapter.title}`}
                    onCountChange={(count, msgs) => setPaperBadge(count + msgs)}
                  />
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Thumb-Friendly Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile course navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-2 py-1.5 grid grid-cols-4 gap-1 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]"
      >
        <button
          type="button"
          onClick={() => setRailOpen((v) => !v)}
          className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
            railOpen ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <PanelLeftOpen className="w-4 h-4 mb-0.5" />
          Chapters
        </button>
        <button
          type="button"
          disabled={!prevCh}
          onClick={() => prevCh && openChapter(prevCh.id)}
          className="flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4 mb-0.5" />
          Prev
        </button>
        <button
          type="button"
          disabled={!nextCh}
          onClick={() => nextCh && openChapter(nextCh.id)}
          className="flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4 mb-0.5" />
          Next
        </button>
        <button
          type="button"
          onClick={() => setStudyTab((t) => (t === 'practice' ? 'concept' : 'practice'))}
          className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
            studyTab === 'practice' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          {studyTab === 'practice' ? (
            <>
              <BookOpen className="w-4 h-4 mb-0.5" />
              Concept
            </>
          ) : (
            <>
              <ListChecks className="w-4 h-4 mb-0.5" />
              Practice
            </>
          )}
        </button>
      </nav>
    </div>
  );
};
