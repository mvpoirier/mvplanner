// Edit schedule (toolbar → Edit schedule): change the timetable from a date onward.
//
// Days before `from` keep the schedule they had. From `from`, a new cycle grid (and optionally a
// new cycle, new class details and a new last day) applies. The bell schedule never changes.
// Each class's planned lessons from `from` onward move with the class, in order: the 1st lesson
// it had from that date goes into its 1st new slot, the 2nd into the 2nd, and so on (blank
// lessons keep their place in the order too). Lessons that no longer fit go to `unplaced`,
// shown at the top of Class View, so nothing is thrown away.

import {
  type AcademicYearBinder,
  type CellPlan,
  type CourseDefinition,
  type ScheduleChange,
  type UnplacedLesson,
} from '../types/planner';
import { gridFor, resolveSchedule, sortedChanges } from './cycleEngine';
import { listValidCourseSlots, type CourseSlotRef } from './smartBumpEngine';
import { remapTaskLessons } from './tasks';
import { allEvents } from './events';

export interface ScheduleEdit {
  from: string;
  cycleGrid: Record<string, Record<string, string>>;
  /** The cycle in force from `from`. When it differs from the current one, letters restart on `from`. */
  cycleLetters: string[];
  /** Which letter the first school day on or after `from` gets (only used when the cycle changes). */
  startLetter: string;
  endDate: string;
  courses: Record<string, CourseDefinition>;
}

export interface LessonMove {
  plan: CellPlan;
  wasKey: string;
  /** null = no longer fits (goes to Not placed). */
  nowKey: string | null;
}

export interface CourseChangeSummary {
  courseId: string;
  perCycleBefore: number;
  perCycleAfter: number;
  /** Only lessons with something written in them, whose place changes. */
  moves: LessonMove[];
}

export interface ScheduleChangePlan {
  next: AcademicYearBinder;
  courses: CourseChangeSummary[];
  /** Lessons that go to Not placed (also listed in each course's moves with nowKey null). */
  unplaced: UnplacedLesson[];
  changedSlots: number;
  /** Titles of events that repeat on cycle days the new cycle no longer has (they would stop happening). */
  orphanedEvents: string[];
}

const hasContent = (p: CellPlan | undefined): p is CellPlan => !!p && (p.text.trim() !== '' || !!p.unit);

/** The schedule in force on `iso`: grid, cycle letters (the latest cycle change that started). */
export function scheduleOn(binder: AcademicYearBinder, iso: string): { cycleGrid: Record<string, Record<string, string>>; cycleLetters: string[] } {
  let cycleLetters = binder.cycleLetters;
  for (const c of sortedChanges(binder)) if (c.from <= iso && c.cycleLetters?.length) cycleLetters = c.cycleLetters;
  return { cycleGrid: gridFor(binder, iso), cycleLetters };
}

/** How many times a course appears in one full cycle of a grid. */
export function perCycle(grid: Record<string, Record<string, string>>, letters: string[], courseId: string): number {
  let n = 0;
  for (const l of letters) for (const cid of Object.values(grid[l] ?? {})) if (cid === courseId) n++;
  return n;
}

/** Slots on or after `from` for a course (holidays, blocks and cohort days already skipped). */
function slotsFrom(binder: AcademicYearBinder, courseId: string, from: string, sched: ReturnType<typeof resolveSchedule>): CourseSlotRef[] {
  return listValidCourseSlots(binder, courseId, sched).filter((s) => s.date >= from);
}

/** Builds the new binder and the list of lesson moves, without changing anything. */
export function planScheduleChange(binder: AcademicYearBinder, edit: ScheduleEdit, now = new Date()): ScheduleChangePlan {
  const before = scheduleOn(binder, edit.from);
  const cycleChanged = edit.cycleLetters.join('|') !== before.cycleLetters.join('|');

  // 1. The new binder's timetable
  const next: AcademicYearBinder = structuredClone(binder);
  next.courses = structuredClone(edit.courses);
  next.endDate = edit.endDate < next.startDate ? next.startDate : edit.endDate;
  const kept = (binder.scheduleChanges ?? []).filter((c) => c.from < edit.from);
  if (edit.from <= binder.firstCycleDate && kept.length === 0) {
    // From the very start: just replace the year's own schedule
    next.cycleGrid = structuredClone(edit.cycleGrid);
    if (cycleChanged) next.cycleLetters = [...edit.cycleLetters];
    next.scheduleChanges = [];
    // A new cycle that starts part-way through (for example on Day C) keeps that start day.
    const start = edit.cycleLetters.includes(edit.startLetter) ? edit.startLetter : edit.cycleLetters[0];
    if (cycleChanged && start !== edit.cycleLetters[0]) {
      next.scheduleChanges = [
        {
          id: `sc-${now.getTime()}`,
          from: binder.firstCycleDate,
          cycleGrid: structuredClone(edit.cycleGrid),
          cycleLetters: [...edit.cycleLetters],
          startLetter: start,
          createdAt: now.toISOString(),
        },
      ];
    }
  } else {
    const change: ScheduleChange = {
      id: `sc-${now.getTime()}`,
      from: edit.from,
      cycleGrid: structuredClone(edit.cycleGrid),
      createdAt: now.toISOString(),
    };
    if (cycleChanged) {
      change.cycleLetters = [...edit.cycleLetters];
      change.startLetter = edit.cycleLetters.includes(edit.startLetter) ? edit.startLetter : edit.cycleLetters[0];
    }
    next.scheduleChanges = [...kept, change];
  }

  // 2. Each course's slots before and after (from `from` onward)
  const oldSched = resolveSchedule(binder);
  const newSched = resolveSchedule(next);
  const courseIds = new Set([...Object.keys(binder.courses), ...Object.keys(next.courses)]);
  const oldSlots: Record<string, CourseSlotRef[]> = {};
  const newSlots: Record<string, CourseSlotRef[]> = {};
  for (const id of courseIds) {
    oldSlots[id] = binder.courses[id] ? slotsFrom(binder, id, edit.from, oldSched) : [];
    newSlots[id] = next.courses[id] ? slotsFrom(next, id, edit.from, newSched) : [];
  }

  // 3. Lift every lesson out of its old slot, then put each class's lessons back in order
  const plans = next.cellPlans;
  const lifted: Record<string, (CellPlan | undefined)[]> = {};
  for (const id of courseIds) {
    lifted[id] = oldSlots[id].map((s) => plans[s.key]);
    for (const s of oldSlots[id]) delete plans[s.key];
  }

  const unplaced: UnplacedLesson[] = [];
  const summaries: CourseChangeSummary[] = [];
  const stamp = now.getTime();
  let seq = 0;
  const toUnplaced = (courseId: string, plan: CellPlan, wasKey: string) =>
    unplaced.push({ id: `up-${stamp}-${seq++}`, courseId, plan, wasKey });

  for (const id of courseIds) {
    const moves: LessonMove[] = [];
    lifted[id].forEach((plan, i) => {
      if (!hasContent(plan)) return;
      const wasKey = oldSlots[id][i].key;
      const target = newSlots[id][i];
      if (!target) {
        moves.push({ plan, wasKey, nowKey: null });
        toUnplaced(id, plan, wasKey);
        return;
      }
      const existing = plans[target.key];
      if (hasContent(existing)) toUnplaced(id, existing, target.key); // something written in a slot that wasn't this class's
      plans[target.key] = plan;
      if (target.key !== wasKey) moves.push({ plan, wasKey, nowKey: target.key });
    });
    const course = next.courses[id] ?? binder.courses[id];
    const pcBefore = perCycle(before.cycleGrid, before.cycleLetters, id);
    const pcAfter = next.courses[id] ? perCycle(edit.cycleGrid, edit.cycleLetters, id) : 0;
    if (course && (moves.length || pcBefore !== pcAfter)) {
      summaries.push({ courseId: id, perCycleBefore: pcBefore, perCycleAfter: pcAfter, moves });
    }
  }
  if (unplaced.length) next.unplaced = [...(binder.unplaced ?? []), ...unplaced];

  // Tasks tied to a lesson follow it (the n-th lesson from `from` stays the n-th lesson).
  let withTasks: AcademicYearBinder = next;
  for (const id of courseIds) {
    const pairs = oldSlots[id].map((s, i) => [s.key, newSlots[id][i]?.key ?? null] as [string, string | null]);
    withTasks = remapTaskLessons(withTasks, id, pairs);
  }
  if (withTasks !== next) next.tasks = withTasks.tasks;

  // 4. Count changed grid slots (for "3 slots changed")
  let changedSlots = 0;
  const letters = new Set([...before.cycleLetters, ...edit.cycleLetters]);
  for (const l of letters) {
    const a = before.cycleGrid[l] ?? {};
    const b = edit.cycleGrid[l] ?? {};
    for (const p of new Set([...Object.keys(a), ...Object.keys(b)])) if ((a[p] || '') !== (b[p] || '')) changedSlots++;
  }

  summaries.sort((a, b) => (next.courses[a.courseId]?.code ?? a.courseId).localeCompare(next.courses[b.courseId]?.code ?? b.courseId));
  const orphanedEvents = cycleChanged
    ? allEvents(binder)
        .filter((ev) => ev.repeat === 'cycle' && (ev.cycleDays ?? []).some((d) => !edit.cycleLetters.includes(d)))
        .map((ev) => ev.title)
    : [];
  return { next, courses: summaries, unplaced, changedSlots, orphanedEvents };
}
