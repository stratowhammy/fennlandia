export const DEFAULT_DECIMAL_TOLERANCE = 0.02;

/**
 * Parses numeric student input including integers, decimals, commas,
 * Unicode minus signs, and simple fractions (e.g. "-2/3", "1 / 3", "-1.5/2").
 */
export function parseNumInput(val: unknown): number {
  if (val === null || val === undefined) return NaN;
  const s = String(val)
    .trim()
    .replace(/,/g, '')
    .replace(/\u2212/g, '-');
  if (!s) return NaN;
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)\s*\/\s*[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) {
    const [aStr, bStr] = s.split('/');
    const a = Number(aStr.trim());
    const b = Number(bStr.trim());
    if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return NaN;
    return a / b;
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Returns the acceptance tolerance for a numeric comparison.
 * Non-integer expected answers allow at least ±0.02 (or 0.5% of magnitude)
 * so rounded decimals like -0.67 for -2/3 or 0.33 for 1/3 are accepted.
 */
export function getNumericTolerance(
  expected: number,
  explicitTol?: number,
  rawInput?: unknown
): number {
  if (!Number.isInteger(expected)) {
    return Math.max(
      explicitTol ?? 0,
      DEFAULT_DECIMAL_TOLERANCE,
      Math.abs(expected) * 0.005
    );
  }
  if (explicitTol !== undefined) {
    return explicitTol;
  }
  if (typeof rawInput === 'string' && rawInput.includes('.')) {
    return 0.01;
  }
  return 1e-6;
}

export function approxEq(
  actual: number,
  expected: number,
  explicitTol?: number,
  rawInput?: unknown
): boolean {
  return (
    Number.isFinite(actual) &&
    Number.isFinite(expected) &&
    Math.abs(actual - expected) <= getNumericTolerance(expected, explicitTol, rawInput)
  );
}

export function isCloseRoundingMiss(
  actual: number,
  expected: number,
  explicitTol?: number,
  rawInput?: unknown
): boolean {
  if (!Number.isFinite(actual) || !Number.isFinite(expected)) return false;
  if (approxEq(actual, expected, explicitTol, rawInput)) return false;
  const tol = getNumericTolerance(expected, explicitTol, rawInput);
  return Math.abs(actual - expected) <= Math.max(0.1, tol * 3);
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function arraysEqualUnordered<T>(a: T[], b: T[]): boolean {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

export function normStr(s: unknown): string {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/\u2212/g, '-');
}

export function simplifyRadicalInt(n: number): { out: number; inside: number } {
  if (n === 0) return { out: 0, inside: 1 };
  let out = 1;
  let inside = Math.abs(n);
  for (let k = Math.floor(Math.sqrt(inside)); k >= 2; k--) {
    if (inside % (k * k) === 0) {
      out = k;
      inside /= k * k;
      break;
    }
  }
  return { out, inside };
}

/**
 * Safe recursive-descent evaluator for single-variable polynomial/arithmetic
 * expressions in `x` (uses pure parsing, no dynamic code execution).
 */
export function evaluatePolyStr(expr: string, xVal: number): number {
  if (!Number.isFinite(xVal)) return NaN;
  const normalized = String(expr || '')
    .trim()
    .replace(/\u2212/g, '-')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/[·×]/g, '*')
    .replace(/\*\*/g, '^')
    .replace(/\s+/g, '')
    .replace(/X/g, 'x')
    .replace(/(\d)(x|\()/g, '$1*$2')
    .replace(/(x|\))(\d|\(|x)/g, '$1*$2')
    .replace(/\)\(/g, ')*(');

  if (!normalized || !/^[0-9x+\-*/^().]+$/.test(normalized)) {
    return NaN;
  }

  let pos = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (pos < normalized.length) {
      const ch = normalized[pos];
      if (ch === '+') {
        pos += 1;
        left += parseTerm();
      } else if (ch === '-') {
        pos += 1;
        left -= parseTerm();
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseUnary();
    while (pos < normalized.length) {
      const ch = normalized[pos];
      if (ch === '*') {
        pos += 1;
        left *= parseUnary();
      } else if (ch === '/') {
        pos += 1;
        const denom = parseUnary();
        if (denom === 0) return NaN;
        left /= denom;
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): number {
    if (pos < normalized.length && normalized[pos] === '+') {
      pos += 1;
      return parseUnary();
    }
    if (pos < normalized.length && normalized[pos] === '-') {
      pos += 1;
      return -parseUnary();
    }
    return parsePower();
  }

  function parsePower(): number {
    const base = parsePrimary();
    if (pos < normalized.length && normalized[pos] === '^') {
      pos += 1;
      const exponent = parseUnary();
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parsePrimary(): number {
    if (pos >= normalized.length) return NaN;
    const ch = normalized[pos];
    if (ch === '(') {
      pos += 1;
      const val = parseExpression();
      if (pos >= normalized.length || normalized[pos] !== ')') return NaN;
      pos += 1;
      return val;
    }
    if (ch === 'x') {
      pos += 1;
      return xVal;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      const start = pos;
      let sawDot = false;
      while (pos < normalized.length) {
        const c = normalized[pos];
        if (c >= '0' && c <= '9') {
          pos += 1;
        } else if (c === '.' && !sawDot) {
          sawDot = true;
          pos += 1;
        } else {
          break;
        }
      }
      const numStr = normalized.slice(start, pos);
      if (numStr === '.') return NaN;
      const num = Number(numStr);
      return Number.isFinite(num) ? num : NaN;
    }
    return NaN;
  }

  const result = parseExpression();
  if (pos !== normalized.length || !Number.isFinite(result)) {
    return NaN;
  }
  return result;
}
