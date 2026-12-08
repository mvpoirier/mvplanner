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
  notesForWeek,
  openTaskCount,
  pinNote,
  remapTaskLessons,
  restoreTask,
  retargetTask,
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
