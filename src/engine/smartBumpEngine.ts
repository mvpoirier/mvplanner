// Smart Lesson Bump Forward engine:
// Shifts lessons for a single course forward to subsequent valid teaching slots of that course,
// automatically skipping holidays, cycle pauses, partial blocks, and cohort overrides.

import { cellKey, type AcademicYearBinder, type CellPlan } from '../types/planner';
import { resolveSchedule, resolveSlot, type ResolvedSchedule } from './cycleEngine';

/**
 * - 'next':  move this lesson's text into the class's next lesson (added above anything already there)
 * - 'blank': shift this and the following lessons along until the first blank lesson
 * - 'term':  shift every lesson from here to the end of the year
 */
export type BumpScope = 'next' | 'blank' | 'term';

export interface CourseSlotRef {
  date: string;
  periodId: string;
  key: string;
  occurrenceTag: string | null;
}

export interface BumpResult {
  nextCellPlans: Record<string, CellPlan>;
  movedCount: number;
  droppedPlan?: CellPlan;
  /** Where the dropped lesson was (the last lesson in the range). */
  droppedKey?: string;
  /** Each lesson that moved, old key → new key (null = fell off the end), so its tasks follow. */
  lessonMoves?: Array<[string, string | null]>;
  affectedKeys: string[];
  targetSlots: CourseSlotRef[];
}

/** Chronological list of all valid (unblocked, non-cohort-overridden) slots for a course. */
export function listValidCourseSlots(
  binder: AcademicYearBinder,
  courseId: string,
  schedule?: ResolvedSchedule,
): CourseSlotRef[] {
  const sched = schedule ?? resolveSchedule(binder);
  const slots: CourseSlotRef[] = [];

  for (const week of sched.weeks) {
    for (const day of week.days) {
      if (!day.isInstructional || !day.cycleLetter) continue;
      for (const period of binder.periods) {
        if (!period.acceptsCourses || period.kind === 'divider') continue;
        const resolved = resolveSlot(binder, day, period);
        if (resolved.courseId === courseId && resolved.exceptionKind === null) {
          slots.push({
            date: day.iso,
            periodId: period.id,
            key: cellKey(day.iso, period.id),
            occurrenceTag: day.occurrenceTag,
          });
        }
      }
    }
  }
  return slots;
}

/** The lines a "1/3" added remember which lesson started them: when that lesson moves, they follow it. */
export function followSequences(plans: Record<string, CellPlan>, moves: Iterable<[string, string | null]>): Record<string, CellPlan> {
  const now = new Map(moves);
  if (!now.size) return plans;
  const out = { ...plans };
  for (const [key, p] of Object.entries(plans)) {
    const to = p.seqFrom ? now.get(p.seqFrom) : null;
    if (to) out[key] = { ...p, seqFrom: to };
  }
  return out;
}

/** Empty = no note and not part of a unit (unit tags travel with Bump like text does). */
function isPlanEmpty(plan: CellPlan | undefined): boolean {
  return !plan || (plan.text.trim() === '' && !plan.unit);
}

/**
 * Shift lessons for `courseId` starting at `(fromDate, fromPeriodId)` forward by 1 valid slot.
 * - `scope === 'blank'`: stops cascading at the first empty/buffer slot after the starting slot.
 * - `scope === 'term'`: ripples all the way through the end of the binder (or current term if provided).
 */
export function smartBumpForward(
  binder: AcademicYearBinder,
  courseId: string,
  fromDate: string,
  fromPeriodId: string,
  scope: BumpScope = 'blank',
  schedule?: ResolvedSchedule,
): BumpResult {
  const allSlots = listValidCourseSlots(binder, courseId, schedule);
  const startKey = cellKey(fromDate, fromPeriodId);
  const startIdx = allSlots.findIndex((s) => s.key === startKey);

  if (startIdx === -1 || startIdx >= allSlots.length - 1) {
    return {
      nextCellPlans: { ...binder.cellPlans },
      movedCount: 0,
      affectedKeys: [],
      targetSlots: [],
    };
  }

  if (scope === 'next') {
    const from = binder.cellPlans[startKey];
    if (isPlanEmpty(from)) {
      return { nextCellPlans: { ...binder.cellPlans }, movedCount: 0, affectedKeys: [], targetSlots: [] };
    }
    const nextKey = allSlots[startIdx + 1].key;
    const there = binder.cellPlans[nextKey];
    const nextCellPlans: Record<string, CellPlan> = { ...binder.cellPlans };
    nextCellPlans[nextKey] = isPlanEmpty(there)
      ? { ...from! }
      : { ...there!, text: `${from!.text.trim()}\n${there!.text.trim()}`, unit: there!.unit ?? from!.unit };
    delete nextCellPlans[startKey];
    return {
      nextCellPlans: followSequences(nextCellPlans, [[startKey, nextKey]]),
      movedCount: 1,
      affectedKeys: [nextKey, startKey],
      targetSlots: allSlots.slice(startIdx, startIdx + 2),
      lessonMoves: [[startKey, nextKey]],
    };
  }

  // Determine end index for ripple
  let endIdx = allSlots.length - 1;
  if (scope === 'blank') {
    for (let i = startIdx + 1; i < allSlots.length; i++) {
      if (isPlanEmpty(binder.cellPlans[allSlots[i].key])) {
        endIdx = i;
        break;
      }
    }
  }

  const nextCellPlans: Record<string, CellPlan> = { ...binder.cellPlans };
  const affectedKeys: string[] = [];
  let movedCount = 0;
  let droppedPlan: CellPlan | undefined;
  let droppedKey: string | undefined;

  // If the last slot in the ripple range already had content, record it as dropped
  const lastSlotPlan = binder.cellPlans[allSlots[endIdx].key];
  if (!isPlanEmpty(lastSlotPlan)) {
    droppedPlan = { ...lastSlotPlan! };
    droppedKey = allSlots[endIdx].key;
  }

  // Every lesson in the range moves one place along; the last one falls off if it had a plan.
  const lessonMoves: Array<[string, string | null]> = [];
  for (let i = startIdx; i < endIdx; i++) lessonMoves.push([allSlots[i].key, allSlots[i + 1].key]);
  if (droppedKey) lessonMoves.push([droppedKey, null]);

  // Shift backwards from endIdx down to startIdx + 1
  for (let i = endIdx; i > startIdx; i--) {
    const prevKey = allSlots[i - 1].key;
    const curKey = allSlots[i].key;
    const prevPlan = binder.cellPlans[prevKey];
    if (!isPlanEmpty(prevPlan)) {
      nextCellPlans[curKey] = { ...prevPlan! };
      movedCount += 1;
      affectedKeys.push(curKey);
    } else {
      delete nextCellPlans[curKey];
    }
  }

  // Clear the starting slot (now free/buffer for the rescheduled or catch-up lesson)
  delete nextCellPlans[startKey];
  affectedKeys.push(startKey);

  return {
    nextCellPlans: followSequences(nextCellPlans, lessonMoves),
    movedCount,
    droppedPlan,
    droppedKey,
    affectedKeys,
    targetSlots: allSlots.slice(startIdx, endIdx + 1),
    lessonMoves,
  };
}
