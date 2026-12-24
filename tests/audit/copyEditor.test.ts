import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { ALGEBRA2_SKILLS, generateAlgebra2Problem } from '../../src/apps/algebra2/generators';
import { CALCULUS1_CHAPTERS } from '../../src/apps/calculus1-course/chapters';
import { generateChapterProblem, gradeProblemSubmission } from '../../src/apps/calculus1-course/engine';
import { ALL_MODULES } from '../../src/curriculum';
import { evaluateSubmission } from '../../src/math/evaluator';
import { latexToSpokenText, splitTextAndMath, toLatex } from '../../src/math/latex';

describe('Cross-App Copy-Editor Audit (Solvability, MC Integrity, Rounding & Clarity)', () => {
  it('audits all 82 Calculus 1 chapters across 15 seeds (1,230 problems)', () => {
    for (const ch of CALCULUS1_CHAPTERS) {
      let mcCount = 0;
      let firstIdxCount = 0;

      for (let idx = 0; idx < 15; idx++) {
        const p = generateChapterProblem(ch.id, `AUDIT-${idx}`, idx);

        // Solvability: canonical answer must pass its own grader
        const check = gradeProblemSubmission(p, p.canonicalAnswer);
        expect(check.correct, `Calc 1 ${ch.id} #${idx} unsolvable: "${p.canonicalAnswer}" -> ${check.feedback}`).toBe(true);

        // Copy clarity: no sloppy double signs or "+ 0x"
        expect(p.prompt, `Calc 1 ${ch.id} sloppy sign in: ${p.prompt}`).not.toMatch(/\+\s*-|-\s*-|\+\s*0x\b/);

        // Multiple choice: answer must exist, >= 4 unique options
        if (p.inputType === 'multiple-choice') {
          mcCount++;
          expect(p.choices, `Calc 1 ${ch.id} missing choices`).toBeDefined();
          expect(p.choices!.length).toBeGreaterThanOrEqual(4);
          expect(new Set(p.choices!).size).toBe(p.choices!.length);
          expect(p.choices!).toContain(p.canonicalAnswer);
          if (p.choices![0] === p.canonicalAnswer) firstIdxCount++;
        }

        // Fair rounding: 2-decimal rounded non-keyword/non-pi numeric answers must pass
        if (p.inputType === 'number' && !/dne|inf|pi/i.test(p.canonicalAnswer)) {
          const parts = p.canonicalAnswer.split('/');
          const numVal = parts.length === 2 ? Number(parts[0]) / Number(parts[1]) : Number(p.canonicalAnswer);
          if (Number.isFinite(numVal) && !Number.isInteger(numVal)) {
            const rounded2 = numVal.toFixed(2);
            const rCheck = gradeProblemSubmission(p, rounded2);
            expect(rCheck.correct, `Calc 1 ${ch.id} rejected 2-dec round "${rounded2}" for "${p.canonicalAnswer}"`).toBe(true);
          }
        }
      }

      // Verify MC answers are shuffled (not permanently pinned to slot 0 across all 15 seeds)
      if (mcCount === 15) {
        expect(firstIdxCount, `Calc 1 ${ch.id} MC answer pinned to slot 0`).toBeLessThan(15);
      }
    }
  });

  it('audits all 5 Algebra 2 tracks across 25 runs each', () => {
    for (const sk of ALGEBRA2_SKILLS) {
      for (let i = 0; i < 25; i++) {
        const p = generateAlgebra2Problem(sk.id);
        expect(Number.isFinite(p.exactAnswer)).toBe(true);
        const rounded = Number(p.exactAnswer.toFixed(2));
        expect(Math.abs(rounded - p.exactAnswer)).toBeLessThanOrEqual(p.tolerance);
        expect(p.prompt, `Alg 2 ${sk.id} sloppy copy: ${p.prompt}`).not.toMatch(/\+\s*-|-\s*-|\+\s*0x\b/);
      }
    }
  });

  it('renders all 82 Calculus 1 chapters and generated problems with zero KaTeX errors or leftover backslashes', () => {
    const isProseAnswer = (text: string) =>
      /\b(?!lim\b|sin\b|cos\b|tan\b|sec\b|csc\b|cot\b|ln\b|log\b|exp\b|inf\b|pi\b|DNE\b)[a-zA-Z]{2,}\s+[a-zA-Z]{2,}/.test(text);

    const assertFormula = (loc: string, raw: string) => {
      const latex = toLatex(raw);
      expect(() => katex.renderToString(latex, { displayMode: true, throwOnError: true, strict: false }), `${loc}: ${raw} -> ${latex}`).not.toThrow();
      const spoken = latexToSpokenText(latex);
      expect(spoken.length, `${loc}: empty spoken text for ${raw}`).toBeGreaterThan(0);
      expect(spoken, `${loc}: leftover backslash in spoken text "${spoken}"`).not.toContain('\\');
    };

    const assertMixedText = (loc: string, raw: string) => {
      for (const seg of splitTextAndMath(raw)) {
        if (seg.type === 'math') {
          const latex = toLatex(seg.content);
          expect(() => katex.renderToString(latex, { displayMode: false, throwOnError: true, strict: false }), `${loc}: ${seg.content} -> ${latex}`).not.toThrow();
          const spoken = latexToSpokenText(latex);
          expect(spoken, `${loc}: leftover backslash in spoken text "${spoken}"`).not.toContain('\\');
        }
      }
    };

    for (const ch of CALCULUS1_CHAPTERS) {
      const prefix = `Ch${ch.chapterNumber}(${ch.id})`;
      assertMixedText(`${prefix}.plainSummary`, ch.plainSummary);
      assertMixedText(`${prefix}.watchOut`, ch.watchOut);
      ch.conceptBreakdown.forEach((c, i) => {
        assertMixedText(`${prefix}.concept[${i}].heading`, c.heading);
        assertMixedText(`${prefix}.concept[${i}].explanation`, c.explanation);
        if (c.keyFormula) assertFormula(`${prefix}.concept[${i}].keyFormula`, c.keyFormula);
      });
      assertMixedText(`${prefix}.worked.prompt`, ch.workedExample.prompt);
      ch.workedExample.steps.forEach((s, i) => assertMixedText(`${prefix}.worked.step[${i}]`, s));
      if (isProseAnswer(ch.workedExample.finalAnswer)) {
        assertMixedText(`${prefix}.worked.finalAnswer`, ch.workedExample.finalAnswer);
      } else {
        assertFormula(`${prefix}.worked.finalAnswer`, ch.workedExample.finalAnswer);
      }

      for (let idx = 0; idx < 10; idx++) {
        const p = generateChapterProblem(ch.id, `KATEX-${idx}`, idx);
        assertMixedText(`${prefix}.prob[${idx}].prompt`, p.prompt);
        p.hints.forEach((h, i) => assertMixedText(`${prefix}.prob[${idx}].hint[${i}]`, h));
        p.workedSolution.forEach((s, i) => assertMixedText(`${prefix}.prob[${idx}].sol[${i}]`, s));
        if (p.inputType === 'multiple-choice' && p.choices) {
          p.choices.forEach((c, i) => assertMixedText(`${prefix}.prob[${idx}].choice[${i}]`, c));
        } else {
          assertFormula(`${prefix}.prob[${idx}].canonicalAnswer`, p.canonicalAnswer);
        }
      }
    }
  });

  it('audits all 18 Financial Algebra modules across 5 seeds each', () => {
    for (const mod of ALL_MODULES) {
      for (let i = 0; i < 5; i++) {
        const p = mod.generateProblem('COPY-AUDIT', i);
        expect(p.evaluation.exactValue.isFinite()).toBe(true);
        const res = evaluateSubmission(p.evaluation.exactValue.toFixed(2), p.evaluation);
        expect(res.status, `FA ${mod.id} #${i} failed 2-dec exact check: ${res.status}`).toBe('EXACT_MATCH');
        expect(p.prompt, `FA ${mod.id} sloppy copy: ${p.prompt}`).not.toMatch(/\+\s*-|-\s*-/);
      }
    }
  });
});
