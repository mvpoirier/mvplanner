import { describe, expect, it } from 'vitest';
import { applyClear, planClear } from '../clearLessons';
import { resolveSchedule, resolveSlot } from '../cycleEngine';
import { createInitialWorkspace } from '../../presets/demoBinder';
import { parseCellKey } from '../../types/planner';
import { prune, type SavedVersion } from '../../services/savedVersions';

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
      if (parseCellKey(k).date === first) expect(after.cellPlans[k].text).toBe('');
    }
    const others = keys.filter((k) => parseCellKey(k).date !== first);
    for (const k of others) expect(after.cellPlans[k].text).toBe(binder.cellPlans[k].text);
    // the timetable itself is untouched
    expect(after.cycleGrid).toEqual(binder.cycleGrid);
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

describe('Saved versions', () => {
  it('keeps one daily copy per day and at most 30', () => {
    const mk = (i: number, day: string, reason: SavedVersion['reason'] = 'daily'): SavedVersion => ({
      id: String(i), at: `${day}T0${i % 10}:00:00Z`, day, reason, summary: { lessons: 0, notes: 0, units: 0 }, data: {} as never,
    });
    const list = [mk(1, '2026-11-01'), mk(2, '2026-11-01'), mk(3, '2026-11-01', 'manual')];
    expect(prune(list)).toHaveLength(2);
    const many = Array.from({ length: 40 }, (_, i) => mk(i, `2026-10-${String((i % 28) + 1).padStart(2, '0')}`, 'manual'));
    expect(prune(many)).toHaveLength(30);
  });
});
