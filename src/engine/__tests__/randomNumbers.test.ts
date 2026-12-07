import { describe, expect, it } from 'vitest';
import {
  clampSides,
  d6Pips,
  describeRoll,
  drawNumbers,
  flipCoin,
  numbersLeft,
  randInt,
  rangeBounds,
  rangeSize,
  rollDice,
  tumbleDelays,
} from '../randomNumbers';

/** A repeatable stand-in for Math.random. */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe('Tools → Random: dice', () => {
  it('rolls whole numbers from 1 to the number of sides, for every die', () => {
    const rng = seeded(7);
    for (let i = 0; i < 500; i++) {
      const r = rollDice(3, 6, rng);
      expect(r).toHaveLength(3);
      for (const v of r) {
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(6);
      }
    }
  });

  it('every face of a d20 comes up', () => {
    const rng = seeded(3);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(rollDice(1, 20, rng)[0]);
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('keeps the number of dice and sides sensible', () => {
    expect(rollDice(0, 6)).toHaveLength(1);
    expect(rollDice(40, 6)).toHaveLength(6);
    expect(clampSides(1)).toBe(2);
    expect(clampSides(5000)).toBe(1000);
    expect(clampSides(NaN)).toBe(2);
  });

  it('describes a roll with its total', () => {
    expect(describeRoll([5, 4])).toBe('5 + 4 = 9');
    expect(describeRoll([14])).toBe('14');
  });

  it('randInt never goes past the top even when rng gives 1', () => {
    expect(randInt(1, 6, () => 0.9999999999)).toBe(6);
    expect(randInt(1, 6, () => 1)).toBe(6);
    expect(randInt(1, 6, () => 0)).toBe(1);
  });

  it('d6 faces have the right number of pips', () => {
    for (let v = 1; v <= 6; v++) expect(d6Pips(v)).toHaveLength(v);
  });

  it('tumble delays add up to the time asked and slow down', () => {
    const d = tumbleDelays(700);
    expect(Math.abs(d.reduce((a, b) => a + b, 0) - 700)).toBeLessThan(d.length);
    expect(d[d.length - 1]).toBeGreaterThan(d[0]);
  });
});

describe('Tools → Random: range', () => {
  it('include keeps both ends, leave out drops them', () => {
    expect(rangeBounds(1, 10, true)).toEqual({ lo: 1, hi: 10 });
    expect(rangeBounds(1, 10, false)).toEqual({ lo: 2, hi: 9 });
  });

  it('a and b can be typed either way round', () => {
    expect(rangeBounds(10, 1, true)).toEqual({ lo: 1, hi: 10 });
  });

  it('nothing left between the ends gives null', () => {
    expect(rangeBounds(3, 4, false)).toBeNull();
    expect(rangeBounds(5, 5, false)).toBeNull();
    expect(rangeBounds(5, 5, true)).toEqual({ lo: 5, hi: 5 });
  });

  it('only numbers inside the bounds come up (exclusive)', () => {
    const rng = seeded(11);
    const r = rangeBounds(0, 5, false)!;
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) seen.add(drawNumbers(r, [], 1, false, rng)[0]);
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
  });

  it('remove numbers: no repeats until every number is out, then nothing', () => {
    const rng = seeded(5);
    const r = rangeBounds(1, 30, true)!;
    let drawn: number[] = [];
    for (let i = 0; i < 30; i++) drawn = [...drawn, ...drawNumbers(r, drawn, 1, true, rng)];
    expect(new Set(drawn).size).toBe(30);
    expect(drawNumbers(r, drawn, 1, true, rng)).toEqual([]);
    expect(numbersLeft(r, drawn, true)).toBe(0);
  });

  it('several at a time are all different, and fewer come back near the end', () => {
    const rng = seeded(9);
    const r = rangeBounds(1, 7, true)!;
    const first = drawNumbers(r, [], 5, true, rng);
    expect(new Set(first).size).toBe(5);
    const rest = drawNumbers(r, first, 5, true, rng);
    expect(rest).toHaveLength(2);
    expect([...first, ...rest].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('keep numbers: earlier picks can come up again', () => {
    const r = rangeBounds(1, 2, true)!;
    expect(drawNumbers(r, [1, 2], 1, false, () => 0)).toEqual([1]);
    expect(numbersLeft(r, [1, 2], false)).toBe(2);
  });

  it('works for big and negative ranges', () => {
    const rng = seeded(2);
    const r = rangeBounds(-1_000_000, 1_000_000, true)!;
    expect(rangeSize(r)).toBe(2_000_001);
    const picks = drawNumbers(r, [], 5, true, rng);
    expect(new Set(picks).size).toBe(5);
    for (const n of picks) expect(Math.abs(n)).toBeLessThanOrEqual(1_000_000);
  });

  it('numbers drawn outside the current range do not count', () => {
    const r = rangeBounds(1, 10, true)!;
    expect(numbersLeft(r, [3, 50, 3], true)).toBe(9);
  });
});

describe('Tools → Random: coin', () => {
  it('gives heads and tails', () => {
    expect(flipCoin(() => 0.2)).toBe('heads');
    expect(flipCoin(() => 0.7)).toBe('tails');
  });
});
