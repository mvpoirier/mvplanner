// Copy, paste and move lessons (v1.29.0). Pure functions (tested in lessonClipboard.test.ts).
//
// What is copied: a lesson's words and ink colour. Unit tags, sequence markers, reminders and
// tasks stay where they are. A day or a week pastes class by class: Monday's first Y10 lesson goes
// to the target day's first Y10 lesson, so it still works when the cycle puts classes in
// different periods. Notes in free periods paste to the same period if it is free there too.

import type { AcademicYearBinder, CellPlan, InkTone } from '../types/planner';
import { cellKey } from '../types/planner';
import { resolveSlot, type ResolvedDay, type ResolvedWeek } from './cycleEngine';
import { nextCellPlan } from './clearLessons';
import { isLastYear } from './lastYear';
import { plainText } from './richText';
import { followSequences } from './smartBumpEngine';

export interface ClipItem {
  text: string;
  ink: InkTone;
  /** The class in that slot when it was copied (null = a free period). */
  courseId: string | null;
  periodId: string;
  /** 0 = Monday … 4 = Friday. */
  dayIndex: number;
  /**
   * Position among that class's lessons in the copied day or week (empty lessons count too), so a
   * paste puts it in the same position even when an earlier lesson of the class has no words.
   */
  nth?: number;
  /** Still marked as last year's when it was copied. */
  lastYear?: string;
}

export interface LessonClip {
  kind: 'lesson' | 'day' | 'week';
  items: ClipItem[];
  /** For messages: "Wed 9 Dec · P2", "Wed 9 Dec", "Week of Dec 7–11". */
  label: string;
}

export interface PasteWrite {
  key: string;
  text: string;
  ink: InkTone;
  lastYear?: string;
  /** The lesson already has words: the paste prompt asks what to do. */
  hasText: boolean;
}

export interface PastePlan {
  writes: PasteWrite[];
  /** Copied lessons with nowhere to go (no matching class, a holiday…). */
  skipped: number;
}

export type PasteMode = 'replace' | 'below';

const hasWords = (p: CellPlan | undefined): boolean => !!p && plainText(p.text).trim() !== '';

/** A lesson or free period you can type in on that day (not a break, holiday or blocked slot). */
function writableSlot(binder: AcademicYearBinder, day: ResolvedDay, periodId: string): { courseId: string | null } | null {
  const period = binder.periods.find((p) => p.id === periodId);
  if (!period || period.kind === 'divider') return null;
  if (!day.inBinderRange || day.classification.pause) return null;
  const slot = resolveSlot(binder, day, period);
  if (slot.exceptionKind !== null) return null;
  return { courseId: slot.courseId ?? null };
}

function itemAt(binder: AcademicYearBinder, day: ResolvedDay, dayIndex: number, periodId: string): ClipItem | null {
  const slot = writableSlot(binder, day, periodId);
  const plan = binder.cellPlans[cellKey(day.iso, periodId)];
  if (!slot || !plan || !hasWords(plan)) return null;
  return { text: plan.text, ink: plan.ink, courseId: slot.courseId, periodId, dayIndex, ...(isLastYear(plan) ? { lastYear: plan.lastYear } : {}) };
}

const dayIndexIn = (week: ResolvedWeek, iso: string): number => Math.max(0, week.days.findIndex((d) => d.iso === iso));

/** One lesson. Null when there is nothing written there. */
export function copyLesson(binder: AcademicYearBinder, week: ResolvedWeek, day: ResolvedDay, periodId: string): LessonClip | null {
  const item = itemAt(binder, day, dayIndexIn(week, day.iso), periodId);
  if (!item) return null;
  const label = binder.periods.find((p) => p.id === periodId)?.label ?? periodId;
  return { kind: 'lesson', items: [item], label: `${day.dow} ${day.shortDate} · ${label}` };
}

/** Written lessons of the given days, each tagged with its position among its class's lessons. */
function itemsFor(binder: AcademicYearBinder, week: ResolvedWeek, days: ResolvedDay[]): ClipItem[] {
  const count = new Map<string, number>();
  const items: ClipItem[] = [];
  for (const d of days) {
    const di = dayIndexIn(week, d.iso);
    for (const p of binder.periods) {
      const slot = writableSlot(binder, d, p.id);
      let nth: number | undefined;
      if (slot?.courseId) {
        nth = count.get(slot.courseId) ?? 0;
        count.set(slot.courseId, nth + 1);
      }
      const item = itemAt(binder, d, di, p.id);
      if (item) items.push({ ...item, nth });
    }
  }
  return items;
}

/** Every written lesson of one day. Null when the day is empty. */
export function copyDay(binder: AcademicYearBinder, week: ResolvedWeek, day: ResolvedDay): LessonClip | null {
  const items = itemsFor(binder, week, [day]);
  return items.length ? { kind: 'day', items, label: `${day.dow} ${day.shortDate}` } : null;
}

/** Every written lesson of one week. Null when the week is empty. */
export function copyWeek(binder: AcademicYearBinder, week: ResolvedWeek): LessonClip | null {
  const items = itemsFor(binder, week, week.days);
  return items.length ? { kind: 'week', items, label: `the week of ${week.dateRange}` } : null;
}

/** What goes on the system clipboard, so a copy also pastes into other apps. */
export function clipPlainText(clip: LessonClip): string {
  return clip.items.map((i) => plainText(i.text).trim()).join('\n\n');
}

function write(binder: AcademicYearBinder, key: string, item: ClipItem): PasteWrite {
  return { key, text: item.text, ink: item.ink, ...(item.lastYear ? { lastYear: item.lastYear } : {}), hasText: hasWords(binder.cellPlans[key]) };
}

/** Matches copied lessons to slots on the target days, class by class and in order. */
function planOnto(binder: AcademicYearBinder, items: ClipItem[], days: Array<{ day: ResolvedDay; dayIndex: number }>, sameDayIndex: boolean): PastePlan {
  const writes: PasteWrite[] = [];
  let skipped = 0;
  // Slots of each class on the target days, in order
  const free = new Map<string, string[]>();
  /** Per class: the slot used last, and how many copied lessons still need one. */
  const last = new Map<string, number>();
  const toPlace = new Map<string, number>();
  for (const { courseId } of items) if (courseId) toPlace.set(courseId, (toPlace.get(courseId) ?? 0) + 1);
  for (const { day } of days) {
    for (const p of binder.periods) {
      const slot = writableSlot(binder, day, p.id);
      if (slot?.courseId) free.set(slot.courseId, [...(free.get(slot.courseId) ?? []), cellKey(day.iso, p.id)]);
    }
  }
  for (const item of items) {
    if (item.courseId) {
      const slots = free.get(item.courseId);
      // Same position as when copied (empty lessons counted); older clips have none and go in order.
      // With fewer slots than were copied, a lesson moves earlier just enough for the ones after it
      // to fit, so lessons always stay in order.
      const after = last.get(item.courseId) ?? -1;
      const left = toPlace.get(item.courseId) ?? 1;
      toPlace.set(item.courseId, left - 1);
      const at = Math.max(after + 1, Math.min(item.nth ?? after + 1, (slots?.length ?? 0) - left));
      const key = slots?.[at];
      if (key) {
        last.set(item.courseId, at);
        writes.push(write(binder, key, item));
      }
      else skipped++;
      continue;
    }
    // A note in a free period: same period (and same weekday for a week), if it is free there too
    const target = sameDayIndex ? days.find((d) => d.dayIndex === item.dayIndex) : days[0];
    const slot = target ? writableSlot(binder, target.day, item.periodId) : null;
    if (target && slot && !slot.courseId) writes.push(write(binder, cellKey(target.day.iso, item.periodId), item));
    else skipped++;
  }
  return { writes, skipped };
}

/**
 * Where a paste would go. A single lesson goes to the chosen lesson, whatever its class;
 * a day goes onto the chosen day and a week onto the chosen week, class by class.
 */
export function planPaste(binder: AcademicYearBinder, clip: LessonClip, week: ResolvedWeek, day: ResolvedDay | null, periodId: string | null): PastePlan {
  if (binder.archived || clip.items.length === 0) return { writes: [], skipped: clip.items.length };
  if (clip.kind === 'lesson') {
    if (!day || !periodId || !writableSlot(binder, day, periodId)) return { writes: [], skipped: 1 };
    return { writes: [write(binder, cellKey(day.iso, periodId), clip.items[0])], skipped: 0 };
  }
  if (clip.kind === 'day') {
    if (!day) return { writes: [], skipped: clip.items.length };
    return planOnto(binder, clip.items, [{ day, dayIndex: dayIndexIn(week, day.iso) }], false);
  }
  return planOnto(binder, clip.items, week.days.map((d, dayIndex) => ({ day: d, dayIndex })), true);
}

/** Writes a paste plan. `mode` only matters for lessons that already have words. */
export function applyPaste(binder: AcademicYearBinder, writes: PasteWrite[], mode: PasteMode, nowIso: string = new Date().toISOString()): AcademicYearBinder {
  if (!writes.length) return binder;
  const cellPlans = { ...binder.cellPlans };
  for (const w of writes) {
    const old = cellPlans[w.key];
    if (old && hasWords(old) && mode === 'below') {
      cellPlans[w.key] = { ...old, text: `${old.text.replace(/\s+$/, '')}\n${w.text}`, updatedAt: nowIso };
    } else {
      // New words: a sequence marker, star, circle or strike-through belonged to the old ones; the unit tag stays with the lesson
      const { seqFrom: _s, star: _st, circled: _c, strike: _x, lastYear: _l, twin: _t, ...rest } = old ?? ({ text: '', ink: w.ink } as CellPlan);
      void [_s, _st, _c, _x, _l, _t];
      cellPlans[w.key] = { ...rest, text: w.text, ink: w.ink, ...(w.lastYear ? { lastYear: w.lastYear } : {}), updatedAt: nowIso };
    }
  }
  return { ...binder, cellPlans };
}

/** Can a lesson be dragged from one slot to the other? Only between two lessons of one class. */
export function canMoveLesson(binder: AcademicYearBinder, from: { day: ResolvedDay; periodId: string }, to: { day: ResolvedDay; periodId: string }): boolean {
  if (binder.archived) return false;
  if (from.day.iso === to.day.iso && from.periodId === to.periodId) return false;
  const a = writableSlot(binder, from.day, from.periodId);
  const b = writableSlot(binder, to.day, to.periodId);
  if (!a?.courseId || a.courseId !== b?.courseId) return false;
  const plan = binder.cellPlans[cellKey(from.day.iso, from.periodId)];
  return !!plan && (hasWords(plan) || !!plan.unit);
}

/**
 * Moves a lesson's whole plan (words, ink, unit tag) to another lesson of the same class. If that
 * lesson has a plan too, the two swap places.
 */
export function moveLesson(binder: AcademicYearBinder, courseId: string, fromKey: string, toKey: string, nowIso: string = new Date().toISOString()): AcademicYearBinder {
  const from = binder.cellPlans[fromKey];
  if (!from || fromKey === toKey) return binder;
  const to = binder.cellPlans[toKey];
  const cellPlans = { ...binder.cellPlans };
  cellPlans[toKey] = { ...from, updatedAt: nowIso };
  const back = to ? nextCellPlan({ ...to, updatedAt: nowIso }) : null;
  if (back) cellPlans[fromKey] = back;
  else delete cellPlans[fromKey];
  return { ...binder, cellPlans: followSequences(cellPlans, [[fromKey, toKey], [toKey, fromKey]]) };
}
