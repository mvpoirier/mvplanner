// Tools → Random: dice, a number from a range and a coin. Pure helpers (the screen is in
// components/RandomTab.tsx). Every helper takes an optional rng so tests can fix the result.

import type { Rng } from './classroomTools';

export const DICE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;
export const MAX_DICE = 6;
export const MIN_SIDES = 2;
export const MAX_SIDES = 1000;
/** The 1…N board is drawn for ranges up to this size. */
export const BOARD_MAX = 100;
/** How far from zero a range may go. */
export const RANGE_LIMIT = 1_000_000;
export const PICK_COUNTS = [1, 2, 3, 5] as const;

const clampInt = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));

/** A whole number from lo to hi, both included. */
export function randInt(lo: number, hi: number, rng: Rng = Math.random): number {
  return lo + Math.min(hi - lo, Math.floor(rng() * (hi - lo + 1)));
}

/** Keeps a typed number of sides sensible (2 to 1000). */
export function clampSides(n: number): number {
  return clampInt(n, MIN_SIDES, MAX_SIDES);
}

/** Rolls `count` dice with `sides` sides each. */
export function rollDice(count: number, sides: number, rng: Rng = Math.random): number[] {
  const n = clampInt(count, 1, MAX_DICE);
  const s = clampSides(sides);
  return Array.from({ length: n }, () => randInt(1, s, rng));
}

/** "5 + 4 = 9", or just "14" for one die. */
export function describeRoll(values: number[]): string {
  if (values.length <= 1) return String(values[0] ?? '');
  return `${values.join(' + ')} = ${values.reduce((a, b) => a + b, 0)}`;
}

export interface RangeBounds {
  /** Lowest number that can come up. */
  lo: number;
  /** Highest number that can come up. */
  hi: number;
}

/**
 * The numbers that can come up for "from a to b". Include = a and b can come up; leave out =
 * only the numbers between them. a and b may be typed either way round. Null when nothing is
 * left (for example 3 to 4 with the ends left out).
 */
export function rangeBounds(a: number, b: number, includeEnds: boolean): RangeBounds | null {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  let lo = clampInt(Math.min(a, b), -RANGE_LIMIT, RANGE_LIMIT);
  let hi = clampInt(Math.max(a, b), -RANGE_LIMIT, RANGE_LIMIT);
  if (!includeEnds) {
    lo += 1;
    hi -= 1;
  }
  return lo <= hi ? { lo, hi } : null;
}

export const rangeSize = (r: RangeBounds) => r.hi - r.lo + 1;

/** A short key for a range, so the drawn numbers reset when the range changes. */
export const rangeKey = (r: RangeBounds) => `${r.lo}..${r.hi}`;

/**
 * Draws up to `count` different numbers from the range. With `remove`, numbers in `drawn` are
 * skipped (no repeats until Reset); fewer come back when fewer are left.
 */
export function drawNumbers(r: RangeBounds, drawn: number[], count: number, remove: boolean, rng: Rng = Math.random): number[] {
  const want = clampInt(count, 1, 50);
  const used = new Set(remove ? drawn : []);
  const left = rangeSize(r) - [...used].filter((n) => n >= r.lo && n <= r.hi).length;
  const k = Math.min(want, left);
  const out: number[] = [];
  const taken = new Set(used);
  // Small ranges: pick from the list of what's left. Big ranges: retry (repeats are rare).
  if (rangeSize(r) <= 5000) {
    const pool: number[] = [];
    for (let n = r.lo; n <= r.hi; n++) if (!taken.has(n)) pool.push(n);
    for (let i = 0; i < k; i++) {
      const j = randInt(0, pool.length - 1 - i, rng);
      out.push(pool[j]);
      pool[j] = pool[pool.length - 1 - i];
    }
    return out;
  }
  let guard = 0;
  while (out.length < k && guard++ < k * 1000) {
    const n = randInt(r.lo, r.hi, rng);
    if (taken.has(n)) continue;
    taken.add(n);
    out.push(n);
  }
  return out;
}

/** How many numbers of the range are still in the draw. */
export function numbersLeft(r: RangeBounds, drawn: number[], remove: boolean): number {
  if (!remove) return rangeSize(r);
  return rangeSize(r) - new Set(drawn.filter((n) => n >= r.lo && n <= r.hi)).size;
}

export type CoinSide = 'heads' | 'tails';

export function flipCoin(rng: Rng = Math.random): CoinSide {
  return rng() < 0.5 ? 'heads' : 'tails';
}

/** Where the six pips sit on a 3×3 grid (cells 1–9, reading order) for a d6 face. */
export function d6Pips(value: number): number[] {
  const faces: Record<number, number[]> = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9],
  };
  return faces[value] ?? [];
}

/** Delays (ms) between face changes while dice tumble: quick at first, slowing to a stop. */
export function tumbleDelays(totalMs: number, steps = 12): number[] {
  const raw = Array.from({ length: steps }, (_, i) => 1 + (i / (steps - 1)) ** 2 * 5);
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((d) => Math.round((d / sum) * totalMs));
}
