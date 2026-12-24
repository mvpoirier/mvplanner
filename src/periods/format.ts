// Bell times and period names as shown: clock format, leading zero, "Period 1", lengths and
// what is happening now. Pure functions (tested in periods.test.ts).

import type { PeriodRow } from '../types/planner';
import type { ClockFormat, PeriodLook, PeriodNames } from './look';

/** Minutes after midnight for "8:50" / "13:45", or null if it isn't a time. */
export function parseClock(t: string | undefined): number | null {
  const m = /^\s*(\d{1,2})[:.](\d{2})\s*$/.exec(t ?? '');
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** A bell time in the binder's clock format. Times that don't parse are shown as typed. */
export function clockText(t: string | undefined, format: ClockFormat = '24', leadingZero = false): string {
  if (!t) return '';
  const v = parseClock(t);
  if (v === null) return t.trim();
  let h = Math.floor(v / 60);
  const mm = String(v % 60).padStart(2, '0');
  const pm = h >= 12;
  if (format !== '24') h = h % 12 || 12;
  const hh = leadingZero ? String(h).padStart(2, '0') : String(h);
  return `${hh}:${mm}${format === '12ap' ? (pm ? ' pm' : ' am') : ''}`;
}

/** "P1" as typed, "Period 1" or "1". Labels that aren't a numbered period stay as typed. */
export function periodName(label: string, names: PeriodNames): string {
  if (names === 'typed') return label;
  const m = /^(?:p|per|period)?\s*\.?\s*(\d{1,2})$/i.exec(label.trim());
  if (!m) return label;
  return names === 'long' ? `Period ${Number(m[1])}` : String(Number(m[1]));
}

/** Length in minutes, or null. */
export function lengthMin(start: string | undefined, end: string | undefined): number | null {
  const s = parseClock(start);
  const e = parseClock(end);
  return s === null || e === null || e <= s ? null : e - s;
}

/** Breaks and lunch have no bell times of their own: borrow the neighbours' end and start. */
export function rowTimes(periods: PeriodRow[], i: number): { start?: string; end?: string; alt?: string } {
  const p = periods[i];
  if (p.start) return { start: p.start, end: p.end, alt: p.endAlt };
  const prev = [...periods.slice(0, i)].reverse().find((x) => x.end);
  const next = periods.slice(i + 1).find((x) => x.start);
  return { start: prev?.end, end: next?.start };
}

/**
 * Row weights for the timetable. 'fixed' keeps today's heights; 'length' makes each row as tall as
 * its lesson is long (with a minimum so short rows stay readable).
 */
export function rowWeights(periods: PeriodRow[], look: Pick<PeriodLook, 'rowHeights'>, fixed: (p: PeriodRow) => number): number[] {
  if (look.rowHeights !== 'length') return periods.map(fixed);
  return periods.map((p, i) => {
    if (p.height) return p.height;
    const t = rowTimes(periods, i);
    const len = lengthMin(t.start, t.end);
    if (len === null) return fixed(p);
    if (p.kind === 'divider') return Math.max(16, Math.min(40, len * 1.1));
    return Math.max(40, len * 1.1);
  });
}

export interface NowInfo {
  /** Whole minutes left (rounded up). */
  leftMin: number;
  /** Seconds left (for a 34:59 countdown). */
  leftSec: number;
  /** 0..1 of the lesson gone. */
  progress: number;
  endText?: string;
}

/** Is `nowMin` (minutes after midnight, with seconds as a fraction) inside start–end? */
export function nowIn(start: string | undefined, end: string | undefined, nowMin: number): NowInfo | null {
  const s = parseClock(start);
  const e = parseClock(end);
  if (s === null || e === null || !(e > s) || nowMin < s || nowMin >= e) return null;
  const leftSec = Math.max(0, Math.round((e - nowMin) * 60));
  return { leftMin: Math.ceil(e - nowMin - 1e-9), leftSec, progress: Math.min(1, Math.max(0, (nowMin - s) / (e - s))) };
}

/** "34:59" (or "1:04:59" for very long rows). */
export function countdownText(leftSec: number): string {
  const h = Math.floor(leftSec / 3600);
  const m = Math.floor((leftSec % 3600) / 60);
  const s = leftSec % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** The time label on the Now marker. */
export function nowLabelText(
  info: NowInfo,
  label: PeriodLook['now']['label'],
  end: string | undefined,
  format: ClockFormat,
  board = false,
): string {
  if (label === 'off') return '';
  if (label === 'countdown') return countdownText(info.leftSec);
  if (label === 'ends') return `${board ? 'BELL AT' : 'ends'} ${clockText(end, format)}`;
  return board ? `BELL IN ${info.leftMin} MIN` : `${info.leftMin} min left`;
}

/** An id for a new row: the next number no row uses yet, because two rows with one id would share their lessons. */
export function newRowId(periods: PeriodRow[], kind: PeriodRow['kind']): { id: string; num: number } {
  const prefix = kind === 'divider' ? 'DIV' : kind === 'banner' ? 'SLOT' : 'P';
  let num = periods.filter((p) => p.kind === kind).length + 1;
  while (periods.some((p) => p.id === `${prefix}${num}`)) num++;
  return { id: `${prefix}${num}`, num };
}
