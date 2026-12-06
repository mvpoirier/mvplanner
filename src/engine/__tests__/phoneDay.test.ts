import { describe, expect, it } from 'vitest';
import { dayNumber, nowInfo, phoneDayTitle, stepDay, swipeDirection } from '../phoneDay';
import type { ResolvedDay } from '../cycleEngine';

const day = { dow: 'Tue', shortDate: '8-Dec' } as ResolvedDay;

describe('phone view helpers', () => {
  it('finds the lesson happening now and the time left', () => {
    // P3 12:30–13:45, now 13:24
    const n = nowInfo('12:30', '13:45', 13 * 60 + 24);
    expect(n?.leftMin).toBe(21);
    expect(n?.progress).toBeCloseTo(54 / 75);
    expect(nowInfo('12:30', '13:45', 12 * 60 + 29)).toBeNull();
    expect(nowInfo('12:30', '13:45', 13 * 60 + 45)).toBeNull(); // the end minute belongs to the next lesson
    expect(nowInfo('12:30', undefined, 13 * 60)).toBeNull();
    expect(nowInfo('13:00', '12:00', 12 * 60 + 30)).toBeNull();
  });

  it('formats day titles', () => {
    expect(phoneDayTitle(day)).toBe('Tue 8 Dec');
    expect(dayNumber(day)).toBe('8');
  });

  it('only counts sideways swipes', () => {
    expect(swipeDirection(-90, 10)).toBe('next');
    expect(swipeDirection(90, -5)).toBe('prev');
    expect(swipeDirection(-40, 0)).toBeNull(); // too short
    expect(swipeDirection(-90, 80)).toBeNull(); // mostly a scroll
  });

  it('steps days across week edges', () => {
    expect(stepDay(1, 'next', 5, true, true)).toEqual({ dayIndex: 2, weekStep: 0 });
    expect(stepDay(4, 'next', 5, true, true)).toEqual({ dayIndex: 0, weekStep: 1 });
    expect(stepDay(0, 'prev', 5, true, true)).toEqual({ dayIndex: 4, weekStep: -1 });
    expect(stepDay(4, 'next', 5, true, false)).toBeNull();
    expect(stepDay(0, 'prev', 5, false, true)).toBeNull();
  });
});
