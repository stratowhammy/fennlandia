import type { EvaluationSpec } from '../math/evaluator';

export interface AlgebraBridge {
  /** Familiar Algebra 1 skill students already own. */
  algebra1Anchor: string;
  /** The new Algebra 2 leap being scaffolded for this topic. */
  algebra2Leap: string;
  /** Why this bridge matters for real-life financial decisions. */
  whyItMatters: string;
}

export interface ProceduralStep {
  stepNumber: number;
  title: string;
  instruction: string;
  formulaHint?: string;
}

export interface WorkedExample {
  title: string;
  scenario: string;
  steps: { label: string; work: string }[];
  finalResult: string;
}

export interface PrefilledStep {
  label: string;
  work: string;
}

export interface CheckpointFieldSpec {
  id: string;
  label: string;
  placeholder: string;
  unit: EvaluationSpec['unit'];
  evaluation: EvaluationSpec;
}

export interface TeacherWorkedKey {
  formulaUsed: string;
  steps: string[];
  checkpointAnswer?: string;
  finalAnswerFormatted: string;
  exactNumeric: string;
}

export interface ReferenceTable {
  title: string;
  columns: string[];
  rows: string[][];
}

export interface GeneratedProblem {
  logEntryId: string; // e.g., T2-M1-P1
  moduleId: string;
  problemIndex: number; // 0 = P1 (full example), 1 = P2 (partial fade), 2+ = Stage 2 Paper Proof
  stage: 1 | 2;
  prompt: string;
  dataFacts: { label: string; value: string }[];
  referenceTable?: ReferenceTable;
  workedExample: WorkedExample;
  prefilledSteps: PrefilledStep[];
  answerLabel: string;
  answerPlaceholder: string;
  answerUnit: EvaluationSpec['unit'];
  checkpointField?: CheckpointFieldSpec;
  evaluation: EvaluationSpec;
  masteryPointsReward: number;
  teacherWorkedKey: TeacherWorkedKey;
}

export interface ModuleDefinition {
  id: string;
  tierId: number;
  code: string;
  title: string;
  cengageRef: string;
  ngpfRef: string;
  formulaDisplay: string;
  variablesLegend: string;
  algebraBridge: AlgebraBridge;
  proceduralSteps: ProceduralStep[];
  generateProblem: (studentCode: string, problemIndex: number) => GeneratedProblem;
}

export interface LiveEventSpec {
  id: string;
  tierId: number;
  moduleId: string;
  title: string;
  scenario: string;
  rewardCashCents: number;
  frictionCostCents: number;
  rewardMp: number;
  consequencePositive: string;
  consequenceNegative: string;
  generateChallenge: (studentCode: string) => GeneratedProblem;
}

export interface RubricCriterion {
  criterion: string;
  weight: number;
  exemplary: string;
  proficient: string;
  developing: string;
  incomplete: string;
}

export interface CheckpointArtifactSpec {
  artifactNumber: 1 | 2 | 3 | 4 | 5;
  tierId: number;
  triggerMp: number;
  title: string;
  format: string;
  presentationTask: string;
  proofChecklist: string[];
  getExportRows: (studentCode: string) => { label: string; value: string }[];
}

export interface TierDefinition {
  id: number;
  name: string;
  roleTitle: string;
  phaseLabel: 'Personal Finance Algebra' | 'Business Finance Algebra';
  cengageChapters: string;
  ngpfUnits: string;
  mpToUnlock: number; // Cumulative MP required to enter this tier
  mpToComplete: number; // Cumulative MP threshold to clear this tier
  summary: string;
  modules: ModuleDefinition[];
  liveEvents: LiveEventSpec[];
  artifact?: CheckpointArtifactSpec;
}

export const ARTIFACT_RUBRIC_100PT: RubricCriterion[] = [
  {
    criterion: 'Handwritten Algebraic Proof',
    weight: 40,
    exemplary: 'Every formula stated, substituted with unrounded intermediate steps, solved within ±$0.02.',
    proficient: 'Correct formulas and structure; minor rounding drift or one arithmetic slip.',
    developing: 'Correct formulas for most items, missing isolation steps or multiple conceptual errors.',
    incomplete: 'Answers listed without handwritten algebraic work or copied from an unverified source.',
  },
  {
    criterion: 'Simulator-to-Artifact Alignment',
    weight: 20,
    exemplary: 'Every figure matches the printed Simulator Dossier hash and reflects real in-game ledger outcomes.',
    proficient: 'Minor transcription discrepancy on 1–2 non-critical figures; core balances match dossier.',
    developing: 'Several figures diverge from the simulator ledger without explanation.',
    incomplete: 'Artifact figures do not correspond to the student’s seeded dossier.',
  },
  {
    criterion: 'Financial & Strategic Reasoning',
    weight: 25,
    exemplary: 'Explains why algebraic output dictates a concrete decision (tax tradeoffs, DSCR cushion, pricing).',
    proficient: 'Connects math outputs to sound financial decisions with minor risk/sensitivity omissions.',
    developing: 'States numbers accurately but offers superficial or generic financial advice.',
    incomplete: 'Fails to interpret what mathematical values mean in a personal or business context.',
  },
  {
    criterion: 'Physical Visual & Executive Clarity',
    weight: 15,
    exemplary: 'Accurate axes, cusps/vertices labeled, clean units, and confident verbal defense during Q&A.',
    proficient: 'Visuals accurate and legible; answers teacher Q&A accurately with brief note checks.',
    developing: 'Charts lack scale labels, units, or key features; hesitant during Q&A.',
    incomplete: 'Disorganized deliverable or unable to explain own calculations during Q&A.',
  },
];
