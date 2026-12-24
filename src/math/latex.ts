/**
 * Pure TypeScript LaTeX formatter, inline math segmenter, and screen-reader spoken-text generator.
 * Zero React/DOM imports. Safe for Node/Vitest and browser rendering.
 */

const SUPERSCRIPT_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  'ⁿ': 'n',
  'ˣ': 'x',
  'ʸ': 'y',
  '⁻': '-',
  '⁺': '+',
  '⁽': '(',
  '⁾': ')',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
  'ₐ': 'a',
  'ₓ': 'x',
  'ₙ': 'n',
  'ₖ': 'k',
  'ᵢ': 'i',
  '₋': '-',
};

function convertUnicodeSuperscripts(input: string): string {
  return input.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿˣʸ⁻⁺⁽⁾]+/g, (run) => {
    const mapped = [...run].map((ch) => SUPERSCRIPT_MAP[ch] ?? ch).join('');
    return mapped.length === 1 ? `^${mapped}` : `^{${mapped}}`;
  });
}

function convertUnicodeSubscripts(input: string): string {
  return input.replace(/[₀₁₂₃₄₅₆₇₈₉ₐᵇₓₙₖᵢ₋]+/g, (run) => {
    const mapped = [...run].map((ch) => SUBSCRIPT_MAP[ch] ?? ch).join('');
    return mapped.length === 1 ? `_${mapped}` : `_{${mapped}}`;
  });
}

function normalizeSuperscriptToken(token: string): string {
  const mapped = [...token].map((ch) => SUPERSCRIPT_MAP[ch] ?? ch).join('');
  return mapped || token;
}

/**
 * Convert plain-text / Unicode calculus or algebra expressions into crisp LaTeX.
 * Existing valid LaTeX commands (starting with `\`) are preserved safely.
 */
export function toLatex(raw: string): string {
  let s = raw.trim();
  if (!s) return '';

  // Already contains explicit LaTeX commands — normalize only Unicode minus/primes safely
  const hasExplicitLatex = /\\(?:frac|int|lim|sum|sqrt|sin|cos|tan|ln|log|pi|infty|cdot|times|le|ge|neq|pm|Rightarrow|Leftrightarrow|text|left|right|big)/.test(s);
  if (hasExplicitLatex) {
    return s
      .replaceAll('−', '-')
      .replaceAll('′', "'")
      .replaceAll('″', "''");
  }

  // Normalize dashes, primes, and spacing helpers
  s = s
    .replaceAll('−', '-')
    .replaceAll('–', '-')
    .replaceAll('″', "''")
    .replaceAll('′', "'");

  // Limits: lim (x→a⁺) / lim (x->a) / lim (h→0) / lim (x→∞)
  s = s.replace(
    /\blim\s*\(\s*([a-zA-Z])\s*(?:→|->)\s*([^)]+?)\s*\)/g,
    (_m, v: string, targetRaw: string) => {
      const target = targetRaw
        .trim()
        .replace(/([a-zA-Z0-9])([⁺⁻])$/, (_x, base: string, sign: string) => `${base}^{${sign === '⁺' ? '+' : '-'}}`)
        .replaceAll('∞', '\\infty');
      return `\\lim_{${v} \\to ${target}}`;
    }
  );

  // Sigma notation: Σ (k=1 to n)
  s = s.replace(
    /[Σ∑]\s*\(\s*([a-zA-Z])\s*=\s*([^t]+?)\s+to\s+([^)]+?)\s*\)/gi,
    (_m, idx: string, lo: string, hi: string) => `\\sum_{${idx}=${lo.trim()}}^{${hi.trim()}}`
  );

  // Integrals with Unicode/ASCII bounds (supports 1 level of nested parens like u(x))
  // Case: ∫_(a)^(b) or ∫_a^b
  s = s.replace(
    /∫\s*_\(\s*((?:[^()]|\([^()]*\))+?)\s*\)\s*\^\(\s*((?:[^()]|\([^()]*\))+?)\s*\)/g,
    (_m, a: string, b: string) => `\\int_{${a.trim()}}^{${b.trim()}}`
  );
  s = s.replace(
    /∫\s*_([a-zA-Z0-9-]+)\s*\^\(\s*((?:[^()]|\([^()]*\))+?)\s*\)/g,
    (_m, a: string, b: string) => `\\int_{${a.trim()}}^{${b.trim()}}`
  );
  s = s.replace(
    /∫\s*_([a-zA-Z0-9-]+)\s*\^([a-zA-Z0-9-]+)/g,
    (_m, a: string, b: string) => `\\int_{${a.trim()}}^{${b.trim()}}`
  );
  // Case: Unicode subscript + superscript/caret e.g., ∫₀⁴, ∫₋₁¹, ∫ₐᵇ, ∫₀^(x²)
  s = s.replace(/∫ₐᵇ/g, '\\int_{a}^{b}');
  s = s.replace(/∫ᵇₐ/g, '\\int_{b}^{a}');
  s = s.replace(/∫ₐᶜ/g, '\\int_{a}^{c}');
  s = s.replace(/∫ᵇᶜ/g, '\\int_{b}^{c}');
  s = s.replace(/∫ᶜᵇ/g, '\\int_{c}^{b}');
  s = s.replace(/∫ᶜᵈ/g, '\\int_{c}^{d}');
  s = s.replace(/∫ₐˣ/g, '\\int_{a}^{x}');
  s = s.replace(/∫([₀₁₂₃₄₅₆₇₈₉ₐₓₙₖᵢ₋]+)\s*\^\(\s*((?:[^()]|\([^()]*\))+?)\s*\)/g, (_m, lo: string, hi: string) => {
    const loM = [...lo].map((c) => SUBSCRIPT_MAP[c] ?? c).join('');
    return `\\int_{${loM}}^{${hi.trim()}}`;
  });
  s = s.replace(/∫([₀₁₂₃₄₅₆₇₈₉ₐₓₙₖᵢ₋]+)\s*\^([a-zA-Z0-9]+)/g, (_m, lo: string, hi: string) => {
    const loM = [...lo].map((c) => SUBSCRIPT_MAP[c] ?? c).join('');
    return `\\int_{${loM}}^{${hi.trim()}}`;
  });
  s = s.replace(/∫([₀₁₂₃₄₅₆₇₈₉ₐₓₙₖᵢ₋]+)([⁰¹²³⁴⁵⁶⁷⁸⁹ⁿˣʸ⁻⁺ᵇᶜ]+)/g, (_m, lo: string, hi: string) => {
    const loM = [...lo].map((c) => SUBSCRIPT_MAP[c] ?? c).join('');
    const hiM = hi === 'ᵇ' ? 'b' : hi === 'ᶜ' ? 'c' : normalizeSuperscriptToken(hi);
    return `\\int_{${loM}}^{${hiM}}`;
  });
  s = s.replace(/∫([₀₁₂₃₄₅₆₇₈₉ₐₓₙₖᵢ₋]+)\^([a-zA-Z0-9]+)/g, (_m, lo: string, hi: string) => {
    const loM = [...lo].map((c) => SUBSCRIPT_MAP[c] ?? c).join('');
    return `\\int_{${loM}}^{${hi}}`;
  });
  s = s.replace(/∫/g, '\\int ');

  // Evaluation bar: |_(x=a) -> \big|_{x=a}
  s = s.replace(/\|_\(\s*([^)]+?)\s*\)/g, '\\big|_{$1}');
  s = s.replace(/\|_([a-zA-Z0-9=]+)/g, '\\big|_{$1}');

  // Cube & square roots
  s = s.replace(/∛\(\s*([^)]+?)\s*\)/g, '\\sqrt[3]{$1}');
  s = s.replace(/∛([a-zA-Z0-9]+)/g, '\\sqrt[3]{$1}');
  s = s.replace(/\bsqrt\(\s*([^)]+?)\s*\)/gi, '\\sqrt{$1}');
  s = s.replace(/√\(\s*([^)]+?)\s*\)/g, '\\sqrt{$1}');
  s = s.replace(/√([a-zA-Z0-9]+(?:\.[0-9]+)?)/g, '\\sqrt{$1}');

  // Convert Unicode subscripts & superscripts after handling integral bounds
  s = convertUnicodeSubscripts(s);
  s = convertUnicodeSuperscripts(s);

  // Convert multi-letter word subscripts outside braces: Area_above -> Area_{\text{above}}
  s = s.replace(/(?<![\\])([a-zA-Z])_([a-zA-Z]{2,})\b/g, '$1_{\\text{$2}}');

  // Convert parenthesized exponents: x^(3x) -> x^{3x}
  s = s.replace(/\^\(\s*([^)]+?)\s*\)/g, '^{$1}');
  // Convert simple negative/multi-char exponents without braces: x^-2 -> x^{-2}
  s = s.replace(/\^(-[a-zA-Z0-9]+)/g, '^{$1}');

  // Derivatives: d²y/dx², d/dx, dy/dx, dA/dt, dr/dt, etc.
  s = s.replace(/\bd\^2([a-zA-Z])\/d([a-zA-Z])\^2\b/g, '\\frac{d^2 $1}{d $2^2}');
  s = s.replace(/\bd\/d([a-zA-Z])\b/g, '\\frac{d}{d$1}');
  s = s.replace(/\bd([a-zA-Z])\/d([a-zA-Z])\b/g, '\\frac{d$1}{d$2}');

  // Parenthesized fractions: (A)/(B) -> \frac{A}{B}
  s = s.replace(/\(([^()]+)\)\s*\/\s*\(([^()]+)\)/g, '\\frac{$1}{$2}');
  // (A)/denom
  s = s.replace(/\(([^()]+)\)\s*\/\s*([a-zA-Z0-9^]+(?:\{[^{}]+\})?)/g, '\\frac{$1}{$2}');
  // num/(B)
  s = s.replace(/([a-zA-Z0-9^]+(?:\{[^{}]+\})?)\s*\/\s*\(([^()]+)\)/g, '\\frac{$1}{$2}');

  // Clean standalone numeric/variable fractions (avoiding already converted \frac)
  s = s.replace(
    /(?<![a-zA-Z\\{])(-?\d+|[a-zA-Z])\s*\/\s*(\d+|[a-zA-Z](?:\^\{?[^{}\s]+\}?)?)(?![a-zA-Z0-9])/g,
    (_m, num: string, den: string) => {
      if (num.startsWith('-')) return `-\\frac{${num.slice(1)}}{${den}}`;
      return `\\frac{${num}}{${den}}`;
    }
  );

  // Differential spacing: dx, dy, dt, du after an expression
  s = s.replace(/\s+(d[xytu])\b/g, ' \\, $1');

  // Named functions
  s = s.replace(/(?<!\\)\b(sin|cos|tan|sec|csc|cot|ln|log|exp)\b/g, '\\$1');

  // Constants and operators (trailing space prevents \pir from 2πr)
  s = s
    .replace(/(?<!\\)\bpi\b/gi, '\\pi ')
    .replaceAll('π', '\\pi ')
    .replace(/(?<!\\)\binf(?:inity)?\b/gi, '\\infty ')
    .replaceAll('∞', '\\infty ')
    .replaceAll('→', ' \\to ')
    .replaceAll('·', ' \\cdot ')
    .replaceAll('*', ' \\cdot ')
    .replaceAll('×', ' \\times ')
    .replaceAll('÷', ' \\div ')
    .replaceAll('≠', ' \\neq ')
    .replaceAll('≤', ' \\le ')
    .replaceAll('≥', ' \\ge ')
    .replaceAll('±', ' \\pm ')
    .replaceAll('⇒', ' \\Rightarrow ')
    .replaceAll('⇔', ' \\Leftrightarrow ')
    .replaceAll('∃', ' \\exists ')
    .replaceAll('∈', ' \\in ')
    .replaceAll('Δ', '\\Delta ');

  // Clean extra spaces
  s = s.replace(/\s{2,}/g, ' ').trim();
  return s;
}

/**
 * Convert raw or LaTeX math notation into clear, natural spoken English for screen readers.
 * Guarantees zero leftover LaTeX backslashes.
 */
export function latexToSpokenText(rawOrLatex: string): string {
  let s = toLatex(rawOrLatex);
  if (!s) return '';

  // Limits (allow nested braces for one-sided targets like 3^{+} and 3^{-})
  s = s.replace(
    /\\lim_\{([^{}]+?)\\to\s*([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g,
    (_m, v: string, target: string) => {
      const t = target
        .trim()
        .replace(/([a-zA-Z0-9])\^\{\+\}/g, '$1 from the right')
        .replace(/([a-zA-Z0-9])\^\{-\}/g, '$1 from the left')
        .replace(/([a-zA-Z0-9])\^\+/g, '$1 from the right')
        .replace(/([a-zA-Z0-9])\^-/g, '$1 from the left');
      return `the limit as ${v.trim()} approaches ${t} of`;
    }
  );

  // Sums
  s = s.replace(
    /\\sum_\{([^=]+)=([^}]+)\}\^\{([^}]+)\}/g,
    'the sum from $1 equals $2 to $3 of'
  );

  // Integrals
  s = s.replace(/\\int_\{([^}]+)\}\^\{([^}]+)\}/g, 'the integral from $1 to $2 of');
  s = s.replace(/\\int/g, 'the integral of');

  // Derivatives and fractions (run twice for simple nested expressions)
  for (let pass = 0; pass < 2; pass++) {
    s = s.replace(/\\frac\{d\^2\s*([a-zA-Z])\}\{d\s*([a-zA-Z])\^2\}/g, 'the second derivative of $1 with respect to $2');
    s = s.replace(/\\frac\{d\}\{d([a-zA-Z])\}/g, 'the derivative with respect to $1 of');
    s = s.replace(/\\frac\{d([a-zA-Z])\}\{d([a-zA-Z])\}/g, 'd $1 over d $2');
    s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, 'the fraction $1 over $2');
  }

  // Roots
  s = s.replace(/\\sqrt\[3\]\{([^{}]+)\}/g, 'cube root of $1');
  s = s.replace(/\\sqrt\{([^{}]+)\}/g, 'square root of $1');

  // Function primes
  s = s.replace(/([a-zA-Z])''\(/g, '$1 double prime of ');
  s = s.replace(/([a-zA-Z])'\(/g, '$1 prime of ');
  s = s.replace(/([a-zA-Z])''\b/g, '$1 double prime');
  s = s.replace(/([a-zA-Z])'\b/g, '$1 prime');

  // Powers
  s = s.replace(/\^\{2\}|\^2\b/g, ' squared');
  s = s.replace(/\^\{3\}|\^3\b/g, ' cubed');
  s = s.replace(/\^\{([^}]+)\}/g, ' to the power of $1');
  s = s.replace(/\^([a-zA-Z0-9])/g, ' to the power of $1');

  // Subscripts
  s = s.replace(/_\{([^}]+)\}/g, ' sub $1');
  s = s.replace(/_([a-zA-Z0-9])/g, ' sub $1');

  // Text blocks & evaluation delimiters
  s = s.replace(/\\text\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\left\./g, '');
  s = s.replace(/\\right\|/g, ' evaluated at ');
  s = s.replace(/\\big\|/g, ' evaluated at ');
  s = s.replace(/\\quad/g, ', ');

  // Standalone limit command without subscript
  s = s.replace(/\\lim\b/g, 'the limit of');

  // Named functions & symbols
  s = s
    .replace(/\\sin\b/g, 'sine ')
    .replace(/\\cos\b/g, 'cosine ')
    .replace(/\\tan\b/g, 'tangent ')
    .replace(/\\sec\b/g, 'secant ')
    .replace(/\\csc\b/g, 'cosecant ')
    .replace(/\\cot\b/g, 'cotangent ')
    .replace(/\\ln\b/g, 'natural log ')
    .replace(/\\log\b/g, 'log ')
    .replace(/\\exp\b/g, 'e to the ')
    .replace(/\\pi\b/g, 'pi')
    .replace(/\\infty\b/g, 'infinity')
    .replace(/\\Delta\b/g, 'delta ')
    .replace(/\\to\b/g, 'approaches')
    .replace(/\\cdot\b/g, ' times ')
    .replace(/\\times\b/g, ' times ')
    .replace(/\\div\b/g, ' divided by ')
    .replace(/\\neq\b/g, ' is not equal to ')
    .replace(/\\le\b/g, ' is less than or equal to ')
    .replace(/\\ge\b/g, ' is greater than or equal to ')
    .replace(/\\pm\b/g, ' plus or minus ')
    .replace(/\\Rightarrow\b/g, ' implies ')
    .replace(/\\Leftrightarrow\b/g, ' if and only if ')
    .replace(/\\exists\b/g, ' there exists ')
    .replace(/\\in\b/g, ' in ')
    .replace(/\\,/g, ' ')
    .replace(/\\/g, '')
    .replace(/[{}]/g, '')
    .replace(/=/g, ' equals ')
    .replace(/\+/g, ' plus ')
    .replace(/-/g, ' minus ')
    .replace(/\bdx\b/g, 'd x')
    .replace(/\bdy\b/g, 'd y')
    .replace(/\bdt\b/g, 'd t')
    .replace(/\bdu\b/g, 'd u');

  return s.replace(/\s+/g, ' ').replace(/\s+([,.;:?!])/g, '$1').trim();
}

export interface TextSegment {
  type: 'text' | 'math';
  content: string;
}

const AUTO_MATH_REGEX =
  /(\$[^$\s][^$]*?\$|\blim\s*\([^)]+\)(?:\s+(?:\([^)]*\)\s*\/\s*\([^)]*\)|\([^)]*\)\s*\/\s*[^\s,.;:?!]+|[^\s,.;:?!]+\s*\/\s*\([^)]*\)|\[[^\]]+\]|\([^)]*\)|(?:sin|cos|tan|sec|csc|cot|ln|log)\([^)]*\)(?:\s*\/\s*[^\s,.;:?!]+)?|[a-zA-Z][′″']*\([^)]*\)|[∛√]\([^)]+\)|[∛√][a-zA-Z0-9]+(?:\s*\/\s*[^\s,.;:?!]+)?|[^\s,.;:?!]*[=+\-·*^/⁰¹²³⁴⁵⁶⁷⁸⁹]+[^\s,.;:?!]*|[a-zA-Z0-9]))?|\bΣ\s*\([^)]+\)\s*(?:\([^)]+\)|[^\s,.;:?!]+)|∫[^\s,.;:?!]*(?:\s+[^\s,.;:?!]+){0,3}\s*d[xytu]|∫[₀₁₂₃₄₅₆₇₈₉ₐᵇᶜₓₙₖᵢ₋⁰¹²³⁴⁵⁶⁷⁸⁹^()a-zA-Z-]+|\bd²[a-zA-Z]\/d[a-zA-Z]²|\bd\/d[a-zA-Z]\[[^\]]+\]|\bd[a-zA-Z]\/d[a-zA-Z]\b|[a-zA-Z][′″']+\([^)]*\)|[∛√]\([^)]+\)|[∛√][a-zA-Z0-9]+|\b(?:sin|cos|tan|sec|csc|cot|ln|log)\([^)]+\)|[a-zA-Z0-9)\]][⁰¹²³⁴⁵⁶⁷⁸⁹ⁿˣʸ⁻⁺]+|[a-zA-Z]\^[-+]?(?:\([^)]+\)|[a-zA-Z0-9]+)|-?\d+\/\d+\b)/g;

/**
 * Splits mixed English prose and inline mathematical expressions so prose renders normally
 * and math expressions render cleanly via KaTeX with screen-reader descriptions.
 * Explicitly leaves currency values like "$32,000" and English slash pairs like "rising/falling" as text.
 */
export function splitTextAndMath(text: string): TextSegment[] {
  if (!text) return [];
  const segments: TextSegment[] = [];
  let lastIndex = 0;

  AUTO_MATH_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = AUTO_MATH_REGEX.exec(text)) !== null) {
    const raw = match[0];
    // Guard against matching plain dollar currency amounts like "$32,000 per year and save $5,000"
    if (raw.startsWith('$') && raw.endsWith('$')) {
      const inner = raw.slice(1, -1);
      if (/^\d[\d,.]*(?:\s|$)/.test(inner) && !/[=^\\+\-*/∫Σ√]/.test(inner)) {
        continue;
      }
      if (match.index > lastIndex) {
        segments.push({ type: 'text', content: text.slice(lastIndex, match.index) });
      }
      segments.push({ type: 'math', content: inner });
      lastIndex = match.index + raw.length;
      continue;
    }

    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: text.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'math', content: raw });
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', content: text.slice(lastIndex) });
  }
  return segments;
}
