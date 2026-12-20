/**
 * Pure SET Card Game Engine (zero React imports).
 * Standard 81-card deck encoded as base-3 digits (id 0..80):
 * - count:   0→1, 1→2, 2→3
 * - shape:   0→oval, 1→diamond, 2→squiggle
 * - color:   0→teal, 1→coral, 2→purple
 * - shading: 0→solid, 1→striped, 2→open
 */

export type SetCount = 1 | 2 | 3;
export type SetShape = 'oval' | 'diamond' | 'squiggle';
export type SetColor = 'teal' | 'coral' | 'purple';
export type SetShading = 'solid' | 'striped' | 'open';

export interface SetCard {
  id: number;
  count: SetCount;
  shape: SetShape;
  color: SetColor;
  shading: SetShading;
  attrs: [number, number, number, number];
}

const SHAPES: readonly SetShape[] = ['oval', 'diamond', 'squiggle'];
const COLORS: readonly SetColor[] = ['teal', 'coral', 'purple'];
const SHADINGS: readonly SetShading[] = ['solid', 'striped', 'open'];

export function decodeCard(id: number): SetCard {
  const c0 = id % 3;
  const c1 = Math.floor(id / 3) % 3;
  const c2 = Math.floor(id / 9) % 3;
  const c3 = Math.floor(id / 27) % 3;
  return {
    id,
    count: (c0 + 1) as SetCount,
    shape: SHAPES[c1],
    color: COLORS[c2],
    shading: SHADINGS[c3],
    attrs: [c0, c1, c2, c3],
  };
}

/** Standard ordered 81-card deck (IDs 0..80). */
export const FULL_SET_DECK: readonly SetCard[] = Array.from({ length: 81 }, (_, i) => decodeCard(i));

/** Given two card IDs, compute the unique 3rd card ID that completes a valid set. */
export function thirdCardIdForSet(aId: number, bId: number): number {
  const a = decodeCard(aId).attrs;
  const b = decodeCard(bId).attrs;
  const c0 = (3 - ((a[0] + b[0]) % 3)) % 3;
  const c1 = (3 - ((a[1] + b[1]) % 3)) % 3;
  const c2 = (3 - ((a[2] + b[2]) % 3)) % 3;
  const c3 = (3 - ((a[3] + b[3]) % 3)) % 3;
  return c0 + c1 * 3 + c2 * 9 + c3 * 27;
}

/** True iff the 3 distinct card IDs form a valid Set (every trait all-same or all-different). */
export function isValidSet(aId: number, bId: number, cId: number): boolean {
  if (aId === bId || bId === cId || aId === cId) return false;
  return thirdCardIdForSet(aId, bId) === cId;
}

/** Return all valid sets (as sorted 3-tuples of card IDs) present in the given card IDs. */
export function findAllSets(cardIds: readonly number[]): Array<[number, number, number]> {
  const present = new Map<number, number>();
  for (let i = 0; i < cardIds.length; i++) {
    present.set(cardIds[i], i);
  }
  const sets: Array<[number, number, number]> = [];
  const n = cardIds.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const needed = thirdCardIdForSet(cardIds[i], cardIds[j]);
      const k = present.get(needed);
      if (k !== undefined && k > j) {
        sets.push([cardIds[i], cardIds[j], cardIds[k]]);
      }
    }
  }
  return sets;
}

/** Fisher-Yates shuffle returning a new array (spatial randomization). */
export function spatialShuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Create a freshly shuffled 81-card deck of IDs. */
export function createShuffledDeck(rng: () => number = Math.random): number[] {
  return spatialShuffle(
    Array.from({ length: 81 }, (_, i) => i),
    rng
  );
}

/**
 * Guarantee at least 1 valid set exists on the virtual table whenever cards are dealt or added.
 * - In Infinite mode: keeps dealing up to minTableSize, and if no set exists, adds/replaces with a guaranteed set card.
 * - In Single-Deck mode: deals up to minTableSize and adds 3 cards at a time while deck remains until a set exists.
 *   Returns `gameOver: true` if deck is exhausted and no valid sets remain.
 */
export function ensureValidSetOnTable(
  currentTable: number[],
  currentDeck: number[],
  minTableSize: number,
  infiniteMode: boolean,
  rng: () => number = Math.random
): { table: number[]; deck: number[]; setCount: number; gameOver: boolean } {
  let table = [...currentTable];
  let deck = [...currentDeck];

  // Fill up to minTableSize
  while (table.length < minTableSize) {
    if (deck.length === 0) {
      if (infiniteMode) {
        deck = createShuffledDeck(rng).filter((id) => !table.includes(id));
        if (deck.length === 0) break;
      } else {
        break;
      }
    }
    const next = deck.pop()!;
    if (!table.includes(next)) {
      table.push(next);
    }
  }

  let sets = findAllSets(table);

  // Add cards if no valid set exists yet
  while (sets.length === 0) {
    if (infiniteMode) {
      // Find a card not on table that completes a set with two table cards
      let injected = false;
      const tableSet = new Set(table);
      for (let i = 0; i < table.length && !injected; i++) {
        for (let j = i + 1; j < table.length && !injected; j++) {
          const needed = thirdCardIdForSet(table[i], table[j]);
          if (!tableSet.has(needed)) {
            if (table.length >= minTableSize && table.length > 0) {
              // Replace a random card that isn't i or j so table stays clean
              const candidates = table.map((_, idx) => idx).filter((idx) => idx !== i && idx !== j);
              if (candidates.length > 0) {
                const swapIdx = candidates[Math.floor(rng() * candidates.length)];
                table[swapIdx] = needed;
              } else {
                table.push(needed);
              }
            } else {
              table.push(needed);
            }
            injected = true;
          }
        }
      }
      if (!injected) {
        // Fallback: replace whole table with a fresh set-rich deal
        deck = createShuffledDeck(rng);
        table = deck.splice(0, Math.min(minTableSize, 81));
      }
      sets = findAllSets(table);
    } else {
      // Single-deck mode: deal up to 3 more cards from remaining deck
      if (deck.length === 0) {
        return { table, deck, setCount: 0, gameOver: true };
      }
      const addCount = Math.min(3, deck.length);
      for (let k = 0; k < addCount; k++) {
        table.push(deck.pop()!);
      }
      sets = findAllSets(table);
    }
  }

  return { table, deck, setCount: sets.length, gameOver: false };
}

/** Competitive mode timer scaling based on valid sets present in a 12-card layout. */
export function getCompetitiveTimerSeconds(setCount: number): number {
  if (setCount >= 3) return 20;
  if (setCount === 2) return 40;
  return 60;
}
