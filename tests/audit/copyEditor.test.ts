import { describe, expect, it } from 'vitest';
import { ALGEBRA2_SKILLS, generateAlgebra2Problem } from '../../src/apps/algebra2/generators';
import { CALCULUS1_CHAPTERS } from '../../src/apps/calculus1-course/chapters';
import { generateChapterProblem, gradeProblemSubmission } from '../../src/apps/calculus1-course/engine';
import { ALL_MODULES } from '../../src/curriculum';
import { evaluateSubmission } from '../../src/math/evaluator';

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
