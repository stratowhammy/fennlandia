import type { ChapterDefinition } from '../chapters';
import type {
  CrossroadsSimulatorState,
  CrossroadsSkillId,
  HealthPlanChoice,
  PostHsPathId,
} from '../engine';

export interface ChapterCompletionPayload {
  chapterId: number;
  ageAfter: number;
  stepTitle: string;
  choiceLabel: string;
  skillId: CrossroadsSkillId;
  secondarySkillId?: CrossroadsSkillId;
  isOptimal: boolean;
  mistakeTag?: string;
  cashCheckingDelta?: string;
  cashSavingsDelta?: string;
  hsaDelta?: string;
  retirementDelta?: string;
  brokerageDelta?: string;
  creditCardBalanceSet?: string;
  autoLoanBalanceSet?: string;
  studentLoanBalanceSet?: string;
  annualSalarySet?: string;
  employerMatchPctSet?: string;
  creditScoreDelta?: number;
  postHsPath?: PostHsPathId;
  healthPlan?: HealthPlanChoice;
  bonusRuleKey?: string;
  bonusReason?: string;
  debriefNote: string;
}

export interface LabComponentProps {
  chapter: ChapterDefinition;
  state: CrossroadsSimulatorState;
  accountNumber: string;
  onComplete: (payload: ChapterCompletionPayload) => void;
  onAdvance: () => void;
  isCompleted: boolean;
}
