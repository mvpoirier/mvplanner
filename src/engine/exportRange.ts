// Print / Export: the quick picks for which weeks to print or save.

import { locateToday, type ResolvedSchedule } from './cycleEngine';

export type RangePick = 'week' | 'month' | 'rest' | 'year';

export const RANGE_PICKS: { id: RangePick; label: string }[] = [
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'rest', label: 'Rest of Year' },
  { id: 'year', label: 'Whole Year' },
];

/** The first and last week (as indexes) of a quick pick. Weekends count as the week ahead. */
export function rangeFor(pick: RangePick, schedule: ResolvedSchedule, todayIso: string): { from: number; to: number } {
  const last = Math.max(0, schedule.weeks.length - 1);
  const { weekIndex, dayIndex } = locateToday(schedule, todayIso);
  switch (pick) {
    case 'week':
      return { from: weekIndex, to: weekIndex };
    case 'month': {
      // Every week with a school day in this month
      const month = schedule.weeks[weekIndex]?.days[dayIndex]?.iso.slice(0, 7);
      const inMonth = schedule.weeks.map((w, i) => (w.days.some((d) => d.iso.slice(0, 7) === month) ? i : -1)).filter((i) => i >= 0);
      return inMonth.length ? { from: inMonth[0], to: inMonth[inMonth.length - 1] } : { from: weekIndex, to: weekIndex };
    }
    case 'rest':
      return { from: weekIndex, to: last };
    case 'year':
      return { from: 0, to: last };
  }
}
