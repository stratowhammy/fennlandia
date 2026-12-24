export interface Algebra2ModuleSummary {
  id: string;
  number: number;
  shortTitle: string;
  practiceSolved: number;
  practiceTotal: number;
  certificates: number;
  gold: number;
  silver: number;
  bronze: number;
  bestDiag: { score: number; total: number } | null;
  bestTestA: { score: number; total: number } | null;
  bestTestB: { score: number; total: number } | null;
}

export interface Algebra2SuiteState {
  points: number;
  practice: Record<string, Record<string, { solved: boolean; attempts: number; draft: unknown }>>;
  checklists: Record<string, boolean[]>;
  assessments: Array<Record<string, unknown>>;
  certificates: Record<string, Record<string, unknown>>;
  transactions: Array<Record<string, unknown>>;
  sourceKeys: Record<string, boolean>;
}

export interface Algebra2PlatformState {
  totalSolved: number;
  totalAttempts: number;
  currentStreak?: number;
  bestStreak?: number;
  practiceSolved?: number;
  practiceAttempts?: number;
  assessmentCorrect?: number;
  assessmentQuestions?: number;
  points?: number;
  certificates?: number;
  gold?: number;
  silver?: number;
  bronze?: number;
  moduleSummaries?: Algebra2ModuleSummary[];
  suiteState?: Algebra2SuiteState;
  skills?: Record<string, { attempts: number; correct: number; currentStreak: number; bestStreak: number }>;
}

export interface MountAlgebra2SuiteOptions {
  mode: 'platform' | 'standalone';
  accountNumber?: string;
  initialState?: Algebra2PlatformState | null;
  onSaveState?: (nextState: Algebra2PlatformState) => void;
  onAwardPoints?: (delta: number, reason: string, sourceKey: string) => Promise<number | void> | void;
  onBack?: () => void;
}

export function createEmptySuiteState(): Algebra2SuiteState;
export function summarizeSuiteForPlatform(rawState: unknown): Algebra2PlatformState;
export function mountAlgebra2Suite(
  mountContainer: HTMLElement,
  options: MountAlgebra2SuiteOptions
): () => void;
