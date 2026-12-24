import { describe, expect, it } from 'vitest';
import type { AcademicYearBinder, TaskItem } from '../../types/planner';
import { createDemoBinder } from '../../presets/demoBinder';
import {
  OTHER_CAT,
  addCategory,
  addTask,
  clearDone,
  completeTask,
  deleteCategory,
  deleteTask,
  moveTask,
  doneTasks,
  filterCounts,
  mergeOldNotes,
  notesInWeek,
  openNotes,
  restoreTask,
  todosToNotes,
  updateTask,
  visibleItems,
} from '../tasks';

const fresh = (): AcademicYearBinder => ({ ...createDemoBinder('2026-12-08'), tasks: [], taskCategories: [], pinnedNotes: [], weeklyNotes: {} });
const note = (b: AcademicYearBinder, text: string, at = '2026-12-14T08:00:00.000Z', extra = {}) => addTask(b, { text, ...extra }, at);

describe('Notes (one list, no to-dos)', () => {
  it('a note with no class goes to "No class"; blank text is ignored; every note is a plain note', () => {
    let b = note(fresh(), 'Trip forms');
    b = addTask(b, { text: '   ' });
    expect(b.tasks).toHaveLength(1);
    expect(b.tasks![0]).toMatchObject({ note: true, cat: OTHER_CAT, ink: 'pencil' });
    expect(b.tasks![0].due).toBeUndefined();
  });

  it('the list shows notes oldest to newest; the dropdown filters by class or category', () => {
    let b = note(fresh(), 'Second', '2026-12-14T09:00:00.000Z');
    b = note(b, 'First', '2026-12-14T08:00:00.000Z');
    b = note(b, 'Chem', '2026-12-14T10:00:00.000Z', { cat: 'CHEM11' });
    b = note(b, 'Phy', '2026-12-14T11:00:00.000Z', { cat: 'PHY10' });
    expect(visibleItems(b, 'all').map((t) => t.text)).toEqual(['First', 'Second', 'Chem', 'Phy']);
    expect(visibleItems(b, 'PHY10').map((t) => t.text)).toEqual(['Phy']);
    expect(visibleItems(b, OTHER_CAT).map((t) => t.text)).toEqual(['First', 'Second']);
    expect(filterCounts(b)).toMatchObject({ all: 4, PHY10: 1, CHEM11: 1, [OTHER_CAT]: 2 });
  });

  it('changes text, class and ink; an unknown class falls back to No class', () => {
    let b = note(fresh(), 'Think');
    const id = b.tasks![0].id;
    b = updateTask(b, id, { text: 'Think more', cat: 'PHY10', ink: 'red' });
    expect(b.tasks![0]).toMatchObject({ text: 'Think more', cat: 'PHY10', ink: 'red' });
    b = updateTask(b, id, { cat: 'nope' });
    expect(b.tasks![0].cat).toBe(OTHER_CAT);
  });

  it('archiving hides a note, the Archive keeps it, ↩ puts it back, Clear empties the Archive', () => {
    let b = note(fresh(), 'Hide me');
    const id = b.tasks![0].id;
    b = completeTask(b, id);
    expect(openNotes(b)).toEqual([]);
    expect(doneTasks(b).map((t) => t.text)).toEqual(['Hide me']);
    b = restoreTask(b, id);
    expect(openNotes(b).map((t) => t.text)).toEqual(['Hide me']);
    b = clearDone(completeTask(b, id));
    expect(b.tasks).toHaveLength(0);
    expect(deleteTask(note(fresh(), 'x'), 'nope').tasks).toHaveLength(1);
  });

  it('moves a note before another and keeps the order; new notes go to the bottom', () => {
    let b = note(note(note(fresh(), 'A', '2026-12-14T08:00:00.000Z'), 'B', '2026-12-14T09:00:00.000Z'), 'C', '2026-12-14T10:00:00.000Z');
    const [a, , c] = openNotes(b).map((t) => t.id);
    b = moveTask(b, c, a);
    expect(openNotes(b).map((t) => t.text)).toEqual(['C', 'A', 'B']);
    b = moveTask(b, c, null);
    expect(openNotes(b).map((t) => t.text)).toEqual(['A', 'B', 'C']);
    b = note(b, 'D', '2026-12-14T07:00:00.000Z');
    expect(openNotes(b).map((t) => t.text)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('deleting a category keeps its notes (they move to No class)', () => {
    let b = addCategory(fresh(), 'Admin', '#e2e8f0').binder;
    const cat = b.taskCategories![0].id;
    b = note(b, 'Form', undefined, { cat });
    expect(b.tasks![0].cat).toBe(cat);
    b = deleteCategory(b, cat);
    expect(b.tasks![0].cat).toBe(OTHER_CAT);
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

  it('the demo binder has plain notes (some with a class) and an Admin category', () => {
    const demo = createDemoBinder('2026-12-08');
    expect(openNotes(demo).length).toBeGreaterThan(0);
    expect(demo.tasks!.every((t) => t.note && !t.due && !t.dueKey)).toBe(true);
    expect(demo.taskCategories?.[0].name).toBe('Admin');
  });
});

describe('To-dos become notes (v1.31.0)', () => {
  const todo = (id: string, extra: Partial<TaskItem> = {}): TaskItem => ({
    id, text: `Job ${id}`, cat: 'PHY10', order: 0, createdAt: '2026-12-01T00:00:00Z', ...extra,
  });

  it('turns an open to-do into a note with the same words and class; a due date goes into the words', () => {
    const b = { ...fresh(), tasks: [todo('a'), todo('b', { due: '2026-12-17', dueKey: '2026-12-17__P1' })] };
    const m = todosToNotes(b);
    expect(m.tasks![0]).toMatchObject({ note: true, ink: 'pencil', text: 'Job a', cat: 'PHY10' });
    expect(m.tasks![1].text).toBe('Job b (due Thu 17 Dec)');
    expect(m.tasks![1].due).toBeUndefined();
    expect(m.tasks![1].dueKey).toBeUndefined();
    expect(openNotes(m)).toHaveLength(2);
  });

  it('a ticked to-do stays in the Archive, and a note with a due date loses it the same way', () => {
    const b = {
      ...fresh(),
      tasks: [todo('done', { doneAt: '2026-12-05T00:00:00Z' }), todo('n', { note: true, due: '2026-12-09' })],
    };
    const m = todosToNotes(b);
    expect(doneTasks(m).map((t) => t.text)).toEqual(['Job done']);
    expect(m.tasks![0].note).toBe(true);
    expect(m.tasks![1].text).toBe('Job n (due Wed 9 Dec)');
  });

  it('keeps the order you gave your to-dos', () => {
    const m = todosToNotes({ ...fresh(), tasks: [todo('second', { order: 2 }), todo('first', { order: 1 })] });
    expect(openNotes(m).map((t) => t.text)).toEqual(['Job first', 'Job second']);
  });

  it('does nothing twice and leaves a list of plain notes alone', () => {
    const m = todosToNotes({ ...fresh(), tasks: [todo('a')] });
    expect(todosToNotes(m)).toBe(m);
    const plain = note(fresh(), 'Hi');
    expect(todosToNotes(plain)).toBe(plain);
  });
});
