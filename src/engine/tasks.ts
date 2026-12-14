// The Notes panel: notes and to-dos in one list (to-dos grouped by class, your own categories and "Other").
// Pure functions on a binder, so the store, the panel and the Board share one set of rules.

import type { AcademicYearBinder, InkTone, TaskCategory, TaskItem } from '../types/planner';
import type { ResolvedSchedule } from './cycleEngine';
import { listValidCourseSlots } from './smartBumpEngine';
import { addDays, mondayOf } from './dateUtils';

export const OTHER_CAT = 'other';
export const OTHER_COLOR = '#e5e7eb';
/** Colours offered for a new category. */
export const CATEGORY_SWATCHES = ['#fde7b0', '#d1fae5', '#fce7f3', '#e0e7ff', '#e2e8f0', '#fecaca', '#ccfbf1', '#fef9c3'];

export interface TaskGroup {
  id: string;
  name: string;
  color: string;
  kind: 'class' | 'custom' | 'other';
  /** Open tasks, in order. */
  tasks: TaskItem[];
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const tasksOf = (b: AcademicYearBinder): TaskItem[] => b.tasks ?? [];
const catsOf = (b: AcademicYearBinder): TaskCategory[] => b.taskCategories ?? [];

/** Every place a task can go: your classes, then your own categories, then Other (always last). */
export function taskTargets(binder: AcademicYearBinder): Omit<TaskGroup, 'tasks'>[] {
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

const byOrder = (a: TaskItem, b: TaskItem) => a.order - b.order || a.createdAt.localeCompare(b.createdAt);

/** A to-do has a tick box; a note (`note: true`) does not. */
export const isTodo = (t: TaskItem): boolean => !t.note;

/** Open to-dos grouped by class / category, in display order (notes aren't in groups). */
export function taskGroups(binder: AcademicYearBinder): TaskGroup[] {
  const open = tasksOf(binder).filter((t) => !t.doneAt && isTodo(t));
  return taskTargets(binder).map((g) => ({
    ...g,
    tasks: open.filter((t) => groupIdFor(binder, t.cat) === g.id).sort(byOrder),
  }));
}

export const openTaskCount = (binder: AcademicYearBinder): number =>
  tasksOf(binder).filter((t) => !t.doneAt && isTodo(t)).length;

/** Open notes (no tick box), oldest first, so a new note lands at the bottom of the notes. */
export function openNotes(binder: AcademicYearBinder): TaskItem[] {
  return tasksOf(binder)
    .filter((t) => !t.doneAt && t.note)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/** The panel's dropdown: everything, notes only, to-dos only, due this week, or one class/category. */
export type ItemFilter = string;

/**
 * What the list shows: notes first (oldest to newest), then the to-dos grouped by class in the
 * order of your classes. `lingering` = ids just ticked, still shown greyed for a moment.
 */
export function visibleItems(
  binder: AcademicYearBinder,
  filter: ItemFilter,
  lingering: readonly string[],
  today: string,
): TaskItem[] {
  const weekEnd = dueThisWeekEnd(today);
  const all = tasksOf(binder);
  const shown = all.filter((t) => !t.doneAt || lingering.includes(t.id));
  const pick = shown.filter((t) => {
    if (filter === 'notes') return !!t.note;
    if (filter === 'todo') return isTodo(t);
    if (filter === 'week') return !!t.due && t.due <= weekEnd;
    if (filter === 'all') return true;
    return groupIdFor(binder, t.cat) === filter && (isTodo(t) || !!t.cat);
  });
  const notes = pick.filter((t) => t.note).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const rank = new Map(taskTargets(binder).map((g, i) => [g.id, i]));
  const todos = pick
    .filter(isTodo)
    .sort(
      (a, b) =>
        (rank.get(groupIdFor(binder, a.cat)) ?? 99) - (rank.get(groupIdFor(binder, b.cat)) ?? 99) || byOrder(a, b),
    );
  return [...notes, ...todos];
}

/** Counts for the dropdown: [all, notes, to-dos, due this week]. */
export function filterCounts(binder: AcademicYearBinder, today: string): Record<string, number> {
  const weekEnd = dueThisWeekEnd(today);
  const open = tasksOf(binder).filter((t) => !t.doneAt);
  const out: Record<string, number> = {
    all: open.length,
    notes: open.filter((t) => t.note).length,
    todo: open.filter(isTodo).length,
    week: open.filter((t) => t.due && t.due <= weekEnd).length,
  };
  for (const g of taskTargets(binder)) out[g.id] = open.filter((t) => groupIdFor(binder, t.cat) === g.id && (isTodo(t) || !!t.cat)).length;
  return out;
}

/** Archive (ticked to-dos and archived notes), newest first. */
export function doneTasks(binder: AcademicYearBinder): TaskItem[] {
  return tasksOf(binder)
    .filter((t) => t.doneAt)
    .sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
}

/** Open tasks due in this lesson (cell key) of this class. */
export function tasksDueIn(binder: AcademicYearBinder, key: string, courseId: string): TaskItem[] {
  return tasksOf(binder).filter((t) => !t.doneAt && t.dueKey === key && t.cat === courseId);
}

/** The key `tasksByLesson` uses: a lesson (cell key) of one class. */
export const lessonTaskKey = (key: string, courseId: string): string => `${key}|${courseId}`;

/**
 * Open tasks per lesson of a class, for the badges on the timetable. Look one up with
 * `lessonTaskKey(cellKey, courseId)`, so a task only ever shows on its own class's lesson.
 */
export function tasksByLesson(binder: AcademicYearBinder): Map<string, TaskItem[]> {
  const m = new Map<string, TaskItem[]>();
  for (const t of tasksOf(binder)) {
    if (t.doneAt || !t.dueKey) continue;
    const k = lessonTaskKey(t.dueKey, t.cat);
    m.set(k, [...(m.get(k) ?? []), t]);
  }
  return m;
}

/**
 * A class's lessons moved (bump, schedule change, "Move plan to next lesson"): its tasks linked
 * to a moved lesson follow it, and their due date becomes the new lesson's day. `null` = the
 * lesson left the timetable (Not placed): the task keeps its date but loses the lesson link.
 * All moves apply at once, so a chain (A→B, B→C) moves each task one step only.
 */
export function remapTaskLessons(
  binder: AcademicYearBinder,
  courseId: string,
  moves: ReadonlyArray<readonly [string, string | null]>,
): AcademicYearBinder {
  if (!moves.length || !tasksOf(binder).some((t) => t.cat === courseId && t.dueKey)) return binder;
  const map = new Map(moves.filter(([a, b]) => a !== b));
  let changed = false;
  const tasks = tasksOf(binder).map((t) => {
    if (t.cat !== courseId || !t.dueKey || !map.has(t.dueKey)) return t;
    changed = true;
    const to = map.get(t.dueKey)!;
    const next: TaskItem = { ...t };
    if (to) {
      next.dueKey = to;
      next.due = to.split('__')[0];
    } else delete next.dueKey;
    return next;
  });
  return changed ? { ...binder, tasks } : binder;
}

export const isLate = (t: TaskItem, todayIso: string): boolean => !t.doneAt && !!t.due && t.due < todayIso;

/**
 * Adds a to-do at the top of its class or category, or (`note: true`) a plain note, which goes
 * at the bottom of the notes.
 */
export function addTask(
  binder: AcademicYearBinder,
  input: {
    text: string;
    cat?: string;
    due?: string;
    dueKey?: string;
    note?: boolean;
    ink?: InkTone;
    sourceCellKey?: string;
  },
  nowIso: string = new Date().toISOString(),
): AcademicYearBinder {
  const text = input.text.trim();
  if (!text) return binder;
  const cat = input.cat ? groupIdFor(binder, input.cat) : OTHER_CAT;
  const siblings = tasksOf(binder).filter((t) => !t.doneAt && isTodo(t) && groupIdFor(binder, t.cat) === cat);
  const order = input.note ? 0 : siblings.length ? Math.min(...siblings.map((t) => t.order)) - 1 : 0;
  const task: TaskItem = { id: newId(input.note ? 'note' : 'task'), text, cat, order, createdAt: nowIso };
  if (input.note) {
    task.note = true;
    task.ink = input.ink ?? 'pencil';
  }
  if (input.sourceCellKey) task.sourceCellKey = input.sourceCellKey;
  if (input.due) task.due = input.due;
  if (input.dueKey) task.dueKey = input.dueKey;
  return { ...binder, tasks: [...tasksOf(binder), task] };
}

/** Changes a task's text, class/category or due date (`due: undefined` clears it). */
export function updateTask(
  binder: AcademicYearBinder,
  id: string,
  patch: Partial<Pick<TaskItem, 'text' | 'cat' | 'due' | 'dueKey' | 'note' | 'ink'>>,
): AcademicYearBinder {
  return {
    ...binder,
    tasks: tasksOf(binder).map((t) => {
      if (t.id !== id) return t;
      const next: TaskItem = { ...t, ...patch };
      if ('text' in patch) next.text = (patch.text ?? '').trim() || t.text;
      if ('due' in patch && !patch.due) delete next.due;
      if (('dueKey' in patch && !patch.dueKey) || ('due' in patch && !patch.due)) delete next.dueKey;
      return next;
    }),
  };
}

/**
 * Edit panel: a task's class or category and due date. A new class puts the task at the top of
 * that class. A class task due on a day the class meets is tied to that lesson (badge and
 * reminder); an unchanged class and date keep the lesson it already had.
 */
export function retargetTask(
  binder: AcademicYearBinder,
  id: string,
  next: { cat: string; due?: string },
  schedule?: ResolvedSchedule,
): AcademicYearBinder {
  const task = tasksOf(binder).find((t) => t.id === id);
  if (!task) return binder;
  const cat = groupIdFor(binder, next.cat);
  let b = binder;
  if (cat !== groupIdFor(binder, task.cat)) {
    if (task.note) {
      // A note has no order in a class; it just changes class (and leaves the old class's lesson)
      b = updateTask(binder, id, { cat, dueKey: undefined });
    } else b = moveTask(binder, id, cat, 0);
  }
  const cur = tasksOf(b).find((t) => t.id === id)!;
  const due = next.due || undefined;
  if (due === cur.due && (cur.dueKey || !due)) return b;
  const isClass = binder.courses[cat]?.category === 'class';
  const dueKey = due && isClass ? lessonFor(binder, cat, due, false, schedule) : undefined;
  b = updateTask(b, id, due ? { due, dueKey } : { due: undefined });
  return b;
}

/** Ticks a task off: it moves to the Done archive. */
export function completeTask(binder: AcademicYearBinder, id: string, nowIso = new Date().toISOString()): AcademicYearBinder {
  return { ...binder, tasks: tasksOf(binder).map((t) => (t.id === id ? { ...t, doneAt: nowIso } : t)) };
}

/**
 * Puts a task from the Done archive back at the top of its class or category. `keepPlace`
 * (unticked again a moment after ticking it) leaves it where it was in the list.
 */
export function restoreTask(binder: AcademicYearBinder, id: string, keepPlace = false): AcademicYearBinder {
  const task = tasksOf(binder).find((t) => t.id === id);
  if (!task) return binder;
  const cat = groupIdFor(binder, task.cat);
  const siblings = tasksOf(binder).filter((t) => !t.doneAt && isTodo(t) && t.id !== id && groupIdFor(binder, t.cat) === cat);
  const order = keepPlace ? task.order : siblings.length ? Math.min(...siblings.map((t) => t.order)) - 1 : 0;
  return {
    ...binder,
    tasks: tasksOf(binder).map((t) => {
      if (t.id !== id) return t;
      const { doneAt: _d, ...rest } = t;
      void _d;
      return { ...rest, cat, order };
    }),
  };
}

export function deleteTask(binder: AcademicYearBinder, id: string): AcademicYearBinder {
  return { ...binder, tasks: tasksOf(binder).filter((t) => t.id !== id) };
}

/** Empties the Done archive. */
export function clearDone(binder: AcademicYearBinder): AcademicYearBinder {
  return { ...binder, tasks: tasksOf(binder).filter((t) => !t.doneAt) };
}

/**
 * Drag and drop: moves a task to position `index` in class/category `toCat` (other open tasks
 * there shift down). Order is the priority, so the whole target list is renumbered 0…n.
 */
export function moveTask(binder: AcademicYearBinder, id: string, toCat: string, index: number): AcademicYearBinder {
  const task = tasksOf(binder).find((t) => t.id === id);
  if (!task || task.doneAt) return binder;
  const cat = groupIdFor(binder, toCat);
  const list = tasksOf(binder)
    .filter((t) => !t.doneAt && isTodo(t) && t.id !== id && groupIdFor(binder, t.cat) === cat)
    .sort(byOrder);
  const at = Math.max(0, Math.min(index, list.length));
  list.splice(at, 0, task);
  const orders = new Map(list.map((t, i) => [t.id, i]));
  // A task moved to another class keeps its date but no longer belongs to the old class's lesson.
  const changedClass = groupIdFor(binder, task.cat) !== cat;
  return {
    ...binder,
    tasks: tasksOf(binder).map((t) => {
      if (!orders.has(t.id)) return t;
      const next: TaskItem = { ...t, order: orders.get(t.id)! };
      if (t.id === id) {
        next.cat = cat;
        if (changedClass) delete next.dueKey;
      }
      return next;
    }),
  };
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

/** Deletes one of your categories; its tasks move to Other (nothing is lost). */
export function deleteCategory(binder: AcademicYearBinder, id: string): AcademicYearBinder {
  return {
    ...binder,
    taskCategories: catsOf(binder).filter((c) => c.id !== id),
    tasks: tasksOf(binder).map((t) => (t.cat === id ? { ...t, cat: OTHER_CAT } : t)),
  };
}

// ---------- Due dates ----------

/**
 * The class's lesson on `date` (first one that day), or its next lesson from `date` on when
 * `orLater` is set. Used to tie a due date to a lesson.
 */
export function lessonFor(
  binder: AcademicYearBinder,
  courseId: string,
  date: string,
  orLater = false,
  schedule?: ResolvedSchedule,
): string | undefined {
  if (!binder.courses[courseId]) return undefined;
  const slots = listValidCourseSlots(binder, courseId, schedule);
  const hit = orLater ? slots.find((s) => s.date >= date) : slots.find((s) => s.date === date);
  return hit?.key;
}

/** The class's next lessons from today on (today's included), for the "Next lesson" choices. */
export function upcomingLessons(
  binder: AcademicYearBinder,
  courseId: string,
  todayIso: string,
  count: number,
  schedule?: ResolvedSchedule,
): { key: string; date: string }[] {
  if (!binder.courses[courseId]) return [];
  return listValidCourseSlots(binder, courseId, schedule)
    .filter((s) => s.date >= todayIso)
    .slice(0, count)
    .map((s) => ({ key: s.key, date: s.date }));
}

// ---------- Old weekly and pinned notes → the single list ----------

/**
 * One-time move of the old per-week notes and pinned notes into the single Notes list.
 * Pinned notes and the notes of this week (and later weeks) stay shown; the notes of earlier
 * weeks go straight to the Archive (nothing is lost). The old fields are left untouched, and
 * ids are fixed (`mig-…`), so doing it twice never makes copies.
 */
export function mergeOldNotes(binder: AcademicYearBinder, todayIso: string): AcademicYearBinder {
  if (binder.notesMerged) return binder;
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
      createdAt: `${date}T00:00:00.000Z`,
    };
    if (n.sourceCellKey) item.sourceCellKey = n.sourceCellKey;
    if (archived) item.doneAt = `${thisMonday}T00:00:00.000Z`;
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
    .filter((t) => t.note && t.createdAt.slice(0, 10) >= mondayIso && t.createdAt.slice(0, 10) <= end)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/** Last day that counts as "due this week" (Sunday of today's week): overdue tasks count too. */
export const dueThisWeekEnd = (today: string): string => addDays(mondayOf(today), 6);

/** Open tasks due by the end of this week (the same rule as the Tasks "Due this week" filter). */
export function dueThisWeekCount(binder: AcademicYearBinder, today: string): number {
  const end = dueThisWeekEnd(today);
  return (binder.tasks ?? []).filter((t) => !t.doneAt && t.due && t.due <= end).length;
}
