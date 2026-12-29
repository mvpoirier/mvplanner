// Adding or removing a day off (or an override) part-way through the year.
//
// The cycle carries on after a day off, so every later school day gets a different letter, and
// other classes land where lessons are already written. This works out where each class's
// lessons would go if they moved with it, so the app can ask before changing anything.

import type { AcademicYearBinder, CalendarException } from '../types/planner';
import { moveLessonsWithClasses, type LessonMove } from './scheduleChanges';

export interface DayChangePlan {
  /** The change, with every lesson left on the date it was written. */
  stay: AcademicYearBinder;
  /** The change, with each class's lessons moved along in order. */
  move: AcademicYearBinder;
  /** Written lessons that would otherwise end up with another class, in date order. */
  moves: Array<LessonMove & { courseId: string }>;
  /** Plans with nowhere to go: no lesson left, or another class now has that time (they go to Not placed). */
  noRoom: number;
}

/** Plans a change to the days off and overrides. No moves means there is nothing to ask. */
export function planDayChange(binder: AcademicYearBinder, exceptions: CalendarException[], now = new Date()): DayChangePlan {
  const stay: AcademicYearBinder = { ...binder, exceptions };
  const same = (a: CalendarException, b: CalendarException) => JSON.stringify(a) === JSON.stringify(b);
  const changed = [
    ...exceptions.filter((e) => !binder.exceptions.some((x) => same(x, e))),
    ...binder.exceptions.filter((e) => !exceptions.some((x) => same(x, e))),
  ];
  const nothing: DayChangePlan = { stay, move: stay, moves: [], noRoom: 0 };
  if (!changed.length) return nothing;
  const from = changed.map((e) => e.start).sort()[0];
  const move = structuredClone(stay);
  const { movesByCourse, unplaced } = moveLessonsWithClasses(binder, move, from, now, true);
  const moves = [...movesByCourse]
    .flatMap(([courseId, list]) => list.map((m) => ({ ...m, courseId })))
    .sort((a, b) => a.wasKey.localeCompare(b.wasKey));
  if (!moves.length && !unplaced.length) return nothing;
  return { stay, move, moves, noRoom: unplaced.length };
}
