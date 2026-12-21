import { mulberry32, hashStringToSeed } from '../../math/prng';

/**
 * Hand-written recursive-descent mathematical expression parser and equivalence evaluator.
 * Strictly zero eval(), zero new Function(), zero dynamic code execution.
 */

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

type ExprNode =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '+' | '-'; operand: ExprNode }
  | { kind: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: ExprNode; right: ExprNode }
  | { kind: 'call'; fn: string; arg: ExprNode };

const KNOWN_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'sec',
  'csc',
  'cot',
  'ln',
  'log',
  'exp',
  'sqrt',
  'abs',
]);

const KNOWN_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const PARSE_ERROR_MSG = 'Check your parentheses or math symbols before submitting.';

function normalizeRawInput(raw: string): string {
  return raw
    .trim()
    .replaceAll('−', '-')
    .replaceAll('–', '-')
    .replaceAll('×', '*')
    .replaceAll('·', '*')
    .replaceAll('÷', '/')
    .replaceAll('π', 'pi')
    .replaceAll('√', 'sqrt')
    .replaceAll('∞', 'inf')
    .replaceAll('**', '^');
}

function tokenize(input: string, allowedVars: Set<string>): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === ' ' || ch === '\t' || ch === '\n') {
      i++;
      continue;
    }
    if (ch === '(' || ch === '[') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let start = i;
      let dotCount = 0;
      while (i < input.length && ((input[i] >= '0' && input[i] <= '9') || input[i] === '.')) {
        if (input[i] === '.') dotCount++;
        i++;
      }
      if (dotCount > 1) return null;
      const numStr = input.slice(start, i);
      if (numStr === '.') return null;
      const val = Number(numStr);
      if (!Number.isFinite(val)) return null;
      tokens.push({ type: 'number', value: val });
      continue;
    }
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      const start = i;
      while (i < input.length && ((input[i] >= 'a' && input[i] <= 'z') || (input[i] >= 'A' && input[i] <= 'Z'))) {
        i++;
      }
      const word = input.slice(start, i).toLowerCase();
      if (KNOWN_FUNCTIONS.has(word) || word in KNOWN_CONSTANTS || allowedVars.has(word)) {
        tokens.push({ type: 'ident', value: word });
      } else {
        // Support compact implicit products like "2x" (handled by loop), "pi", or single-letter vars stuck together like "xy"
        let ok = true;
        for (const letter of word) {
          if (allowedVars.has(letter) || letter === 'e') {
            tokens.push({ type: 'ident', value: letter });
          } else {
            ok = false;
            break;
          }
        }
        if (!ok) return null;
      }
      continue;
    }
    return null;
  }

  // Insert implicit '*' tokens where appropriate
  const out: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    if (out.length > 0) {
      const prev = out[out.length - 1];
      const prevIsValue =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !KNOWN_FUNCTIONS.has(prev.value));
      const curStartsValue =
        cur.type === 'lparen' || cur.type === 'number' || cur.type === 'ident';
      if (prevIsValue && curStartsValue) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

function parseTokens(tokens: Token[]): ExprNode | null {
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseAddSub(): ExprNode | null {
    let left = parseMulDiv();
    if (!left) return null;
    while (peek()?.type === 'op' && (peek() as { value: string }).value === '+' || (peek()?.type === 'op' && (peek() as { value: string }).value === '-')) {
      const op = (consume() as { type: 'op'; value: '+' | '-' }).value;
      const right = parseMulDiv();
      if (!right) return null;
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  function parseMulDiv(): ExprNode | null {
    let left = parseUnary();
    if (!left) return null;
    while (peek()?.type === 'op' && ((peek() as { value: string }).value === '*' || (peek() as { value: string }).value === '/')) {
      const op = (consume() as { type: 'op'; value: '*' | '/' }).value;
      const right = parseUnary();
      if (!right) return null;
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  function parseUnary(): ExprNode | null {
    const tok = peek();
    if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const operand = parseUnary();
      if (!operand) return null;
      return { kind: 'unary', op: tok.value, operand };
    }
    return parsePower();
  }

  function parsePower(): ExprNode | null {
    const base = parsePrimary();
    if (!base) return null;
    if (peek()?.type === 'op' && (peek() as { value: string }).value === '^') {
      consume();
      const exp = parseUnary(); // Right-associative and supports x^-2
      if (!exp) return null;
      return { kind: 'binary', op: '^', left: base, right: exp };
    }
    return base;
  }

  function parsePrimary(): ExprNode | null {
    const tok = peek();
    if (!tok) return null;
    if (tok.type === 'number') {
      consume();
      return { kind: 'num', value: tok.value };
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseAddSub();
      if (!inner || peek()?.type !== 'rparen') return null;
      consume();
      return inner;
    }
    if (tok.type === 'ident') {
      consume();
      if (KNOWN_FUNCTIONS.has(tok.value)) {
        if (peek()?.type === 'lparen') {
          consume();
          const arg = parseAddSub();
          if (!arg || peek()?.type !== 'rparen') return null;
          consume();
          return { kind: 'call', fn: tok.value, arg };
        }
        return null;
      }
      if (tok.value in KNOWN_CONSTANTS) {
        return { kind: 'num', value: KNOWN_CONSTANTS[tok.value] };
      }
      return { kind: 'var', name: tok.value };
    }
    return null;
  }

  const root = parseAddSub();
  if (!root || pos !== tokens.length) return null;
  return root;
}

function evalNode(node: ExprNode, env: Record<string, number>): number {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var':
      return node.name in env ? env[node.name] : NaN;
    case 'unary': {
      const v = evalNode(node.operand, env);
      return node.op === '-' ? -v : v;
    }
    case 'binary': {
      const l = evalNode(node.left, env);
      const r = evalNode(node.right, env);
      if (node.op === '+') return l + r;
      if (node.op === '-') return l - r;
      if (node.op === '*') return l * r;
      if (node.op === '/') return r === 0 ? NaN : l / r;
      if (node.op === '^') return Math.pow(l, r);
      return NaN;
    }
    case 'call': {
      const a = evalNode(node.arg, env);
      switch (node.fn) {
        case 'sin':
          return Math.sin(a);
        case 'cos':
          return Math.cos(a);
        case 'tan':
          return Math.tan(a);
        case 'sec':
          return Math.abs(Math.cos(a)) < 1e-9 ? NaN : 1 / Math.cos(a);
        case 'csc':
          return Math.abs(Math.sin(a)) < 1e-9 ? NaN : 1 / Math.sin(a);
        case 'cot':
          return Math.abs(Math.sin(a)) < 1e-9 ? NaN : Math.cos(a) / Math.sin(a);
        case 'ln':
          return a <= 0 ? NaN : Math.log(a);
        case 'log':
          return a <= 0 ? NaN : Math.log10(a);
        case 'exp':
          return Math.exp(a);
        case 'sqrt':
          return a < 0 ? NaN : Math.sqrt(a);
        case 'abs':
          return Math.abs(a);
        default:
          return NaN;
      }
    }
  }
}

function hasAdditiveConstantC(node: ExprNode): boolean {
  if (node.kind === 'var' && node.name === 'c') return true;
  if (node.kind === 'binary' && (node.op === '+' || node.op === '-')) {
    if (node.right.kind === 'var' && node.right.name === 'c') return true;
    if (node.left.kind === 'var' && node.left.name === 'c') return true;
    return hasAdditiveConstantC(node.left) || hasAdditiveConstantC(node.right);
  }
  return false;
}

export function parseMathExpression(raw: string, variable = 'x', allowC = false): ExprNode | null {
  const cleaned = normalizeRawInput(raw);
  if (!cleaned) return null;
  const vars = new Set<string>([variable.toLowerCase()]);
  if (allowC) vars.add('c');
  const tokens = tokenize(cleaned, vars);
  if (!tokens || tokens.length === 0) return null;
  return parseTokens(tokens);
}

export function safeEvaluateConstant(raw: string): number | null {
  const node = parseMathExpression(raw, 'x', false);
  if (!node) return null;
  const val = evalNode(node, {});
  return Number.isFinite(val) ? val : null;
}

export type NumericKeyword = 'dne' | 'inf' | '-inf';

function parseKeyword(raw: string): NumericKeyword | null {
  const lower = normalizeRawInput(raw).toLowerCase().replace(/\s+/g, '');
  if (lower === 'dne' || lower === 'doesnotexist') return 'dne';
  if (lower === 'inf' || lower === '+inf' || lower === 'infinity' || lower === '+infinity') return 'inf';
  if (lower === '-inf' || lower === '-infinity') return '-inf';
  return null;
}

export interface GradeOutcome {
  isParseError: boolean;
  parseMessage?: string;
  correct: boolean;
  category?: string;
  feedback: string;
}

export function gradeNumericAnswer(studentInput: string, expectedRaw: string): GradeOutcome {
  const trimmed = studentInput.trim();
  if (!trimmed) {
    return { isParseError: true, parseMessage: PARSE_ERROR_MSG, correct: false, feedback: PARSE_ERROR_MSG };
  }

  const expKw = parseKeyword(expectedRaw);
  const stuKw = parseKeyword(trimmed);
  if (expKw) {
    if (stuKw === expKw) {
      return { isParseError: false, correct: true, feedback: 'Spot on!' };
    }
    if (stuKw) {
      return {
        isParseError: false,
        correct: false,
        category: 'sign_or_limit_type',
        feedback: 'Double-check the sign and whether the left and right sides agree.',
      };
    }
    // Student gave a finite number where DNE/inf was expected
    const finiteVal = safeEvaluateConstant(trimmed);
    if (finiteVal !== null) {
      return {
        isParseError: false,
        correct: false,
        category: 'limit_behavior_mismatch',
        feedback: 'Check whether the limit actually settles at a finite number.',
      };
    }
    return { isParseError: true, parseMessage: PARSE_ERROR_MSG, correct: false, feedback: PARSE_ERROR_MSG };
  }

  if (stuKw) {
    return {
      isParseError: false,
      correct: false,
      category: 'limit_behavior_mismatch',
      feedback: 'This problem has a finite numeric value—try simplifying or plugging in carefully.',
    };
  }

  const expectedVal = safeEvaluateConstant(expectedRaw);
  const studentVal = safeEvaluateConstant(trimmed);
  if (studentVal === null) {
    return { isParseError: true, parseMessage: PARSE_ERROR_MSG, correct: false, feedback: PARSE_ERROR_MSG };
  }
  if (expectedVal === null) {
    return { isParseError: false, correct: false, feedback: 'Unable to check answer.' };
  }

  // Fair classroom rounding tolerance: ±0.01 minimum (or ±0.5% for larger magnitudes)
  // so 2-decimal rounded answers (e.g., -1/16 -> -0.06, 1/12 -> 0.08, 32/3 -> 10.67) pass cleanly.
  const tol = Math.max(0.01, 0.005 * Math.abs(expectedVal));
  if (Math.abs(studentVal - expectedVal) <= tol) {
    return { isParseError: false, correct: true, feedback: 'Correct! Great work.' };
  }
  if (Math.abs(studentVal + expectedVal) <= tol && Math.abs(expectedVal) > 0.02) {
    return {
      isParseError: false,
      correct: false,
      category: 'sign_flip',
      feedback: 'Very close—check your positive/negative sign carefully.',
    };
  }
  const closeTol = Math.max(0.05, 0.02 * Math.abs(expectedVal));
  if (Math.abs(expectedVal) > 0.02 && Math.abs(studentVal - expectedVal) <= closeTol) {
    return {
      isParseError: false,
      correct: false,
      category: 'rounding_close',
      feedback: 'Very close! Try keeping at least 2 decimal places (or enter an exact fraction).',
    };
  }
  return {
    isParseError: false,
    correct: false,
    category: 'numeric_mismatch',
    feedback: 'Not quite yet. Re-check each step or use a hint.',
  };
}

function sampleDomainPoints(
  studentNode: ExprNode,
  expectedNode: ExprNode,
  variable: string,
  domainMin = -3,
  domainMax = 3,
  seedKey = 'calc1-eval'
): Array<{ x: number; sv: number; ev: number }> {
  const rng = mulberry32(hashStringToSeed(seedKey));
  const points: Array<{ x: number; sv: number; ev: number }> = [];
  for (let attempt = 0; attempt < 60 && points.length < 7; attempt++) {
    const x = Number((domainMin + rng() * (domainMax - domainMin)).toFixed(4));
    if (Math.abs(x) < 0.08) continue;
    const ev = evalNode(expectedNode, { [variable]: x, c: 0 });
    const sv = evalNode(studentNode, { [variable]: x, c: 0 });
    if (!Number.isFinite(ev) || !Number.isFinite(sv)) continue;
    if (Math.abs(ev) > 1e6 || Math.abs(sv) > 1e6) continue;
    points.push({ x, sv, ev });
  }
  return points;
}

export function expressionsEquivalent(
  exprA: string,
  exprB: string,
  variable = 'x',
  domainMin = -3,
  domainMax = 3
): boolean {
  const nodeA = parseMathExpression(exprA, variable, false);
  const nodeB = parseMathExpression(exprB, variable, false);
  if (!nodeA || !nodeB) return false;
  const pts = sampleDomainPoints(nodeA, nodeB, variable, domainMin, domainMax, `${exprB}::${variable}`);
  if (pts.length < 4) return false;
  return pts.every(({ sv, ev }) => Math.abs(sv - ev) <= 1e-3 * Math.max(1, Math.abs(ev)));
}

export function gradeExpressionAnswer(
  studentInput: string,
  expectedExpr: string,
  variable = 'x',
  domainMin = -3,
  domainMax = 3
): GradeOutcome {
  // Support tangent line inputs like "y = 6x - 9" by stripping leading "y ="
  const cleanedStudent = studentInput.trim().replace(/^[yY]\s*=\s*/, '');
  const cleanedExpected = expectedExpr.trim().replace(/^[yY]\s*=\s*/, '');

  const studentNode = parseMathExpression(cleanedStudent, variable, false);
  if (!studentNode) {
    return { isParseError: true, parseMessage: PARSE_ERROR_MSG, correct: false, feedback: PARSE_ERROR_MSG };
  }
  const expectedNode = parseMathExpression(cleanedExpected, variable, false);
  if (!expectedNode) {
    return { isParseError: false, correct: false, feedback: 'Unable to check answer.' };
  }

  const pts = sampleDomainPoints(studentNode, expectedNode, variable, domainMin, domainMax, `${cleanedExpected}::${variable}`);
  if (pts.length < 3) {
    return {
      isParseError: false,
      correct: false,
      category: 'domain_mismatch',
      feedback: 'Check the variable and domain of your expression (e.g., use x, parentheses, and ^ for exponents).',
    };
  }

  const allMatch = pts.every(({ sv, ev }) => Math.abs(sv - ev) <= 1e-3 * Math.max(1, Math.abs(ev)));
  if (allMatch) {
    return { isParseError: false, correct: true, feedback: 'Exact match! Nicely done.' };
  }

  const negatedMatch = pts.every(({ sv, ev }) => Math.abs(sv + ev) <= 1e-3 * Math.max(1, Math.abs(ev)));
  if (negatedMatch) {
    return {
      isParseError: false,
      correct: false,
      category: 'sign_flip',
      feedback: 'Your terms look right, except the overall sign is flipped.',
    };
  }

  return {
    isParseError: false,
    correct: false,
    category: 'expression_mismatch',
    feedback: 'Not equivalent yet. Double-check coefficients, exponents, and inner derivatives.',
  };
}

export function gradeAntiderivativeAnswer(
  studentInput: string,
  expectedFullExpr: string,
  variable = 'x',
  domainMin = 0.25,
  domainMax = 3.5
): GradeOutcome {
  const cleanedStudent = studentInput.trim();
  if (!cleanedStudent) {
    return { isParseError: true, parseMessage: PARSE_ERROR_MSG, correct: false, feedback: PARSE_ERROR_MSG };
  }

  // Allow student to include "+ C" or omit it so we can detect missing_constant_c
  const studentNodeWithC = parseMathExpression(cleanedStudent, variable, true);
  if (!studentNodeWithC) {
    return { isParseError: true, parseMessage: PARSE_ERROR_MSG, correct: false, feedback: PARSE_ERROR_MSG };
  }

  const expectedBase = expectedFullExpr.replace(/\+\s*[cC]\s*$/, '').trim();
  const expectedNode = parseMathExpression(expectedBase, variable, false);
  if (!expectedNode) {
    return { isParseError: false, correct: false, feedback: 'Unable to check answer.' };
  }

  const hasC = hasAdditiveConstantC(studentNodeWithC);
  const pts = sampleDomainPoints(studentNodeWithC, expectedNode, variable, domainMin, domainMax, `${expectedBase}::${variable}`);
  if (pts.length < 3) {
    return {
      isParseError: false,
      correct: false,
      category: 'domain_mismatch',
      feedback: 'Double-check your expression and remember to use valid math syntax.',
    };
  }

  // Check equivalence up to an additive constant shift
  const diffs = pts.map(({ sv, ev }) => sv - ev);
  const avgDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const maxRef = Math.max(1, ...pts.map((p) => Math.abs(p.ev)));
  const matchesUpToConstant = diffs.every((d) => Math.abs(d - avgDiff) <= 1e-3 * maxRef);

  if (matchesUpToConstant) {
    if (!hasC) {
      return {
        isParseError: false,
        correct: false,
        category: 'missing_constant_c',
        feedback: 'Your antiderivative term looks right, but an indefinite integral needs + C to cover every shifted curve.',
      };
    }
    return { isParseError: false, correct: true, feedback: 'Great antiderivative — including + C!' };
  }

  return {
    isParseError: false,
    correct: false,
    category: 'antiderivative_mismatch',
    feedback: 'Try differentiating your answer—does it bring you right back to the original function?',
  };
}
