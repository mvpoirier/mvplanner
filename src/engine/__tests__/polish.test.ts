// v1.35.0: print ranges, cloning without student names, and the backup reminder.
import { describe, expect, it } from 'vitest';
import { createDemoBinder, createInitialWorkspace } from '../../presets/demoBinder';
import { backupReminderDue } from '../../services/backupReminder';
import { cloneForNewYear, hasStudentNames, nextYearOf } from '../cloneBinder';
import { resolveSchedule } from '../cycleEngine';
import { rangeFor } from '../exportRange';

describe('Print / Export quick picks', () => {
  const sched = resolveSchedule(createDemoBinder('2026-12-02'));
  const last = sched.weeks.length - 1;
  const mondays = (r: { from: number; to: number }) => [sched.weeks[r.from].mondayIso, sched.weeks[r.to].mondayIso];

  it('finds this week, this month and the rest of the year', () => {
    expect(mondays(rangeFor('week', sched, '2027-02-10'))).toEqual(['2027-02-08', '2027-02-08']);
    expect(mondays(rangeFor('week', sched, '2027-02-13'))).toEqual(['2027-02-15', '2027-02-15']); // Saturday: the week ahead
    expect(mondays(rangeFor('month', sched, '2027-02-10'))).toEqual(['2027-02-01', '2027-02-22']);
    expect(mondays(rangeFor('month', sched, '2027-04-15'))).toEqual(['2027-03-29', '2027-04-26']); // 1 and 30 April included
    expect(rangeFor('rest', sched, '2027-02-10').to).toBe(last);
    expect(rangeFor('year', sched, '2027-02-10')).toEqual({ from: 0, to: last });
  });

  it('stays inside the timetable before and after the year', () => {
    for (const day of ['2025-01-01', '2030-01-01'])
      for (const pick of ['week', 'month', 'rest', 'year'] as const) {
        const { from, to } = rangeFor(pick, sched, day);
        expect(from).toBeGreaterThanOrEqual(0);
        expect(to).toBeLessThanOrEqual(last);
        expect(from).toBeLessThanOrEqual(to);
      }
  });
});

describe('cloning into a new year', () => {
  const src = createDemoBinder('2026-12-02');
  src.seating = { PHY10: {} } as typeof src.seating;

  it('leaves student names, seating and saved groups behind unless asked', () => {
    expect(hasStudentNames(src)).toBe(true);
    const plain = cloneForNewYear(src, nextYearOf(src));
    expect(hasStudentNames(plain)).toBe(false);
    expect(plain.seating).toBeUndefined();
    const kept = cloneForNewYear(src, { ...nextYearOf(src), keepStudents: true });
    expect(kept.classLists).toEqual(src.classLists);
    expect(kept.savedPlans).toEqual(src.savedPlans);
  });

  it('brings nothing dated: lessons, notes, events or holidays', () => {
    const c = cloneForNewYear(src, nextYearOf(src));
    expect([c.cellPlans, c.tasks, c.events, c.exceptions, c.scheduleChanges]).toEqual([{}, [], [], [], []]);
    expect(c.courses).toEqual(src.courses);
    expect(c.startDate.slice(0, 4)).toBe(String(Number(src.startDate.slice(0, 4)) + 1));
  });
});

describe('backup reminder', () => {
  const ws = createInitialWorkspace();
  const own = { ...createDemoBinder('2026-12-02'), id: 'mine' };
  own.cellPlans = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`2026-12-02__P${i}`, { text: 'x', ink: 'pencil' as const }]));
  const mine = { ...ws, binders: { ...ws.binders, mine: own } };
  const today = '2027-01-20';

  it('shows only for your own plans with no sync file and no recent backup', () => {
    expect(backupReminderDue(mine, false, {}, today)).toBe(true);
    expect(backupReminderDue(ws, false, {}, today)).toBe(false); // only the demo
    expect(backupReminderDue(mine, true, {}, today)).toBe(false);
    expect(backupReminderDue(mine, false, { lastBackup: '2027-01-10' }, today)).toBe(false);
    expect(backupReminderDue(mine, false, { lastBackup: '2027-01-06' }, today)).toBe(true);
  });

  it('can be put off or turned off', () => {
    expect(backupReminderDue(mine, false, { quietUntil: '2027-01-21' }, today)).toBe(false);
    expect(backupReminderDue(mine, false, { quietUntil: '2027-01-20' }, today)).toBe(true);
    expect(backupReminderDue(mine, false, { off: true }, today)).toBe(false);
  });
});
