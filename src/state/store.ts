import { computeSha256Hex } from './checksum';

export interface LedgerEntry {
  id: string;
  timestamp: string;
  category: 'practice' | 'live_success' | 'live_penalty' | 'checkpoint' | 'system';
  label: string;
  deltaCashCents: number;
  deltaMp: number;
}

export interface SkillErrorRecord {
  timestamp: string;
  problemIndex: number;
  status: 'ROUNDING_DRIFT' | 'CONCEPTUAL_ERROR' | 'CHECKPOINT_ERROR';
  enteredValue: string;
  hint?: string;
}

export interface ModuleProgress {
  solvedIndices: number[]; // problemIndex values cleared with EXACT_MATCH
  stage2Cleared: boolean;
  attempts: number;
  exactMatches: number;
  roundingDriftHits: number;
  conceptualErrors: number;
  checkpointErrors: number;
  firstTrySolves: number;
  problemAttemptCounts: Record<number, number>;
  timeSpentSeconds: number;
  lastAttemptAt?: string;
  errorHistory: SkillErrorRecord[];
}

export interface LiveEventStat {
  attempts: number;
  wins: number;
  misses: number;
  totalPenaltyCents: number;
  lastAttemptAt?: string;
}

export interface RefresherItem {
  moduleId: string;
  remaining: number; // 2-problem faded refresher
  reason: string;
}

export interface SimulatorState {
  studentCode: string;
  currentTier: number;
  masteryPoints: number;
  cashCents: number;
  netWorthCents: number;
  moduleProgress: Record<string, ModuleProgress>;
  completedLiveEvents: string[];
  confirmedArtifacts: number[]; // artifact numbers 1..5
  refresherQueue: RefresherItem[];
  ledger: LedgerEntry[];
  totalTimeSeconds: number;
  liveEventStats: Record<string, LiveEventStat>;
  lastUpdated: string;
}

export interface ExportEnvelope {
  version: 1;
  exportedAt: string;
  checksumSha256: string;
  state: SimulatorState;
}

const STORAGE_KEY = 'ledger_to_launch_state_v1';

export function createEmptyModuleProgress(): ModuleProgress {
  return {
    solvedIndices: [],
    stage2Cleared: false,
    attempts: 0,
    exactMatches: 0,
    roundingDriftHits: 0,
    conceptualErrors: 0,
    checkpointErrors: 0,
    firstTrySolves: 0,
    problemAttemptCounts: {},
    timeSpentSeconds: 0,
    errorHistory: [],
  };
}

/** Normalize potentially older persisted ModuleProgress objects safely. */
export function normalizeModuleProgress(raw?: Partial<ModuleProgress>): ModuleProgress {
  return {
    ...createEmptyModuleProgress(),
    ...raw,
    solvedIndices: raw?.solvedIndices ?? [],
    problemAttemptCounts: raw?.problemAttemptCounts ?? {},
    errorHistory: raw?.errorHistory ?? [],
  };
}

/** Normalize potentially older persisted SimulatorState objects safely. */
export function normalizeSimulatorState(raw: SimulatorState): SimulatorState {
  const normalizedModules: Record<string, ModuleProgress> = {};
  for (const [k, v] of Object.entries(raw.moduleProgress ?? {})) {
    normalizedModules[k] = normalizeModuleProgress(v);
  }
  return {
    ...raw,
    moduleProgress: normalizedModules,
    completedLiveEvents: raw.completedLiveEvents ?? [],
    confirmedArtifacts: raw.confirmedArtifacts ?? [],
    refresherQueue: raw.refresherQueue ?? [],
    ledger: raw.ledger ?? [],
    totalTimeSeconds: raw.totalTimeSeconds ?? 0,
    liveEventStats: raw.liveEventStats ?? {},
  };
}

export function createInitialState(studentCode: string): SimulatorState {
  const code = studentCode.trim().toUpperCase();
  const now = new Date().toISOString();
  return {
    studentCode: code,
    currentTier: 1,
    masteryPoints: 0,
    cashCents: 150000, // Starting $1,500.00 checking balance
    netWorthCents: 150000,
    moduleProgress: {},
    completedLiveEvents: [],
    confirmedArtifacts: [],
    refresherQueue: [],
    ledger: [
      {
        id: 'init-0',
        timestamp: now,
        category: 'system',
        label: `Session initialized for account ${code} (Starting Checking Balance)`,
        deltaCashCents: 150000,
        deltaMp: 0,
      },
    ],
    totalTimeSeconds: 0,
    liveEventStats: {},
    lastUpdated: now,
  };
}

export type Action =
  | { type: 'LOAD_STATE'; state: SimulatorState }
  | {
      type: 'LOG_ATTEMPT';
      moduleId: string;
      isRoundingDrift: boolean;
      problemIndex?: number;
      isCheckpointError?: boolean;
      enteredValue?: string;
      hint?: string;
    }
  | { type: 'RECORD_PRACTICE_WIN'; moduleId: string; problemIndex: number; mpEarned: number; label: string }
  | { type: 'ADD_MODULE_TIME'; moduleId: string; seconds: number }
  | { type: 'RECORD_LIVE_WIN'; eventId: string; mpEarned: number; cashDeltaCents: number; label: string }
  | { type: 'RECORD_LIVE_MISS'; eventId: string; moduleId: string; penaltyCents: number; label: string }
  | { type: 'CONFIRM_ARTIFACT'; artifactNumber: number; nextTier?: number }
  | { type: 'ADVANCE_TIER'; nextTier: number };

export function simulatorReducer(state: SimulatorState, action: Action): SimulatorState {
  const now = new Date().toISOString();
  switch (action.type) {
    case 'LOAD_STATE':
      return { ...normalizeSimulatorState(action.state), lastUpdated: now };

    case 'LOG_ATTEMPT': {
      const prev = normalizeModuleProgress(state.moduleProgress[action.moduleId]);
      const pIdx = action.problemIndex ?? 0;
      const prevCount = prev.problemAttemptCounts[pIdx] ?? 0;
      const status: SkillErrorRecord['status'] = action.isCheckpointError
        ? 'CHECKPOINT_ERROR'
        : action.isRoundingDrift
          ? 'ROUNDING_DRIFT'
          : 'CONCEPTUAL_ERROR';

      const newError: SkillErrorRecord | null =
        action.enteredValue !== undefined
          ? {
              timestamp: now,
              problemIndex: pIdx,
              status,
              enteredValue: action.enteredValue,
              hint: action.hint,
            }
          : null;

      return {
        ...state,
        moduleProgress: {
          ...state.moduleProgress,
          [action.moduleId]: {
            ...prev,
            attempts: prev.attempts + 1,
            roundingDriftHits: prev.roundingDriftHits + (action.isRoundingDrift && !action.isCheckpointError ? 1 : 0),
            conceptualErrors: prev.conceptualErrors + (!action.isRoundingDrift && !action.isCheckpointError ? 1 : 0),
            checkpointErrors: prev.checkpointErrors + (action.isCheckpointError ? 1 : 0),
            problemAttemptCounts: {
              ...prev.problemAttemptCounts,
              [pIdx]: prevCount + 1,
            },
            lastAttemptAt: now,
            errorHistory: newError
              ? [newError, ...prev.errorHistory].slice(0, 25)
              : prev.errorHistory,
          },
        },
        lastUpdated: now,
      };
    }

    case 'RECORD_PRACTICE_WIN': {
      const prev = normalizeModuleProgress(state.moduleProgress[action.moduleId]);
      const alreadySolved = prev.solvedIndices.includes(action.problemIndex);
      const solvedIndices = alreadySolved ? prev.solvedIndices : [...prev.solvedIndices, action.problemIndex];
      const stage2Cleared = prev.stage2Cleared || action.problemIndex >= 2;
      const mpAward = alreadySolved ? 0 : action.mpEarned;
      const priorAttemptsOnProblem = prev.problemAttemptCounts[action.problemIndex] ?? 0;
      const isFirstTry = !alreadySolved && priorAttemptsOnProblem === 0;

      // Advance any active refresher for this module
      const nextQueue = state.refresherQueue
        .map((r) => (r.moduleId === action.moduleId ? { ...r, remaining: r.remaining - 1 } : r))
        .filter((r) => r.remaining > 0);

      const nextMp = state.masteryPoints + mpAward;
      // Tier 5 has no physical artifact gate — auto-unlock Tier 6 at 1,100 MP
      const autoUnlockTier6 = state.currentTier === 5 && nextMp >= 1100;
      const nextTier = autoUnlockTier6 ? 6 : state.currentTier;

      const extraLedger = autoUnlockTier6
        ? [
            {
              id: `tier6-${Date.now()}`,
              timestamp: now,
              category: 'checkpoint' as const,
              label: 'Reached 1,100 MP — Tier 6 (Scaling Business Owner) unlocked!',
              deltaCashCents: 0,
              deltaMp: 0,
            },
          ]
        : [];

      return {
        ...state,
        currentTier: nextTier,
        masteryPoints: nextMp,
        moduleProgress: {
          ...state.moduleProgress,
          [action.moduleId]: {
            ...prev,
            solvedIndices,
            stage2Cleared,
            attempts: prev.attempts + 1,
            exactMatches: prev.exactMatches + 1,
            firstTrySolves: prev.firstTrySolves + (isFirstTry ? 1 : 0),
            problemAttemptCounts: {
              ...prev.problemAttemptCounts,
              [action.problemIndex]: priorAttemptsOnProblem + 1,
            },
            lastAttemptAt: now,
          },
        },
        refresherQueue: nextQueue,
        ledger: [
          ...extraLedger,
          {
            id: `prac-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: now,
            category: 'practice' as const,
            label: `${action.label}${alreadySolved ? ' (Review — already credited)' : ''}`,
            deltaCashCents: 0,
            deltaMp: mpAward,
          },
          ...state.ledger,
        ].slice(0, 80),
        lastUpdated: now,
      };
    }

    case 'ADD_MODULE_TIME': {
      const secs = Math.max(0, Math.round(action.seconds));
      if (secs === 0) return state;
      const prev = normalizeModuleProgress(state.moduleProgress[action.moduleId]);
      return {
        ...state,
        totalTimeSeconds: (state.totalTimeSeconds ?? 0) + secs,
        moduleProgress: {
          ...state.moduleProgress,
          [action.moduleId]: {
            ...prev,
            timeSpentSeconds: prev.timeSpentSeconds + secs,
          },
        },
        lastUpdated: now,
      };
    }

    case 'RECORD_LIVE_WIN': {
      const alreadyDone = state.completedLiveEvents.includes(action.eventId);
      const cashDelta = alreadyDone ? 0 : action.cashDeltaCents;
      const mpDelta = alreadyDone ? 0 : action.mpEarned;
      const nextMp = state.masteryPoints + mpDelta;
      const autoUnlockTier6 = state.currentTier === 5 && nextMp >= 1100;
      const nextTier = autoUnlockTier6 ? 6 : state.currentTier;
      const prevStat = state.liveEventStats?.[action.eventId] ?? {
        attempts: 0,
        wins: 0,
        misses: 0,
        totalPenaltyCents: 0,
      };
      const extraLedger = autoUnlockTier6
        ? [
            {
              id: `tier6-live-${Date.now()}`,
              timestamp: now,
              category: 'checkpoint' as const,
              label: 'Reached 1,100 MP — Tier 6 (Scaling Business Owner) unlocked!',
              deltaCashCents: 0,
              deltaMp: 0,
            },
          ]
        : [];
      return {
        ...state,
        currentTier: nextTier,
        masteryPoints: nextMp,
        cashCents: state.cashCents + cashDelta,
        netWorthCents: state.netWorthCents + cashDelta,
        completedLiveEvents: alreadyDone ? state.completedLiveEvents : [...state.completedLiveEvents, action.eventId],
        liveEventStats: {
          ...(state.liveEventStats ?? {}),
          [action.eventId]: {
            ...prevStat,
            attempts: prevStat.attempts + 1,
            wins: prevStat.wins + 1,
            lastAttemptAt: now,
          },
        },
        ledger: [
          ...extraLedger,
          {
            id: `live-ok-${Date.now()}`,
            timestamp: now,
            category: 'live_success' as const,
            label: action.label,
            deltaCashCents: cashDelta,
            deltaMp: mpDelta,
          },
          ...state.ledger,
        ].slice(0, 80),
        lastUpdated: now,
      };
    }

    case 'RECORD_LIVE_MISS': {
      const hasRefresher = state.refresherQueue.some((r) => r.moduleId === action.moduleId);
      const prevStat = state.liveEventStats?.[action.eventId] ?? {
        attempts: 0,
        wins: 0,
        misses: 0,
        totalPenaltyCents: 0,
      };
      return {
        ...state,
        cashCents: state.cashCents - action.penaltyCents,
        netWorthCents: state.netWorthCents - action.penaltyCents,
        liveEventStats: {
          ...(state.liveEventStats ?? {}),
          [action.eventId]: {
            ...prevStat,
            attempts: prevStat.attempts + 1,
            misses: prevStat.misses + 1,
            totalPenaltyCents: prevStat.totalPenaltyCents + action.penaltyCents,
            lastAttemptAt: now,
          },
        },
        refresherQueue: hasRefresher
          ? state.refresherQueue
          : [
              ...state.refresherQueue,
              {
                moduleId: action.moduleId,
                remaining: 2,
                reason: `Missed live calculation: ${action.label}`,
              },
            ],
        ledger: [
          {
            id: `live-miss-${Date.now()}`,
            timestamp: now,
            category: 'live_penalty' as const,
            label: action.label,
            deltaCashCents: -action.penaltyCents,
            deltaMp: 0,
          },
          ...state.ledger,
        ].slice(0, 80),
        lastUpdated: now,
      };
    }

    case 'CONFIRM_ARTIFACT': {
      const confirmedArtifacts = state.confirmedArtifacts.includes(action.artifactNumber)
        ? state.confirmedArtifacts
        : [...state.confirmedArtifacts, action.artifactNumber];
      const currentTier = action.nextTier && action.nextTier > state.currentTier ? action.nextTier : state.currentTier;
      return {
        ...state,
        confirmedArtifacts,
        currentTier,
        ledger: [
          {
            id: `art-${action.artifactNumber}-${Date.now()}`,
            timestamp: now,
            category: 'checkpoint' as const,
            label: `Checkpoint Artifact ${action.artifactNumber} exported & confirmed${action.nextTier ? ` → Tier ${action.nextTier} unlocked` : ''}`,
            deltaCashCents: 0,
            deltaMp: 0,
          },
          ...state.ledger,
        ].slice(0, 80),
        lastUpdated: now,
      };
    }

    case 'ADVANCE_TIER':
      return {
        ...state,
        currentTier: Math.max(state.currentTier, action.nextTier),
        lastUpdated: now,
      };
  }
}

export function loadPersistedState(): SimulatorState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SimulatorState;
    if (!parsed || typeof parsed.studentCode !== 'string') return null;
    return normalizeSimulatorState(parsed);
  } catch {
    return null;
  }
}

export function savePersistedState(state: SimulatorState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted modes
  }
}

export function clearPersistedState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function createExportEnvelope(state: SimulatorState): Promise<ExportEnvelope> {
  const checksumSha256 = await computeSha256Hex({
    studentCode: state.studentCode,
    tier: state.currentTier,
    masteryPoints: state.masteryPoints,
    cashCents: state.cashCents,
    netWorthCents: state.netWorthCents,
  });
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    checksumSha256,
    state,
  };
}

export async function verifyExportEnvelope(envelope: ExportEnvelope): Promise<boolean> {
  if (!envelope || !envelope.state || typeof envelope.checksumSha256 !== 'string') return false;
  const expected = await computeSha256Hex({
    studentCode: envelope.state.studentCode,
    tier: envelope.state.currentTier,
    masteryPoints: envelope.state.masteryPoints,
    cashCents: envelope.state.cashCents,
    netWorthCents: envelope.state.netWorthCents,
  });
  return expected === envelope.checksumSha256;
}

export function encodeEnvelopeBase64(envelope: ExportEnvelope): string {
  const json = JSON.stringify(envelope);
  return btoa(unescape(encodeURIComponent(json)));
}

export function decodeEnvelopeBase64(b64: string): ExportEnvelope {
  const json = decodeURIComponent(escape(atob(b64.trim())));
  return normalizeExportEnvelope(JSON.parse(json) as ExportEnvelope);
}

function normalizeExportEnvelope(env: ExportEnvelope): ExportEnvelope {
  return {
    ...env,
    state: normalizeSimulatorState(env.state),
  };
}
