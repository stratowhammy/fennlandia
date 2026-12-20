import { describe, expect, it } from 'vitest';
import {
  ALGEBRA2_SKILLS,
  generateAlgebra2Problem,
} from '../../src/apps/algebra2/generators';
import { GAME24_DECK, evaluateGame24Expression } from '../../src/apps/game24/deck';

/** Brute-force solver to verify every hand in GAME24_DECK can make 24. */
function isSolvable24(nums: number[]): boolean {
  if (nums.length === 1) return Math.abs(nums[0] - 24) < 1e-6;
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < nums.length; j++) {
      if (i === j) continue;
      const rest = nums.filter((_, k) => k !== i && k !== j);
      const a = nums[i];
      const b = nums[j];
      const candidates = [a + b, a - b, a * b];
      if (Math.abs(b) > 1e-9) candidates.push(a / b);
      for (const c of candidates) {
        if (isSolvable24([...rest, c])) return true;
      }
    }
  }
  return false;
}

describe('24 Game Applet & Algebra 2 Practice Webapp', () => {
  it('validates 24 Game safe parser, exact card usage, and rejects invalid inputs', () => {
    expect(evaluateGame24Expression('1 * 2 * 3 * 4', [1, 2, 3, 4]).ok).toBe(true);
    expect(evaluateGame24Expression('8 ÷ (3 − 8 ÷ 3)', [3, 3, 8, 8]).ok).toBe(true);
    expect(evaluateGame24Expression('6 / (1 - 3 / 4)', [1, 3, 4, 6]).ok).toBe(true);
    expect(evaluateGame24Expression('(2 + 4 / 10) * 10', [2, 4, 10, 10]).ok).toBe(true);

    // Rejects wrong result
    const wrong = evaluateGame24Expression('1 + 2 + 3 + 4', [1, 2, 3, 4]);
    expect(wrong.ok).toBe(false);

    // Rejects reusing/missing card
    const badCards = evaluateGame24Expression('6 * 4', [1, 2, 3, 4]);
    expect(badCards.ok).toBe(false);

    // Rejects code injection / illegal chars
    const inject = evaluateGame24Expression('alert(24)', [1, 2, 3, 4]);
    expect(inject.ok).toBe(false);
  });

  it('guarantees every single hand in GAME24_DECK is mathematically solvable', () => {
    for (const hand of GAME24_DECK) {
      expect(
        isSolvable24([...hand.cards]),
        `Hand [${hand.cards.join(', ')}] (${hand.difficulty}) is NOT solvable!`
      ).toBe(true);
    }
  });

  it('generates valid finite problems for all 5 Algebra 2 skill tracks', () => {
    for (const sk of ALGEBRA2_SKILLS) {
      for (let i = 0; i < 10; i++) {
        const p = generateAlgebra2Problem(sk.id);
        expect(p.prompt.length).toBeGreaterThan(10);
        expect(p.steps.length).toBeGreaterThanOrEqual(2);
        expect(Number.isFinite(p.exactAnswer)).toBe(true);
      }
    }
  });
});
