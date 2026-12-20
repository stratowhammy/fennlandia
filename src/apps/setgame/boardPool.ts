import { mulberry32 } from '../../math/prng';
import { findAllSets, spatialShuffle } from './engine';

export type ExactSetBucket = 1 | 2 | 3;

export interface BoardPool {
  1: number[][]; // 100 unique 12-card boards with exact 1 valid set
  2: number[][]; // 100 unique 12-card boards with exact 2 valid sets
  3: number[][]; // 100 unique 12-card boards with exact 3 valid sets
}

let cachedPool: BoardPool | null = null;

/**
 * Deterministic generator producing 300 unique 12-card Set boards:
 * - 100 boards with EXACTLY 1 valid set (60s competitive timer)
 * - 100 boards with EXACTLY 2 valid sets (40s competitive timer)
 * - 100 boards with EXACTLY 3 valid sets (20s competitive timer)
 */
export function getBoardPool(): BoardPool {
  if (cachedPool) return cachedPool;

  const rng = mulberry32(20261220);
  const pool: BoardPool = { 1: [], 2: [], 3: [] };
  const seenKeys = new Set<string>();
  const deckBase = Array.from({ length: 81 }, (_, i) => i);

  while (pool[1].length < 100 || pool[2].length < 100 || pool[3].length < 100) {
    // Draw 12 distinct random card IDs via partial Fisher-Yates
    const deck = [...deckBase];
    const hand: number[] = [];
    for (let i = 0; i < 12; i++) {
      const j = i + Math.floor(rng() * (81 - i));
      [deck[i], deck[j]] = [deck[j], deck[i]];
      hand.push(deck[i]);
    }
    const sets = findAllSets(hand);
    const count = sets.length;
    if (count === 1 || count === 2 || count === 3) {
      if (pool[count].length >= 100) continue;
      const sorted = [...hand].sort((a, b) => a - b);
      const key = sorted.join(',');
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      pool[count].push(sorted);
    }
  }

  cachedPool = pool;
  return pool;
}

/**
 * Draw a 12-card board from the 300-board pool and spatially shuffle card placement
 * across the 12 layout slots so every deal looks visually unique without changing valid sets.
 */
export function drawShuffledBoard(
  targetSetCount?: ExactSetBucket,
  rng: () => number = Math.random
): { cards: number[]; setCount: ExactSetBucket; boardNumber: number } {
  const pool = getBoardPool();
  const bucket: ExactSetBucket =
    targetSetCount ?? (([1, 2, 3] as const)[Math.floor(rng() * 3)]);
  const idx = Math.floor(rng() * pool[bucket].length);
  const raw = pool[bucket][idx];
  return {
    cards: spatialShuffle(raw, rng),
    setCount: bucket,
    boardNumber: idx + 1,
  };
}
