import { describe, expect, it } from 'vitest';
import { applyClear, planClear } from '../clearLessons';
import { resolveSchedule, resolveSlot } from '../cycleEngine';
import { createInitialWorkspace } from '../../presets/demoBinder';
import { parseCellKey } from '../../types/planner';
import { formatSummary, prune, summarise, type SavedVersion } from '../../services/savedVersions';

const setup = () => {
  const ws = createInitialWorkspace();
  const binder = ws.binders[ws.activeBinderId];
  return { binder, schedule: resolveSchedule(binder) };
};

describe('Clear lessons', () => {
  it('clears only lessons inside the date range', () => {
    const { binder, schedule } = setup();
    const keys = Object.keys(binder.cellPlans).filter((k) => binder.cellPlans[k].text.trim()).sort();
    expect(keys.length).toBeGreaterThan(2);
    const first = parseCellKey(keys[0]).date;
    const o = { from: first, to: first, units: false, notes: false };
    const plan = planClear(binder, schedule, o);
    expect(plan.lessons).toBeGreaterThan(0);
    const after = applyClear(binder, plan, o);
    for (const k of Object.keys(after.cellPlans)) {
      // break and lunch notes are not lessons, so they stay
      const row = binder.periods.find((p) => p.id === parseCellKey(k).periodId);
      if (parseCellKey(k).date === first && row?.acceptsCourses && row.kind !== 'divider') expect(after.cellPlans[k].text).toBe('');
    }
    const others = keys.filter((k) => parseCellKey(k).date !== first);
    for (const k of others) expect(after.cellPlans[k].text).toBe(binder.cellPlans[k].text);
    // the timetable itself is untouched
    expect(after.cycleGrid).toEqual(binder.cycleGrid);
  });

  it('leaves break notes alone when clearing all classes', () => {
    const { binder, schedule } = setup();
    const brk = binder.periods.find((p) => !p.acceptsCourses)!;
    const day = Object.values(schedule.daysByIso)[0];
    const key = `${day.iso}__${brk.id}`;
    const b = { ...binder, cellPlans: { ...binder.cellPlans, [key]: { text: 'Meet Sam', ink: 'pencil' as const } } };
    const o = { from: binder.startDate, to: binder.endDate, units: false, notes: false };
    const plan = planClear(b, schedule, o);
    expect(plan.keys).not.toContain(key);
    expect(applyClear(b, plan, o).cellPlans[key].text).toBe('Meet Sam');
  });

  it('can limit clearing to one class', () => {
    const { binder, schedule } = setup();
    const key = Object.keys(binder.cellPlans).find((k) => binder.cellPlans[k].text.trim())!;
    const { date, periodId } = parseCellKey(key);
    const course = resolveSlot(binder, schedule.daysByIso[date], binder.periods.find((p) => p.id === periodId)!).courseId;
    const plan = planClear(binder, schedule, { from: binder.startDate, to: binder.endDate, courseId: course, units: false, notes: false });
    for (const k of plan.keys) {
      const c = parseCellKey(k);
      expect(resolveSlot(binder, schedule.daysByIso[c.date], binder.periods.find((p) => p.id === c.periodId)!).courseId).toBe(course);
    }
  });
});

describe('Clear lessons counts', () => {
  it('counts tag-only cells alongside lessons, and nothing for a backwards range', () => {
    const ws = createInitialWorkspace();
    const binder = structuredClone(ws.binders[ws.activeBinderId]);
    const schedule = resolveSchedule(binder);
    const keys = Object.keys(binder.cellPlans).sort();
    const [first] = keys;
    const tagKey = first.replace(/__.*/, '__TAGONLY');
    binder.cellPlans[tagKey] = { text: '', ink: 'pencil', unit: { id: 'u1', lesson: 1 } };
    const range = { from: binder.startDate, to: binder.endDate, units: true, notes: false };
    const plan = planClear(binder, schedule, range);
    expect(plan.tagsOnly).toBe(1);
    expect(plan.lessons).toBe(plan.keys.length - 1);
    const back = planClear(binder, schedule, { ...range, from: binder.endDate, to: binder.startDate, notes: true });
    expect(back.keys.length + back.notes).toBe(0);
  });
});

describe('Saved versions', () => {
  const mk = (i: number, day: string, reason: SavedVersion['reason'] = 'daily'): SavedVersion => ({
    id: String(i), at: `${day}T${String(i % 24).padStart(2, '0')}:00:00Z`, day, reason, summary: { lessons: 0, notes: 0, units: 0 }, data: {} as never,
  });
  it('keeps one daily copy per day', () => {
    const list = [mk(1, '2026-11-01'), mk(2, '2026-11-01'), mk(3, '2026-11-01', 'manual')];
    expect(prune(list)).toHaveLength(2);
  });

  it('keeps 30 days of daily copies even when many other copies are made', () => {
    const day = (i: number) => new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10);
    const dailies = Array.from({ length: 35 }, (_, i) => mk(i, day(i)));
    const others = Array.from({ length: 25 }, (_, i) => mk(i, day(34), 'before-clear'));
    const kept = prune([...dailies, ...others]);
    expect(kept.filter((v) => v.reason === 'daily')).toHaveLength(30);
    expect(kept.filter((v) => v.reason !== 'daily')).toHaveLength(10);
    // the newest 30 days are the ones kept
    expect(kept.some((v) => v.reason === 'daily' && v.day === day(0))).toBe(false);
  });

  it('counts every timetable and says one/many correctly', () => {
    const s = summarise(createInitialWorkspace());
    expect(s.timetables).toBe(1);
    expect(formatSummary({ lessons: 1, notes: 1, units: 1, timetables: 2 })).toBe('2 timetables · 1 lesson planned · 1 note · 1 unit');
    expect(formatSummary({ lessons: 0, notes: 2, units: 0 })).toBe('0 lessons planned · 2 notes · 0 units');
    expect(formatSummary({ lessons: 0, notes: 0, units: 0, tasks: 3, events: 1 })).toBe('0 lessons planned · 0 notes · 0 units · 3 tasks · 1 event');
    expect(summarise(createInitialWorkspace()).tasks).toBeTypeOf('number');
  });
});

describe('Divider rows (v1.30.6)', () => {
  it('Clear lessons leaves a Lunch note alone and Saved versions counts it as a note', () => {
    const { binder, schedule } = setup();
    const lunch = binder.periods.find((p) => p.kind === 'divider' && p.acceptsCourses);
    expect(lunch).toBeTruthy();
    const key = `${schedule.weeks[0].days[0].iso}__${lunch!.id}`;
    const b2 = { ...binder, cellPlans: { ...binder.cellPlans, [key]: { text: 'Duty: hall', ink: 'pencil' as const, updatedAt: '' } } };
    const o = { from: schedule.weeks[0].days[0].iso, to: schedule.weeks[0].days[0].iso, units: false, notes: false };
    expect(applyClear(b2, planClear(b2, schedule, o), o).cellPlans[key].text).toBe('Duty: hall');
    const ws = createInitialWorkspace();
    const before = summarise(ws);
    const ws2 = { ...ws, binders: { ...ws.binders, [b2.id]: b2 } };
    expect(summarise(ws2).notes).toBe(before.notes + 1);
    expect(summarise(ws2).lessons).toBe(before.lessons);
  });
  it('Saved versions does not count notes as tasks', () => {
    const ws = createInitialWorkspace();
    const b = ws.binders[ws.activeBinderId];
    const ws2 = { ...ws, binders: { ...ws.binders, [b.id]: { ...b, tasks: [{ id: 'n1', cat: 'x', text: 'a note', note: true, createdAt: '2026-12-14T00:00:00Z', order: 1 } as never] } } };
    expect(summarise(ws2).tasks).toBe(summarise({ ...ws, binders: { ...ws.binders, [b.id]: { ...b, tasks: [] } } }).tasks);
  });
});
