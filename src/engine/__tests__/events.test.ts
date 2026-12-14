import { describe, expect, it } from 'vitest';
import { createNist2026Binder } from '../../presets/nist2026_2027';
import { resolveSchedule, resolveSlot } from '../cycleEngine';
import {
  allEvents,
  cleanEvent,
  describeRepeat,
  eventProblem,
  moveReplacedLesson,
  nextOccurrence,
  occursOn,
  rowForTime,
  rowsOf,
  withEventDaySkipped,
  withEventSaved,
  withoutEvent,
} from '../events';
import { agendaFor, dueReminders } from '../todayAgenda';
import { DEFAULT_REMINDER_PREFS } from '../../store/reminderPrefs';
import type { AcademicYearBinder, PlannerEvent } from '../../types/planner';
import { listValidCourseSlots } from '../smartBumpEngine';

const ev = (p: Partial<PlannerEvent>): PlannerEvent => ({
  id: 'e1',
  title: 'Assembly',
  color: '#7c3aed',
  repeat: 'once',
  start: '2026-11-25',
  end: '2026-11-25',
  rows: ['P3'],
  mode: 'keep',
  createdAt: '2026-11-01T00:00:00Z',
  ...p,
});

const school = (iso: string, letter: string | null = 'A') => ({ iso, isInstructional: true, cycleLetter: letter });
const holiday = (iso: string) => ({ iso, isInstructional: false, cycleLetter: null });

describe('Events: when they happen', () => {
  it('once: on its day (or days), and on holidays unless told to skip them', () => {
    const e = ev({ start: '2026-11-25', end: '2026-11-26' });
    expect(occursOn(e, school('2026-11-24'))).toBe(false);
    expect(occursOn(e, school('2026-11-25'))).toBe(true);
    expect(occursOn(e, holiday('2026-11-26'))).toBe(true);
    expect(occursOn({ ...e, skipHolidays: true }, holiday('2026-11-26'))).toBe(false);
  });

  it('picked dates: only those days', () => {
    const e = ev({ repeat: 'dates', dates: ['2026-11-24', '2026-12-01'] });
    expect(occursOn(e, school('2026-11-24'))).toBe(true);
    expect(occursOn(e, school('2026-11-25'))).toBe(false);
    expect(occursOn(e, school('2026-12-01'))).toBe(true);
  });

  it('weekly: on the chosen weekdays, every N weeks from the first week, school days only', () => {
    // 2026-11-25 is a Wednesday
    const e = ev({ repeat: 'weekly', weekdays: [3], everyWeeks: 2, start: '2026-11-23', end: '2027-03-17' });
    expect(occursOn(e, school('2026-11-25'))).toBe(true);
    expect(occursOn(e, school('2026-12-02'))).toBe(false); // the week in between
    expect(occursOn(e, school('2026-12-09'))).toBe(true);
    expect(occursOn(e, holiday('2026-12-09'))).toBe(false);
    expect(occursOn(e, school('2026-12-10'))).toBe(false); // Thursday
    expect(occursOn(e, school('2027-03-24'))).toBe(false); // after the end
  });

  it('cycle day: only on those letters', () => {
    const e = ev({ repeat: 'cycle', cycleDays: ['B', 'F'], start: '2026-08-01', end: '2027-06-30' });
    expect(occursOn(e, school('2026-11-25', 'B'))).toBe(true);
    expect(occursOn(e, school('2026-11-25', 'C'))).toBe(false);
    expect(occursOn(e, holiday('2026-11-25'))).toBe(false);
  });

  it('a day taken out of a repeating event no longer shows', () => {
    const e = ev({ repeat: 'weekly', weekdays: [3], start: '2026-11-01', end: '2026-12-31', skip: ['2026-11-25'] });
    expect(occursOn(e, school('2026-11-25'))).toBe(false);
    expect(occursOn(e, school('2026-12-02'))).toBe(true);
  });

  it('finds the next day it happens', () => {
    const e = ev({ repeat: 'weekly', weekdays: [5], start: '2026-11-01', end: '2026-12-31' });
    expect(nextOccurrence(e, '2026-11-23', (iso) => school(iso))).toBe('2026-11-27');
    expect(nextOccurrence(ev({}), '2026-12-01', (iso) => school(iso))).toBeNull();
  });
});

describe('Events: where in the day', () => {
  const b = createNist2026Binder();
  it('a clock time lands on the row covering it, breaks included', () => {
    expect(rowForTime(b.periods, '10:40')).toBe('P2');
    expect(rowForTime(b.periods, '10:10')).toBe('BREAK1');
    expect(rowForTime(b.periods, '12:00')).toBe('LUNCH');
  });
  it('whole day: the first row when kept, every row when it replaces lessons', () => {
    expect(rowsOf(ev({ wholeDay: true, rows: [] }), b.periods)).toEqual(['AM']);
    expect(rowsOf(ev({ wholeDay: true, rows: [], mode: 'replace' }), b.periods)).toHaveLength(b.periods.length);
  });
});

describe('Events on the timetable', () => {
  const base = createNist2026Binder();
  const schedule = resolveSchedule(base);
  const day = schedule.daysByIso['2026-11-25'];
  const p = (id: string) => base.periods.find((x) => x.id === id)!;

  it('Keep: the lesson stays and the event is listed on the slot', () => {
    const b = { ...base, events: [ev({ title: 'Fire drill', icon: '🔥', at: '10:40', rows: [] })] };
    const slot = resolveSlot(b, day, p('P2'));
    expect(slot.exceptionKind).toBeNull();
    expect(slot.events.map((e) => e.title)).toEqual(['Fire drill']);
    expect(slot.banners).toContain('🔥 Fire drill 10:40');
  });

  it('Replace: the class does not happen (blocked), and Bump skips that lesson', () => {
    const before = resolveSlot(base, day, p('P3'));
    const b = { ...base, events: [ev({ mode: 'replace' })] };
    const slot = resolveSlot(b, day, p('P3'));
    expect(slot.exceptionKind).toBe('blocked');
    expect(slot.replacedBy?.title).toBe('Assembly');
    expect(slot.courseId).toBe(before.courseId);
    if (before.courseId) {
      const keys = listValidCourseSlots(b, before.courseId).map((s) => s.key);
      expect(keys).not.toContain('2026-11-25__P3');
    }
  });

  it('events can sit on break rows', () => {
    const b = { ...base, events: [ev({ title: 'Parents meeting', rows: ['BREAK1'] })] };
    expect(resolveSlot(b, day, p('BREAK1')).events).toHaveLength(1);
  });

  it('old event banners and weekday rules show as events (and not twice)', () => {
    const list = allEvents(base);
    expect(list.some((e) => e.id === 'legacy-ex:ex-sptc-1' && e.repeat === 'once')).toBe(true);
    expect(list.some((e) => e.id === 'legacy-rule:rec-tue-am' && e.repeat === 'weekly')).toBe(true);
    const sptc = schedule.daysByIso['2026-10-06'];
    expect(resolveSlot(base, sptc, p('AM')).banners).toEqual(['SPTC']);
  });
});

describe('Saving and deleting events', () => {
  const base = createNist2026Binder();
  const now = '2026-12-08T00:00:00Z';

  it('editing an old weekday rule turns it into an event and removes the old rule', () => {
    const old = allEvents(base).find((e) => e.id === 'legacy-rule:rec-tue-am')!;
    const out = withEventSaved(base, { ...old, title: 'Morning briefing' }, now);
    expect(out.recurringRules.find((r) => r.id === 'rec-tue-am')).toBeUndefined();
    expect(out.events).toHaveLength(1);
    expect(out.events![0].id.startsWith('ev-')).toBe(true);
    expect(allEvents(out).filter((e) => e.title === 'Morning briefing')).toHaveLength(1);
  });

  it('deleting an old event banner removes it from the holidays list', () => {
    const out = withoutEvent(base, 'legacy-ex:ex-sptc-1');
    expect(out.exceptions.some((e) => e.id === 'ex-sptc-1')).toBe(false);
    expect(out.exceptions.length).toBe(base.exceptions.length - 1);
  });

  it('updating keeps its place; delete just one day of a repeat', () => {
    let b: AcademicYearBinder = withEventSaved(base, ev({ id: 'a' }), now);
    b = withEventSaved(b, ev({ id: 'b', title: 'B' }), now);
    b = withEventSaved(b, ev({ id: 'a', title: 'A2' }), now);
    expect(b.events!.map((e) => e.title)).toEqual(['A2', 'B']);
    const weekly = ev({ id: 'w', repeat: 'weekly', weekdays: [3], start: '2026-11-01', end: '2026-12-31' });
    b = withEventSaved(b, weekly, now);
    b = withEventDaySkipped(b, weekly, '2026-11-25', now);
    expect(b.events!.find((e) => e.id === 'w')!.skip).toEqual(['2026-11-25']);
    b = withEventDaySkipped(b, b.events!.find((e) => e.id === 'a')!, '2026-11-25', now);
    expect(b.events!.some((e) => e.id === 'a')).toBe(false);
  });

  it('tidies fields and says what is missing', () => {
    expect(eventProblem(ev({ title: ' ' }))).toMatch(/name/);
    expect(eventProblem(ev({ rows: [] }))).toMatch(/where/i);
    expect(eventProblem(ev({ repeat: 'weekly', weekdays: [] }))).toMatch(/weekday/);
    const c = cleanEvent(ev({ repeat: 'dates', dates: ['2026-12-02', '2026-11-24', '2026-12-02'], weekdays: [1] }));
    expect(c.dates).toEqual(['2026-11-24', '2026-12-02']);
    expect(c.start).toBe('2026-11-24');
    expect(c.weekdays).toBeUndefined();
    expect(describeRepeat(ev({ repeat: 'weekly', weekdays: [3], everyWeeks: 2, end: '2027-03-17' }))).toBe(
      'Every Wed, every 2 weeks · until 17-Mar',
    );
  });
});

describe('Replaced lessons, break notes and reminders', () => {
  const base = createNist2026Binder();
  const schedule = resolveSchedule(base);

  it('moves a replaced lesson plan to the next lesson, shifting the next one along', () => {
    const day = schedule.daysByIso['2026-11-25'];
    const p3 = base.periods.find((x) => x.id === 'P3')!;
    const courseId = resolveSlot(base, day, p3).courseId;
    expect(courseId).toBeTruthy();
    const slots = listValidCourseSlots(base, courseId!);
    const i = slots.findIndex((s) => s.key === '2026-11-25__P3');
    const next = slots[i + 1];
    const after = slots[i + 2];
    const b: AcademicYearBinder = {
      ...base,
      events: [ev({ mode: 'replace' })],
      cellPlans: {
        '2026-11-25__P3': { text: 'Titration', ink: 'pencil' },
        [next.key]: { text: 'Write-up', ink: 'pencil' },
      },
    };
    const res = moveReplacedLesson(b, courseId!, '2026-11-25', 'P3')!;
    expect(res.toKey).toBe(next.key);
    expect(res.cellPlans['2026-11-25__P3']).toBeUndefined();
    expect(res.cellPlans[next.key].text).toBe('Titration');
    expect(res.cellPlans[after.key].text).toBe('Write-up');
  });

  const p3course = () => resolveSlot(base, schedule.daysByIso['2026-11-25'], base.periods.find((x) => x.id === 'P3')!).courseId;

  it('Move plan keeps the year\'s last lesson instead of dropping it', () => {
    const courseId = p3course();
    const slots = listValidCourseSlots(base, courseId!);
    const from = slots[slots.length - 2];
    const last = slots[slots.length - 1];
    const b: AcademicYearBinder = {
      ...base,
      events: [ev({ mode: 'replace' })],
      cellPlans: {
        [from.key]: { text: 'A', ink: 'pencil' },
        [last.key]: { text: 'B', ink: 'pencil' },
      },
    };
    const res = moveReplacedLesson(b, courseId!, from.date, from.periodId)!;
    expect(res.cellPlans[last.key].text).toBe('A');
    expect(res.droppedPlan?.text).toBe('B');
    expect(res.droppedKey).toBe(last.key);
  });

  it('Move plan works for a lesson that only has an open task', () => {
    const courseId = p3course();
    const slots = listValidCourseSlots(base, courseId!);
    const b: AcademicYearBinder = {
      ...base,
      cellPlans: {},
      tasks: [{ id: 't1', text: 'Mark labs', cat: courseId!, order: 0, createdAt: '2026-11-01T00:00:00Z', dueKey: slots[0].key }],
    };
    const res = moveReplacedLesson(b, courseId!, slots[0].date, slots[0].periodId);
    expect(res?.toKey).toBe(slots[1].key);
    expect(res?.lessonMoves[0]).toEqual([slots[0].key, slots[1].key]);
    expect(moveReplacedLesson({ ...b, tasks: [] }, courseId!, slots[0].date, slots[0].periodId)).toBeNull();
  });

  it('a break note becomes a reminder item, forced when 🔔 is on', () => {
    const b: AcademicYearBinder = {
      ...base,
      cellPlans: { '2026-11-25__BREAK1': { text: 'Meet Sam re: coursework', ink: 'pencil', remind: true } },
    };
    const items = agendaFor(b, resolveSchedule(b), '2026-11-25');
    const brk = items.find((x) => x.periodId === 'BREAK1')!;
    expect(brk.title).toBe('Meet Sam re: coursework');
    expect(brk.force).toBe(true);
    const off = { ...DEFAULT_REMINDER_PREFS.kinds, event: false };
    const due = dueReminders(items, brk.startMin - 5, { leadMin: 10, kinds: off, skips: [] }, new Set());
    expect(due.map((d) => d.cellKey)).toContain('2026-11-25__BREAK1');
  });

  it('an event at a time gets its own reminder at that time', () => {
    const b = { ...base, events: [ev({ title: 'Fire drill', at: '10:40', rows: [], remind: true })] };
    const items = agendaFor(b, resolveSchedule(b), '2026-11-25');
    const drill = items.find((x) => x.title === 'Fire drill 10:40')!;
    expect(drill.start).toBe('10:40');
    expect(drill.force).toBe(true);
  });

  it('a replaced class does not remind you about the class', () => {
    const b = { ...base, events: [ev({ mode: 'replace' })] };
    const items = agendaFor(b, resolveSchedule(b), '2026-11-25');
    expect(items.find((x) => x.periodId === 'P3')!.title).toBe('Assembly');
  });
});

describe('Printing events and break notes', () => {
  it('prints event chips, a replaced lesson and a break note', async () => {
    const { buildPrintSpreadHTML } = await import('../../services/exporters/printSpread');
    const { createDemoBinder } = await import('../../presets/demoBinder');
    const b = createDemoBinder('2026-12-08');
    const idx = resolveSchedule(b).weeks.findIndex((w) => w.mondayIso === b.demoWeek);
    const html = buildPrintSpreadHTML(b, idx, idx, { paperSize: 'A4', noteFont: 'sans', blankMode: false });
    expect(html).toContain('🔥 Fire drill 10:40');
    expect(html).toContain('Lesson cancelled');
    expect(html).toContain('👪 Parents’ meeting');
    expect(html).toContain('Double-click a break: quick note');
    const blank = buildPrintSpreadHTML(b, idx, idx, { paperSize: 'A4', noteFont: 'sans', blankMode: true });
    expect(blank).not.toContain('Double-click a break: quick note');
  });
});
