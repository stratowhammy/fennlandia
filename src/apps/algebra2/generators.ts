export type Algebra2SkillId =
  | 'quadratics'
  | 'exponentials'
  | 'logarithms'
  | 'piecewise_rational'
  | 'systems';

export interface Algebra2SkillMeta {
  id: Algebra2SkillId;
  label: string;
  shortLabel: string;
  description: string;
}

export const ALGEBRA2_SKILLS: readonly Algebra2SkillMeta[] = [
  { id: 'quadratics', label: 'Quadratics (Vertex & Roots)', shortLabel: 'Quadratics', description: 'Axis of symmetry, maximum/minimum values, and factoring roots.' },
  { id: 'exponentials', label: 'Exponentials (Growth & Decay)', shortLabel: 'Exponentials', description: 'Growth/decay factors and evaluating exponential functions.' },
  { id: 'logarithms', label: 'Logarithms & Inverse Exponents', shortLabel: 'Logarithms', description: 'Evaluating logs and isolating unknown exponents.' },
  { id: 'piecewise_rational', label: 'Piecewise & Rational Functions', shortLabel: 'Piecewise', description: 'Evaluating split-domain functions and simplifying ratios.' },
  { id: 'systems', label: 'Systems of Linear Equations', shortLabel: 'Systems', description: 'Solving two-line intersections by substitution or elimination.' },
] as const;

export interface Algebra2Problem {
  id: string;
  skillId: Algebra2SkillId;
  prompt: string;
  formulaHint: string;
  steps: string[];
  answerLabel: string;
  exactAnswer: number;
  tolerance: number;
}

export interface Algebra2SkillStat {
  attempts: number;
  correct: number;
  currentStreak: number;
  bestStreak: number;
  lastAttemptAt?: string;
}

export interface Algebra2State {
  totalSolved: number;
  totalAttempts: number;
  currentStreak: number;
  bestStreak: number;
  skills: Record<Algebra2SkillId, Algebra2SkillStat>;
}

export function createInitialAlgebra2State(): Algebra2State {
  const empty: Algebra2SkillStat = { attempts: 0, correct: 0, currentStreak: 0, bestStreak: 0 };
  return {
    totalSolved: 0,
    totalAttempts: 0,
    currentStreak: 0,
    bestStreak: 0,
    skills: {
      quadratics: { ...empty },
      exponentials: { ...empty },
      logarithms: { ...empty },
      piecewise_rational: { ...empty },
      systems: { ...empty },
    },
  };
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function fmtQuadExpr(a: number, b: number, c: number): string {
  const lead = a === 1 ? 'x²' : a === -1 ? '−x²' : `${a < 0 ? '−' : ''}${Math.abs(a)}x²`;
  const mid = b === 0 ? '' : b > 0 ? ` + ${b === 1 ? '' : b}x` : ` − ${Math.abs(b) === 1 ? '' : Math.abs(b)}x`;
  const tail = c === 0 ? '' : c > 0 ? ` + ${c}` : ` − ${Math.abs(c)}`;
  return `${lead}${mid}${tail}`;
}

function fmtLineExpr(m: number, b: number): string {
  const slope = m === 1 ? 'x' : m === -1 ? '−x' : `${m < 0 ? '−' : ''}${Math.abs(m)}x`;
  const intercept = b === 0 ? '' : b > 0 ? ` + ${b}` : ` − ${Math.abs(b)}`;
  return `${slope}${intercept}`;
}

export function generateAlgebra2Problem(skillId: Algebra2SkillId): Algebra2Problem {
  const uid = `${skillId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  switch (skillId) {
    case 'quadratics': {
      const mode = randInt(0, 1);
      if (mode === 0) {
        const a = randInt(1, 3) * (randInt(0, 1) === 0 ? -1 : 1);
        const h = randInt(-6, 8);
        const b = -2 * a * h;
        const c = randInt(-10, 15);
        return {
          id: uid,
          skillId,
          prompt: `Find the x-coordinate of the vertex (axis of symmetry) for f(x) = ${fmtQuadExpr(a, b, c)}.`,
          formulaHint: 'x = −b / (2a)',
          steps: [
            `Identify a = ${a} and b = ${b}.`,
            `Plug into x = −(${b}) / (2 × ${a}).`,
            `Divide to find the vertex x-value.`,
          ],
          answerLabel: 'Vertex x-coordinate',
          exactAnswer: h,
          tolerance: 0.01,
        };
      }
      const r1 = randInt(1, 7);
      const r2 = r1 + randInt(2, 6);
      const b = -(r1 + r2);
      const c = r1 * r2;
      return {
        id: uid,
        skillId,
        prompt: `Solve ${fmtQuadExpr(1, b, c)} = 0. Enter the LARGER root.`,
        formulaHint: 'Factor (x − r₁)(x − r₂) = 0 or Quadratic Formula',
        steps: [
          `Find two numbers that multiply to ${c} and add to ${b}.`,
          `Set each factor equal to 0.`,
          `Pick the larger of the two roots.`,
        ],
        answerLabel: 'Larger Root (x)',
        exactAnswer: r2,
        tolerance: 0.01,
      };
    }

    case 'exponentials': {
      const mode = randInt(0, 1);
      if (mode === 0) {
        const start = randInt(2, 9) * 100;
        const ratePct = [5, 10, 20, 25][randInt(0, 3)];
        const t = randInt(2, 4);
        const exact = Number((start * Math.pow(1 + ratePct / 100, t)).toFixed(2));
        const roundNote = Number.isInteger(exact) ? '' : ' (round to 2 decimal places)';
        return {
          id: uid,
          skillId,
          prompt: `A quantity starts at ${start} and grows by ${ratePct}% per year. What is its value after ${t} years${roundNote}?`,
          formulaHint: 'y = A(1 + r)^t',
          steps: [
            `Write the growth factor: 1 + ${(ratePct / 100).toFixed(2)}.`,
            `Raise the growth factor to the power t = ${t}.`,
            `Multiply by the starting value ${start}.`,
          ],
          answerLabel: 'Value after t years',
          exactAnswer: exact,
          tolerance: Math.max(0.05, Number((exact * 0.002).toFixed(2))),
        };
      }
      const start = randInt(4, 10) * 100;
      const ratePct = [10, 20, 25][randInt(0, 2)];
      const t = randInt(2, 3);
      const exact = Number((start * Math.pow(1 - ratePct / 100, t)).toFixed(2));
      const roundNote = Number.isInteger(exact) ? '' : ' (round to 2 decimal places)';
      return {
        id: uid,
        skillId,
        prompt: `An item worth ${start} decays by ${ratePct}% each year. Find its value after ${t} years${roundNote}.`,
        formulaHint: 'y = A(1 − r)^t',
        steps: [
          `Write the decay factor: 1 − ${(ratePct / 100).toFixed(2)} = ${(1 - ratePct / 100).toFixed(2)}.`,
          `Raise it to the power t = ${t}.`,
          `Multiply by ${start}.`,
        ],
        answerLabel: 'Value after t years',
        exactAnswer: exact,
        tolerance: Math.max(0.05, Number((exact * 0.002).toFixed(2))),
      };
    }

    case 'logarithms': {
      const mode = randInt(0, 1);
      if (mode === 0) {
        const base = [2, 3, 4, 5, 10][randInt(0, 4)];
        const exp = base === 10 ? randInt(1, 5) : base === 2 ? randInt(2, 6) : randInt(2, 4);
        const val = Math.pow(base, exp);
        return {
          id: uid,
          skillId,
          prompt: `Evaluate log_${base}(${val.toLocaleString()}).`,
          formulaHint: 'log_b(y) = x  ⇔  b^x = y',
          steps: [
            `Ask: "${base} raised to what power equals ${val.toLocaleString()}?"`,
            `Test powers of ${base}: ${base}^2 = ${base * base}, ...`,
            `Enter the exponent x.`,
          ],
          answerLabel: 'Value of Logarithm',
          exactAnswer: exp,
          tolerance: 0.01,
        };
      }
      const mult = randInt(2, 6);
      const base = [2, 3, 5][randInt(0, 2)];
      const exp = randInt(2, 4);
      const rhs = mult * Math.pow(base, exp);
      return {
        id: uid,
        skillId,
        prompt: `Solve for x: ${mult} · ${base}^x = ${rhs}.`,
        formulaHint: 'Isolate the base power first, then convert to a log.',
        steps: [
          `Divide both sides by ${mult}: ${base}^x = ${Math.pow(base, exp)}.`,
          `Rewrite as x = log_${base}(${Math.pow(base, exp)}).`,
          `Evaluate the exponent.`,
        ],
        answerLabel: 'Value of x',
        exactAnswer: exp,
        tolerance: 0.01,
      };
    }

    case 'piecewise_rational': {
      const mode = randInt(0, 1);
      if (mode === 0) {
        const split = randInt(3, 6);
        const m1 = randInt(2, 4);
        const b1 = randInt(1, 6);
        const m2 = randInt(3, 6);
        const b2 = m1 * split + b1 - m2 * split;
        const x = randInt(split + 1, split + 5);
        const exact = m2 * x + b2;
        return {
          id: uid,
          skillId,
          prompt: `For f(x) = { ${fmtLineExpr(m1, b1)} if x ≤ ${split}; ${fmtLineExpr(m2, b2)} if x > ${split} }, evaluate f(${x}).`,
          formulaHint: 'Pick the branch whose interval contains x.',
          steps: [
            `Compare x = ${x} with the split at ${split}: since ${x} > ${split}, use the SECOND branch.`,
            `Substitute x = ${x} into ${fmtLineExpr(m2, b2)}.`,
            `Simplify carefully.`,
          ],
          answerLabel: `f(${x})`,
          exactAnswer: exact,
          tolerance: 0.01,
        };
      }
      const x = randInt(4, 10);
      const a = randInt(2, 5);
      const b = randInt(2, 8);
      const d = randInt(1, 3);
      const exact = Number(((a * x + b) / (x - d)).toFixed(2));
      return {
        id: uid,
        skillId,
        prompt: `Evaluate the rational function g(x) = (${a}x + ${b}) / (x − ${d}) at x = ${x} (round to 2 decimal places).`,
        formulaHint: 'Evaluate numerator and denominator separately BEFORE dividing.',
        steps: [
          `Numerator: ${a}(${x}) + ${b} = ${a * x + b}.`,
          `Denominator: ${x} − ${d} = ${x - d}.`,
          `Divide numerator by denominator.`,
        ],
        answerLabel: `g(${x})`,
        exactAnswer: exact,
        tolerance: 0.02,
      };
    }

    case 'systems': {
      const x = randInt(1, 9);
      const m1 = randInt(2, 5);
      const m2 = -randInt(1, 3);
      const y = randInt(4, 18);
      const b1 = y - m1 * x;
      const b2 = y - m2 * x;
      return {
        id: uid,
        skillId,
        prompt: `Solve the linear system: y = ${fmtLineExpr(m1, b1)} and y = ${fmtLineExpr(m2, b2)}. Enter the x-coordinate of the intersection.`,
        formulaHint: 'Set the two y-expressions equal and solve for x.',
        steps: [
          `Set ${fmtLineExpr(m1, b1)} = ${fmtLineExpr(m2, b2)}.`,
          `Collect x-terms on one side: ${m1 - m2}x = ${b2 - b1}.`,
          `Divide both sides by ${m1 - m2}.`,
        ],
        answerLabel: 'Intersection x-coordinate',
        exactAnswer: x,
        tolerance: 0.01,
      };
    }
  }
}
