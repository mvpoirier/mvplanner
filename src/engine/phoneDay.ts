// Small helpers for the phone view: the lesson happening now, day titles and swipes.

import type { ResolvedDay } from './cycleEngine';
import { toMin } from './todayAgenda';

export interface NowInfo {
  /** Minutes left in the lesson (rounded up). */
  leftMin: number;
  /** How far through the lesson, 0–1. */
  progress: number;
}

/** If `nowMin` falls inside start–end, how long is left; otherwise null. */
export function nowInfo(start: string | undefined, end: string | undefined, nowMin: number): NowInfo | null {
  if (!start || !end) return null;
  const s = toMin(start);
  const e = toMin(end);
  if (!(e > s) || nowMin < s || nowMin >= e) return null;
  return { leftMin: Math.ceil(e - nowMin), progress: Math.min(1, Math.max(0, (nowMin - s) / (e - s))) };
}

/** Minutes after midnight, with seconds as a fraction. */
export function minutesNow(d: Date = new Date()): number {
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}

/** "Tue 8 Dec" from a resolved day ("8-Dec"). */
export function phoneDayTitle(day: ResolvedDay): string {
  return `${day.dow} ${day.shortDate.replace('-', ' ')}`;
}

/** "8" from "8-Dec". */
export function dayNumber(day: ResolvedDay): string {
  return day.shortDate.split('-')[0];
}

/**
 * A finished touch gesture as a swipe: 'next' (finger moved left), 'prev' (moved right) or null.
 * It has to be mostly sideways and at least `min` pixels, so scrolling up and down never counts.
 */
export function swipeDirection(dx: number, dy: number, min = 60): 'next' | 'prev' | null {
  if (Math.abs(dx) < min || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? 'next' : 'prev';
}

/** Where a swipe lands: another day this week, or the first / last day of the next / previous week. */
export function stepDay(
  dayIndex: number,
  dir: 'next' | 'prev',
  daysInWeek: number,
  canPrevWeek: boolean,
  canNextWeek: boolean,
): { dayIndex: number; weekStep: -1 | 0 | 1 } | null {
  if (dir === 'next') {
    if (dayIndex < daysInWeek - 1) return { dayIndex: dayIndex + 1, weekStep: 0 };
    return canNextWeek ? { dayIndex: 0, weekStep: 1 } : null;
  }
  if (dayIndex > 0) return { dayIndex: dayIndex - 1, weekStep: 0 };
  return canPrevWeek ? { dayIndex: daysInWeek - 1, weekStep: -1 } : null;
}
