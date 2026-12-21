import { createSeededRng, randChoice, randInt } from '../../math/prng';
import {
  CALCULUS1_CHAPTERS,
  getChapterById,
  getChaptersByUnit,
  type Calculus1UnitId,
} from './chapters';
import {
  expressionsEquivalent,
  gradeAntiderivativeAnswer,
  gradeExpressionAnswer,
  gradeNumericAnswer,
  safeEvaluateConstant,
  type GradeOutcome,
} from './mathParser';

export type { Calculus1UnitId };

export interface ChapterVideoProgress {
  watched: boolean;
  watchedSeconds: number;
  lastPositionSeconds: number;
  completedAt?: string;
}

export interface ChapterSkillProgress {
  attempts: number;
  correct: number;
  currentStreak: number;
  bestStreak: number;
  mastered: boolean;
  masteredAt?: string;
  lastAttemptAt?: string;
  problemCursor: number;
  errorHistory?: Array<{
    timestamp: string;
    enteredValue: string;
    category: string;
    hint?: string;
  }>;
}

export interface Calculus1CourseState {
  totalSolved: number;
  totalAttempts: number;
  currentStreak: number;
  bestStreak: number;
  timeSpentSeconds: number;
  lastOpenedChapterId: string;
  playbackRate: number;
  chaptersWatchedCount: number;
  chaptersMasteredCount: number;
  awardedMilestones: Record<string, boolean>;
  videoProgress: Record<string, ChapterVideoProgress>;
  skills: Record<string, ChapterSkillProgress>;
}

export interface CalculusProblem {
  id: string;
  chapterId: string;
  inputType: 'number' | 'expression' | 'antiderivative' | 'multiple-choice';
  variable?: 'x' | 'y' | 't' | 'u';
  prompt: string;
  choices?: string[];
  canonicalAnswer: string;
  hints: [string, string];
  workedSolution: string[];
  domainMin?: number;
  domainMax?: number;
  commonTraps?: Array<{
    matchExpr?: string;
    matchNumber?: number;
    category: string;
    feedback: string;
  }>;
}

export function createInitialCalculus1State(): Calculus1CourseState {
  return {
    totalSolved: 0,
    totalAttempts: 0,
    currentStreak: 0,
    bestStreak: 0,
    timeSpentSeconds: 0,
    lastOpenedChapterId: 'u1-ch01',
    playbackRate: 1,
    chaptersWatchedCount: 0,
    chaptersMasteredCount: 0,
    awardedMilestones: {},
    videoProgress: {},
    skills: {},
  };
}

export function normalizeCalculus1State(raw: unknown): Calculus1CourseState {
  const base = createInitialCalculus1State();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Calculus1CourseState>;
  const videoProgress = r.videoProgress && typeof r.videoProgress === 'object' ? { ...r.videoProgress } : {};
  const skills = r.skills && typeof r.skills === 'object' ? { ...r.skills } : {};
  const chaptersWatchedCount = Object.values(videoProgress).filter((v) => v?.watched).length;
  const chaptersMasteredCount = Object.values(skills).filter((s) => s?.mastered).length;
  return {
    totalSolved: Number(r.totalSolved) || 0,
    totalAttempts: Number(r.totalAttempts) || 0,
    currentStreak: Number(r.currentStreak) || 0,
    bestStreak: Number(r.bestStreak) || 0,
    timeSpentSeconds: Number(r.timeSpentSeconds) || 0,
    lastOpenedChapterId: typeof r.lastOpenedChapterId === 'string' && r.lastOpenedChapterId ? r.lastOpenedChapterId : 'u1-ch01',
    playbackRate: typeof r.playbackRate === 'number' && r.playbackRate > 0 ? r.playbackRate : 1,
    chaptersWatchedCount,
    chaptersMasteredCount,
    awardedMilestones: r.awardedMilestones && typeof r.awardedMilestones === 'object' ? { ...r.awardedMilestones } : {},
    videoProgress,
    skills,
  };
}

function emptySkill(): ChapterSkillProgress {
  return {
    attempts: 0,
    correct: 0,
    currentStreak: 0,
    bestStreak: 0,
    mastered: false,
    problemCursor: 0,
    errorHistory: [],
  };
}

// ---------------------------------------------------------------------------
// Deterministic Mulberry32 Problem Generators Covering All 82 Chapters
// ---------------------------------------------------------------------------
function fmtLinearTerm(coeff: number, variable = 'x'): string {
  if (coeff === 0) return '';
  const abs = Math.abs(coeff);
  const mag = abs === 1 ? variable : `${abs}${variable}`;
  return coeff > 0 ? ` + ${mag}` : ` − ${mag}`;
}

function fmtConstTerm(c: number): string {
  if (c === 0) return '';
  return c > 0 ? ` + ${c}` : ` − ${Math.abs(c)}`;
}

function shuffleChoices(rng: () => number, choices: string[]): string[] {
  const arr = [...choices];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makeProblem(
  chapterId: string,
  problemIndex: number,
  data: Omit<CalculusProblem, 'id' | 'chapterId'>,
  rng?: () => number
): CalculusProblem {
  const finalChoices =
    data.inputType === 'multiple-choice' && data.choices && rng
      ? shuffleChoices(rng, data.choices)
      : data.choices;
  return { id: `${chapterId}-p${problemIndex}`, chapterId, ...data, choices: finalChoices };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function fmtFrac(num: number, den: number): string {
  if (den === 0) return 'DNE';
  if (num === 0) return '0';
  const sign = num * den < 0 ? '-' : '';
  const g = gcd(num, den);
  const n = Math.abs(num) / g;
  const d = Math.abs(den) / g;
  return d === 1 ? `${sign}${n}` : `${sign}${n}/${d}`;
}

export function generateChapterProblem(
  chapterId: string,
  accountNumber: string | undefined,
  problemIndex: number
): CalculusProblem {
  const raw = generateChapterProblemUnshuffled(chapterId, accountNumber, problemIndex);
  if (raw.inputType === 'multiple-choice' && raw.choices && raw.choices.length > 1) {
    const shuffleRng = createSeededRng(accountNumber ?? 'guest', `${raw.chapterId}-MC`, problemIndex);
    return { ...raw, choices: shuffleChoices(shuffleRng, raw.choices) };
  }
  return raw;
}

function generateChapterProblemUnshuffled(
  chapterId: string,
  accountNumber: string | undefined,
  problemIndex: number
): CalculusProblem {
  const ch = getChapterById(chapterId);
  const rng = createSeededRng(accountNumber ?? 'guest', ch.id, problemIndex);

  // Recap & Capstone chapters delegate deterministically to unit / full-course core chapters
  if (ch.tier === 'recap') {
    const pool = getChaptersByUnit(ch.unitId).filter((c) => c.tier === 'core');
    const chosen = randChoice(rng, pool);
    const sub = generateChapterProblem(chosen.id, accountNumber, problemIndex + 17);
    return { ...sub, id: `${ch.id}-p${problemIndex}`, chapterId: ch.id };
  }
  if (ch.tier === 'capstone') {
    const pool = CALCULUS1_CHAPTERS.filter((c) => c.tier === 'core');
    const chosen = randChoice(rng, pool);
    const sub = generateChapterProblem(chosen.id, accountNumber, problemIndex + 31);
    return { ...sub, id: `${ch.id}-p${problemIndex}`, chapterId: ch.id };
  }

  switch (ch.chapterNumber) {
    // ---- UNIT 1: LIMITS ----
    case 1: {
      const m = randInt(rng, 2, 5);
      const b = randInt(rng, 1, 7);
      const a = randInt(rng, 1, 5);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Evaluate the limit as x approaches ${a}: lim (x→${a}) (${m}x + ${b})`,
        canonicalAnswer: String(m * a + b),
        hints: [`Plug values close to ${a} into ${m}x + ${b}.`, `For a straight line, the limit equals ${m}(${a}) + ${b}.`],
        workedSolution: [`Substitute x = ${a} into ${m}x + ${b}.`, `Compute ${m * a} + ${b} = ${m * a + b}.`],
      });
    }
    case 2: {
      const a = randInt(rng, 1, 5);
      const holeY = a * 2;
      const movedY = holeY + randInt(rng, 3, 9);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Suppose f(x) = (x² − ${a * a})/(x − ${a}) for x ≠ ${a}, and f(${a}) = ${movedY}. Find lim (x→${a}) f(x).`,
        canonicalAnswer: String(holeY),
        hints: [`Ignore the dot at x = ${a}; focus on where the curve heads.`, `Factor x² − ${a * a} as (x − ${a})(x + ${a}) and cancel.`],
        workedSolution: [`Cancel (x − ${a}) to get x + ${a}.`, `As x → ${a}, x + ${a} → ${holeY}.`],
      });
    }
    case 3:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'A graph looks completely solid at x = 2 on a screen, yet plugging in x = 2 gives 0/0 and (x − 2) cancels from top and bottom. What is actually at x = 2?',
        choices: ['A hidden hole (removable discontinuity)', 'A solid filled point', 'A vertical asymptote', 'A sharp corner'],
        canonicalAnswer: 'A hidden hole (removable discontinuity)',
        hints: ['When a factor cancels completely, the graph approaches a finite height.', 'A single missing pixel is usually invisible on screen.'],
        workedSolution: ['Canceling (x − 2) removes the division by zero everywhere except x = 2.', 'That leaves an invisible hole while the limit still exists.'],
      });
    case 4:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'Plugging x = 5 into a fraction with a square root in the numerator produces 0/0. Which limit case applies?',
        choices: ['Case 4: multiply by the conjugate', 'Case 1: substitute first', 'Case 5: trig limits', 'Horizontal asymptote rule'],
        canonicalAnswer: 'Case 4: multiply by the conjugate',
        hints: ['Look at what creates the 0 in the numerator.', 'Conjugates eliminate square roots using (a − b)(a + b) = a² − b².'],
        workedSolution: ['Since direct plug-in gave 0/0 with a radical, multiply top and bottom by the conjugate.'],
      });
    case 5: {
      const a = randInt(rng, -3, 4);
      const c1 = randInt(rng, 2, 5);
      const c2 = randInt(rng, -4, 4);
      const c3 = randInt(rng, 1, 9);
      const ans = c1 * a * a + c2 * a + c3;
      const poly = `${c1}x²${fmtLinearTerm(c2, 'x')}${fmtConstTerm(c3)}`;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Use direct substitution: lim (x→${a}) (${poly})`,
        canonicalAnswer: String(ans),
        hints: ['Polynomials have no holes or breaks—plug in directly.', `Carefully compute (${a})² = ${a * a} first.`],
        workedSolution: [`Substitute x = ${a}.`, `${c1}(${a * a})${fmtConstTerm(c2 * a)}${fmtConstTerm(c3)} = ${ans}.`],
      });
    }
    case 6: {
      const a = randInt(rng, 2, 7);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Factor and cancel to evaluate: lim (x→${a}) (x² − ${a * a})/(x − ${a})`,
        canonicalAnswer: String(2 * a),
        hints: ['Notice x² − a² is a difference of squares.', `Cancel (x − ${a}), then plug in x = ${a}.`],
        workedSolution: [`(x − ${a})(x + ${a}) / (x − ${a}) = x + ${a}.`, `At x = ${a}: ${a} + ${a} = ${2 * a}.`],
      });
    }
    case 7: {
      const a = randInt(rng, 2, 6);
      const ans = fmtFrac(-1, a * a);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Combine fractions to evaluate: lim (x→${a}) (1/x − 1/${a})/(x − ${a})`,
        canonicalAnswer: ans,
        hints: [`Get common denominator ${a}x in the top fraction.`, `Remember (${a} − x)/(x − ${a}) = −1.`],
        workedSolution: [`Top becomes (${a} − x)/(${a}x).`, `Cancel with (x − ${a}) giving −1/(${a}x).`, `Plug in x = ${a}: ${ans}.`],
      });
    }
    case 8: {
      const r = randInt(rng, 2, 6);
      const a = r * r;
      const ans = fmtFrac(1, 2 * r);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Multiply by the conjugate: lim (x→${a}) (√x − ${r})/(x − ${a})`,
        canonicalAnswer: ans,
        hints: [`Multiply top and bottom by (√x + ${r}).`, `Top simplifies to (x − ${a}), which cancels the bottom.`],
        workedSolution: [`After canceling (x − ${a}), you get 1/(√x + ${r}).`, `Plug in x = ${a}: 1/(${r} + ${r}) = ${ans}.`],
      });
    }
    case 9: {
      const a = randInt(rng, 2, 9);
      const b = randInt(rng, 1, 6);
      const ans = fmtFrac(a, b);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Evaluate the trig limit: lim (x→0) sin(${a}x)/(${b}x)`,
        canonicalAnswer: ans,
        hints: ['Use lim (x→0) sin(kx)/(kx) = 1.', `Pull out the ratio ${a}/${b}.`],
        workedSolution: [`Rewrite as (${a}/${b}) · sin(${a}x)/(${a}x).`, `Result: ${ans}.`],
      });
    }
    case 10: {
      const a = randInt(rng, 1, 5);
      const leftVal = randInt(rng, 2, 8);
      const same = rng() > 0.45;
      const rightVal = same ? leftVal : leftVal + randInt(rng, 1, 4);
      const c1 = leftVal - a;
      const c2 = rightVal + a;
      const leftExpr = `x${fmtConstTerm(c1)}`;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Let f(x) = ${leftExpr} for x < ${a}, and f(x) = ${c2} − x for x ≥ ${a}. Find lim (x→${a}) f(x) (enter DNE if it does not exist).`,
        canonicalAnswer: same ? String(leftVal) : 'DNE',
        hints: ['Check the left branch (x < a) and right branch (x > a) separately.', 'If the two sides give different values, enter DNE.'],
        workedSolution: [`Left limit: ${a}${fmtConstTerm(c1)} = ${leftVal}.`, `Right limit: ${c2} − ${a} = ${rightVal}.`, same ? `Both agree at ${leftVal}.` : `They disagree, so enter DNE.`],
      });
    }
    case 11: {
      const a = randInt(rng, 1, 6);
      const k = randInt(rng, 2, 7);
      const fromRight = rng() > 0.5;
      const ans = fromRight ? 'inf' : '-inf';
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Evaluate lim (x→${a}${fromRight ? '⁺' : '⁻'}) ${k}/(x − ${a}) (enter inf or -inf).`,
        canonicalAnswer: ans,
        hints: [`Numerator is positive (+${k}).`, fromRight ? `Just right of ${a}, (x − ${a}) is tiny and positive.` : `Just left of ${a}, (x − ${a}) is tiny and negative.`],
        workedSolution: [`Sign test gives ${fromRight ? '+/0⁺ → inf' : '+/0⁻ → -inf'}.`],
      });
    }
    case 12: {
      const a = randInt(rng, 2, 12);
      const b = randInt(rng, 1, 6);
      const d = randInt(rng, 1, 4);
      const ans = fmtFrac(a, b);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Evaluate lim (x→∞) (${a}x^${d} + 5x − 3)/(${b}x^${d} − 2)`,
        canonicalAnswer: ans,
        hints: [`Compare the highest exponent in top (${d}) and bottom (${d}).`, 'When degrees match, divide the leading coefficients.'],
        workedSolution: [`Ratio of leading coefficients: ${a}/${b} = ${ans}.`],
      });
    }
    case 13: {
      const a = randInt(rng, 1, 4);
      const m = randInt(rng, 2, 5);
      const b = randInt(rng, 1, 6);
      const target = m * a + b;
      const offset = randInt(rng, 1, 5);
      const k = (target - offset) / a;
      if (!Number.isInteger(k)) {
        const cleanTarget = a * randInt(rng, 2, 6) + offset;
        const cleanK = (cleanTarget - offset) / a;
        return makeProblem(ch.id, problemIndex, {
          inputType: 'number',
          prompt: `Find k so that f(x) = kx + ${offset} (x < ${a}) and f(x) = ${cleanTarget} (x ≥ ${a}) is continuous at x = ${a}.`,
          canonicalAnswer: String(cleanK),
          hints: [`Set the left limit equal to ${cleanTarget}.`, `Solve ${a}k + ${offset} = ${cleanTarget}.`],
          workedSolution: [`${a}k + ${offset} = ${cleanTarget}`, `k = ${cleanK}.`],
        });
      }
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find k so that f(x) = kx + ${offset} (x < ${a}) and f(x) = ${m}x + ${b} (x ≥ ${a}) is continuous at x = ${a}.`,
        canonicalAnswer: String(k),
        hints: [`Right limit at x = ${a} is ${target}.`, `Set ${a}k + ${offset} = ${target} and solve for k.`],
        workedSolution: [`${a}k + ${offset} = ${target}`, `k = ${k}.`],
      });
    }
    case 14:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'What type of discontinuity occurs at x = 3 for f(x) = 1/(x − 3)?',
        choices: ['Infinite discontinuity (vertical asymptote)', 'Removable discontinuity (hole)', 'Jump discontinuity', 'No discontinuity'],
        canonicalAnswer: 'Infinite discontinuity (vertical asymptote)',
        hints: ['Check whether (x − 3) cancels with the numerator.', 'Plugging in 3 gives 1/0 (non-zero over zero).'],
        workedSolution: ['Since (x − 3) does not cancel, the curve shoots toward ±∞ along x = 3.'],
      });
    case 15: {
      const fa = -randInt(rng, 2, 7);
      const fb = randInt(rng, 2, 8);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: `A continuous function has f(1) = ${fa} and f(4) = ${fb}. What does the Intermediate Value Theorem guarantee on (1, 4)?`,
        choices: ['At least one c where f(c) = 0', 'Exactly one maximum', 'f′(c) = 0 somewhere', 'f must be a straight line'],
        canonicalAnswer: 'At least one c where f(c) = 0',
        hints: ['Compare the signs of f(1) and f(4).', 'A continuous curve cannot cross from negative to positive without hitting 0.'],
        workedSolution: [`Since ${fa} < 0 < ${fb} and f is continuous, IVT guarantees at least one root in (1, 4).`],
      });
    }

    // ---- UNIT 2: DERIVATIVES ----
    case 17:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'What does the derivative f′(a) represent geometrically on the graph of y = f(x)?',
        choices: ['The slope of the tangent line at x = a', 'The area under the curve from 0 to a', 'The y-intercept of f(x)', 'The average value on [0, a]'],
        canonicalAnswer: 'The slope of the tangent line at x = a',
        hints: ['Think about speedometer speed at one instant.', 'Limits turn secant slopes into a tangent slope.'],
        workedSolution: ['The derivative at x = a gives the instantaneous slope of the tangent line at (a, f(a)).'],
      });
    case 18: {
      const a = randInt(rng, 0, 3);
      const b = a + randInt(rng, 2, 4);
      const k = randInt(rng, 1, 3);
      const ans = k * (a + b);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find the average rate of change of f(x) = ${k}x² from x = ${a} to x = ${b}.`,
        canonicalAnswer: String(ans),
        hints: [`Compute [f(${b}) − f(${a})] / (${b} − ${a}).`, `f(${b}) = ${k * b * b}, f(${a}) = ${k * a * a}.`],
        workedSolution: [`(${k * b * b} − ${k * a * a}) / (${b - a}) = ${ans}.`],
      });
    }
    case 19:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'A line connecting two distinct points (1, f(1)) and (4, f(4)) on a curve is called a:',
        choices: ['Secant line', 'Tangent line', 'Asymptote', 'Normal line'],
        canonicalAnswer: 'Secant line',
        hints: ['A tangent line touches at one local spot; this line cuts through two.', 'Average rate of change gives this line’s slope.'],
        workedSolution: ['A line cutting through two points on a curve is a secant line.'],
      });
    case 20: {
      const a = randInt(rng, 2, 6);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Evaluate the derivative-definition limit: lim (h→0) [(${a} + h)² − ${a * a}]/h`,
        canonicalAnswer: String(2 * a),
        hints: [`This is the derivative of f(x) = x² at x = ${a}.`, `Expand (${a} + h)² = ${a * a} + ${2 * a}h + h².`],
        workedSolution: [`Cancel ${a * a} and divide by h → ${2 * a} + h.`, `Set h = 0 → ${2 * a}.`],
      });
    }
    case 21: {
      const m = randInt(rng, 2, 6);
      const c = randInt(rng, 1, 5);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Find f′(x) by hand for f(x) = x² + ${m}x + ${c}.`,
        canonicalAnswer: `2*x + ${m}`,
        hints: ['Expand (x + h)² + m(x + h) + c and subtract f(x).', 'Cancel h in the denominator, then set h = 0.'],
        workedSolution: [`Difference quotient simplifies to 2x + h + ${m}.`, `Setting h = 0 leaves 2x + ${m}.`],
      });
    }
    case 22:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'Which notation explicitly reads “the derivative of y with respect to x”?',
        choices: ['dy/dx', '∫ y dx', 'lim (x→0) y', 'Δy'],
        canonicalAnswer: 'dy/dx',
        hints: ['Leibniz notation displays both the output and input variable.', 'Δy means finite change, not derivative.'],
        workedSolution: ['dy/dx is Leibniz notation for the derivative of y with respect to x.'],
      });
    case 23: {
      const a = randInt(rng, 1, 4);
      const m = 2 * a;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Write the equation of the tangent line (in the form y = mx + b) to f(x) = x² at x = ${a}.`,
        canonicalAnswer: `${m}*x - ${a * a}`,
        hints: [`Point is (${a}, ${a * a}) and slope is f′(${a}) = ${m}.`, `Expand y − ${a * a} = ${m}(x − ${a}).`],
        workedSolution: [`y = ${m}(x − ${a}) + ${a * a} = ${m}x − ${a * a}.`],
      });
    }
    case 24:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'At x = 0, why does the derivative of f(x) = |x| fail to exist?',
        choices: ['Sharp corner (left slope −1 ≠ right slope +1)', 'Vertical asymptote', 'Hole in the graph', 'Function is undefined at 0'],
        canonicalAnswer: 'Sharp corner (left slope −1 ≠ right slope +1)',
        hints: ['|x| is continuous everywhere and equals 0 at x = 0.', 'Check the slope on the negative side versus the positive side.'],
        workedSolution: ['Left-hand slope is −1 while right-hand slope is +1, so there is no single tangent slope.'],
      });
    case 25: {
      const a = randInt(rng, 2, 6);
      const n = randInt(rng, 3, 6);
      const b = randInt(rng, 1, 8);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Use the power rule to differentiate f(x) = ${a}x^${n} − ${b}x + 9.`,
        canonicalAnswer: `${a * n}*x^${n - 1} - ${b}`,
        hints: [`Multiply ${a} by ${n} and subtract 1 from the exponent.`, 'The derivative of a standalone constant (9) is 0.'],
        workedSolution: [`d/dx[${a}x^${n}] = ${a * n}x^${n - 1}, d/dx[-${b}x] = -${b}.`],
      });
    }
    case 26: {
      const n = randInt(rng, 2, 4);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Use the product rule to differentiate f(x) = x^${n} · sin(x).`,
        canonicalAnswer: `${n}*x^${n - 1}*sin(x) + x^${n}*cos(x)`,
        hints: ["Use (f·g)' = f'g + fg'.", 'The derivative of sin(x) is cos(x).'],
        workedSolution: [`${n}x^${n - 1}·sin(x) + x^${n}·cos(x).`],
      });
    }
    case 27: {
      const c = randInt(rng, 1, 5);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Use the quotient rule to differentiate f(x) = x / (x + ${c}).`,
        canonicalAnswer: `${c}/(x + ${c})^2`,
        hints: ["Low d-high minus high d-low, over low squared.", `Simplify (x + ${c})(1) − x(1).`],
        workedSolution: [`[(x + ${c}) − x] / (x + ${c})² = ${c} / (x + ${c})².`],
        domainMin: 0.5,
        domainMax: 4,
      });
    }
    case 28: {
      const a = randInt(rng, 2, 5);
      const b = randInt(rng, 1, 6);
      const n = randInt(rng, 3, 5);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Use the chain rule to differentiate f(x) = (${a}x + ${b})^${n}.`,
        canonicalAnswer: `${n * a}*(${a}*x + ${b})^${n - 1}`,
        hints: [`Outside rule gives ${n}(${a}x + ${b})^${n - 1}.`, `Multiply by the inner derivative (${a}).`],
        workedSolution: [`${n}(${a}x + ${b})^${n - 1} · ${a} = ${n * a}(${a}x + ${b})^${n - 1}.`],
        commonTraps: [
          {
            matchExpr: `${n}*(${a}*x + ${b})^${n - 1}`,
            category: 'missing_chain_factor',
            feedback: `Good outside derivative! Don’t forget to multiply by the derivative of (${a}x + ${b}).`,
          },
        ],
      });
    }
    case 29: {
      const a = randInt(rng, 2, 6);
      const b = randInt(rng, 2, 5);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Differentiate f(x) = ${a}e^x + ${b}ln(x).`,
        canonicalAnswer: `${a}*e^x + ${b}/x`,
        hints: ['e^x is its own derivative.', 'The derivative of ln(x) is 1/x.'],
        workedSolution: [`${a}e^x + ${b}/x.`],
        domainMin: 0.5,
        domainMax: 3.5,
      });
    }
    case 30: {
      const x0 = randInt(rng, 1, 4);
      const y0 = randInt(rng, 2, 5);
      const ans = fmtFrac(-x0, y0);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `For the circle x² + y² = ${x0 * x0 + y0 * y0}, use implicit differentiation to find dy/dx at (${x0}, ${y0}).`,
        canonicalAnswer: ans,
        hints: ['Differentiate to get 2x + 2y(dy/dx) = 0.', `Solve for dy/dx = −x/y, then plug in (${x0}, ${y0}).`],
        workedSolution: [`dy/dx = −x/y = −${x0}/${y0} = ${ans}.`],
      });
    }
    case 31: {
      const k = randInt(rng, 1, 3);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Use logarithmic differentiation to find dy/dx for y = x^(${k}x) (enter in terms of x).`,
        canonicalAnswer: `${k}*x^(${k}*x)*(ln(x) + 1)`,
        hints: [`Take ln: ln(y) = ${k}x·ln(x).`, `Differentiate implicitly and multiply back by y = x^(${k}x).`],
        workedSolution: [`y'/y = ${k}(ln(x) + 1).`, `y' = ${k}x^(${k}x)(ln(x) + 1).`],
        domainMin: 0.5,
        domainMax: 2.2,
      });
    }

    // ---- UNIT 3: APPLICATIONS OF DERIVATIVES ----
    case 33:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'If f′(x) < 0 across an interval (2, 6), what is f(x) doing on (2, 6)?',
        choices: ['Decreasing', 'Increasing', 'Staying constant', 'Concave up'],
        canonicalAnswer: 'Decreasing',
        hints: ['Negative derivative means negative tangent slopes.', 'Negative slope goes downhill left to right.'],
        workedSolution: ['f′(x) < 0 means f is strictly decreasing on (2, 6).'],
      });
    case 34: {
      const h = randInt(rng, 1, 6);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `f(x) = x² − ${2 * h}x + 5 starts increasing on (k, ∞). Enter the value of k.`,
        canonicalAnswer: String(h),
        hints: [`Compute f′(x) = 2x − ${2 * h}.`, 'Solve f′(x) > 0.'],
        workedSolution: [`2x − ${2 * h} = 0 → x = ${h}.`, `For x > ${h}, f′(x) > 0.`],
      });
    }
    case 35: {
      const h = randInt(rng, 1, 7);
      const a = randInt(rng, 1, 3);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find the critical number of f(x) = ${a}x² − ${2 * a * h}x + 11.`,
        canonicalAnswer: String(h),
        hints: [`Set f′(x) = 0.`, `f′(x) = ${2 * a}x − ${2 * a * h}.`],
        workedSolution: [`${2 * a}x = ${2 * a * h} → x = ${h}.`],
      });
    }
    case 36:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'At a critical point c, f′ changes sign from POSITIVE (+) to NEGATIVE (−). What is at x = c?',
        choices: ['Local maximum', 'Local minimum', 'Inflection point', 'Neither'],
        canonicalAnswer: 'Local maximum',
        hints: ['Sketch a curve rising on the left and falling on the right.', 'That forms a peak.'],
        workedSolution: ['Going from increasing (+) to decreasing (−) creates a local maximum.'],
      });
    case 37:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'If f″(x) > 0 on an interval, the curve is:',
        choices: ['Concave up (shaped like a bowl)', 'Concave down (shaped like a frown)', 'Always increasing', 'Always negative'],
        canonicalAnswer: 'Concave up (shaped like a bowl)',
        hints: ['Positive f″ means slopes f′ are increasing.', 'Increasing slopes bend upward.'],
        workedSolution: ['f″(x) > 0 indicates concave up.'],
      });
    case 38: {
      const a = randInt(rng, 1, 4);
      const b = randInt(rng, 1, 6);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Find the second derivative f″(x) for f(x) = ${a}x³ − ${b}x² + 5x.`,
        canonicalAnswer: `${6 * a}*x - ${2 * b}`,
        hints: ['Take the first derivative f′(x) first.', 'Then differentiate f′(x) again.'],
        workedSolution: [`f′(x) = ${3 * a}x² − ${2 * b}x + 5.`, `f″(x) = ${6 * a}x − ${2 * b}.`],
      });
    }
    case 39:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'Suppose f′(4) = 0 and f″(4) = −8. By the Second Derivative Test, x = 4 is a:',
        choices: ['Local maximum', 'Local minimum', 'Inflection point', 'Inconclusive'],
        canonicalAnswer: 'Local maximum',
        hints: ['f″(4) < 0 means concave down.', 'A flat spot on top of a frown is a peak.'],
        workedSolution: ['Horizontal tangent + concave down ⇒ local maximum.'],
      });
    case 40: {
      const a = randInt(rng, 0, 3);
      const b = a + randInt(rng, 2, 6);
      const ans = fmtFrac(a + b, 2);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find c guaranteed by the Mean Value Theorem for f(x) = x² on [${a}, ${b}].`,
        canonicalAnswer: ans,
        hints: [`Average slope is (${b * b} − ${a * a}) / (${b} − ${a}) = ${a + b}.`, `Set f′(c) = 2c = ${a + b}.`],
        workedSolution: [`2c = ${a + b} → c = ${ans}.`],
      });
    }
    case 41:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'Which extra condition separates Rolle’s Theorem from the general Mean Value Theorem?',
        choices: ['f(a) = f(b)', 'f′(a) = 0', 'f is a polynomial', 'f(0) = 0'],
        canonicalAnswer: 'f(a) = f(b)',
        hints: ['Rolle’s Theorem guarantees a flat tangent slope of 0.', 'When is the average slope between endpoints equal to 0?'],
        workedSolution: ['Matching endpoints f(a) = f(b) forces average slope = 0.'],
      });
    case 42: {
      const h = randInt(rng, 1, 5);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find the x-value of the inflection point for f(x) = x³ − ${3 * h}x² + 2.`,
        canonicalAnswer: String(h),
        hints: [`Compute f″(x) = 6x − ${6 * h}.`, 'Solve f″(x) = 0.'],
        workedSolution: [`6x − ${6 * h} = 0 → x = ${h} (concavity flips from − to +).`],
      });
    }
    case 43: {
      const h = randInt(rng, 1, 3);
      const end = h + randInt(rng, 2, 4);
      const minVal = 10 - h * h;
      const valEnd = end * end - 2 * h * end + 10;
      const absMax = Math.max(10, minVal, valEnd);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find the absolute MAXIMUM value of f(x) = x² − ${2 * h}x + 10 on [0, ${end}].`,
        canonicalAnswer: String(absMax),
        hints: [`Critical point is x = ${h}.`, `Compare f(0) = 10, f(${h}) = ${minVal}, and f(${end}) = ${valEnd}.`],
        workedSolution: [`Highest of {10, ${minVal}, ${valEnd}} is ${absMax}.`],
      });
    }
    case 44: {
      const side = randInt(rng, 4, 15);
      const P = side * 4;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `A rectangle has perimeter ${P} m. What is the maximum possible area (in m²)?`,
        canonicalAnswer: String(side * side),
        hints: [`Constraint: 2x + 2y = ${P} → y = ${2 * side} − x.`, `Maximize A(x) = x(${2 * side} − x).`],
        workedSolution: [`A′(x) = ${2 * side} − 2x = 0 → x = ${side}, y = ${side}, Area = ${side * side}.`],
      });
    }
    case 45: {
      const r = randInt(rng, 2, 7);
      const dr = randInt(rng, 2, 5);
      const ans = 2 * r * dr;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `A circle’s radius grows at ${dr} cm/s. When r = ${r} cm, find dA/dt (enter exact value using pi).`,
        canonicalAnswer: `${ans}*pi`,
        hints: ['Differentiate A = πr² with respect to t: dA/dt = 2πr(dr/dt).', `Substitute r = ${r} and dr/dt = ${dr}.`],
        workedSolution: [`dA/dt = 2π(${r})(${dr}) = ${ans}π.`],
      });
    }
    case 46: {
      const a = randInt(rng, 2, 8);
      const b = randInt(rng, 1, 5);
      const ans = fmtFrac(a, b);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Use L’Hopital’s Rule: lim (x→0) (e^(${a}x) − 1)/(${b}x)`,
        canonicalAnswer: ans,
        hints: ['Confirm 0/0 form first.', `Differentiate top (${a}e^(${a}x)) and bottom (${b}).`],
        workedSolution: [`Plug in x = 0 → ${a}(1)/${b} = ${ans}.`],
      });
    }
    case 47: {
      const k = randInt(rng, 2, 6);
      const a = k * k;
      const dx = 0.2;
      const est = k + dx / (2 * k);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Use linear approximation of f(x) = √x at a = ${a} to estimate √(${a + dx}) (round to at least 2 decimal places).`,
        canonicalAnswer: est.toFixed(4),
        hints: [`f(${a}) = ${k} and f′(${a}) = 1/(2·${k}) = 1/${2 * k}.`, `L(x) = ${k} + (1/${2 * k})·${dx}.`],
        workedSolution: [`L(${a + dx}) = ${k} + ${(dx / (2 * k)).toFixed(4)} = ${est.toFixed(4)}.`],
      });
    }
    case 48: {
      const x = randInt(rng, 2, 8);
      const dx = 0.1;
      const dy = 2 * x * dx;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `For y = x², find the differential dy when x = ${x} and dx = 0.1.`,
        canonicalAnswer: dy.toFixed(2),
        hints: ['Use dy = f′(x)·dx.', `f′(${x}) = ${2 * x}.`],
        workedSolution: [`dy = ${2 * x} · 0.1 = ${dy.toFixed(2)}.`],
      });
    }

    // ---- UNIT 4: INTEGRALS ----
    case 50:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'What does a definite integral ∫ₐᵇ v(t) dt represent for a velocity graph v(t)?',
        choices: ['Net change in position (displacement)', 'Instantaneous acceleration', 'Slope at t = a', 'Maximum speed'],
        canonicalAnswer: 'Net change in position (displacement)',
        hints: ['Multiplying rate (m/s) by time (s) yields meters.', 'Area under a rate curve sums up total change.'],
        workedSolution: ['Integrating velocity over [a, b] yields net displacement.'],
      });
    case 51: {
      const rate = randInt(rng, 3, 9);
      const time = randInt(rng, 4, 12);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Water enters a tank at a steady ${rate} gal/min for ${time} minutes. Find the total gallons added.`,
        canonicalAnswer: String(rate * time),
        hints: ['Find the area of the rectangle under the constant rate graph.', `Multiply ${rate} × ${time}.`],
        workedSolution: [`Area = ${rate} × ${time} = ${rate * time} gal.`],
      });
    }
    case 52: {
      const a = randInt(rng, 0, 4);
      const width = randInt(rng, 1, 3);
      const n = randInt(rng, 2, 5);
      const b = a + width * n;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find the strip width Δx when slicing [${a}, ${b}] into ${n} equal rectangles.`,
        canonicalAnswer: String(width),
        hints: ['Use Δx = (b − a) / n.', `Subtract ${b} − ${a} first, then divide by ${n}.`],
        workedSolution: [`(${b} − ${a}) / ${n} = ${width}.`],
      });
    }
    case 53: {
      const a = randInt(rng, 0, 2);
      const leftSum = a * a + (a + 1) * (a + 1);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Compute the LEFT Riemann sum L₂ for f(x) = x² on [${a}, ${a + 2}] with n = 2.`,
        canonicalAnswer: String(leftSum),
        hints: [`Δx = 1; use left endpoints x = ${a} and x = ${a + 1}.`, `Compute f(${a}) + f(${a + 1}).`],
        workedSolution: [`L₂ = 1·(${a * a} + ${(a + 1) * (a + 1)}) = ${leftSum}.`],
      });
    }
    case 54: {
      const m = randInt(rng, 2, 5);
      const n = randInt(rng, 3, 5);
      const total = m * ((n * (n + 1)) / 2);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Evaluate the sum: Σ (k=1 to ${n}) (${m}k)`,
        canonicalAnswer: String(total),
        hints: [`List terms for k = 1, 2, …, ${n}.`, `Add them up carefully.`],
        workedSolution: [`${m}·(1 + 2 + … + ${n}) = ${total}.`],
      });
    }
    case 55: {
      const h = randInt(rng, 2, 8);
      const w = randInt(rng, 3, 7);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Evaluate ∫₀^${w} ${h} dx geometrically.`,
        canonicalAnswer: String(h * w),
        hints: [`Height is ${h}, base is ${w}.`, 'Area of rectangle = base × height.'],
        workedSolution: [`${h} × ${w} = ${h * w}.`],
      });
    }
    case 56: {
      const n = randInt(rng, 2, 5);
      const a = n + 1;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'antiderivative',
        variable: 'x',
        prompt: `Find the general antiderivative: ∫ ${a}x^${n} dx`,
        canonicalAnswer: `x^${n + 1} + C`,
        hints: [`Add 1 to the exponent (${n} + 1 = ${n + 1}) and divide by ${n + 1}.`, 'Remember to include + C!'],
        workedSolution: [`(${a}/${n + 1})x^${n + 1} + C = x^${n + 1} + C.`],
      });
    }
    case 57: {
      const k = randInt(rng, 2, 8);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'antiderivative',
        variable: 'x',
        prompt: `Find ∫ ${2 * k}x dx (remember what makes it the full family of curves).`,
        canonicalAnswer: `${k}*x^2 + C`,
        hints: ['Reverse power rule gives a multiple of x².', 'Always add + C for indefinite integrals.'],
        workedSolution: [`${k}x² + C.`],
      });
    }
    case 58: {
      const c = randInt(rng, 2, 7);
      const x1 = 1;
      const y1 = 1 + c;
      const x2 = randInt(rng, 2, 4);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `If f′(x) = 2x and f(${x1}) = ${y1}, find f(${x2}).`,
        canonicalAnswer: String(x2 * x2 + c),
        hints: ['Integrate f′(x) to get f(x) = x² + C.', `Plug in f(${x1}) = ${y1} to solve for C.`],
        workedSolution: [`C = ${c}, so f(x) = x² + ${c}.`, `f(${x2}) = ${x2 * x2 + c}.`],
      });
    }
    case 59: {
      const a = randInt(rng, 1, 8);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Let g(x) = ∫_${a}^x (3t² + 1) dt. Find g(${a}).`,
        canonicalAnswer: '0',
        hints: ['Plug x = a into the upper bound.', 'What is the area when lower and upper bounds are identical?'],
        workedSolution: [`∫_${a}^${a} = 0.`],
      });
    }
    case 60: {
      const n = randInt(rng, 2, 3);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Apply FTC Part 1: d/dx [ ∫₀^(x^${n}) (t + 1) dt ]`,
        canonicalAnswer: `${n}*x^${n - 1}*(x^${n} + 1)`,
        hints: [`Replace t with x^${n}.`, `Multiply by the derivative of x^${n} (${n}x^${n - 1}).`],
        workedSolution: [`(x^${n} + 1) · ${n}x^${n - 1}.`],
      });
    }
    case 61: {
      const a = randInt(rng, 0, 2);
      const b = a + randInt(rng, 2, 3);
      const ans = b * b - a * a;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Evaluate using FTC Part 2: ∫_${a}^${b} 2x dx`,
        canonicalAnswer: String(ans),
        hints: ['Antiderivative of 2x is x².', `Compute F(${b}) − F(${a}).`],
        workedSolution: [`${b * b} − ${a * a} = ${ans}.`],
      });
    }
    case 62: {
      const v1 = randInt(rng, 3, 12);
      const v2 = randInt(rng, -6, 9);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `If ∫₁⁴ f(x) dx = ${v1} and ∫₄⁷ f(x) dx = ${v2}, find ∫₁⁷ f(x) dx.`,
        canonicalAnswer: String(v1 + v2),
        hints: ['Adjacent intervals add cleanly: ∫₁⁴ + ∫₄⁷ = ∫₁⁷.', `Compute ${v1} + (${v2}).`],
        workedSolution: [`${v1} + (${v2}) = ${v1 + v2}.`],
      });
    }
    case 63: {
      const opts = [
        { p: '∫ cos(x) dx', a: 'sin(x) + C', h: 'Whose derivative is +cos(x)?' },
        { p: '∫ sin(x) dx', a: '-cos(x) + C', h: 'Watch the sign: derivative of cos(x) is −sin(x).' },
        { p: '∫ e^x dx', a: 'e^x + C', h: 'e^x stays unchanged when integrated.' },
      ];
      const pick = randChoice(rng, opts);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'antiderivative',
        variable: 'x',
        prompt: `Evaluate the indefinite integral: ${pick.p}`,
        canonicalAnswer: pick.a,
        hints: [pick.h, 'Do not forget + C!'],
        workedSolution: [`${pick.p} = ${pick.a}.`],
      });
    }
    case 64: {
      const a = randInt(rng, 2, 7);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find the net signed area ∫_(−${a})^${a} x dx.`,
        canonicalAnswer: '0',
        hints: ['f(x) = x is an odd function on a symmetric interval.', 'Compare the triangle below the axis to the triangle above.'],
        workedSolution: [`Area below (−${a * a / 2}) cancels area above (+${a * a / 2}) → 0.`],
      });
    }
    case 65: {
      const k = randInt(rng, 1, 5);
      const n = randInt(rng, 2, 4);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'antiderivative',
        variable: 'x',
        prompt: `Use u-substitution: ∫ 2x·(x² + ${k})^${n} dx`,
        canonicalAnswer: `(x^2 + ${k})^${n + 1}/${n + 1} + C`,
        hints: [`Let u = x² + ${k} so du = 2x dx.`, `Integrate u^${n} du and substitute back x² + ${k}.`],
        workedSolution: [`∫ u^${n} du = u^${n + 1}/${n + 1} + C = (x² + ${k})^${n + 1}/${n + 1} + C.`],
      });
    }
    case 66: {
      const b = randInt(rng, 1, 3);
      const uHi = b * b + 1;
      const ans = fmtFrac(uHi * uHi - 1, 2);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Evaluate the definite integral: ∫₀^${b} 2x·(x² + 1) dx`,
        canonicalAnswer: ans,
        hints: [`u = x² + 1, du = 2x dx.`, `New bounds: u = 1 to u = ${uHi}.`],
        workedSolution: [`∫₁^${uHi} u du = (${uHi * uHi} − 1)/2 = ${ans}.`],
      });
    }

    // ---- UNIT 5: APPLICATIONS OF INTEGRALS ----
    case 68:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'Which integral setup finds the area between a higher curve y = f(x) and lower curve y = g(x) on [a, b]?',
        choices: ['∫ₐᵇ [f(x) − g(x)] dx', '∫ₐᵇ [f(x) + g(x)] dx', 'π ∫ₐᵇ [f(x)]² dx', '∫ₐᵇ f′(x) dx'],
        canonicalAnswer: '∫ₐᵇ [f(x) − g(x)] dx',
        hints: ['Each vertical strip has height Top minus Bottom.', 'Subtract the lower function g(x) from the upper function f(x).'],
        workedSolution: ['Top − Bottom integrated from a to b gives enclosed area.'],
      });
    case 69: {
      const top = randInt(rng, 3, 6);
      const ans = fmtFrac(2 * (3 * top - 1), 3);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find the area between y = ${top} and y = x² from x = −1 to x = 1.`,
        canonicalAnswer: ans,
        hints: [`Top is ${top}, bottom is x².`, `Compute ∫₋₁¹ (${top} − x²) dx.`],
        workedSolution: [`[${top}x − x³/3]₋₁¹ = 2(${top} − 1/3) = ${ans}.`],
      });
    }
    case 70: {
      const a = randInt(rng, 1, 4);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find the TOTAL enclosed area between y = x and y = 0 on [−${a}, ${a}].`,
        canonicalAnswer: String(a * a),
        hints: ['Split at x = 0 where the curves cross.', `Each triangle has area (${a}·${a})/2.`],
        workedSolution: [`${a * a / 2} + ${a * a / 2} = ${a * a}.`],
      });
    }
    case 71: {
      const c = 4;
      const ans = '32/3';
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Integrate in y: find the area enclosed by x = y² and x = ${c} (from y = −2 to 2).`,
        canonicalAnswer: ans,
        hints: ['Right curve is 4; left curve is y².', 'Compute ∫₋₂² (4 − y²) dy.'],
        workedSolution: ['[4y − y³/3]₋₂² = 16 − 16/3 = 32/3.'],
      });
    }
    case 72: {
      const start = randInt(rng, 5, 25);
      const b = randInt(rng, 2, 5);
      const total = start + b * b;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `A tank starts with ${start} gal. Water enters at r(t) = 2t gal/min for ${b} min. How many gallons are in the tank at t = ${b}?`,
        canonicalAnswer: String(total),
        hints: [`Net change = ∫₀^${b} 2t dt = ${b * b}.`, `Don’t forget to add the starting ${start} gal!`],
        workedSolution: [`Final = ${start} + ${b * b} = ${total}.`],
      });
    }
    case 73: {
      const a = randInt(rng, 1, 4);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Velocity is v(t) = t − ${a} on [0, ${2 * a}]. Find TOTAL DISTANCE traveled.`,
        canonicalAnswer: String(a * a),
        hints: [`Split at t = ${a} where v(t) = 0.`, 'Flip the negative area positive and add both triangles.'],
        workedSolution: [`Two triangles each of area ${a * a / 2} → total ${a * a}.`],
      });
    }
    case 74: {
      const b = randInt(rng, 2, 4);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Find the average value of f(x) = 3x² on [0, ${b}].`,
        canonicalAnswer: String(b * b),
        hints: [`First integrate: ∫₀^${b} 3x² dx = ${b ** 3}.`, `Divide by width (${b} − 0).`],
        workedSolution: [`${b ** 3} / ${b} = ${b * b}.`],
      });
    }
    case 75: {
      const b = randInt(rng, 2, 6);
      const coeff = fmtFrac(b * b, 2);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Spin y = √x on [0, ${b}] around the x-axis. Find the volume using disks (use pi).`,
        canonicalAnswer: `(${coeff})*pi`,
        hints: ['R(x) = √x, so R(x)² = x.', `Compute π ∫₀^${b} x dx.`],
        workedSolution: [`V = π [x²/2]₀^${b} = (${coeff})π.`],
      });
    }
    case 76: {
      const k = randInt(rng, 1, 5);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'expression',
        variable: 'x',
        prompt: `Write the outer radius R(x) when revolving y = x² around the line y = −${k}.`,
        canonicalAnswer: `x^2 + ${k}`,
        hints: [`The curve sits above y = −${k}.`, `Subtract: x² − (−${k}).`],
        workedSolution: [`R(x) = x² + ${k}.`],
      });
    }
    case 77: {
      const R = randInt(rng, 3, 5);
      const r = randInt(rng, 1, 2);
      const w = randInt(rng, 2, 4);
      const ans = (R * R - r * r) * w;
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Revolve the strip between y = ${R} and y = ${r} on [0, ${w}] around the x-axis (enter exact value with pi).`,
        canonicalAnswer: `${ans}*pi`,
        hints: [`Use washer formula π(R² − r²), NOT (R − r)².`, `Compute π(${R * R} − ${r * r})·${w}.`],
        workedSolution: [`V = ${ans}π.`],
      });
    }
    case 78: {
      const k = randInt(rng, 1, 3);
      const ans = Math.round((k * k * 27) / 3);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `A solid has SQUARE cross-sections with side length s = ${k}x over [0, 3]. Find its volume.`,
        canonicalAnswer: String(ans),
        hints: [`Area of each square is s² = ${k * k}x².`, `Integrate ${k * k}x² from 0 to 3.`],
        workedSolution: [`[${k * k}x³/3]₀³ = ${ans}.`],
      });
    }
    case 79: {
      const b = randInt(rng, 1, 3);
      const ans = fmtFrac(2 * b ** 3, 3);
      return makeProblem(ch.id, problemIndex, {
        inputType: 'number',
        prompt: `Use cylindrical shells to revolve y = x on [0, ${b}] around the y-axis (enter exact value with pi).`,
        canonicalAnswer: `(${ans})*pi`,
        hints: ['V = 2π ∫ r·h dx with r = x and h = x.', `Evaluate 2π ∫₀^${b} x² dx.`],
        workedSolution: [`2π(${b ** 3}/3) = (${ans})π.`],
      });
    }
    case 80:
    default:
      return makeProblem(ch.id, problemIndex, {
        inputType: 'multiple-choice',
        prompt: 'You want to revolve y = x³ + x (on [0, 1]) around the y-axis without solving for x. Which method is easiest?',
        choices: ['Cylindrical shells (dx)', 'Disk method (dx)', 'Washer method (dx)', 'Linear approximation'],
        canonicalAnswer: 'Cylindrical shells (dx)',
        hints: ['Slices parallel to the y-axis keep everything in terms of x.', 'Use 2π ∫ r·h dx so you never have to solve y = x³ + x for x.'],
        workedSolution: ['Cylindrical shells integrate in dx around a vertical axis.'],
      });
  }
}

export function gradeProblemSubmission(problem: CalculusProblem, rawInput: string): GradeOutcome {
  if (problem.inputType === 'multiple-choice') {
    const ok = rawInput.trim() === problem.canonicalAnswer.trim();
    return {
      isParseError: false,
      correct: ok,
      category: ok ? undefined : 'conceptual_choice',
      feedback: ok ? 'Correct! Great reasoning.' : 'Not that option—review the concept guide or hint and try again.',
    };
  }

  // Check problem-specific common traps first
  if (problem.commonTraps) {
    for (const trap of problem.commonTraps) {
      if (trap.matchExpr && expressionsEquivalent(rawInput, trap.matchExpr, problem.variable ?? 'x', problem.domainMin, problem.domainMax)) {
        return { isParseError: false, correct: false, category: trap.category, feedback: trap.feedback };
      }
      if (trap.matchNumber !== undefined) {
        const val = safeEvaluateConstant(rawInput);
        if (val !== null && Math.abs(val - trap.matchNumber) <= 1e-3) {
          return { isParseError: false, correct: false, category: trap.category, feedback: trap.feedback };
        }
      }
    }
  }

  if (problem.inputType === 'number') {
    return gradeNumericAnswer(rawInput, problem.canonicalAnswer);
  }
  if (problem.inputType === 'antiderivative') {
    return gradeAntiderivativeAnswer(rawInput, problem.canonicalAnswer, problem.variable ?? 'x', problem.domainMin, problem.domainMax);
  }
  return gradeExpressionAnswer(rawInput, problem.canonicalAnswer, problem.variable ?? 'x', problem.domainMin, problem.domainMax);
}

// ---------------------------------------------------------------------------
// Pure State Reducers & Milestone Award Calculators
// ---------------------------------------------------------------------------
export interface PendingAward {
  ruleKey: string;
  reason: string;
  milestoneKey?: string;
}

export function applyVideoTick(
  state: Calculus1CourseState,
  chapterId: string,
  deltaSeconds: number,
  currentPosition: number,
  forceWatched = false
): { nextState: Calculus1CourseState; newlyWatched: boolean; award?: PendingAward } {
  const ch = getChapterById(chapterId);
  const duration = Math.max(1, ch.endSeconds - ch.startSeconds);
  const prev = state.videoProgress[ch.id] ?? { watched: false, watchedSeconds: 0, lastPositionSeconds: ch.startSeconds };
  const watchedSeconds = prev.watchedSeconds + Math.max(0, Math.round(deltaSeconds));
  const threshold = Math.max(10, Math.floor(duration * 0.8));
  const reachesEnd = currentPosition >= ch.endSeconds - 3 && (watchedSeconds >= 3 || deltaSeconds > 0);
  const shouldMarkWatched = prev.watched || forceWatched || watchedSeconds >= threshold || reachesEnd;
  const newlyWatched = shouldMarkWatched && !prev.watched;

  const updatedVideo = {
    ...state.videoProgress,
    [ch.id]: {
      watched: shouldMarkWatched,
      watchedSeconds,
      lastPositionSeconds: Math.max(ch.startSeconds, Math.min(ch.endSeconds, Math.round(currentPosition))),
      completedAt: shouldMarkWatched ? prev.completedAt ?? new Date().toISOString() : undefined,
    },
  };

  const watchKey = `watch:${ch.id}`;
  let award: PendingAward | undefined;
  const nextMilestones = { ...state.awardedMilestones };
  if (newlyWatched && !nextMilestones[watchKey]) {
    award = { ruleKey: 'calc1_chapter_watched', reason: `Watched Calculus 1 Chapter ${ch.chapterNumber}`, milestoneKey: watchKey };
  }

  return {
    nextState: {
      ...state,
      timeSpentSeconds: state.timeSpentSeconds + Math.max(0, Math.round(deltaSeconds)),
      chaptersWatchedCount: Object.values(updatedVideo).filter((v) => v.watched).length,
      videoProgress: updatedVideo,
      awardedMilestones: nextMilestones,
    },
    newlyWatched,
    award,
  };
}

export function applyPracticeResult(
  state: Calculus1CourseState,
  chapterId: string,
  outcome: GradeOutcome,
  enteredValue: string,
  wasRevealed: boolean
): { nextState: Calculus1CourseState; awards: PendingAward[] } {
  if (outcome.isParseError) {
    return { nextState: state, awards: [] };
  }

  const ch = getChapterById(chapterId);
  const prevSkill = state.skills[ch.id] ?? emptySkill();
  const now = new Date().toISOString();
  const awards: PendingAward[] = [];

  const nextAttempts = prevSkill.attempts + 1;
  const countsAsCorrect = outcome.correct && !wasRevealed;
  const nextCorrect = prevSkill.correct + (countsAsCorrect ? 1 : 0);
  const nextChStreak = countsAsCorrect ? prevSkill.currentStreak + 1 : 0;
  const nextGlobalStreak = countsAsCorrect ? state.currentStreak + 1 : 0;
  const nextGlobalBest = Math.max(state.bestStreak, nextGlobalStreak);
  const nextChBest = Math.max(prevSkill.bestStreak, nextChStreak);
  const nextMastered = prevSkill.mastered || nextCorrect >= ch.masteryGoal;

  let nextErrors = prevSkill.errorHistory ? [...prevSkill.errorHistory] : [];
  if (!outcome.correct) {
    nextErrors.push({
      timestamp: now,
      enteredValue: enteredValue.slice(0, 80),
      category: outcome.category ?? 'incorrect',
      hint: outcome.feedback,
    });
    if (nextErrors.length > 10) {
      nextErrors = nextErrors.slice(nextErrors.length - 10);
    }
  }

  const updatedSkills = {
    ...state.skills,
    [ch.id]: {
      attempts: nextAttempts,
      correct: nextCorrect,
      currentStreak: nextChStreak,
      bestStreak: nextChBest,
      mastered: nextMastered,
      masteredAt: nextMastered ? prevSkill.masteredAt ?? now : undefined,
      lastAttemptAt: now,
      problemCursor: outcome.correct ? prevSkill.problemCursor + 1 : prevSkill.problemCursor,
      errorHistory: nextErrors,
    },
  };

  if (countsAsCorrect) {
    awards.push({ ruleKey: 'calc1_problem_correct', reason: `Solved Calculus 1 Chapter ${ch.chapterNumber} problem` });
    if (nextGlobalStreak > 0 && nextGlobalStreak % 5 === 0) {
      awards.push({ ruleKey: 'calc1_streak_5', reason: `Calculus 1 ${nextGlobalStreak}-in-a-row streak!` });
    }
  }

  const masterKey = `master:${ch.id}`;
  if (nextMastered && !prevSkill.mastered && !state.awardedMilestones[masterKey]) {
    awards.push({ ruleKey: 'calc1_chapter_mastered', reason: `Mastered Calculus 1 Chapter ${ch.chapterNumber}`, milestoneKey: masterKey });
  }

  const unitKey = `unit:${ch.unitId}`;
  const allUnitChapters = getChaptersByUnit(ch.unitId);
  const unitAllMastered = allUnitChapters.every((c) => updatedSkills[c.id]?.mastered);
  if (unitAllMastered && !state.awardedMilestones[unitKey]) {
    awards.push({ ruleKey: 'calc1_unit_completed', reason: `Completed all chapters in Calculus 1 ${ch.unitId.toUpperCase()}`, milestoneKey: unitKey });
  }

  return {
    nextState: {
      ...state,
      totalSolved: state.totalSolved + (countsAsCorrect ? 1 : 0),
      totalAttempts: state.totalAttempts + 1,
      currentStreak: nextGlobalStreak,
      bestStreak: nextGlobalBest,
      chaptersMasteredCount: Object.values(updatedSkills).filter((s) => s.mastered).length,
      skills: updatedSkills,
    },
    awards,
  };
}
