// Events (v1.23.0): one-off and repeating events on rows of the day, not tied to a class.
// Old "Event banner" holidays and recurring weekday rules show here too, so there is one list.
// They stay in their old fields until you edit them (older copies of the app still see them).

import type {
  AcademicYearBinder,
  CalendarException,
  CellPlan,
  PeriodRow,
  PlannerEvent,
  RecurringWeekdayRule,
} from '../types/planner';
import { addDays, diffDays, mondayOf, shortDate, weekdayOf } from './dateUtils';
import { followSequences, listValidCourseSlots, smartBumpForward } from './smartBumpEngine';

/** The day facts an event needs (a ResolvedDay fits). */
export interface EventDay {
  iso: string;
  isInstructional: boolean;
  cycleLetter: string | null;
}

export const EVENT_COLOURS = ['#dc2626', '#f59e0b', '#7c3aed', '#0891b2', '#16a34a', '#db2777', '#475569'];
export const EVENT_ICONS = ['📅', '🎤', '🔥', '👪', '🚌', '👀', '📝', '🏃', '🎓', '🧪', '🎉', '☕'];
/** Old banners and rules had no colour: amber, like the old AM banner. */
const LEGACY_COLOUR = '#f59e0b';

export const LEGACY_EXCEPTION_PREFIX = 'legacy-ex:';
export const LEGACY_RULE_PREFIX = 'legacy-rule:';

export function isLegacyEvent(id: string): boolean {
  return id.startsWith(LEGACY_EXCEPTION_PREFIX) || id.startsWith(LEGACY_RULE_PREFIX);
}

function fromException(ex: CalendarException): PlannerEvent {
  return {
    id: `${LEGACY_EXCEPTION_PREFIX}${ex.id}`,
    title: ex.title,
    color: LEGACY_COLOUR,
    repeat: 'once',
    start: ex.start,
    end: ex.end || ex.start,
    rows: ex.periodIds?.length ? [...ex.periodIds] : ['AM'],
    mode: 'keep',
    skipHolidays: false,
    createdAt: '',
  };
}

function fromRule(r: RecurringWeekdayRule): PlannerEvent {
  return {
    id: `${LEGACY_RULE_PREFIX}${r.id}`,
    title: r.text,
    color: LEGACY_COLOUR,
    repeat: 'weekly',
    start: r.start,
    end: r.end,
    weekdays: [r.weekday],
    everyWeeks: 1,
    rows: [r.periodId],
    mode: 'keep',
    skipHolidays: r.skipHolidays,
    createdAt: '',
  };
}

const cache = new WeakMap<object, { ex: unknown; rules: unknown; list: PlannerEvent[] }>();

/** Every event of the timetable: your own, then old event banners and weekday rules. */
export function allEvents(binder: Pick<AcademicYearBinder, 'events' | 'exceptions' | 'recurringRules'>): PlannerEvent[] {
  const own = binder.events ?? [];
  const hit = cache.get(own);
  if (hit && hit.ex === binder.exceptions && hit.rules === binder.recurringRules) return hit.list;
  const list = [
    ...own,
    ...(binder.exceptions ?? []).filter((e) => e.behavior === 'event').map(fromException),
    ...(binder.recurringRules ?? []).map(fromRule),
  ];
  cache.set(own, { ex: binder.exceptions, rules: binder.recurringRules, list });
  return list;
}

/** Does the event happen on this day? */
export function occursOn(ev: PlannerEvent, day: EventDay): boolean {
  const iso = day.iso;
  if (ev.skip?.includes(iso)) return false;
  switch (ev.repeat) {
    case 'once':
      if (iso < ev.start || iso > (ev.end || ev.start)) return false;
      return !ev.skipHolidays || day.isInstructional;
    case 'dates':
      if (!ev.dates?.includes(iso)) return false;
      return !ev.skipHolidays || day.isInstructional;
    case 'weekly': {
      if (iso < ev.start || iso > ev.end) return false;
      if (!(ev.weekdays ?? []).includes(weekdayOf(iso))) return false;
      if (ev.skipHolidays !== false && !day.isInstructional) return false;
      const every = Math.max(1, ev.everyWeeks ?? 1);
      if (every === 1) return true;
      const weeks = Math.round(diffDays(mondayOf(ev.start), mondayOf(iso)) / 7);
      return weeks % every === 0;
    }
    case 'cycle':
      if (iso < ev.start || iso > ev.end) return false;
      return !!day.cycleLetter && day.isInstructional && (ev.cycleDays ?? []).includes(day.cycleLetter);
  }
  return false;
}

const toMin = (t?: string): number | null => {
  const m = t?.match(/^(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Breaks and lunch have no times of their own: borrow the neighbours' end and start. */
function rowSpan(periods: PeriodRow[], i: number): { start: number | null; end: number | null } {
  const p = periods[i];
  if (p.start) return { start: toMin(p.start), end: toMin(p.end) };
  const prev = [...periods.slice(0, i)].reverse().find((x) => x.end);
  const next = periods.slice(i + 1).find((x) => x.start);
  return { start: toMin(prev?.end), end: toMin(next?.start) };
}

/** The row an "at a time" event lands on: the row covering that time (else the nearest before it). */
export function rowForTime(periods: PeriodRow[], at: string): string | null {
  const t = toMin(at);
  if (t === null || periods.length === 0) return null;
  let best: string | null = null;
  for (let i = 0; i < periods.length; i++) {
    const { start, end } = rowSpan(periods, i);
    if (start === null) continue;
    if (t >= start && (end === null || t < end)) return periods[i].id;
    if (t >= start) best = periods[i].id;
  }
  return best ?? periods[0].id;
}

/** The row for day-wide things (a holiday's name, a banner): the morning row, or the first lesson row if there is none. */
export function topRowId(periods: PeriodRow[]): string | null {
  return (periods.find((p) => p.id === 'AM') ?? periods.find((p) => p.kind !== 'divider') ?? periods[0])?.id ?? null;
}

/** Row ids that this timetable really has. When none of them exist here, the top row, so nothing goes missing. */
export function rowsHere(ids: string[], periods: PeriodRow[]): string[] {
  const known = ids.filter((id) => periods.some((p) => p.id === id));
  const top = topRowId(periods);
  return known.length || !top ? known : [top];
}

/** Which row ids the event covers on a day (for the given timetable rows). */
export function rowsOf(ev: PlannerEvent, periods: PeriodRow[]): string[] {
  if (ev.wholeDay) {
    if (ev.mode === 'replace') return periods.map((p) => p.id);
    const first = periods.find((p) => p.kind !== 'divider') ?? periods[0];
    return first ? [first.id] : [];
  }
  if (ev.at) {
    const r = rowForTime(periods, ev.at);
    return r ? [r] : [];
  }
  return ev.rows.length ? rowsHere(ev.rows, periods) : [];
}

/** Events on this row of this day, Replace ones first. */
export function eventsInSlot(
  binder: Pick<AcademicYearBinder, 'events' | 'exceptions' | 'recurringRules' | 'periods'>,
  day: EventDay,
  periodId: string,
): PlannerEvent[] {
  const out = allEvents(binder).filter((ev) => occursOn(ev, day) && rowsOf(ev, binder.periods).includes(periodId));
  return out.sort((a, b) => (a.mode === b.mode ? 0 : a.mode === 'replace' ? -1 : 1));
}

/** Chip text: icon, title and time ("🔥 Fire drill 10:40"). */
export function eventLabel(ev: PlannerEvent): string {
  return `${ev.icon ? `${ev.icon} ` : ''}${ev.title}${ev.at ? ` ${ev.at}` : ''}`;
}

const WD = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

/** "Every Wed, every 2 weeks · until 17-Mar" and similar, for the Events list. */
export function describeRepeat(ev: PlannerEvent): string {
  switch (ev.repeat) {
    case 'once':
      return ev.end && ev.end !== ev.start ? `${shortDate(ev.start)} to ${shortDate(ev.end)}` : shortDate(ev.start);
    case 'dates': {
      const d = [...(ev.dates ?? [])].sort();
      return d.length <= 3 ? d.map(shortDate).join(', ') : `${d.length} days, from ${shortDate(d[0])}`;
    }
    case 'weekly': {
      const days = (ev.weekdays ?? []).slice().sort().map((w) => WD[w]).join(', ');
      const every = Math.max(1, ev.everyWeeks ?? 1);
      return `Every ${days}${every > 1 ? `, every ${every} weeks` : ''} · until ${shortDate(ev.end)}`;
    }
    case 'cycle':
      return `Day ${(ev.cycleDays ?? []).join(', ')} · until ${shortDate(ev.end)}`;
  }
  return '';
}

/** Where in the day, in words ("P3", "Break 1, Lunch", "Whole day", "At 10:40"). */
export function describeRows(ev: PlannerEvent, periods: PeriodRow[]): string {
  if (ev.wholeDay) return 'Whole day';
  if (ev.at) return `At ${ev.at}`;
  return rowsOf(ev, periods).map((id) => periods.find((p) => p.id === id)?.label ?? id).join(', ');
}

/** The next day (from `fromIso`) the event happens, within the next ~400 days, or null. */
export function nextOccurrence(
  ev: PlannerEvent,
  fromIso: string,
  dayFor: (iso: string) => EventDay | undefined,
): string | null {
  let iso = fromIso;
  const last = ev.repeat === 'dates' ? [...(ev.dates ?? [])].sort().pop() ?? fromIso : ev.end || ev.start;
  for (let i = 0; i < 400 && iso <= last; i++, iso = addDays(iso, 1)) {
    const d = dayFor(iso) ?? { iso, isInstructional: false, cycleLetter: null };
    if (occursOn(ev, d)) return iso;
  }
  return null;
}

/** Event ids are short and unique. */
export const newEventId = () => `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** A new event for a slot (what "Add event here…" starts with). */
export function draftEvent(date: string, periodId: string | null): PlannerEvent {
  return {
    id: newEventId(),
    title: '',
    icon: '📅',
    color: EVENT_COLOURS[2],
    repeat: 'once',
    start: date,
    end: date,
    rows: periodId ? [periodId] : [],
    wholeDay: !periodId,
    mode: 'keep',
    skipHolidays: false,
    remind: false,
    createdAt: '',
    dates: [date],
  };
}

/** Tidy an event before saving: drop fields its repeat doesn't use. */
export function cleanEvent(ev: PlannerEvent): PlannerEvent {
  const out: PlannerEvent = { ...ev, title: ev.title.trim(), place: ev.place?.trim() || undefined };
  if (out.repeat !== 'dates') delete out.dates;
  else {
    const d = [...new Set(out.dates ?? [])].sort();
    out.dates = d;
    out.start = d[0] ?? out.start;
    out.end = d[d.length - 1] ?? out.end;
  }
  if (out.repeat !== 'weekly') {
    delete out.weekdays;
    delete out.everyWeeks;
  }
  if (out.repeat !== 'cycle') delete out.cycleDays;
  if (out.end < out.start) out.end = out.start;
  if (out.wholeDay || out.at) out.rows = [];
  if (!out.at) delete out.at;
  if (!out.wholeDay) delete out.wholeDay;
  if (!out.skip?.length) delete out.skip;
  return out;
}

/** Can it be saved? Returns what is missing, or null. */
export function eventProblem(ev: PlannerEvent): string | null {
  if (!ev.title.trim()) return 'Give it a name.';
  if (!ev.wholeDay && !ev.at && ev.rows.length === 0) return 'Pick where in the day it goes.';
  if (ev.at && toMin(ev.at) === null) return 'Type a time like 10:40.';
  if (ev.repeat === 'dates' && !(ev.dates ?? []).length) return 'Pick at least one day.';
  if (ev.repeat === 'weekly' && !(ev.weekdays ?? []).length) return 'Pick at least one weekday.';
  if (ev.repeat === 'cycle' && !(ev.cycleDays ?? []).length) return 'Pick at least one cycle day.';
  return null;
}

/**
 * Saves an event into the timetable. An old banner or weekday rule that you edit becomes a new
 * event (and leaves its old list), so it is only ever in one place.
 */
export function withEventSaved(binder: AcademicYearBinder, ev: PlannerEvent, now: string): AcademicYearBinder {
  const clean = cleanEvent(ev);
  const out = withoutEvent(binder, ev.id);
  if (isLegacyEvent(ev.id)) {
    clean.id = newEventId();
  }
  if (!clean.createdAt) clean.createdAt = now;
  const own = out.events ?? [];
  const at = (binder.events ?? []).findIndex((e) => e.id === ev.id);
  const next = [...own];
  if (at >= 0) next.splice(at, 0, clean);
  else next.push(clean);
  return { ...out, events: next };
}

/** Removes an event (your own, an old banner, or an old weekday rule). */
export function withoutEvent(binder: AcademicYearBinder, id: string): AcademicYearBinder {
  if (id.startsWith(LEGACY_EXCEPTION_PREFIX)) {
    const exId = id.slice(LEGACY_EXCEPTION_PREFIX.length);
    return { ...binder, exceptions: binder.exceptions.filter((e) => e.id !== exId) };
  }
  if (id.startsWith(LEGACY_RULE_PREFIX)) {
    const rId = id.slice(LEGACY_RULE_PREFIX.length);
    return { ...binder, recurringRules: binder.recurringRules.filter((r) => r.id !== rId) };
  }
  if (!(binder.events ?? []).some((e) => e.id === id)) return binder;
  return { ...binder, events: (binder.events ?? []).filter((e) => e.id !== id) };
}

/** "Delete just this day" for a repeating event (or the whole event if it was its only day). */
export function withEventDaySkipped(binder: AcademicYearBinder, ev: PlannerEvent, iso: string, now: string): AcademicYearBinder {
  if (ev.repeat === 'once' && ev.start === (ev.end || ev.start)) return withoutEvent(binder, ev.id);
  if (ev.repeat === 'dates') {
    const left = (ev.dates ?? []).filter((d) => d !== iso);
    if (left.length === 0) return withoutEvent(binder, ev.id);
    return withEventSaved(binder, { ...ev, dates: left }, now);
  }
  return withEventSaved(binder, { ...ev, skip: [...(ev.skip ?? []), iso] }, now);
}

/**
 * A lesson whose slot an event replaced: move its plan to that class's next lesson. If that
 * lesson already has a plan, the later ones shift along (up to the next blank lesson), like Bump.
 * Returns the new cell plans and where it went, or null when there is nothing to move.
 */
export function moveReplacedLesson(
  binder: AcademicYearBinder,
  courseId: string,
  date: string,
  periodId: string,
  schedule?: import('./cycleEngine').ResolvedSchedule,
): {
  cellPlans: AcademicYearBinder['cellPlans'];
  toKey: string;
  lessonMoves: Array<[string, string | null]>;
  droppedPlan?: CellPlan;
  droppedKey?: string;
} | null {
  const key = `${date}__${periodId}`;
  const plan = binder.cellPlans[key];
  const hasPlan = Boolean(plan && (plan.text.trim() || plan.unit));
  if (!hasPlan) return null;
  const order = binder.periods.map((p) => p.id);
  const pi = order.indexOf(periodId);
  const slots = listValidCourseSlots(binder, courseId, schedule);
  const next = slots.find((s) => s.date > date || (s.date === date && order.indexOf(s.periodId) > pi));
  if (!next) return null;
  let plans = { ...binder.cellPlans };
  let lessonMoves: Array<[string, string | null]> = [];
  let droppedPlan: CellPlan | undefined;
  let droppedKey: string | undefined;
  const there = plans[next.key];
  if (there && (there.text.trim() || there.unit)) {
    const bumped = smartBumpForward(binder, courseId, next.date, next.periodId, 'blank', schedule);
    plans = bumped.nextCellPlans;
    lessonMoves = bumped.lessonMoves ?? [];
    droppedPlan = bumped.droppedPlan ?? undefined;
    droppedKey = bumped.droppedKey ?? undefined;
    // The target is the class's very last lesson: nothing can shift, so its plan would be overwritten.
    if (bumped.movedCount === 0 && !droppedPlan) {
      droppedPlan = { ...there };
      droppedKey = next.key;
      lessonMoves = [[next.key, null]];
    }
  }
  if (hasPlan && plan) {
    plans[next.key] = { ...plan };
    delete plans[key];
  }
  return { cellPlans: followSequences(plans, [[key, next.key]]), toKey: next.key, lessonMoves: [[key, next.key], ...lessonMoves], droppedPlan, droppedKey };
}
