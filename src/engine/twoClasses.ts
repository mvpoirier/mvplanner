// "Same course, two classes": which of one class's written lessons another class has too, and
// copying the missing ones into its lessons without words. Pure functions (twoClasses.test.ts).
//
// A copy and its original share a hidden link (CellPlan.twin). It stays with a lesson when it is
// edited, bumped or dragged, so a reworded copy still counts as the same lesson. Lessons without a
// link (typed or pasted in both classes) match by their words.

import { parseCellKey, type AcademicYearBinder, type CellPlan, type CourseDefinition } from '../types/planner';
import type { ResolvedSchedule } from './cycleEngine';
import { sourceLessons } from './lastYear';
import { plainText } from './richText';
import { listValidCourseSlots } from './smartBumpEngine';

const norm = (text: string): string => plainText(text).split('\n').map((l) => l.trim().toLowerCase()).filter(Boolean).join('\n');
const lines = (text: string): string[] => norm(text).split('\n');

export interface ClassRow {
  /** The lesson in the first class. */
  key: string;
  text: string;
  /** Where the second class has it: a lesson, or null for its Not placed list. Missing = not there yet. */
  has?: { key: string | null; text: string; changed: boolean };
  /** Not there yet: the lesson it would go into (null = no room this year). */
  toKey?: string | null;
}

/** Sorts cell keys in timetable order (day, then period). */
const orderOf = (binder: AcademicYearBinder) => {
  const at = new Map(binder.periods.map((p, i) => [p.id, i]));
  return (a: string, b: string): number => {
    const [x, y] = [parseCellKey(a), parseCellKey(b)];
    return x.date.localeCompare(y.date) || (at.get(x.periodId) ?? 0) - (at.get(y.periodId) ?? 0);
  };
};

/**
 * One row for each written lesson of the first class from `since` on. A missing lesson goes into the
 * second class's next lesson without words, after the lessons that come before it in the course.
 * `usable` = the lessons that may be filled (not over yet).
 */
export function compareClasses(
  binder: AcademicYearBinder,
  schedule: ResolvedSchedule,
  fromId: string,
  toId: string,
  usable: (keys: string[]) => string[],
  since = '',
): ClassRow[] {
  const from = sourceLessons(binder, fromId, schedule);
  const pool: Array<{ key: string | null; plan: CellPlan; used: boolean }> = [
    ...sourceLessons(binder, toId, schedule).map((l) => ({ key: l.key, plan: binder.cellPlans[l.key], used: false })),
    ...(binder.unplaced ?? []).filter((u) => u.courseId === toId && norm(u.plan.text)).map((u) => ({ key: null, plan: u.plan, used: false })),
  ];

  // Links first, for every lesson, so matching by words never takes a linked lesson
  const found = new Map<string, (typeof pool)[number]>();
  const match = (same: (a: string, b: (typeof pool)[number]) => boolean, reuse = false) => {
    for (const l of from) {
      if (found.has(l.key)) continue;
      const hit = pool.find((p) => (reuse || !p.used) && same(l.key, p));
      if (!hit) continue;
      hit.used = true;
      found.set(l.key, hit);
    }
  };
  match((k, p) => !!p.plan.twin && p.plan.twin === binder.cellPlans[k].twin);
  match((k, p) => norm(p.plan.text) === norm(binder.cellPlans[k].text));
  // Two lessons bumped into one: all of this lesson's lines are there, among others
  match((k, p) => {
    const mine = lines(binder.cellPlans[k].text);
    const theirs = lines(p.plan.text);
    return theirs.length > mine.length && mine.every((x) => theirs.includes(x));
  }, true);

  const order = orderOf(binder);
  const free = usable(listValidCourseSlots(binder, toId, schedule).map((s) => s.key)).filter((k) => !norm(binder.cellPlans[k]?.text ?? ''));
  let after: string | null = null;
  const rows: ClassRow[] = [];
  for (const l of from) {
    const hit = found.get(l.key);
    if (hit?.key && (!after || order(hit.key, after) > 0)) after = hit.key;
    if (parseCellKey(l.key).date < since) continue;
    if (hit) {
      rows.push({ key: l.key, text: l.text, has: { key: hit.key, text: hit.plan.text, changed: !lines(l.text).every((x) => lines(hit.plan.text).includes(x)) } });
      continue;
    }
    const bound: string | null = after;
    const toKey: string | null = free.find((k) => !bound || order(k, bound) > 0) ?? null;
    if (toKey) after = toKey;
    rows.push({ key: l.key, text: l.text, toKey });
  }
  return rows;
}

/** Copies lessons across. Only into lessons that still have no words; a unit tag there stays. */
export function copyAcross(binder: AcademicYearBinder, rows: ClassRow[], now = new Date()): AcademicYearBinder {
  const cellPlans = { ...binder.cellPlans };
  rows.forEach((r, i) => {
    const source = cellPlans[r.key];
    if (!r.toKey || !source || !norm(source.text) || norm(cellPlans[r.toKey]?.text ?? '')) return;
    const twin = source.twin ?? `tw-${now.getTime()}-${i}`;
    if (!source.twin) cellPlans[r.key] = { ...source, twin };
    cellPlans[r.toKey] = {
      ...cellPlans[r.toKey],
      text: source.text,
      ink: source.ink,
      twin,
      ...(source.lastYear ? { lastYear: source.lastYear } : {}),
      updatedAt: now.toISOString(),
    };
  });
  return { ...binder, cellPlans };
}

/** The class most likely to share its course: already linked lessons, then the most alike name. */
export function likelyPartner(binder: AcademicYearBinder, classes: CourseDefinition[], courseId: string, schedule: ResolvedSchedule): string | undefined {
  const me = classes.find((c) => c.id === courseId);
  if (!me) return undefined;
  const twinsOf = (id: string) => new Set(sourceLessons(binder, id, schedule).map((l) => binder.cellPlans[l.key].twin).filter(Boolean));
  const mine = twinsOf(courseId);
  const words = (c: CourseDefinition) => `${c.code} ${c.name ?? ''}`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const score = (c: CourseDefinition) => {
    const linked = [...twinsOf(c.id)].filter((t) => mine.has(t)).length;
    const alike = words(c).filter((w) => words(me).includes(w)).length;
    return linked * 100 + alike * 2 + (c.yearGroup && c.yearGroup === me.yearGroup ? 1 : 0);
  };
  return classes.filter((c) => c.id !== courseId).map((c) => ({ id: c.id, s: score(c) })).sort((a, b) => b.s - a.s)[0]?.id;
}
