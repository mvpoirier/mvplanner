// Clear what was written in lessons over a date range (optionally one class only), plus
// optionally unit/sequence tags and weekly notes. The timetable itself is never touched.

import { parseCellKey, type AcademicYearBinder, type CellPlan } from '../types/planner';
import { resolveSlot, type ResolvedSchedule } from './cycleEngine';
import { mondayOf } from './dateUtils';

export interface ClearOptions {
  from: string; // ISO date, inclusive
  to: string; // ISO date, inclusive
  courseId?: string | null; // only this class
  units: boolean; // also remove unit and sequence tags
  notes: boolean; // also remove weekly notes for weeks in the range
}

export interface ClearPlan {
  keys: string[]; // cell keys that will change
  lessons: number; // lessons with text that will be cleared
  tagsOnly: number; // cells with only a unit/sequence tag that will be cleared
  noteWeeks: string[]; // Mondays whose notes will be removed
  notes: number;
}

export function planClear(binder: AcademicYearBinder, schedule: ResolvedSchedule, o: ClearOptions): ClearPlan {
  const keys: string[] = [];
  let lessons = 0;
  if (o.from > o.to) return { keys, lessons, tagsOnly: 0, noteWeeks: [], notes: 0 }; // backwards range
  for (const [key, plan] of Object.entries(binder.cellPlans)) {
    const { date, periodId } = parseCellKey(key);
    if (date < o.from || date > o.to) continue;
    if (o.courseId) {
      const day = schedule.daysByIso[date];
      const period = binder.periods.find((p) => p.id === periodId);
      if (!day || !period || resolveSlot(binder, day, period).courseId !== o.courseId) continue;
    }
    const hasText = plan.text.trim().length > 0;
    const hasTag = Boolean(plan.unit || plan.seqFrom);
    if (hasText || (o.units && hasTag)) {
      keys.push(key);
      if (hasText) lessons++;
    }
  }
  const noteWeeks: string[] = [];
  let notes = 0;
  if (o.notes && !o.courseId) {
    const firstMonday = mondayOf(o.from);
    for (const [monday, list] of Object.entries(binder.weeklyNotes)) {
      if (monday >= firstMonday && monday <= o.to && list.length) {
        noteWeeks.push(monday);
        notes += list.length;
      }
    }
  }
  return { keys, lessons, tagsOnly: keys.length - lessons, noteWeeks, notes };
}

export function applyClear(binder: AcademicYearBinder, plan: ClearPlan, o: ClearOptions): AcademicYearBinder {
  const cellPlans = { ...binder.cellPlans };
  for (const key of plan.keys) {
    const p = { ...cellPlans[key], text: '' };
    delete p.seqFrom;
    if (o.units) delete p.unit;
    if (!p.unit) delete cellPlans[key];
    else cellPlans[key] = p;
  }
  const weeklyNotes = { ...binder.weeklyNotes };
  for (const m of plan.noteWeeks) delete weeklyNotes[m];
  let units = binder.units;
  if (o.units && units) {
    const used = new Set(Object.values(cellPlans).map((p) => p.unit?.id).filter(Boolean));
    units = Object.fromEntries(Object.entries(units).filter(([id]) => used.has(id)));
  }
  return { ...binder, cellPlans, weeklyNotes, units };
}

/**
 * The cell after an edit, or null when nothing is left to keep.
 * Clearing the text keeps the unit tag (U2 L3); the sequence marker goes with the text it marked.
 */
export function nextCellPlan(updated: CellPlan): CellPlan | null {
  if (updated.text.trim() !== '') return updated;
  const { seqFrom: _drop, ...rest } = updated;
  if (!rest.unit && !rest.circled && !rest.star && !rest.strike && !rest.seq) return null;
  return rest;
}
