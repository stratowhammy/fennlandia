import { D, Decimal, formatCurrency, parseNumericInput } from './decimalConfig';

export type EvaluationStatus = 'EXACT_MATCH' | 'ROUNDING_DRIFT' | 'CONCEPTUAL_ERROR';

export interface ShadowCheck {
  label: string;
  places: 3 | 4 | 5;
  value: Decimal;
}

export interface ConceptualTrap {
  value: Decimal;
  tolerance?: number;
  hint: string;
}

export interface EvaluationSpec {
  exactValue: Decimal;
  unit: 'currency' | 'percent' | 'ratio' | 'years' | 'units' | 'degrees';
  /** Optional custom exact tolerance; defaults to ±0.02 (or ±0.05% for |exact| > 10000). */
  exactTolerance?: number;
  shadowChecks?: ShadowCheck[];
  traps?: ConceptualTrap[];
  fallbackHint: string;
}

export interface EvaluationResult {
  status: EvaluationStatus;
  parsedInput: Decimal | null;
  delta: Decimal | null;
  matchedPrecision?: 3 | 4 | 5;
  matchedShadowLabel?: string;
  message: string;
  hint?: string;
}

function getDefaultExactTolerance(spec: EvaluationSpec): Decimal {
  if (spec.exactTolerance !== undefined) {
    return D(spec.exactTolerance);
  }
  const absExact = spec.exactValue.abs();
  if (spec.unit === 'currency') {
    const pctBand = absExact.gt(10000) ? absExact.mul('0.0005') : D(0);
    return Decimal.max(D('0.02'), pctBand);
  }
  if (spec.unit === 'percent' || spec.unit === 'ratio' || spec.unit === 'years') {
    return D('0.02');
  }
  if (spec.unit === 'degrees') {
    return D('0.5');
  }
  return D('0.05');
}

function getShadowTolerance(spec: EvaluationSpec): Decimal {
  if (spec.exactTolerance !== undefined) {
    return Decimal.max(D(spec.exactTolerance).mul(1.5), D('0.03'));
  }
  const absExact = spec.exactValue.abs();
  if (spec.unit === 'currency') {
    const pctBand = absExact.gt(10000) ? absExact.mul('0.001') : D(0);
    return Decimal.max(D('0.03'), pctBand);
  }
  return D('0.04');
}

function formatShift(delta: Decimal, unit: EvaluationSpec['unit']): string {
  const abs = delta.abs();
  const sign = delta.isNegative() ? '-' : '+';
  if (unit === 'currency') {
    return `${sign}${formatCurrency(abs)}`;
  }
  if (unit === 'percent') {
    return `${sign}${abs.toFixed(2)}%`;
  }
  if (unit === 'ratio') {
    return `${sign}${abs.toFixed(2)}x`;
  }
  if (unit === 'years') {
    return `${sign}${abs.toFixed(2)} yrs`;
  }
  if (unit === 'degrees') {
    return `${sign}${abs.toFixed(1)}°`;
  }
  return `${sign}${abs.toFixed(2)}`;
}

/**
 * Three-tier diagnostic grading engine:
 * 1. EXACT_MATCH — within ±$0.02 (or ±0.05% for balances > $10,000)
 * 2. ROUNDING_DRIFT — matches a 3, 4, or 5 decimal intermediate-rounding shadow check (zero penalty)
 * 3. CONCEPTUAL_ERROR — runs trap detectors and gives a procedural hint without revealing the answer
 */
export function evaluateSubmission(rawInput: string, spec: EvaluationSpec): EvaluationResult {
  const parsed = parseNumericInput(rawInput);
  if (parsed === null) {
    return {
      status: 'CONCEPTUAL_ERROR',
      parsedInput: null,
      delta: null,
      message: 'Please enter a valid number (digits and optional decimal point).',
      hint: spec.fallbackHint,
    };
  }

  const delta = parsed.sub(spec.exactValue);
  const absDelta = delta.abs();
  const exactTol = getDefaultExactTolerance(spec);

  // Band 1: Exact Mastery Match
  if (absDelta.lte(exactTol)) {
    return {
      status: 'EXACT_MATCH',
      parsedInput: parsed,
      delta,
      message: 'Spot on! Your paper calculation matches the exact unrounded answer.',
    };
  }

  // Band 2: Intermediate Rounding-Drift Match
  if (spec.shadowChecks && spec.shadowChecks.length > 0) {
    const shadowTol = getShadowTolerance(spec);
    for (const shadow of spec.shadowChecks) {
      const shadowDiff = parsed.sub(shadow.value).abs();
      if (shadowDiff.lte(shadowTol)) {
        const shiftText = formatShift(delta, spec.unit);
        return {
          status: 'ROUNDING_DRIFT',
          parsedInput: parsed,
          delta,
          matchedPrecision: shadow.places,
          matchedShadowLabel: shadow.label,
          message: `Almost there — early rounding caught! (No penalty): Your algebra setup is right, but rounding ${shadow.label} early to ${shadow.places} decimal places shifted your answer by ${shiftText}.`,
          hint: "Use parentheses or your calculator's ANS button until the final step, then resubmit.",
        };
      }
    }
  }

  // Band 3: Conceptual / Formula Error with trap detection (never leaks the answer)
  if (spec.traps && spec.traps.length > 0) {
    for (const trap of spec.traps) {
      const tol = trap.tolerance !== undefined ? D(trap.tolerance) : Decimal.max(D('0.05'), trap.value.abs().mul('0.01'));
      if (parsed.sub(trap.value).abs().lte(tol)) {
        return {
          status: 'CONCEPTUAL_ERROR',
          parsedInput: parsed,
          delta,
          message: 'Check your setup on paper — try again!',
          hint: trap.hint,
        };
      }
    }
  }

  return {
    status: 'CONCEPTUAL_ERROR',
    parsedInput: parsed,
    delta,
    message: 'Check your setup on paper — try again!',
    hint: spec.fallbackHint,
  };
}
