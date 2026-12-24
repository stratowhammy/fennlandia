import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  approxEq,
  evaluatePolyStr,
  isCloseRoundingMiss,
  parseNumInput,
} from '../../src/apps/algebra2/suite/mathEval.ts';
import {
  MOD1,
  MOD2,
  MOD3,
  MOD4,
  MODULE_LIST,
} from '../../src/apps/algebra2/suite/curriculum.js';
import {
  checkDiagnosticStep,
  checkPracticeQuestionClient,
  gradeAssessment,
  gradeCubicFactoring,
  gradeGraphWidget,
} from '../../src/apps/algebra2/suite/grading.js';
import {
  createEmptySuiteState,
  summarizeSuiteForPlatform,
} from '../../src/apps/algebra2/suite/runtime.js';

describe('Algebra 2 Suite — Curriculum Integrity, Decimal Tolerance & Safe Graders', () => {
  it('contains zero eval / new Function calls anywhere in src/apps/algebra2/suite', () => {
    const dir = path.resolve(process.cwd(), 'src/apps/algebra2/suite');
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.js') && !file.endsWith('.ts')) continue;
      const content = fs.readFileSync(path.join(dir, file), 'utf8');
      expect(content, `${file} must not contain new Function`).not.toMatch(/\bnew\s+Function\b/);
      expect(content, `${file} must not contain eval(`).not.toMatch(/\beval\s*\(/);
    }
  });

  it('validates all 532 items across Modules 1–4 with zero draft markers or broken keys', () => {
    const draftRe = /\b(WAIT|TODO|FIXME|XXX|let us adjust|leave &pi; out|add the two equations to find z first by subtracting)\b/i;

    let practice = 0;
    let quiz = 0;
    let diag = 0;
    let scaffolds = 0;
    let testA = 0;
    let testB = 0;

    function checkText(loc: string, val: unknown) {
      if (typeof val !== 'string') return;
      expect(val, `Draft marker in ${loc}`).not.toMatch(draftRe);
      expect(val, `Broken object string in ${loc}`).not.toContain('[object Object]');
    }

    function checkItem(loc: string, q: Record<string, unknown>) {
      checkText(`${loc}.prompt`, q.prompt);
      checkText(`${loc}.explain`, q.explain);
      checkText(`${loc}.hint`, q.hint);

      const kind = (q.kind as string | undefined) ?? 'mc';
      if (kind !== 'mc') {
        if (kind === 'graph_eq' || kind === 'graph_ineq') {
          const a = Number(q.a);
          const b = Number(q.b);
          const c = Number(q.c);
          const h = Number(q.h);
          const k = Number(q.k);
          expect(Math.abs(-b / (2 * a) - h), `${loc} vertex h`).toBeLessThan(1e-6);
          expect(Math.abs(a * h * h + b * h + c - k), `${loc} vertex k`).toBeLessThan(1e-6);
        }
        return;
      }

      const opts = q.options as Array<{ id: string; html?: string; svg?: unknown }>;
      expect(Array.isArray(opts) && opts.length >= 2, `${loc} options`).toBe(true);
      const ids = new Set(opts.map((o) => o.id));
      for (const o of opts) {
        checkText(`${loc}.opt.${o.id}`, o.html);
      }

      const ans = q.ans as string[];
      expect(Array.isArray(ans) && ans.length >= 1, `${loc} ans non-empty`).toBe(true);
      for (const a of ans) {
        expect(ids.has(a), `${loc} ans ${a} exists`).toBe(true);
      }
      if (ans.length > 1) {
        expect(Boolean(q.multi), `${loc} multi flag true`).toBe(true);
      } else {
        expect(Boolean(q.multi), `${loc} multi flag false`).toBe(false);
      }

      const fb = q.optionFeedback as Record<string, string> | undefined;
      if (fb) {
        for (const [k, v] of Object.entries(fb)) {
          expect(ids.has(k), `${loc} fb key ${k} exists`).toBe(true);
          checkText(`${loc}.fb.${k}`, v);
        }
      }
    }

    expect(MODULE_LIST).toHaveLength(4);
    for (const mod of MODULE_LIST) {
      for (const sec of mod.sections) {
        for (const q of sec.practice) {
          practice += 1;
          checkText(`${mod.id}.${sec.id}.${String(q.id)}.prompt`, q.prompt);
          checkText(`${mod.id}.${sec.id}.${String(q.id)}.explain`, q.explain);
          checkText(`${mod.id}.${sec.id}.${String(q.id)}.hint`, q.hint);
        }
        for (const q of sec.quiz) {
          quiz += 1;
          checkItem(`${mod.id}.${sec.id}.${String(q.id)}`, q);
        }
      }
      for (const q of mod.diagnostic) {
        diag += 1;
        checkItem(`${mod.id}.diag.#${String(q.num)}`, q);
        const sc = q.scaffolds as Record<string, Record<string, unknown>>;
        expect(sc?.medium && sc?.easy, `${mod.id}.diag.#${String(q.num)} scaffolds`).toBeTruthy();
        scaffolds += 2;
        checkItem(`${mod.id}.diag.#${String(q.num)}.med`, sc.medium);
        checkItem(`${mod.id}.diag.#${String(q.num)}.easy`, sc.easy);
      }
      for (const q of mod.testA.items) {
        testA += 1;
        checkItem(`${mod.id}.testA.#${String(q.num)}`, q);
      }
      for (const q of mod.testB.items) {
        testB += 1;
        checkItem(`${mod.id}.testB.#${String(q.num)}`, q);
      }
    }

    expect({ practice, quiz, diag, scaffolds, testA, testB }).toEqual({
      practice: 87,
      quiz: 120,
      diag: 59,
      scaffolds: 118,
      testA: 74,
      testB: 74,
    });
  });

  it('supports decimal threshold tolerance across numeric and fraction inputs', () => {
    expect(parseNumInput('-2/3')).toBeCloseTo(-2 / 3, 6);
    expect(parseNumInput('−0.67')).toBeCloseTo(-0.67, 6);
    expect(parseNumInput('1,250.5')).toBeCloseTo(1250.5, 6);
    expect(Number.isNaN(parseNumInput('1/0'))).toBe(true);

    expect(approxEq(-0.67, -2 / 3, undefined, '-0.67')).toBe(true);
    expect(approxEq(-0.66, -2 / 3, undefined, '-0.66')).toBe(true);
    expect(approxEq(-0.60, -2 / 3, undefined, '-0.60')).toBe(false);
    expect(isCloseRoundingMiss(-0.60, -2 / 3, undefined, '-0.60')).toBe(true);

    expect(approxEq(0.33, 1 / 3, undefined, '0.33')).toBe(true);
    expect(approxEq(0.34, 1 / 3, undefined, '0.34')).toBe(true);
    expect(approxEq(0.25, 1 / 3, undefined, '0.25')).toBe(false);

    // MOD2 m2p2_3 (-2/3)
    const m2p2_3 = MOD2.sections[1].practice.find((q) => q.id === 'm2p2_3')!;
    expect(checkPracticeQuestionClient(m2p2_3, { m: '-0.67' }).ok).toBe(true);
    expect(checkPracticeQuestionClient(m2p2_3, { m: '-2/3' }).ok).toBe(true);
    expect(checkPracticeQuestionClient(m2p2_3, { m: '-0.667' }).ok).toBe(true);
    const closeMiss = checkPracticeQuestionClient(m2p2_3, { m: '-0.6' });
    expect(closeMiss.ok).toBe(false);
    expect(closeMiss.msg.toLowerCase()).toContain('close');

    // MOD3 p2_1 (factoring_ac, roots -2.5 and 1/3)
    const p2_1 = MOD3.sections[1].practice.find((q) => q.id === 'p2_1')!;
    expect(checkPracticeQuestionClient(p2_1, { ac: '-30', b: '13', r1: '-2.5', r2: '0.33' }).ok).toBe(true);
    expect(checkPracticeQuestionClient(p2_1, { ac: '-30', b: '13', r1: '-5/2', r2: '1/3' }).ok).toBe(true);
    expect(checkPracticeQuestionClient(p2_1, { ac: '-30', b: '13', r1: '-2.5', r2: '0.2' }).ok).toBe(false);

    // MOD3 p2_10 (quadratic formula roots (5 ± √57)/4 ≈ -0.6375, 3.1375)
    const p2_10 = MOD3.sections[1].practice.find((q) => q.id === 'p2_10')!;
    expect(checkPracticeQuestionClient(p2_10, { d1: '40', simp: '(4 ± √10)/2', r1: '-0.64', r2: '3.14' }).ok).toBe(true);
    expect(checkPracticeQuestionClient(p2_10, { d1: '40', simp: '(4 ± √10)/2', r1: '-0.637', r2: '3.137' }).ok).toBe(true);
    expect(checkPracticeQuestionClient(p2_10, { d1: '40', simp: '(4 ± √10)/2', r1: '-0.5', r2: '3.5' }).ok).toBe(false);
  });

  it('evaluates polynomials safely and grades cubic factoring without code execution', () => {
    expect(evaluatePolyStr('4x(4x+3)(x-1)', 2)).toBeCloseTo(8 * 11 * 1, 6);
    expect(evaluatePolyStr('-2(x-1)^2 + 5', 3)).toBeCloseTo(-3, 6);
    expect(Number.isNaN(evaluatePolyStr('process.exit(1)', 1))).toBe(true);
    expect(Number.isNaN(evaluatePolyStr('alert(1)', 1))).toBe(true);

    expect(gradeCubicFactoring('4x(4x+3)(x-1)', [16, -4, -12, 0]).ok).toBe(true);
    expect(gradeCubicFactoring('4x(x-1)(4x+3)', [16, -4, -12, 0]).ok).toBe(true);
    expect(gradeCubicFactoring('4x(4x^2-x-3)', [16, -4, -12, 0]).ok).toBe(false);
    expect(gradeCubicFactoring('2x(8x+6)(x-1)', [16, -4, -12, 0]).ok).toBe(false);
  });

  it('grades 5-point graph widgets and diagnostic scaffold calibration accurately', () => {
    const gq = MOD3.testA.items.find((q) => q.num === 20)!; // y < -x^2 - 2x + 3, V=(-1, 4)
    const validTable = [-3, -2, -1, 0, 1].map((x) => ({ x, y: -x * x - 2 * x + 3 }));
    expect(
      gradeGraphWidget(gq, {
        table: validTable,
        pts: validTable,
        line: 'DASHED',
        test: 'TRUE',
        shade: 'Inside',
      }).ok
    ).toBe(true);

    // Rejects non-vertex middle row
    const shiftedTable = [-2, -1, 0, 1, 2].map((x) => ({ x, y: -x * x - 2 * x + 3 }));
    expect(
      gradeGraphWidget(gq, {
        table: shiftedTable,
        pts: shiftedTable,
        line: 'DASHED',
        test: 'TRUE',
        shade: 'Inside',
      }).ok
    ).toBe(false);

    // Diagnostic step check & MOD1_SCAFFOLDS.q11 uses y = |x| + 5
    const q11 = MOD1.diagnostic.find((q) => q.num === 11)!;
    const sc = (q11.scaffolds as { medium: { prompt: string; ans: string[] } }).medium;
    expect(sc.prompt).toContain('|x| + 5');
    expect(checkDiagnosticStep('mod1', 'q11', 'medium', sc.ans).ok).toBe(true);

    // Full diagnostic assessment grading (rich scaffolded format with confidence)
    const answers: Record<string, unknown> = {};
    for (const q of MOD4.diagnostic) {
      answers['q' + String(q.num)] = {
        finalLevel: 'high',
        finalAnswer: q.ans,
        confidence: 5,
        history: [{ level: 'high', selectedAnswer: q.ans, confidence: 5 }],
      };
    }
    const graded = gradeAssessment('mod4', 'diagnostic', null, answers);
    expect(graded.score).toBe(MOD4.diagnostic.length);
    expect(graded.wrongCount).toBe(0);

    // Platform summary state helper
    const empty = createEmptySuiteState();
    const summary = summarizeSuiteForPlatform(empty);
    expect(summary.moduleSummaries).toHaveLength(4);
    expect(summary.totalSolved).toBe(0);
    expect(summary.moduleSummaries![0].practiceTotal).toBe(MOD1.sections.reduce((s, x) => s + x.practice.length, 0));
  });
});
