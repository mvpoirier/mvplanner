// "Bring last year's lessons across": put one class's written lessons from another timetable into
// this one, in order, in the class's empty lessons only. Pure functions (lastYear.test.ts).
//
// Each lesson brought across is marked until you keep, edit or remove it. The mark is a short code
// of its words, so any change to the words, by any route (typing, paste, bump, an older version on
// another device), ends the mark by itself. "Remove all" can then never remove your own words.

import { parseCellKey, type AcademicYearBinder, type CellPlan, type CourseDefinition, type InkTone, type UnplacedLesson } from '../types/planner';
import { resolveSchedule, resolveSlot, type ResolvedSchedule } from './cycleEngine';
import { listValidCourseSlots } from './smartBumpEngine';
import { nextCellPlan } from './clearLessons';
import { plainText } from './richText';
import { parseClock } from '../periods/format';

/** The v1.38 code. Two texts could share one (about 1 small edit in 4,400), so a second one was added. */
const oldCodeOf = (text: string): string => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return `${text.length}-${h.toString(36)}`;
};
const codeOf = (text: string): string => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return `${oldCodeOf(text)}-${h.toString(36)}`;
};

/** Brought across, with its words unchanged, and not kept yet. */
export const isLastYear = (plan: CellPlan | undefined): boolean => !!plan?.lastYear && (plan.lastYear === codeOf(plan.text) || plan.lastYear === oldCodeOf(plan.text));

export interface SourceLesson {
  key: string;
  text: string;
  ink: InkTone;
}

const written = (p: CellPlan | undefined): boolean => !!p && plainText(p.text).trim() !== '';

const classesOf = (b: AcademicYearBinder): CourseDefinition[] =>
  Object.values(b.courses).filter((c) => c.category === 'class').sort((x, y) => x.code.localeCompare(y.code));

/** A class's written lessons in date order (including a plan kept on a cancelled lesson). */
export function sourceLessons(src: AcademicYearBinder, courseId: string, schedule: ResolvedSchedule = resolveSchedule(src)): SourceLesson[] {
  const out: SourceLesson[] = [];
  for (const week of schedule.weeks) {
    for (const day of week.days) {
      if (!day.inBinderRange) continue;
      for (const p of src.periods) {
        if (!p.acceptsCourses || p.kind === 'divider') continue;
        const key = `${day.iso}__${p.id}`;
        const plan = src.cellPlans[key];
        if (!written(plan) || resolveSlot(src, day, p).courseId !== courseId) continue;
        out.push({ key, text: plan.text, ink: plan.ink });
      }
    }
  }
  return out;
}

export interface SourceBinder {
  binder: AcademicYearBinder;
  classes: Array<{ course: CourseDefinition; lessons: SourceLesson[] }>;
}

/** The other timetables with written class lessons, newest school year first. */
export function sourceBinders(all: AcademicYearBinder[], target: AcademicYearBinder, demoId: string): SourceBinder[] {
  return all
    .filter((b) => b.id !== target.id && b.id !== demoId && Object.keys(b.cellPlans).length > 0)
    .map((binder) => {
      const schedule = resolveSchedule(binder);
      return {
        binder,
        classes: classesOf(binder)
          .map((course) => ({ course, lessons: sourceLessons(binder, course.id, schedule) }))
          .filter((c) => c.lessons.length > 0),
      };
    })
    .filter((s) => s.classes.length > 0)
    .sort((a, b) => {
      // Years before this one first, then the latest start
      const later = (s: SourceBinder) => (s.binder.startDate < target.startDate ? 0 : 1);
      return later(a) - later(b) || b.binder.startDate.localeCompare(a.binder.startDate);
    });
}

const same = (a?: string, b?: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** The class of this name: by its code, then its full name, then its id. */
export function matchingClass<T extends CourseDefinition>(classes: T[], wanted: CourseDefinition | undefined): T | undefined {
  if (!wanted) return undefined;
  return classes.find((c) => same(c.code, wanted.code)) ?? classes.find((c) => same(c.name, wanted.name)) ?? classes.find((c) => c.id === wanted.id);
}

/** This class's lessons with nothing in them (no words, no unit tag), in order. */
export function emptyLessons(binder: AcademicYearBinder, schedule: ResolvedSchedule, courseId: string): string[] {
  return listValidCourseSlots(binder, courseId, schedule)
    .map((s) => s.key)
    .filter((k) => !written(binder.cellPlans[k]) && !binder.cellPlans[k]?.unit);
}

/**
 * Where to start in last year's lessons. From the start of the year: the first. Part-way through:
 * the first one on or after the same date in that year.
 */
export function suggestedStart(lessons: SourceLesson[], src: AcademicYearBinder, target: AcademicYearBinder, firstKey: string | undefined, isFirstLesson: boolean): number {
  if (!firstKey || isFirstLesson) return 0;
  const years = Number(target.startDate.slice(0, 4)) - Number(src.startDate.slice(0, 4));
  const date = parseCellKey(firstKey).date;
  const then = `${Number(date.slice(0, 4)) - years}${date.slice(4)}`;
  const at = lessons.findIndex((l) => parseCellKey(l.key).date >= then);
  return at < 0 ? 0 : at;
}

export interface BringMove {
  lesson: SourceLesson;
  /** null = no empty lesson left: it goes to Not placed in Class View. */
  toKey: string | null;
}

export function planBring(lessons: SourceLesson[], from: number, empty: string[], firstKey: string | undefined): BringMove[] {
  const at = firstKey ? empty.indexOf(firstKey) : -1;
  const slots = at < 0 ? [] : empty.slice(at);
  return lessons.slice(from).map((lesson, i) => ({ lesson, toKey: slots[i] ?? null }));
}

export function applyBring(binder: AcademicYearBinder, courseId: string, moves: BringMove[], now = new Date()): AcademicYearBinder {
  const cellPlans = { ...binder.cellPlans };
  const unplaced: UnplacedLesson[] = [];
  moves.forEach(({ lesson, toKey }, i) => {
    const plan: CellPlan = { text: lesson.text, ink: lesson.ink, lastYear: codeOf(lesson.text), updatedAt: now.toISOString() };
    // Never over words that are already there
    if (toKey && !written(cellPlans[toKey])) cellPlans[toKey] = plan;
    else unplaced.push({ id: `up-${now.getTime()}-ly${i}`, courseId, plan, wasKey: lesson.key });
  });
  return { ...binder, cellPlans, ...(unplaced.length ? { unplaced: [...(binder.unplaced ?? []), ...unplaced] } : {}) };
}

/** Lessons still marked as last year's, as cell keys. */
export const lastYearKeys = (binder: AcademicYearBinder): string[] =>
  Object.keys(binder.cellPlans).filter((k) => isLastYear(binder.cellPlans[k]));

/** How many lessons waiting in Not placed are still marked. */
export const lastYearWaiting = (binder: AcademicYearBinder): number => (binder.unplaced ?? []).filter((u) => isLastYear(u.plan)).length;

/** Keeps the lessons (the mark goes); without `keys`, every marked lesson, Not placed ones too. */
export function keepLastYear(binder: AcademicYearBinder, keys?: string[]): AcademicYearBinder {
  const strip = (p: CellPlan): CellPlan => {
    const { lastYear: _mark, ...rest } = p;
    void _mark;
    return rest;
  };
  const cellPlans = { ...binder.cellPlans };
  for (const k of keys ?? lastYearKeys(binder)) if (cellPlans[k]) cellPlans[k] = strip(cellPlans[k]);
  return {
    ...binder,
    cellPlans,
    ...(!keys && binder.unplaced ? { unplaced: binder.unplaced.map((u) => (isLastYear(u.plan) ? { ...u, plan: strip(u.plan) } : u)) } : {}),
  };
}

/** Takes the lessons out again, only where the words are still last year's. */
export function removeLastYear(binder: AcademicYearBinder, keys?: string[]): AcademicYearBinder {
  const cellPlans = { ...binder.cellPlans };
  for (const k of keys ?? lastYearKeys(binder)) {
    if (!isLastYear(cellPlans[k])) continue;
    const { star: _s, circled: _c, strike: _x, ...rest } = cellPlans[k];
    void [_s, _c, _x];
    const left = nextCellPlan({ ...rest, text: '' });
    if (left) cellPlans[k] = left;
    else delete cellPlans[k];
  }
  return {
    ...binder,
    cellPlans,
    ...(!keys && binder.unplaced ? { unplaced: binder.unplaced.filter((u) => !isLastYear(u.plan)) } : {}),
  };
}

/** The lessons that are not over yet, so the window never suggests one from earlier today. */
export function notOver(binder: AcademicYearBinder, keys: string[], today: string, nowMinutes: number): string[] {
  return keys.filter((k) => {
    const { date, periodId } = parseCellKey(k);
    if (date !== today) return date > today;
    const end = parseClock(binder.periods.find((p) => p.id === periodId)?.end);
    return end === null || end > nowMinutes;
  });
}
