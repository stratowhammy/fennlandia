export type Calculus1UnitId = 'unit-1' | 'unit-2' | 'unit-3' | 'unit-4' | 'unit-5';
export type ChapterTier = 'intro' | 'core' | 'recap' | 'capstone';

export interface ConceptCard {
  heading: string;
  explanation: string;
  keyFormula?: string;
}

export interface WorkedExample {
  prompt: string;
  steps: string[];
  finalAnswer: string;
}

export interface CalculusChapter {
  chapterNumber: number;
  id: string;
  unitId: Calculus1UnitId;
  unitNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  timestampLabel: string;
  startSeconds: number;
  endSeconds: number;
  tier: ChapterTier;
  masteryGoal: number;
  plainSummary: string;
  conceptBreakdown: ConceptCard[];
  workedExample: WorkedExample;
  watchOut: string;
}

export interface CalculusUnitMeta {
  id: Calculus1UnitId;
  number: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortTitle: string;
  chapterCount: number;
}
