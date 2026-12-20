import { describe, expect, it } from 'vitest';
import { drawShuffledBoard, getBoardPool } from '../../src/apps/setgame/boardPool';
import {
  FULL_SET_DECK,
  createShuffledDeck,
  ensureValidSetOnTable,
  findAllSets,
  getCompetitiveTimerSeconds,
  isValidSet,
  spatialShuffle,
  thirdCardIdForSet,
} from '../../src/apps/setgame/engine';

describe('SET Card Game Engine & 300-Board Pre-Generated Pool', () => {
  it('builds a unique 81-card deck and accurately validates sets', () => {
    expect(FULL_SET_DECK).toHaveLength(81);
    const ids = new Set(FULL_SET_DECK.map((c) => c.id));
    expect(ids.size).toBe(81);

    // For any two distinct cards, thirdCardIdForSet completes a unique valid set
    const third = thirdCardIdForSet(0, 1);
    expect(isValidSet(0, 1, third)).toBe(true);
    expect(isValidSet(0, 1, (third + 1) % 81)).toBe(false);
    expect(isValidSet(0, 0, 0)).toBe(false);
  });

  it('guarantees at least 1 valid set on table in both infinite and single-deck modes (including high card counts)', () => {
    const inf = ensureValidSetOnTable([], createShuffledDeck(), 24, true);
    expect(inf.table.length).toBeGreaterThanOrEqual(24);
    expect(inf.setCount).toBeGreaterThanOrEqual(1);
    expect(inf.gameOver).toBe(false);

    const single = ensureValidSetOnTable([], createShuffledDeck(), 12, false);
    expect(single.table.length).toBeGreaterThanOrEqual(12);
    expect(single.setCount).toBeGreaterThanOrEqual(1);
    expect(single.gameOver).toBe(false);
  });

  it('generates 100 unique 1-set, 100 unique 2-set, and 100 unique 3-set 12-card boards', () => {
    const pool = getBoardPool();
    expect(pool[1]).toHaveLength(100);
    expect(pool[2]).toHaveLength(100);
    expect(pool[3]).toHaveLength(100);

    const allKeys = new Set<string>();
    for (const target of [1, 2, 3] as const) {
      for (const board of pool[target]) {
        expect(board).toHaveLength(12);
        const key = [...board].sort((a, b) => a - b).join(',');
        expect(allKeys.has(key)).toBe(false);
        allKeys.add(key);
        expect(findAllSets(board)).toHaveLength(target);
      }
    }
    expect(allKeys.size).toBe(300);
  });

  it('scales competitive timer properly and spatially shuffles without altering valid sets', () => {
    expect(getCompetitiveTimerSeconds(3)).toBe(20);
    expect(getCompetitiveTimerSeconds(2)).toBe(40);
    expect(getCompetitiveTimerSeconds(1)).toBe(60);

    const draw = drawShuffledBoard(2);
    expect(draw.cards).toHaveLength(12);
    expect(findAllSets(draw.cards)).toHaveLength(2);
    const shuffled = spatialShuffle(draw.cards);
    expect(findAllSets(shuffled)).toHaveLength(2);
  });
});
