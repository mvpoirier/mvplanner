import { describe, expect, it } from 'vitest';
import type { AcademicYearBinder } from '../../types/planner';
import { createDemoBinder } from '../../presets/demoBinder';
import { resolveSchedule } from '../cycleEngine';
import { listValidCourseSlots, smartBumpForward } from '../smartBumpEngine';
import { moveReplacedLesson } from '../events';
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
  lessonTaskKey,
  moveTask,
  filterCounts,
  isTodo,
  mergeOldNotes,
  notesInWeek,
  openNotes,
  openTaskCount,
  remapTaskLessons,
  restoreTask,
  retargetTask,
  taskGroups,
  tasksByLesson,
  visibleItems,
  upcomingLessons,
  updateTask,
} from '../tasks';

const fresh = (): AcademicYearBinder => ({ ...createDemoBinder('2026-12-08'), tasks: [], taskCategories: [], pinnedNotes: [], weeklyNotes: {} });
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
    expect(tasksByLesson(b).get(lessonTaskKey(next[0].key, 'PHY10'))?.map((t) => t.text)).toEqual(['Collect homework']);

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

describe('v1.24.2 tasks follow their lesson (review 14)', () => {
  const slotsOf = (b: AcademicYearBinder, id: string) => listValidCourseSlots(b, id);

  it('shows a task only on its own class’s lesson (badge and reminder)', () => {
    const b0 = fresh();
    const s = slotsOf(b0, 'PHY10')[3];
    // A CHEM11 task pointing at a PHY10 lesson (for example after a schedule change elsewhere)
    const b = addTask(addTask(b0, { text: 'Mine', cat: 'PHY10', due: s.date, dueKey: s.key }), { text: 'Not mine', cat: 'CHEM11', due: s.date, dueKey: s.key });
    expect(tasksByLesson(b).get(lessonTaskKey(s.key, 'PHY10'))?.map((t) => t.text)).toEqual(['Mine']);
    const item = agendaFor(b, resolveSchedule(b), s.date).find((i) => i.cellKey === s.key)!;
    expect(item.tasks).toEqual(['Mine']);
  });

  it('moves every task one step only, keeps other classes, and unlinks a lesson that left', () => {
    let b = fresh();
    b = addTask(b, { text: 'A', cat: 'PHY10', due: '2026-12-08', dueKey: 'k1' });
    b = addTask(b, { text: 'B', cat: 'PHY10', due: '2026-12-09', dueKey: 'k2' });
    b = addTask(b, { text: 'Other', cat: 'SCI8', due: '2026-12-08', dueKey: 'k1' });
    b = remapTaskLessons(b, 'PHY10', [
      ['k1', '2026-12-09__P1'],
      ['k2', null],
    ]);
    const by = (t: string) => b.tasks!.find((x) => x.text === t)!;
    expect(by('A').dueKey).toBe('2026-12-09__P1');
    expect(by('A').due).toBe('2026-12-09');
    expect(by('B').dueKey).toBeUndefined();
    expect(by('B').due).toBe('2026-12-09');
    expect(by('Other').dueKey).toBe('k1');
  });

  it('a bump moves the task with its lesson (next, up to the next blank, all lessons)', () => {
    for (const scope of ['next', 'blank', 'term'] as const) {
      let b = fresh();
      b.cellPlans = {};
      const s = slotsOf(b, 'PHY10');
      for (let i = 2; i < 6; i++) b.cellPlans[s[i].key] = { text: `L${i}`, ink: 'pencil' };
      b = addTask(b, { text: 'T', cat: 'PHY10', due: s[3].date, dueKey: s[3].key });
      const r = smartBumpForward(b, 'PHY10', s[3].date, s[3].periodId, scope);
      const t = remapTaskLessons({ ...b, cellPlans: r.nextCellPlans }, 'PHY10', r.lessonMoves ?? []).tasks![0];
      expect(t.dueKey).toBe(s[4].key);
      expect(t.due).toBe(s[4].date);
    }
  });

  it('“Move plan to next lesson” takes the task along, and bumps tasks further on too', () => {
    let b = fresh();
    b.cellPlans = {};
    const s = slotsOf(b, 'PHY10');
    b.cellPlans[s[3].key] = { text: 'Replaced', ink: 'pencil' };
    b.cellPlans[s[4].key] = { text: 'Next', ink: 'pencil' };
    b = addTask(b, { text: 'T3', cat: 'PHY10', due: s[3].date, dueKey: s[3].key });
    b = addTask(b, { text: 'T4', cat: 'PHY10', due: s[4].date, dueKey: s[4].key });
    const r = moveReplacedLesson(b, 'PHY10', s[3].date, s[3].periodId)!;
    const after = remapTaskLessons({ ...b, cellPlans: r.cellPlans }, 'PHY10', r.lessonMoves);
    const key = (t: string) => after.tasks!.find((x) => x.text === t)!.dueKey;
    expect(key('T3')).toBe(s[4].key);
    expect(key('T4')).toBe(s[5].key);
  });

  it('edits a task’s class and due date', () => {
    let b = addTask(fresh(), { text: 'Kit', cat: 'PHY10' });
    const id = b.tasks![0].id;
    const s = slotsOf(b, 'CHEM11')[5];
    b = retargetTask(b, id, { cat: 'CHEM11', due: s.date });
    expect(b.tasks![0]).toMatchObject({ cat: 'CHEM11', due: s.date, dueKey: s.key });
    b = retargetTask(b, id, { cat: 'CHEM11', due: '2026-12-12' }); // a Saturday: no lesson
    expect(b.tasks![0].due).toBe('2026-12-12');
    expect(b.tasks![0].dueKey).toBeUndefined();
    b = retargetTask(b, id, { cat: 'CHEM11', due: '' });
    expect(b.tasks![0].due).toBeUndefined();
  });

  it('unticking straight away keeps the task where it was', () => {
    let b = fresh();
    for (const t of ['C', 'B', 'A']) b = addTask(b, { text: t, cat: 'PHY10' });
    const id = b.tasks!.find((t) => t.text === 'B')!.id;
    b = restoreTask(completeTask(b, id), id, true);
    expect(names(b, 'PHY10')).toEqual(['A', 'B', 'C']);
  });
});

describe('Notes and to-dos in one list', () => {
  const note = (b: AcademicYearBinder, text: string, at = '2026-12-14T08:00:00.000Z', extra = {}) =>
    addTask(b, { text, note: true, ...extra }, at);

  it('a note has no tick box, stays out of the class groups and the to-do count', () => {
    let b = note(fresh(), 'Trip forms');
    b = addTask(b, { text: 'Mark tests', cat: 'PHY10' });
    expect(openTaskCount(b)).toBe(1);
    expect(openNotes(b).map((n) => n.text)).toEqual(['Trip forms']);
    expect(isTodo(openNotes(b)[0])).toBe(false);
    expect(taskGroups(b).flatMap((g) => g.tasks).map((t) => t.text)).toEqual(['Mark tests']);
  });

  it('the list shows notes first (oldest to newest), then to-dos in class order; the dropdown filters it', () => {
    let b = note(fresh(), 'Second note', '2026-12-14T09:00:00.000Z');
    b = note(b, 'First note', '2026-12-14T08:00:00.000Z');
    b = addTask(b, { text: 'Chem job', cat: 'CHEM11' });
    b = addTask(b, { text: 'Phy job', cat: 'PHY10' });
    const text = (f: string) => visibleItems(b, f, [], '2026-12-14').map((t) => t.text);
    expect(text('all')).toEqual(['First note', 'Second note', 'Phy job', 'Chem job']);
    expect(text('notes')).toEqual(['First note', 'Second note']);
    expect(text('todo')).toEqual(['Phy job', 'Chem job']);
    expect(text('PHY10')).toEqual(['Phy job']);
    expect(filterCounts(b, '2026-12-14')).toMatchObject({ all: 4, notes: 2, todo: 2, PHY10: 1, CHEM11: 1 });
  });

  it('archiving a note hides it, the Archive keeps it, and ↩ puts it back', () => {
    let b = note(fresh(), 'Hide me');
    const id = b.tasks![0].id;
    b = completeTask(b, id);
    expect(openNotes(b)).toEqual([]);
    expect(doneTasks(b).map((t) => t.text)).toEqual(['Hide me']);
    b = restoreTask(b, id);
    expect(openNotes(b).map((t) => t.text)).toEqual(['Hide me']);
    expect(deleteTaskCount(b)).toBe(1);
  });

  it('a note can become a to-do (and back), and can carry a class and a due date', () => {
    let b = note(fresh(), 'Think about it', undefined, { cat: 'PHY10', due: '2026-12-17' });
    const id = b.tasks![0].id;
    expect(b.tasks![0].cat).toBe('PHY10');
    expect(b.tasks![0].due).toBe('2026-12-17');
    b = updateTask(b, id, { note: false });
    expect(isTodo(b.tasks![0])).toBe(true);
    expect(openTaskCount(b)).toBe(1);
    b = updateTask(b, id, { note: true });
    expect(openTaskCount(b)).toBe(0);
  });

  it('moves old weekly and pinned notes in once: this week and pinned stay shown, older weeks are archived', () => {
    let b = fresh();
    b = {
      ...b,
      weeklyNotes: {
        '2026-11-30': [{ id: 'old', text: 'Last week', ink: 'blue' }],
        '2026-12-14': [{ id: 'now', text: 'This week', ink: 'pencil' }],
        '2026-12-21': [{ id: 'later', text: 'Next week', ink: 'red' }],
      },
      pinnedNotes: [{ id: 'pin', text: 'Always', ink: 'red', since: '2026-10-05' }],
    };
    b = { ...b, notesMerged: undefined };
    const m = mergeOldNotes(b, '2026-12-16');
    expect(m.notesMerged).toBe(true);
    expect(openNotes(m).map((n) => n.text)).toEqual(['Always', 'This week', 'Next week']);
    expect(doneTasks(m).map((n) => n.text)).toEqual(['Last week']);
    expect(openNotes(m)[0].ink).toBe('red');
    // The old data is left untouched, and doing it twice never makes copies
    expect(m.weeklyNotes).toEqual(b.weeklyNotes);
    expect(mergeOldNotes(m, '2026-12-16')).toBe(m);
    expect(mergeOldNotes({ ...m, notesMerged: undefined }, '2026-12-16').tasks).toHaveLength(m.tasks!.length);
  });

  it('keeps each note on the week it was written, for print and export', () => {
    let b = note(fresh(), 'A', '2026-12-14T08:00:00.000Z');
    b = note(b, 'B', '2026-12-21T08:00:00.000Z');
    b = completeTask(b, b.tasks![1].id);
    expect(notesInWeek(b, '2026-12-14').map((n) => n.text)).toEqual(['A']);
    expect(notesInWeek(b, '2026-12-21').map((n) => n.text)).toEqual(['B']);
  });

  it('the demo binder has notes, to-dos and an Admin category, and is already converted', () => {
    const demo = createDemoBinder('2026-12-08');
    expect(openTaskCount(demo)).toBeGreaterThan(0);
    expect(openNotes(demo).length).toBeGreaterThan(0);
    expect(demo.taskCategories?.[0].name).toBe('Admin');
    expect(demo.notesMerged).toBe(true);
  });
});

const deleteTaskCount = (b: AcademicYearBinder) => (b.tasks ?? []).length;
