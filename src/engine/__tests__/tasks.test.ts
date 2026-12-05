import { describe, expect, it } from 'vitest';
import type { AcademicYearBinder } from '../../types/planner';
import { createDemoBinder } from '../../presets/demoBinder';
import { resolveSchedule } from '../cycleEngine';
import { agendaFor, dueReminders, reminderText } from '../todayAgenda';
import { DEFAULT_REMINDER_PREFS } from '../../store/reminderPrefs';
import {
  OTHER_CAT,
  addCategory,
  addTask,
  clearDone,
  completeTask,
  deleteCategory,
  doneTasks,
  isLate,
  lessonFor,
  moveTask,
  notesForWeek,
  openTaskCount,
  pinNote,
  restoreTask,
  taskGroups,
  tasksByLesson,
  unpinNote,
  upcomingLessons,
  updateTask,
} from '../tasks';

const fresh = (): AcademicYearBinder => ({ ...createDemoBinder('2026-12-08'), tasks: [], taskCategories: [], pinnedNotes: [] });
const names = (b: AcademicYearBinder, cat: string) => taskGroups(b).find((g) => g.id === cat)!.tasks.map((t) => t.text);

describe('Tasks', () => {
  it('groups by class, then your categories, then Other (always last)', () => {
    let b = fresh();
    b = addCategory(b, 'Admin', '#e2e8f0').binder;
    const ids = taskGroups(b).map((g) => g.id);
    expect(ids.slice(0, 4)).toEqual(['PHY10', 'SCI8', 'CHEM11', 'PHY12']);
    expect(ids).not.toContain('DUTY'); // duties are not classes
    expect(ids[ids.length - 2]).toBe(b.taskCategories![0].id);
    expect(ids[ids.length - 1]).toBe(OTHER_CAT);
  });

  it('puts a task with no class or category in Other, and new tasks at the top', () => {
    let b = addTask(fresh(), { text: 'First' });
    b = addTask(b, { text: 'Second' });
    b = addTask(b, { text: '   ' }); // ignored
    expect(names(b, OTHER_CAT)).toEqual(['Second', 'First']);
    expect(openTaskCount(b)).toBe(2);
  });

  it('drags to reorder and to move into another class', () => {
    let b = fresh();
    for (const t of ['C', 'B', 'A']) b = addTask(b, { text: t, cat: 'PHY10' });
    expect(names(b, 'PHY10')).toEqual(['A', 'B', 'C']);
    const c = b.tasks!.find((t) => t.text === 'C')!;
    b = moveTask(b, c.id, 'PHY10', 0);
    expect(names(b, 'PHY10')).toEqual(['C', 'A', 'B']);
    b = moveTask(b, c.id, 'SCI8', 5);
    expect(names(b, 'PHY10')).toEqual(['A', 'B']);
    expect(names(b, 'SCI8')).toEqual(['C']);
  });

  it('ticking moves a task to Done; ↩ puts it back; Clear archive empties Done', () => {
    let b = addTask(fresh(), { text: 'Mark tests', cat: 'PHY10' });
    const id = b.tasks![0].id;
    b = completeTask(b, id, '2026-12-08T10:00:00Z');
    expect(names(b, 'PHY10')).toEqual([]);
    expect(doneTasks(b).map((t) => t.text)).toEqual(['Mark tests']);
    b = restoreTask(b, id);
    expect(names(b, 'PHY10')).toEqual(['Mark tests']);
    expect(doneTasks(b)).toEqual([]);
    b = clearDone(completeTask(b, id));
    expect(b.tasks).toEqual([]);
  });

  it("deleting a category keeps its tasks (they move to Other)", () => {
    const r = addCategory(fresh(), 'Marking', '#fde7b0');
    let b = addTask(r.binder, { text: 'Y11 lab reports', cat: r.id! });
    b = deleteCategory(b, r.id!);
    expect(names(b, OTHER_CAT)).toEqual(['Y11 lab reports']);
  });

  it('ties a due date to the class lesson: badge and a reminder that names the task', () => {
    let b = fresh();
    const sched = resolveSchedule(b);
    const next = upcomingLessons(b, 'PHY10', '2026-12-08', 2, sched);
    expect(next).toHaveLength(2);
    expect(lessonFor(b, 'PHY10', next[0].date, false, sched)).toBe(next[0].key);
    b = addTask(b, { text: 'Collect homework', cat: 'PHY10', due: next[0].date, dueKey: next[0].key });
    expect(tasksByLesson(b).get(next[0].key)?.map((t) => t.text)).toEqual(['Collect homework']);

    const item = agendaFor(b, sched, next[0].date).find((i) => i.cellKey === next[0].key)!;
    expect(item.tasks).toEqual(['Collect homework']);
    expect(reminderText(item, item.startMin - 10, false)).toContain('Task: Collect homework');
    // Even if class reminders are off or that lesson is skipped, a task still gets its reminder
    const prefs = { ...DEFAULT_REMINDER_PREFS, kinds: { ...DEFAULT_REMINDER_PREFS.kinds, class: false }, skips: [item.cellKey] };
    expect(dueReminders([item], item.startMin - 10, prefs, new Set())).toHaveLength(1);
    expect(dueReminders([{ ...item, tasks: undefined }], item.startMin - 10, prefs, new Set())).toHaveLength(0);
  });

  it('marks a task late after its due date; clearing the date clears the lesson too', () => {
    let b = addTask(fresh(), { text: 'Order kit', cat: 'CHEM11', due: '2026-12-07', dueKey: '2026-12-07__P1' });
    const t = b.tasks![0];
    expect(isLate(t, '2026-12-08')).toBe(true);
    expect(isLate(t, '2026-12-07')).toBe(false);
    b = updateTask(b, t.id, { due: undefined });
    expect(b.tasks![0].due).toBeUndefined();
    expect(b.tasks![0].dueKey).toBeUndefined();
  });

  it('a task moved to another class leaves the old class lesson', () => {
    let b = addTask(fresh(), { text: 'Kit', cat: 'CHEM11', due: '2026-12-08', dueKey: '2026-12-08__P1' });
    b = moveTask(b, b.tasks![0].id, 'PHY10', 0);
    expect(b.tasks![0].dueKey).toBeUndefined();
    expect(b.tasks![0].due).toBe('2026-12-08');
  });
});

describe('Pinned notes', () => {
  it('shows a pinned note on its week and every later week, until unpinned', () => {
    let b = fresh();
    b = { ...b, weeklyNotes: { '2026-12-07': [{ id: 'n1', text: 'Trip forms', ink: 'pencil' }] } };
    b = pinNote(b, '2026-12-07', 'n1');
    expect(notesForWeek(b, '2026-11-30').map((x) => x.note.id)).toEqual([]);
    expect(notesForWeek(b, '2026-12-07').map((x) => x.note.text)).toEqual(['Trip forms']);
    expect(notesForWeek(b, '2027-01-11')[0].pinned?.since).toBe('2026-12-07');
    b = unpinNote(b, '2026-12-14', 'n1');
    expect(notesForWeek(b, '2026-12-14').map((x) => [x.note.text, !!x.pinned])).toEqual([['Trip forms', false]]);
    expect(notesForWeek(b, '2026-12-21')).toEqual([]);
  });

  it('the demo binder has tasks, an Admin category and a pinned note', () => {
    const demo = createDemoBinder('2026-12-08');
    expect(openTaskCount(demo)).toBeGreaterThan(0);
    expect(demo.taskCategories?.[0].name).toBe('Admin');
    expect(notesForWeek(demo, demo.demoWeek!)[0].pinned).toBeTruthy();
  });
});
