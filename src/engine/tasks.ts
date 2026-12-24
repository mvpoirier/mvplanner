// The Notes panel: one list of notes, each with an optional class or category of your own.
// Pure functions on a binder, so the store and the panel share one set of rules.

import type { AcademicYearBinder, InkTone, TaskCategory, TaskItem } from '../types/planner';
import { addDays, dowLabel, localDayOf, mondayOf, parseISO } from './dateUtils';

export const OTHER_CAT = 'other';
export const OTHER_COLOR = '#e5e7eb';
/** Colours offered for a new category. */
export const CATEGORY_SWATCHES = ['#fde7b0', '#d1fae5', '#fce7f3', '#e0e7ff', '#e2e8f0', '#fecaca', '#ccfbf1', '#fef9c3'];

export interface TaskTarget {
  id: string;
  name: string;
  color: string;
  kind: 'class' | 'custom' | 'other';
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const tasksOf = (b: AcademicYearBinder): TaskItem[] => b.tasks ?? [];
const catsOf = (b: AcademicYearBinder): TaskCategory[] => b.taskCategories ?? [];

/** Every place a note can go: your classes, then your own categories, then Other (always last). */
export function taskTargets(binder: AcademicYearBinder): TaskTarget[] {
  const classes = Object.values(binder.courses)
    .filter((c) => c.category === 'class')
    .map((c) => ({ id: c.id, name: c.code, color: c.color, kind: 'class' as const }));
  const custom = catsOf(binder).map((c) => ({ id: c.id, name: c.name, color: c.color, kind: 'custom' as const }));
  return [...classes, ...custom, { id: OTHER_CAT, name: 'Other', color: OTHER_COLOR, kind: 'other' as const }];
}

/** The class or category a task belongs to (unknown ones fall back to Other). */
export function groupIdFor(binder: AcademicYearBinder, cat: string): string {
  return taskTargets(binder).some((t) => t.id === cat) ? cat : OTHER_CAT;
}

/** Open notes in your own order (drag to rearrange); notes never moved keep oldest first, so a new note lands at the bottom. */
export function openNotes(binder: AcademicYearBinder): TaskItem[] {
  return tasksOf(binder)
    .filter((t) => !t.doneAt)
    .sort((a, b) => (a.order || 0) - (b.order || 0) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/** Moves a note to just before another (or to the end when beforeId is null) and saves the new order. */
export function moveTask(binder: AcademicYearBinder, id: string, beforeId: string | null): AcademicYearBinder {
  if (id === beforeId) return binder;
  const list = openNotes(binder);
  const moving = list.find((t) => t.id === id);
  if (!moving) return binder;
  const rest = list.filter((t) => t.id !== id);
  const at = beforeId ? rest.findIndex((t) => t.id === beforeId) : -1;
  rest.splice(at < 0 ? rest.length : at, 0, moving);
  const pos = new Map(rest.map((t, i) => [t.id, i + 1]));
  return { ...binder, tasks: tasksOf(binder).map((t) => (pos.has(t.id) ? { ...t, order: pos.get(t.id)! } : t)) };
}

/** The panel's dropdown: everything, or one class/category. */
export type ItemFilter = string;

/** What the list shows: open notes (oldest to newest), all or those of one class / category. */
export function visibleItems(binder: AcademicYearBinder, filter: ItemFilter): TaskItem[] {
  return openNotes(binder).filter((t) => filter === 'all' || groupIdFor(binder, t.cat) === filter);
}

/** Counts for the dropdown: all, and one per class / category. */
export function filterCounts(binder: AcademicYearBinder): Record<string, number> {
  const open = tasksOf(binder).filter((t) => !t.doneAt);
  const out: Record<string, number> = { all: open.length };
  for (const g of taskTargets(binder)) out[g.id] = open.filter((t) => groupIdFor(binder, t.cat) === g.id).length;
  return out;
}

/** The Archive: archived notes, newest first. */
export function doneTasks(binder: AcademicYearBinder): TaskItem[] {
  return tasksOf(binder)
    .filter((t) => t.doneAt)
    .sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
}

/** Adds a note at the bottom of the list. */
export function addTask(
  binder: AcademicYearBinder,
  input: { text: string; cat?: string; ink?: InkTone; sourceCellKey?: string },
  nowIso: string = new Date().toISOString(),
): AcademicYearBinder {
  const text = input.text.trim();
  if (!text) return binder;
  const cat = input.cat ? groupIdFor(binder, input.cat) : OTHER_CAT;
  // Until you drag a note, order stays 0 and oldest-first applies; after that, a new note goes to the bottom.
  const top = Math.max(0, ...tasksOf(binder).map((t) => t.order || 0));
  const order = top > 0 ? top + 1 : 0;
  const task: TaskItem = { id: newId('note'), text, note: true, ink: input.ink ?? 'pencil', cat, order, createdAt: nowIso };
  if (input.sourceCellKey) task.sourceCellKey = input.sourceCellKey;
  return { ...binder, tasks: [...tasksOf(binder), task] };
}

/** Changes a note's text, class/category or ink. */
export function updateTask(
  binder: AcademicYearBinder,
  id: string,
  patch: Partial<Pick<TaskItem, 'text' | 'cat' | 'ink'>>,
): AcademicYearBinder {
  return {
    ...binder,
    tasks: tasksOf(binder).map((t) => {
      if (t.id !== id) return t;
      const next: TaskItem = { ...t, ...patch };
      if ('text' in patch) next.text = (patch.text ?? '').trim() || t.text;
      if (patch.cat) next.cat = groupIdFor(binder, patch.cat);
      return next;
    }),
  };
}

/** Archives a note: it is hidden from the list and kept in the Archive. */
export function completeTask(binder: AcademicYearBinder, id: string, nowIso = new Date().toISOString()): AcademicYearBinder {
  return { ...binder, tasks: tasksOf(binder).map((t) => (t.id === id ? { ...t, doneAt: nowIso } : t)) };
}

/** Puts a note from the Archive back in the list. */
export function restoreTask(binder: AcademicYearBinder, id: string): AcademicYearBinder {
  return {
    ...binder,
    tasks: tasksOf(binder).map((t) => {
      if (t.id !== id) return t;
      const { doneAt: _d, ...rest } = t;
      void _d;
      return { ...rest, cat: groupIdFor(binder, t.cat) };
    }),
  };
}

export function deleteTask(binder: AcademicYearBinder, id: string): AcademicYearBinder {
  return { ...binder, tasks: tasksOf(binder).filter((t) => t.id !== id) };
}

/** Empties the Archive. */
export function clearDone(binder: AcademicYearBinder): AcademicYearBinder {
  return { ...binder, tasks: tasksOf(binder).filter((t) => !t.doneAt) };
}

// ---------- Your own categories ----------

export function addCategory(
  binder: AcademicYearBinder,
  name: string,
  color: string,
): { binder: AcademicYearBinder; id: string | null } {
  const clean = name.trim();
  if (!clean) return { binder, id: null };
  const existing = catsOf(binder).find((c) => c.name.toLowerCase() === clean.toLowerCase());
  if (existing) return { binder, id: existing.id };
  const cat: TaskCategory = { id: newId('cat'), name: clean, color };
  return { binder: { ...binder, taskCategories: [...catsOf(binder), cat] }, id: cat.id };
}

export function updateCategory(
  binder: AcademicYearBinder,
  id: string,
  patch: Partial<Pick<TaskCategory, 'name' | 'color'>>,
): AcademicYearBinder {
  return {
    ...binder,
    taskCategories: catsOf(binder).map((c) =>
      c.id === id ? { ...c, ...patch, name: patch.name?.trim() || c.name } : c,
    ),
  };
}

/** Deletes one of your categories; its notes move to Other (nothing is lost). */
export function deleteCategory(binder: AcademicYearBinder, id: string): AcademicYearBinder {
  return {
    ...binder,
    taskCategories: catsOf(binder).filter((c) => c.id !== id),
    tasks: tasksOf(binder).map((t) => (t.cat === id ? { ...t, cat: OTHER_CAT } : t)),
  };
}

// ---------- Old weekly and pinned notes → the single list ----------

/** A time on `date` that falls on that same day from Hawaii to New Zealand. */
const sameDayEverywhere = (date: string) => `${date}T10:00:00.000Z`;

/**
 * One-time move of the old per-week notes and pinned notes into the single Notes list.
 * Pinned notes and the notes of this week (and later weeks) stay shown; the notes of earlier
 * weeks go straight to the Archive (nothing is lost). The old fields are left untouched, and
 * ids are fixed (`mig-…`), so doing it twice never makes copies.
 */
export function mergeOldNotes(binder: AcademicYearBinder, todayIso: string): AcademicYearBinder {
  if (binder.notesMerged) {
    // Notes moved before v1.34.4 were stamped at midnight UTC: the day before in the Americas
    const early = (at?: string) => !!at?.endsWith('T00:00:00.000Z');
    const wrong = (t: TaskItem) => t.id.startsWith('mig-') && (early(t.createdAt) || early(t.doneAt));
    if (!tasksOf(binder).some(wrong)) return binder;
    const fix = (at: string) => (early(at) ? sameDayEverywhere(at.slice(0, 10)) : at);
    return {
      ...binder,
      tasks: tasksOf(binder).map((t) => (wrong(t) ? { ...t, createdAt: fix(t.createdAt), ...(t.doneAt ? { doneAt: fix(t.doneAt) } : {}) } : t)),
    };
  }
  const thisMonday = mondayOf(todayIso);
  const have = new Set(tasksOf(binder).map((t) => t.id));
  const made: TaskItem[] = [];
  const make = (n: { id: string; text: string; ink: InkTone; sourceCellKey?: string }, date: string, archived: boolean) => {
    const id = `mig-${n.id}`;
    if (have.has(id)) return;
    const item: TaskItem = {
      id,
      text: n.text,
      note: true,
      ink: n.ink,
      cat: OTHER_CAT,
      order: 0,
      createdAt: sameDayEverywhere(date),
    };
    if (n.sourceCellKey) item.sourceCellKey = n.sourceCellKey;
    if (archived) item.doneAt = sameDayEverywhere(thisMonday);
    made.push(item);
  };
  for (const p of binder.pinnedNotes ?? []) make(p, p.since, false);
  for (const monday of Object.keys(binder.weeklyNotes ?? {}).sort()) {
    for (const n of binder.weeklyNotes[monday] ?? []) make(n, monday, monday < thisMonday);
  }
  return { ...binder, tasks: [...tasksOf(binder), ...made], notesMerged: true };
}

/** The notes written in a week (by the day they were made): the record printed and exported for it. */
export function notesInWeek(binder: AcademicYearBinder, mondayIso: string): TaskItem[] {
  const end = addDays(mondayIso, 6);
  return tasksOf(binder)
    .filter((t) => t.note && localDayOf(t.createdAt) >= mondayIso && localDayOf(t.createdAt) <= end)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/** Notes written before the first week of the timetable, or after the last one, oldest first. */
export function notesOutsideYear(binder: AcademicYearBinder, weeks: { mondayIso: string }[]): { before: TaskItem[]; after: TaskItem[] } {
  if (weeks.length === 0) return { before: [], after: [] };
  const lastDay = addDays(weeks[weeks.length - 1].mondayIso, 6);
  const notes = tasksOf(binder)
    .filter((t) => t.note)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  return {
    before: notes.filter((t) => localDayOf(t.createdAt) < weeks[0].mondayIso),
    after: notes.filter((t) => localDayOf(t.createdAt) > lastDay),
  };
}

/**
 * The extra sections an export of weeks `from`–`to` ends with, so no note is left out: notes from
 * before the year when it starts at the first week, and from after it when it reaches the last.
 */
export function extraNoteSections(
  binder: AcademicYearBinder,
  weeks: { mondayIso: string }[],
  from: number,
  to: number,
): { title: string; notes: TaskItem[] }[] {
  const { before, after } = notesOutsideYear(binder, weeks);
  return [
    { title: 'Notes Before the Year', notes: from <= 0 ? before : [] },
    { title: 'Notes After the Year', notes: to >= weeks.length - 1 ? after : [] },
  ].filter((s) => s.notes.length > 0);
}

// ---------- To-dos → notes (v1.31.0) ----------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * One-time: every to-do (an item with a tick box) becomes a plain note with the same words and
 * class. A due date moves into the words ("Mark tests (due Thu 10 Dec)"). Ticked to-dos stay in
 * the Archive. Doing it again changes nothing, so older copies that sync back are fixed too.
 */
export function todosToNotes(binder: AcademicYearBinder): AcademicYearBinder {
  const list = tasksOf(binder);
  if (!list.some((t) => !t.note || t.due || t.dueKey)) return binder;
  const tasks = list.map((t) => {
    if (t.note && !t.due && !t.dueKey) return t;
    const { due, dueKey: _k, ...rest } = t;
    void _k;
    const d = due ? parseISO(due) : null;
    const when = due && d ? ` (due ${dowLabel(due)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]})` : '';
    return { ...rest, note: true as const, ink: t.ink ?? ('pencil' as InkTone), text: `${t.text}${when}`, order: t.order || 0 };
  });
  return { ...binder, tasks };
}
