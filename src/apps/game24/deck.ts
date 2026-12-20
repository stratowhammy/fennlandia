export type Game24Difficulty = 'easy' | 'medium' | 'hard';

export interface Game24Hand {
  cards: [number, number, number, number];
  difficulty: Game24Difficulty;
  hint: string;
}

export interface Game24State {
  totalSolved: number;
  totalAttempts: number;
  currentStreak: number;
  bestStreak: number;
  totalSolveSeconds: number;
  byDifficulty: Record<Game24Difficulty, { solved: number; attempts: number }>;
}

export function createInitialGame24State(): Game24State {
  return {
    totalSolved: 0,
    totalAttempts: 0,
    currentStreak: 0,
    bestStreak: 0,
    totalSolveSeconds: 0,
    byDifficulty: {
      easy: { solved: 0, attempts: 0 },
      medium: { solved: 0, attempts: 0 },
      hard: { solved: 0, attempts: 0 },
    },
  };
}

/** Curated, verified solvable hands across 3 difficulty tiers. */
export const GAME24_DECK: readonly Game24Hand[] = [
  // Easy
  { cards: [1, 2, 3, 4], difficulty: 'easy', hint: 'Multiply all four numbers together.' },
  { cards: [2, 3, 4, 6], difficulty: 'easy', hint: 'Make 4 and 6, then multiply.' },
  { cards: [2, 4, 6, 8], difficulty: 'easy', hint: 'Combine 8 with (6 − 4) + 2.' },
  { cards: [3, 3, 4, 4], difficulty: 'easy', hint: 'Try (3 + 3) × 4 or adding products.' },
  { cards: [1, 4, 6, 6], difficulty: 'easy', hint: 'Try making 4 × 6.' },
  { cards: [2, 2, 6, 6], difficulty: 'easy', hint: 'Add 6 + 6 first, then multiply by 2.' },
  { cards: [3, 4, 5, 6], difficulty: 'easy', hint: 'Subtract to get 4, then multiply by 6.' },
  { cards: [1, 5, 5, 6], difficulty: 'easy', hint: 'Make (5 − 1) first.' },
  // Medium
  { cards: [3, 3, 6, 6], difficulty: 'medium', hint: 'Try (6 ÷ 3 + 6) × 3.' },
  { cards: [2, 3, 5, 7], difficulty: 'medium', hint: 'Add 3 + 5 first, or try (7 − 3) × ...' },
  { cards: [4, 4, 7, 7], difficulty: 'medium', hint: 'Look for a fraction inside parentheses: 4 − (4 ÷ 7).' },
  { cards: [2, 5, 6, 8], difficulty: 'medium', hint: 'Try (8 − 5) × ... or (6 − 2) × ...' },
  { cards: [3, 4, 7, 8], difficulty: 'medium', hint: 'Try (7 − 4) × 8.' },
  { cards: [1, 2, 7, 7], difficulty: 'medium', hint: 'Subtract 1 from 7, then use the other numbers.' },
  { cards: [2, 4, 7, 9], difficulty: 'medium', hint: 'Try (9 − 7) × (4 × ...).' },
  { cards: [3, 6, 7, 8], difficulty: 'medium', hint: 'Try (8 − 7) × ... or 6 × (8 − ...).' },
  // Hard (classic fractional / clever solutions)
  { cards: [3, 3, 8, 8], difficulty: 'hard', hint: 'Use division to create a fraction: 8 ÷ (3 − 8 ÷ 3).' },
  { cards: [1, 3, 4, 6], difficulty: 'hard', hint: 'Try 6 ÷ (1 − 3 ÷ 4).' },
  { cards: [1, 5, 5, 5], difficulty: 'hard', hint: 'Try 5 × (5 − 1 ÷ 5).' },
  { cards: [2, 3, 5, 12], difficulty: 'hard', hint: 'Think fraction: 12 ÷ (3 − 5 ÷ 2).' },
  { cards: [4, 5, 6, 9], difficulty: 'easy', hint: 'Wait — try adding all four numbers together!' },
  { cards: [2, 4, 10, 10], difficulty: 'hard', hint: 'Think fraction: (2 + 4 ÷ 10) × 10.' },
];

export function pickHand(difficulty: Game24Difficulty, prevCards?: number[]): Game24Hand {
  const pool = GAME24_DECK.filter((h) => h.difficulty === difficulty);
  const filtered = prevCards
    ? pool.filter((h) => h.cards.join(',') !== prevCards.join(','))
    : pool;
  const source = filtered.length > 0 ? filtered : pool;
  return source[Math.floor(Math.random() * source.length)];
}

/**
 * Safe recursive-descent arithmetic expression parser (zero eval).
 * Supports digits, +, -, *, /, parentheses, and whitespace.
 * Also extracts all numeric literals used so we verify exact card usage.
 */
export function evaluateGame24Expression(
  expression: string,
  dealtCards: readonly number[]
): { ok: true; value: number } | { ok: false; error: string; value?: number } {
  const normalized = expression
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .trim();

  if (!normalized) {
    return { ok: false, error: 'Enter an expression using all 4 cards.' };
  }
  if (!/^[0-9+\-*/()\s]+$/.test(normalized)) {
    return { ok: false, error: 'Only numbers, +, −, ×, ÷, and parentheses are allowed.' };
  }

  // Tokenize
  const tokens: Array<{ type: 'num' | 'op' | 'lp' | 'rp'; val: string }> = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d/.test(ch)) {
      let numStr = '';
      while (i < normalized.length && /\d/.test(normalized[i])) {
        numStr += normalized[i++];
      }
      tokens.push({ type: 'num', val: numStr });
      continue;
    }
    if ('+-*/'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lp', val: ch });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rp', val: ch });
      i++;
      continue;
    }
    return { ok: false, error: `Unexpected character "${ch}".` };
  }

  // Verify exact multiset of dealt cards used
  const usedNums = tokens.filter((t) => t.type === 'num').map((t) => Number(t.val));
  const sortedUsed = [...usedNums].sort((a, b) => a - b);
  const sortedDealt = [...dealtCards].sort((a, b) => a - b);
  if (
    sortedUsed.length !== sortedDealt.length ||
    sortedUsed.some((v, idx) => v !== sortedDealt[idx])
  ) {
    return {
      ok: false,
      error: `Use each dealt card exactly once (${dealtCards.join(', ')}). You used: ${usedNums.join(', ') || 'none'}.`,
    };
  }

  // Recursive descent parser
  let pos = 0;
  let divByZero = false;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = consume()!.val;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (peek()?.type === 'op' && (peek()!.val === '*' || peek()!.val === '/')) {
      const op = consume()!.val;
      const right = parseFactor();
      if (op === '/') {
        if (Math.abs(right) < 1e-12) {
          divByZero = true;
          return NaN;
        }
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor(): number {
    const tok = peek();
    if (!tok) throw new Error('Incomplete expression.');
    if (tok.type === 'num') {
      consume();
      return Number(tok.val);
    }
    if (tok.type === 'lp') {
      consume();
      const val = parseExpr();
      if (peek()?.type !== 'rp') throw new Error('Missing closing parenthesis.');
      consume();
      return val;
    }
    throw new Error('Invalid syntax.');
  }

  let value: number;
  try {
    value = parseExpr();
    if (pos !== tokens.length) {
      return { ok: false, error: 'Check your operators and parentheses — extra characters found.' };
    }
  } catch (err) {
    return { ok: false, error: (err as Error).message || 'Invalid expression.' };
  }

  if (divByZero || !Number.isFinite(value)) {
    return { ok: false, error: 'Cannot divide by zero!' };
  }
  if (Math.abs(value - 24) < 1e-9) {
    return { ok: true, value: 24 };
  }
  return {
    ok: false,
    value,
    error: `Your expression equals ${Number(value.toFixed(4))}, not 24. Keep trying!`,
  };
}
