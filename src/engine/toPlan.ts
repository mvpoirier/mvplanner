// "To plan": the class lessons of the next school days that have no words yet.
// Free periods, duties, holidays and cancelled lessons are left out.

import { cellKey, type AcademicYearBinder, type CourseDefinition } from '../types/planner';
import { resolveSlot, type ResolvedSchedule } from './cycleEngine';
import { plainText } from './richText';
import { parseClock } from '../periods/format';

export interface LessonToPlan {
  key: string;
  date: string;
  dow: string;
  shortDate: string;
  weekIndex: number;
  periodId: string;
  periodLabel: string;
  start?: string;
  course: CourseDefinition;
}

export interface ToPlanList {
  lessons: LessonToPlan[];
  /** Last school day looked at (null = no school days left). */
  until: string | null;
}

/**
 * `schoolDays` counts only days with lessons, so a holiday doesn't use up the list: in the last
 * days before a break it already shows the first lessons after it.
 */
export function lessonsToPlan(
  binder: AcademicYearBinder,
  schedule: ResolvedSchedule,
  today: string,
  nowMinutes: number,
  schoolDays = 10,
): ToPlanList {
  const lessons: LessonToPlan[] = [];
  let until: string | null = null;
  let left = schoolDays;
  for (const week of schedule.weeks) {
    for (const day of week.days) {
      if (left === 0) return { lessons, until };
      if (day.iso < today || !day.inBinderRange || !day.isInstructional || !day.cycleLetter || day.classification.pause) continue;
      const over = (end: number | null) => day.iso === today && end !== null && end <= nowMinutes;
      // Once today's lessons are over it doesn't use up a day
      if (day.iso !== today || binder.periods.some((p) => p.kind !== 'divider' && !over(parseClock(p.end)) && resolveSlot(binder, day, p).course?.category === 'class')) left--;
      until = day.iso;
      for (const p of binder.periods) {
        if (p.kind === 'divider') continue;
        if (over(parseClock(p.end))) continue;
        const slot = resolveSlot(binder, day, p);
        if (!slot.course || slot.course.category !== 'class' || slot.exceptionKind) continue;
        const key = cellKey(day.iso, p.id);
        if (plainText(binder.cellPlans[key]?.text ?? '').trim()) continue;
        lessons.push({
          key,
          date: day.iso,
          dow: day.dow,
          shortDate: day.shortDate,
          weekIndex: week.index,
          periodId: p.id,
          periodLabel: p.label,
          start: p.start,
          course: slot.course,
        });
      }
    }
  }
  return { lessons, until };
}
