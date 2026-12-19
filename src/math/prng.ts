/**
 * Deterministic Seeded PRNG (Mulberry32) keyed on (studentCode, moduleId, problemIndex).
 * Guarantees adjacent students receive distinct parameters with identical algebraic structure,
 * while the offline Teacher Verification Console reproduces every student's exact worked key.
 */

export type Rng = () => number;

/** Hash an arbitrary string into a deterministic 32-bit unsigned integer (FNV-1a variant). */
export function hashStringToSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Raw Mulberry32 generator returning uniform floats in [0, 1). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Create a deterministic RNG scoped to a specific student, module, and problem index. */
export function createSeededRng(
  studentCode: string,
  moduleId: string,
  problemIndex: number
): Rng {
  const normalized = `${studentCode.trim().toUpperCase()}::${moduleId.trim().toUpperCase()}::${problemIndex}`;
  return mulberry32(hashStringToSeed(normalized));
}

/** Random integer in [min, max] inclusive. */
export function randInt(rng: Rng, min: number, max: number): number {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  return Math.floor(rng() * (hi - lo + 1)) + lo;
}

/** Random element from a non-empty readonly array. */
export function randChoice<T>(rng: Rng, items: readonly T[]): T {
  const idx = Math.floor(rng() * items.length);
  return items[Math.min(idx, items.length - 1)];
}

/** Random value in [min, max] inclusive aligned to a fixed step (e.g., step 0.25 or 500). */
export function randStep(rng: Rng, min: number, max: number, step: number): number {
  const count = Math.floor((max - min) / step + 1e-9);
  const k = randInt(rng, 0, Math.max(0, count));
  return Number((min + k * step).toFixed(6));
}
