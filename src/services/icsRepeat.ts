// Repeating events in a calendar file (RFC 5545 RRULE, EXDATE and RDATE), worked out day by day.
// Everything here is in plain ISO dates: times don't matter for a school calendar.

import { addDays, parseISO } from '../engine/dateUtils';

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const KNOWN = new Set(['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'WKST', 'BYDAY', 'BYMONTHDAY', 'BYMONTH', 'BYSETPOS']);
/** Far more steps than any school calendar needs; stops a broken rule from running on. */
const MAX_STEPS = 40000;

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const dow = (day: string) => parseISO(day).getUTCDay();
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/**
 * The days a repeating event starts on, from `start` up to `lastDay`.
 * `untilOf` turns the rule's UNTIL value into a date. Returns null for a rule it can't follow.
 */
export function repeatDays(
  rule: string,
  start: string,
  lastDay: string,
  untilOf: (value: string) => string | null,
): string[] | null {
  const parts: Record<string, string> = {};
  for (const bit of rule.toUpperCase().split(';')) {
    const [k, v] = bit.split('=');
    if (k && v) parts[k.trim()] = v.trim();
  }
  if (Object.keys(parts).some((k) => !KNOWN.has(k))) return null;
  const freq = parts.FREQ;
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null;

  const numbers = (v?: string) => (v ? v.split(',').map(Number) : []);
  const every = parts.INTERVAL ? Number(parts.INTERVAL) : 1;
  const count = parts.COUNT ? Number(parts.COUNT) : Infinity;
  const months = numbers(parts.BYMONTH);
  const monthDays = numbers(parts.BYMONTHDAY);
  const setPos = numbers(parts.BYSETPOS);
  if (!(every >= 1) || !(count >= 1) || [...months, ...monthDays, ...setPos].some((n) => !Number.isInteger(n) || n === 0)) return null;
  const weekdays: { day: number; nth: number }[] = [];
  for (const v of parts.BYDAY ? parts.BYDAY.split(',') : []) {
    const m = v.match(/^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/);
    if (!m) return null;
    weekdays.push({ day: DAYS.indexOf(m[2]), nth: m[1] ? Number(m[1]) : 0 });
  }
  // "2nd Monday" only means something inside a month
  if (weekdays.some((w) => w.nth) && (freq === 'DAILY' || freq === 'WEEKLY')) return null;
  if (freq === 'YEARLY' && !months.length && (weekdays.length || monthDays.length)) return null;

  let end = lastDay;
  if (parts.UNTIL) {
    const until = untilOf(parts.UNTIL);
    if (!until) return null;
    if (until < end) end = until;
  }

  const first = parseISO(start);
  const y0 = first.getUTCFullYear();
  const m0 = first.getUTCMonth();
  const inMonths = (day: string) => !months.length || months.includes(Number(day.slice(5, 7)));
  const onMonthDay = (day: string) => {
    if (!monthDays.length) return true;
    const d = Number(day.slice(8, 10));
    const len = daysInMonth(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1);
    return monthDays.some((n) => (n > 0 ? n === d : len + n + 1 === d));
  };
  const onWeekday = (day: string) => !weekdays.length || weekdays.some((w) => w.day === dow(day));

  /** The matching days of one month. */
  const inMonth = (y: number, m: number): string[] => {
    const len = daysInMonth(y, m);
    if (!weekdays.length && !monthDays.length) {
      return first.getUTCDate() <= len ? [iso(y, m, first.getUTCDate())] : [];
    }
    const out: string[] = [];
    for (let d = 1; d <= len; d++) {
      const day = iso(y, m, d);
      const nth = Math.ceil(d / 7);
      const nthFromEnd = -Math.ceil((len - d + 1) / 7);
      const weekdayOk = !weekdays.length || weekdays.some((w) => w.day === dow(day) && (!w.nth || w.nth === nth || w.nth === nthFromEnd));
      if (weekdayOk && onMonthDay(day)) out.push(day);
    }
    return out;
  };

  const weekStart = Math.max(0, DAYS.indexOf(parts.WKST ?? 'MO'));
  const week0 = addDays(start, -((dow(start) - weekStart + 7) % 7));

  /** The first day of the nth step, and the days that match in it. */
  const step = (n: number): { from: string; days: string[] } => {
    if (freq === 'DAILY') {
      const day = addDays(start, n * every);
      return { from: day, days: inMonths(day) && onMonthDay(day) && onWeekday(day) ? [day] : [] };
    }
    if (freq === 'WEEKLY') {
      const from = addDays(week0, n * every * 7);
      const wanted = weekdays.length ? weekdays.map((w) => w.day) : [dow(start)];
      const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(from, i)).filter((d) => wanted.includes(dow(d)) && inMonths(d) && onMonthDay(d));
      return { from, days };
    }
    if (freq === 'MONTHLY') {
      const at = new Date(Date.UTC(y0, m0 + n * every, 1));
      const from = at.toISOString().slice(0, 10);
      return { from, days: inMonths(from) ? inMonth(at.getUTCFullYear(), at.getUTCMonth()) : [] };
    }
    const y = y0 + n * every;
    const list = months.length ? [...months].sort((a, b) => a - b).map((m) => m - 1) : [m0];
    return { from: iso(y, 0, 1), days: list.flatMap((m) => inMonth(y, m)) };
  };

  // The event's own first day always happens, and counts towards COUNT
  const out = start <= end ? [start] : [];
  for (let n = 0; n < MAX_STEPS && out.length < count; n++) {
    const { from, days } = step(n);
    if (from > end) break;
    const chosen = setPos.length ? days.filter((_, i) => setPos.includes(i + 1) || setPos.includes(i - days.length)) : days;
    for (const day of chosen) {
      if (day > start && day <= end && out.length < count) out.push(day);
    }
  }
  return out;
}
