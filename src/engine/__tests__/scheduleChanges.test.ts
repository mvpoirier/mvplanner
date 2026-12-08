import { describe, expect, it } from 'vitest';
import { createDemoBinder } from '../../presets/demoBinder';
import { resolveSchedule, resolveSlot } from '../cycleEngine';
import { listValidCourseSlots } from '../smartBumpEngine';
import { planScheduleChange, scheduleOn, type ScheduleEdit } from '../scheduleChanges';
import { type AcademicYearBinder } from '../../types/planner';

function setup() {
  const b = createDemoBinder('2026-12-02');
  b.cellPlans = {};
  b.weeklyNotes = {};
  return b;
}

function edit(b: AcademicYearBinder, from: string, patch: Partial<ScheduleEdit> = {}): ScheduleEdit {
  const s = scheduleOn(b, from);
  return {
    from,
    cycleGrid: structuredClone(s.cycleGrid),
    cycleLetters: [...s.cycleLetters],
    startLetter: s.cycleLetters[0],
    endDate: b.endDate,
    courses: structuredClone(b.courses),
    ...patch,
  };
}

const courseAt = (b: AcademicYearBinder, iso: string, periodId: string) => {
  const sched = resolveSchedule(b);
  const p = b.periods.find((x) => x.id === periodId)!;
  return resolveSlot(b, sched.daysByIso[iso], p).courseId;
};

describe('Edit schedule from a date', () => {
  it('keeps the old timetable before the date and uses the new one from it', () => {
    const b = setup();
    const sched = resolveSchedule(b);
    const mon = sched.weeks.find((w) => w.mondayIso >= '2027-01-18')!.mondayIso;
    const letter = sched.daysByIso[mon].cycleLetter!;
    const e = edit(b, mon);
    e.cycleGrid[letter] = { ...e.cycleGrid[letter], P3: 'PHY12' };
    const { next } = planScheduleChange(b, e);
    expect(courseAt(next, mon, 'P3')).toBe('PHY12');
    const weekBefore = sched.weeks.find((w) => w.mondayIso < mon && sched.daysByIso[w.mondayIso].cycleLetter === letter && w.isTeachingWeek);
    if (weekBefore) expect(courseAt(next, weekBefore.mondayIso, 'P3')).toBe(courseAt(b, weekBefore.mondayIso, 'P3'));
    expect(next.scheduleChanges).toHaveLength(1);
  });

  it('moves a class’s lessons with it, in order, and leaves earlier lessons alone', () => {
    const b = setup();
    const slots = listValidCourseSlots(b, 'PHY10');
    const from = slots[20].date;
    slots.forEach((s, i) => (b.cellPlans[s.key] = { text: `L${i}`, ink: 'pencil' }));
    // Take Y10 PHY out of one weekly slot: it has fewer lessons per cycle from here on
    const e = edit(b, from);
    const [letter, pid] = Object.entries(e.cycleGrid).flatMap(([l, row]) => Object.entries(row).filter(([, c]) => c === 'PHY10').map(([p]) => [l, p]))[0];
    delete e.cycleGrid[letter][pid];
    const plan = planScheduleChange(b, e);
    const after = listValidCourseSlots(plan.next, 'PHY10');
    // before the date: untouched
    for (let i = 0; i < 20; i++) expect(plan.next.cellPlans[slots[i].key]?.text).toBe(`L${i}`);
    // from the date: same order, new slots
    const fromIdx = after.findIndex((s) => s.date >= from);
    const texts = after.slice(fromIdx).map((s) => plan.next.cellPlans[s.key]?.text);
    expect(texts.slice(0, 10)).toEqual(Array.from({ length: 10 }, (_, i) => `L${20 + i}`));
    // what no longer fits goes to Not placed; nothing is lost
    const total = slots.length;
    const placed = after.filter((s) => plan.next.cellPlans[s.key]?.text?.startsWith('L')).length;
    expect(placed + plan.unplaced.length).toBe(total);
    expect(plan.unplaced.length).toBeGreaterThan(0);
    expect(plan.next.unplaced).toHaveLength(plan.unplaced.length);
    const y10 = plan.courses.find((c) => c.courseId === 'PHY10')!;
    expect(y10.perCycleAfter).toBe(y10.perCycleBefore - 1);
  });

  it('changes nothing for classes whose slots stay the same', () => {
    const b = setup();
    const slots = listValidCourseSlots(b, 'CHEM11');
    slots.forEach((s, i) => (b.cellPlans[s.key] = { text: `C${i}`, ink: 'blue' }));
    const e = edit(b, slots[10].date);
    const plan = planScheduleChange(b, e);
    expect(plan.next.cellPlans).toEqual(b.cellPlans);
    expect(plan.unplaced).toHaveLength(0);
    expect(plan.changedSlots).toBe(0);
  });

  it('sends lessons past a new last day to Not placed', () => {
    const b = setup();
    const slots = listValidCourseSlots(b, 'SCI8');
    const last = slots[slots.length - 1];
    b.cellPlans[last.key] = { text: 'End of year quiz', ink: 'pencil' };
    const newEnd = slots[slots.length - 15].date;
    const plan = planScheduleChange(b, edit(b, slots[slots.length - 30].date, { endDate: newEnd }));
    expect(plan.next.endDate).toBe(newEnd);
    expect(plan.unplaced.map((u) => u.plan.text)).toContain('End of year quiz');
  });

  it('restarts the cycle letters on the date when the cycle changes', () => {
    const b = setup();
    const sched = resolveSchedule(b);
    const mon = sched.weeks.filter((w) => w.isTeachingWeek)[10].mondayIso;
    const grid: Record<string, Record<string, string>> = {};
    for (const l of ['D1', 'D2', 'D3', 'D4', 'D5', 'D6']) grid[l] = { P1: 'PHY12' };
    const plan = planScheduleChange(b, edit(b, mon, { cycleLetters: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'], startLetter: 'D3', cycleGrid: grid }));
    const next = resolveSchedule(plan.next);
    expect(next.daysByIso[mon].cycleLetter).toBe('D3');
    const before = sched.weeks.find((w) => w.isTeachingWeek)!.mondayIso;
    expect(next.daysByIso[before].cycleLetter).toBe(sched.daysByIso[before].cycleLetter);
    expect(courseAt(plan.next, mon, 'P1')).toBe('PHY12');
  });

  it('keeps an earlier change and replaces later ones', () => {
    const b = setup();
    const weeks = resolveSchedule(b).weeks.filter((w) => w.isTeachingWeek);
    const first = planScheduleChange(b, edit(b, weeks[5].mondayIso), new Date('2026-12-01T00:00:00Z')).next;
    const later = planScheduleChange(first, edit(first, weeks[15].mondayIso), new Date('2026-12-02T00:00:00Z')).next;
    expect(later.scheduleChanges!.map((c) => c.from)).toEqual([weeks[5].mondayIso, weeks[15].mondayIso]);
    const replaced = planScheduleChange(later, edit(later, weeks[10].mondayIso)).next;
    expect(replaced.scheduleChanges!.map((c) => c.from)).toEqual([weeks[5].mondayIso, weeks[10].mondayIso]);
  });
});

describe('Edit schedule: new cycle from the start of the year', () => {
  it('starts the year on the cycle day picked', () => {
    const b = setup();
    const letters = ['1', '2', '3', '4', '5', '6'];
    const grid = Object.fromEntries(letters.map((l) => [l, {}]));
    const e = edit(b, b.firstCycleDate, { cycleLetters: letters, cycleGrid: grid, startLetter: '3' });
    const { next } = planScheduleChange(b, e);
    expect(next.cycleLetters).toEqual(letters);
    const sched = resolveSchedule(next);
    const first = sched.weeks.flatMap((w) => w.days).find((d) => d.cycleLetter)!;
    expect(first.cycleLetter).toBe('3');
  });

  it('still starts on the first day when that is the one picked', () => {
    const b = setup();
    const letters = ['1', '2', '3', '4', '5', '6'];
    const grid = Object.fromEntries(letters.map((l) => [l, {}]));
    const { next } = planScheduleChange(b, edit(b, b.firstCycleDate, { cycleLetters: letters, cycleGrid: grid, startLetter: '1' }));
    expect(next.scheduleChanges).toEqual([]);
    const first = resolveSchedule(next).weeks.flatMap((w) => w.days).find((d) => d.cycleLetter)!;
    expect(first.cycleLetter).toBe('1');
  });
});

describe('v1.24.2 tasks follow a schedule change (review 14)', () => {
  it('a task tied to the n-th lesson from the date stays on the n-th lesson', () => {
    const b = setup();
    const slots = listValidCourseSlots(b, 'PHY10');
    const from = slots[20].date;
    b.tasks = [
      { id: 't1', text: 'Collect labs', cat: 'PHY10', order: 0, due: slots[25].date, dueKey: slots[25].key, createdAt: '2026-12-02T00:00:00Z' },
      { id: 't0', text: 'Earlier', cat: 'PHY10', order: 1, due: slots[5].date, dueKey: slots[5].key, createdAt: '2026-12-02T00:00:00Z' },
    ];
    const e = edit(b, from);
    const [letter, pid] = Object.entries(e.cycleGrid).flatMap(([l, row]) => Object.entries(row).filter(([, c]) => c === 'PHY10').map(([p]) => [l, p]))[0];
    delete e.cycleGrid[letter][pid];
    const { next } = planScheduleChange(b, e);
    const after = listValidCourseSlots(next, 'PHY10').filter((s) => s.date >= from);
    const t1 = next.tasks!.find((t) => t.id === 't1')!;
    expect(t1.dueKey).toBe(after[5].key);
    expect(t1.due).toBe(after[5].date);
    expect(next.tasks!.find((t) => t.id === 't0')!.dueKey).toBe(slots[5].key);
    expect(b.tasks[0].dueKey).toBe(slots[25].key); // the preview never changes the open timetable
  });
});
