import { describe, expect, it } from 'vitest';
import {
  D,
  createSeededRng,
  evaluateSubmission,
  formatCurrency,
  fromCents,
  randInt,
  toCents,
} from '../../src/math';
import { calcAmortizationShadows, calcMonthlyAmortization } from '../../src/math/tier3';

describe('Core Math Engine: decimal.js, PRNG, and Two-Band Evaluator', () => {
  it('avoids IEEE-754 floating-point drift using decimal.js and integer cents', () => {
    expect(D('0.1').add('0.2').toString()).toBe('0.3');
    expect(toCents(D('19.995'))).toBe(2000);
    expect(fromCents(123456).toString()).toBe('1234.56');
    expect(formatCurrency(123456, true)).toBe('$1,234.56');
    expect(formatCurrency(D('-42.5'))).toBe('-$42.50');
  });

  it('produces identical sequences for the same (studentCode, moduleId, problemIndex)', () => {
    const rngA = createSeededRng('FA26-P2-14', 'T2-M1', 1);
    const rngB = createSeededRng('fa26-p2-14', 't2-m1', 1);
    const rngOther = createSeededRng('FA26-P2-15', 'T2-M1', 1);

    const seqA = [randInt(rngA, 100, 999), randInt(rngA, 100, 999), randInt(rngA, 100, 999)];
    const seqB = [randInt(rngB, 100, 999), randInt(rngB, 100, 999), randInt(rngB, 100, 999)];
    const seqOther = [randInt(rngOther, 100, 999), randInt(rngOther, 100, 999), randInt(rngOther, 100, 999)];

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqOther);
  });

  it('evaluates EXACT_MATCH, ROUNDING_DRIFT, and CONCEPTUAL_ERROR correctly', () => {
    const exact = calcMonthlyAmortization(320000, '0.0675', 30);
    const shadows = calcAmortizationShadows(320000, '0.0675', 30);

    // Exact match within ±$0.02
    const exactRes = evaluateSubmission('2075.51', {
      exactValue: exact,
      unit: 'currency',
      shadowChecks: shadows,
      fallbackHint: 'Check the amortization formula.',
    });
    expect(exactRes.status).toBe('EXACT_MATCH');

    // 4-decimal rounding drift (-$6.38 on 30-year mortgage)
    const driftRes = evaluateSubmission('2069.14', {
      exactValue: exact,
      unit: 'currency',
      shadowChecks: shadows,
      fallbackHint: 'Check the amortization formula.',
    });
    expect(driftRes.status).toBe('ROUNDING_DRIFT');
    expect(driftRes.matchedPrecision).toBe(4);
    expect(driftRes.message).toContain('r/12');

    // Conceptual trap (not leaking exact value)
    const trapRes = evaluateSubmission('1800.00', {
      exactValue: exact,
      unit: 'currency',
      shadowChecks: shadows,
      traps: [
        { value: D(1800), hint: 'Did you forget to divide annual rate r by 12?' },
      ],
      fallbackHint: 'Check your substitution.',
    });
    expect(trapRes.status).toBe('CONCEPTUAL_ERROR');
    expect(trapRes.hint).toContain('divide annual rate');
    expect(trapRes.hint).not.toContain('2075');
  });
});
