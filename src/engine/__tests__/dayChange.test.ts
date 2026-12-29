// v1.36.0: days off that move lessons with their class, and things that used to go missing.
import { describe, expect, it } from 'vitest';
import { createDemoBinder } from '../../presets/demoBinder';
import { newRowId } from '../../periods/format';
import { buildPrintSpreadHTML } from '../../services/exporters/printSpread';
import type { AcademicYearBinder, CalendarException, PlannerEvent } from '../../types/planner';
import { resolveSchedule, resolveSlot } from '../cycleEngine';
import { planDayChange } from '../dayChange';
import { moveReplacedLesson } from '../events';
import { applyPaste } from '../lessonClipboard';
import { searchBinder } from '../search';
import { listValidCourseSlots, smartBumpForward } from '../smartBumpEngine';
import { agendaFor } from '../todayAgenda';

function base(): AcademicYearBinder {
  const b = createDemoBinder('2026-12-02');
  b.events = [];
  b.recurringRules = [];
  b.cellPlans = {};
  b.exceptions = [];
  return b;
}
const snow = (iso: string): CalendarException => ({ id: 'snow', title: 'Snow Day', start: iso, end: iso, behavior: 'pause_cycle' });
const event = (p: Partial<PlannerEvent>): PlannerEvent => ({
  id: 'e1', title: 'Exam', color: '#7c3aed', repeat: 'once', start: '2027-02-10', end: '2027-02-10', rows: [], mode: 'keep', createdAt: '', ...p,
});
const slotAt = (b: AcademicYearBinder, key: string) => {
  const [iso, pid] = key.split('__');
  return resolveSlot(b, resolveSchedule(b).daysByIso[iso], b.periods.find((p) => p.id === pid)!);
};

describe('A day off added or removed part-way through the year', () => {
  function planned() {
    const b = base();
    for (const id of ['PHY10', 'PHY12']) {
      listValidCourseSlots(b, id).slice(20, 32).forEach((s, i) => (b.cellPlans[s.key] = { text: `${id} L${i}`, ink: 'pencil' }));
    }
    const off = listValidCourseSlots(b, 'PHY10')[23].date;
    return { b, off };
  }
  const order = (b: AcademicYearBinder, id: string) =>
    listValidCourseSlots(b, id).map((s) => b.cellPlans[s.key]?.text).filter(Boolean);

  it('without moving, lessons end up with another class (why the app asks)', () => {
    const { b, off } = planned();
    const { stay, moves } = planDayChange(b, [snow(off)]);
    expect(moves.length).toBeGreaterThan(0);
    expect(stay.cellPlans).toEqual(b.cellPlans);
    const wrong = Object.entries(stay.cellPlans).filter(([k, p]) => slotAt(stay, k).courseId !== p.text.split(' ')[0]);
    expect(wrong.length).toBeGreaterThan(0);
  });

  it('sends a note in a free period to Not placed when a class gets that time, and asks first', () => {
    const b = base();
    const off = snow('2027-01-14');
    const after = { ...b, exceptions: [off] };
    const key = Object.values(resolveSchedule(b).daysByIso)
      .filter((d) => d.iso > '2027-01-14' && d.inBinderRange)
      .flatMap((d) => b.periods.filter((p) => p.kind === 'period').map((p) => `${d.iso}__${p.id}`))
      .find((k) => !slotAt(b, k).courseId && slotAt(after, k).course?.category === 'class')!;
    b.cellPlans[key] = { text: 'Free note', ink: 'pencil' };
    const { move, stay, noRoom } = planDayChange(b, [off]);
    expect(noRoom).toBe(1);
    expect(move.cellPlans[key]).toBeUndefined();
    expect(move.unplaced?.map((u) => u.plan.text)).toEqual(['Free note']);
    expect(stay.cellPlans[key].text).toBe('Free note');
  });

  it('moves every lesson with its class, in order, and leaves earlier lessons alone', () => {
    const { b, off } = planned();
    const { move, noRoom } = planDayChange(b, [snow(off)]);
    expect(noRoom).toBe(0);
    for (const id of ['PHY10', 'PHY12']) expect(order(move, id)).toEqual(order(b, id));
    expect(Object.keys(move.cellPlans)).toHaveLength(Object.keys(b.cellPlans).length);
    for (const [k, p] of Object.entries(move.cellPlans)) expect(slotAt(move, k).courseId).toBe(p.text.split(' ')[0]);
    for (const [k, p] of Object.entries(b.cellPlans)) if (k < off) expect(move.cellPlans[k]).toEqual(p);
  });

  it('taking the day off away again puts everything back', () => {
    const { b, off } = planned();
    const { move } = planDayChange(b, [snow(off)]);
    expect(planDayChange(move, []).move.cellPlans).toEqual(b.cellPlans);
  });

  it('asks nothing when no later lesson is affected', () => {
    const { b } = planned();
    const last = Object.keys(b.cellPlans).sort().pop()!.slice(0, 10);
    const later = resolveSchedule(b).weeks.flatMap((w) => w.days).find((d) => d.isInstructional && d.iso > last)!.iso;
    expect(planDayChange(b, [snow(later)]).moves).toHaveLength(0);
    expect(planDayChange(b, [{ ...snow('2027-02-10'), behavior: 'event' }]).moves).toHaveLength(0);
  });

  it('keeps a lesson that no longer fits in Not placed, and never changes the original', () => {
    const b = base();
    const slots = listValidCourseSlots(b, 'PHY10');
    b.cellPlans[slots[slots.length - 1].key] = { text: 'Last one', ink: 'pencil' };
    const copy = structuredClone(b);
    const { move, noRoom } = planDayChange(b, [snow(slots[slots.length - 5].date)]);
    expect(b).toEqual(copy);
    const texts = [...Object.values(move.cellPlans).map((p) => p.text), ...(move.unplaced ?? []).map((u) => u.plan.text)];
    expect(texts).toEqual(['Last one']);
    expect(noRoom).toBe(move.unplaced?.length ?? 0);
  });
});

describe('Lines a 1/3 added follow the lesson that started them', () => {
  it('through a bump and a move', () => {
    const b = base();
    const [a, c, d] = listValidCourseSlots(b, 'PHY10');
    b.cellPlans = { [a.key]: { text: '1/2 Lab', ink: 'pencil' }, [c.key]: { text: '2/2 Lab', ink: 'pencil', seqFrom: a.key } };
    const bumped = smartBumpForward(b, 'PHY10', a.date, a.periodId, 'blank').nextCellPlans;
    expect(bumped[d.key].seqFrom).toBe(c.key);
    b.events = [event({ start: a.date, end: a.date, rows: [a.periodId], mode: 'replace' })];
    expect(moveReplacedLesson(b, 'PHY10', a.date, a.periodId)!.cellPlans[d.key].seqFrom).toBe(c.key);
  });
});

describe('Timetables without a morning row', () => {
  function noAm() {
    const b = base();
    b.periods = b.periods.filter((p) => p.id !== 'AM');
    return b;
  }
  it('still show banners, imported events and the holiday name', () => {
    const b = noAm();
    const top = b.periods.find((p) => p.kind !== 'divider')!;
    b.exceptions = [
      { id: 'x', title: 'SPT Conference', start: '2027-02-10', end: '2027-02-10', behavior: 'event', periodIds: ['AM'] },
      { ...snow('2027-02-11'), title: 'Founders Day' },
    ];
    expect(slotAt(b, `2027-02-10__${top.id}`).banners).toEqual(['SPT Conference']);
    const wk = resolveSchedule(b).daysByIso['2027-02-11'];
    const i = resolveSchedule(b).weeks.findIndex((w) => w.days.some((d) => d.iso === wk.iso));
    expect(buildPrintSpreadHTML(b, i, i, { paperSize: 'A4', noteFont: 'print', blankMode: false } as never)).toContain('Founders Day');
  });
  it('a new row never takes an id that is in use', () => {
    const rows = base().periods;
    const left = rows.filter((p) => p.id !== 'P1');
    const { id } = newRowId(left, 'period');
    expect(left.some((p) => p.id === id)).toBe(false);
  });
});

describe('Reminders and the menu bar', () => {
  const agenda = (b: AcademicYearBinder, iso: string) => agendaFor(b, resolveSchedule(b), iso);
  it('a trip that takes the whole day is one item, not one for every period', () => {
    const b = base();
    b.events = [event({ title: 'Trip', wholeDay: true, mode: 'replace' })];
    const items = agenda(b, '2027-02-10');
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe('Trip');
    expect(items[0].endMin).toBeGreaterThan(items[0].startMin + 300);
  });
  it('a class whose year group is out is not announced as a lesson', () => {
    const b = base();
    const s = listValidCourseSlots(b, 'PHY12')[30];
    b.courses.PHY12.yearGroup = 'Y12';
    b.exceptions = [{ id: 'c', title: 'Mock exams', start: s.date, end: s.date, behavior: 'cohort_override', yearGroups: ['Y12'] }];
    const it = agenda(b, s.date).find((i) => i.title === 'Mock exams')!;
    expect(it.kind).toBe('event');
    expect(agenda(b, s.date).some((i) => i.title === b.courses.PHY12.code)).toBe(false);
  });
  it('on a no-school day only events with the bell on remind', () => {
    const b = base();
    b.exceptions = [snow('2027-02-10')];
    b.events = [event({ title: 'Quiet', rows: ['P1'] }), event({ id: 'e2', title: 'Flight', at: '09:30', remind: true })];
    expect(agenda(b, '2027-02-10').map((i) => i.title)).toEqual(['Flight 09:30']);
  });
});

describe('Search and paste', () => {
  it('lists an event over several rows once a day, and finds it by its place', () => {
    const b = base();
    b.events = [event({ title: 'Trip', wholeDay: true, mode: 'replace', place: 'Zoo' })];
    const hits = searchBinder(b, resolveSchedule(b), 'zoo');
    expect(hits).toHaveLength(1);
    expect(hits[0].title).toBe('Trip');
  });
  it('replacing the words also takes off the old star, circle and strike-through', () => {
    const b = base();
    b.cellPlans.k = { text: 'Old', ink: 'red', star: true, circled: true, strike: true, unit: { id: 'u', lesson: 2 } };
    const p = applyPaste(b, [{ key: 'k', text: 'New', ink: 'blue', hasText: true }], 'replace', 'now').cellPlans.k;
    expect(p).toEqual({ text: 'New', ink: 'blue', unit: { id: 'u', lesson: 2 }, updatedAt: 'now' });
  });
});
