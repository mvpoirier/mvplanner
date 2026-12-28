import { describe, expect, it } from 'vitest';
import { createNist2026Binder } from '../../presets/nist2026_2027';
import { adjacentLessonKey, locateToday, resolveSchedule, resolveSlot } from '../cycleEngine';
import { toastMs } from '../../store/usePlannerStore';

describe('Open on Today', () => {
  const schedule = resolveSchedule(createNist2026Binder());
  const { weeks } = schedule;
  const weekOf = (iso: string) => weeks[locateToday(schedule, iso).weekIndex];

  it('opens on the week and weekday containing a school day', () => {
    const pos = locateToday(schedule, '2026-11-26'); // Thursday
    expect(weeks[pos.weekIndex].mondayIso).toBe('2026-11-23');
    expect(pos.dayIndex).toBe(3);
  });

  it('opens on the coming week at the weekend', () => {
    expect(weekOf('2026-11-28').mondayIso).toBe('2026-11-30'); // Saturday
    expect(weekOf('2026-11-29').mondayIso).toBe('2026-11-30'); // Sunday
    expect(locateToday(schedule, '2026-11-29').dayIndex).toBe(0);
  });

  it('opens on the first teaching week before the binder starts', () => {
    const pos = locateToday(schedule, '2026-06-01');
    expect(weeks[pos.weekIndex].isTeachingWeek).toBe(true);
    expect(pos.weekIndex).toBe(weeks.findIndex((w) => w.isTeachingWeek));
  });

  it('opens on the final week after the binder ends', () => {
    const pos = locateToday(schedule, '2027-08-15');
    expect(pos.weekIndex).toBe(weeks.length - 1);
    expect(pos.dayIndex).toBe(4);
  });

  it('shows a holiday week if today falls in one', () => {
    const holiday = weeks.find((w) => !w.isTeachingWeek && w.index > 2)!;
    expect(weekOf(holiday.days[2].iso).mondayIso).toBe(holiday.mondayIso);
  });
});

describe('Tab to the next or previous lesson', () => {
  const binder = createNist2026Binder();
  const schedule = resolveSchedule(binder);
  // Every lesson of the year, in the order Tab should visit them
  const all = schedule.weeks.flatMap((w) =>
    w.days.flatMap((day) =>
      binder.periods
        .filter((p) => p.kind === 'period' && day.inBinderRange)
        .filter((p) => {
          const slot = resolveSlot(binder, day, p);
          return slot.course && slot.exceptionKind !== 'full';
        })
        .map((p) => ({ date: day.iso, periodId: p.id, key: `${day.iso}__${p.id}`, week: w.index })),
    ),
  );

  it('visits every lesson in order, across the longest holiday too', () => {
    expect(all.length).toBeGreaterThan(100);
    expect(Math.max(...all.slice(1).map((l, i) => l.week - all[i].week))).toBeGreaterThan(2);
    all.slice(1).forEach((l, i) => {
      const before = all[i];
      expect(adjacentLessonKey(binder, schedule, before.date, before.periodId, 1)).toEqual({ key: l.key, weekIndex: l.week });
      expect(adjacentLessonKey(binder, schedule, l.date, l.periodId, -1)?.key).toBe(before.key);
    });
  });

  it('goes forward from a row without a class, not back to the start of the day', () => {
    const last = all.find((l, i) => all[i + 1] && all[i + 1].date > l.date && !all.some((x) => x.key === `${l.date}__ECA`))!;
    const next = all[all.indexOf(last) + 1];
    expect(adjacentLessonKey(binder, schedule, last.date, 'ECA', 1)?.key).toBe(next.key);
    expect(adjacentLessonKey(binder, schedule, last.date, 'ECA', -1)?.key).toBe(last.key);
  });

  it('stops at the ends of the year', () => {
    expect(adjacentLessonKey(binder, schedule, all[0].date, all[0].periodId, -1)).toBeNull();
    const end = all[all.length - 1];
    expect(adjacentLessonKey(binder, schedule, end.date, end.periodId, 1)).toBeNull();
  });
});

describe('How long a message stays', () => {
  it('gives long messages time to be read', () => {
    expect(toastMs('Saved.')).toBe(3200);
    expect(toastMs('x'.repeat(75))).toBe(6500);
    expect(toastMs('x'.repeat(400))).toBe(12_000);
  });
});
