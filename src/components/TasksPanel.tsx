// Notes panel → Tasks: to-dos for each class, your own categories and Other. Not tied to a week:
// a task stays until ticked off, then waits in the Done archive (↩ puts it back).
// Order is the priority: drag ⋮⋮ to move a task up, down or into another class.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Archive, ChevronDown, ChevronUp, GripVertical, Maximize2, Plus, Trash2, Undo2 } from 'lucide-react';
import type { AcademicYearBinder, TaskItem } from '../types/planner';
import { usePlannerStore } from '../store/usePlannerStore';
import { modKey } from '../platform/keys';
import { addDays, dowLabel, mondayOf, parseISO, todayISO } from '../engine/dateUtils';
import {
  CATEGORY_SWATCHES,
  OTHER_CAT,
  addCategory,
  addTask,
  clearDone,
  completeTask,
  deleteCategory,
  deleteTask,
  doneTasks,
  groupIdFor,
  isLate,
  lessonFor,
  moveTask,
  restoreTask,
  retargetTask,
  taskGroups,
  taskTargets,
  upcomingLessons,
  updateCategory,
  updateTask,
  type TaskGroup,
  dueThisWeekEnd,
} from '../engine/tasks';
import { TasksBoard } from './TasksBoard';
import { useTouchEdit } from './phone/touchEdit';

/** 'all', 'week' (due this week) or a class / category id. */
export type TaskFilter = string;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Thu 10 Dec" */
export const dueLabel = (iso: string) => {
  const d = parseISO(iso);
  return `${dowLabel(iso)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

/** Ticked tasks stay greyed out in place this long (tick again to undo) before moving to Done. */
const LINGER_MS = 4000;

/** Darker text for a light class colour (group headers). */
function inkFor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#334155';
  const n = parseInt(m[1], 16);
  const mix = (c: number) => Math.round(c * 0.45);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

export function useTaskActions() {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const showToast = usePlannerStore((s) => s.showToast);
  const [lingering, setLingering] = useState<string[]>([]);
  const timers = useRef(new Map<string, number>());
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const tick = (t: TaskItem) => {
    if (t.doneAt) {
      // Ticked again while still greyed out: undo
      edit((b) => restoreTask(b, t.id, true));
      setLingering((l) => l.filter((x) => x !== t.id));
      window.clearTimeout(timers.current.get(t.id));
      return;
    }
    edit((b) => completeTask(b, t.id));
    setLingering((l) => [...l, t.id]);
    showToast(`“${t.text.slice(0, 40)}” done. Tick it again or ${modKey()}Z to undo; it’s in Done.`);
    timers.current.set(
      t.id,
      window.setTimeout(() => setLingering((l) => l.filter((x) => x !== t.id)), LINGER_MS),
    );
  };
  return { edit, tick, lingering };
}

/** Groups to show, with tasks just ticked still in place (greyed) for a moment. */
export function visibleGroups(
  binder: AcademicYearBinder,
  filter: TaskFilter,
  lingering: string[],
  today: string,
): TaskGroup[] {
  const weekEnd = dueThisWeekEnd(today);
  const all = binder.tasks ?? [];
  return taskGroups(binder)
    .map((g) => {
      const greyed = all.filter((t) => t.doneAt && lingering.includes(t.id) && groupIdFor(binder, t.cat) === g.id);
      let tasks = [...g.tasks, ...greyed];
      if (filter === 'week') tasks = tasks.filter((t) => t.due && t.due <= weekEnd);
      return { ...g, tasks };
    })
    .filter((g) => (filter === 'all' || filter === 'week' ? g.tasks.length > 0 : g.id === filter));
}

// ---------- One task ----------

export const TaskRow: React.FC<{
  task: TaskItem;
  binder: AcademicYearBinder;
  readOnly: boolean;
  onTick: (t: TaskItem) => void;
  onDragStart: (id: string) => void;
  onDropBefore: (id: string) => void;
  card?: boolean;
}> = ({ task, binder, readOnly, onTick, onDragStart, onDropBefore, card }) => {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const [editing, setEditing] = useState(false);
  const [over, setOver] = useState(false);
  const touchEdit = useTouchEdit();
  const late = isLate(task, todayISO());
  const period = task.dueKey ? binder.periods.find((p) => p.id === task.dueKey!.split('__')[1])?.label : undefined;

  return (
    <div
      className={`task-row${task.doneAt ? ' done' : ''}${over ? ' drop-over' : ''}${card ? ' task-card' : ''}`}
      draggable={!readOnly && !task.doneAt && !editing}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart(task.id);
      }}
      onDragOver={(e) => {
        if (readOnly) return;
        e.preventDefault();
        e.stopPropagation();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        onDropBefore(task.id);
      }}
    >
      {!readOnly && !task.doneAt && (
        <span className="task-grip" title="Drag to reorder or move to another class" aria-hidden>
          <GripVertical className="w-3 h-3" />
        </span>
      )}
      <input
        type="checkbox"
        className="task-check"
        checked={!!task.doneAt}
        disabled={readOnly}
        onChange={() => onTick(task)}
        aria-label={task.doneAt ? `Undo: ${task.text}` : `Done: ${task.text}`}
      />
      <span className="task-body">
        {editing ? (
          <TaskEditor task={task} binder={binder} onClose={() => setEditing(false)} />
        ) : (
          <span
            className="task-text"
            onDoubleClick={() => {
              if (readOnly || task.doneAt) return;
              setEditing(true);
            }}
            onClick={() => {
              // Phones: one tap edits
              if (!touchEdit || readOnly || task.doneAt) return;
              setEditing(true);
            }}
            title={readOnly ? undefined : touchEdit ? 'Tap to edit' : 'Double-click to edit'}
            tabIndex={readOnly || task.doneAt ? undefined : 0}
            role={readOnly || task.doneAt ? undefined : 'button'}
            aria-label={readOnly || task.doneAt ? undefined : `Edit task: ${task.text}`}
            onKeyDown={(e) => {
              // Keyboard: Enter edits, like a double-click
              if (e.key !== 'Enter' || readOnly || task.doneAt) return;
              e.preventDefault();
              setEditing(true);
            }}
          >
            {task.text}
          </span>
        )}
        {task.due && (
          <span className={`task-due${late ? ' late' : ''}`}>
            Due {dueLabel(task.due)}
            {period ? ` · ${period}` : ''}
            {late ? ' · late' : ''}
          </span>
        )}
      </span>
      {!readOnly && !task.doneAt && (
        <button
          type="button"
          className="task-trash"
          onClick={() => edit((b) => deleteTask(b, task.id))}
          title="Delete task"
          aria-label={`Delete task: ${task.text}`}
        >
          <Trash2 className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};

/**
 * Editing one task: its words, class or category, and due date. Enter or clicking away saves,
 * Esc cancels.
 */
const TaskEditor: React.FC<{ task: TaskItem; binder: AcademicYearBinder; onClose: () => void }> = ({ task, binder, onClose }) => {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const [text, setText] = useState(task.text);
  const [cat, setCat] = useState(groupIdFor(binder, task.cat));
  const [due, setDue] = useState(task.due ?? '');
  const done = useRef(false);
  const targets = taskTargets(binder);
  const save = () => {
    if (done.current) return;
    done.current = true;
    edit((b) => {
      let next = text.trim() && text.trim() !== task.text ? updateTask(b, task.id, { text }) : b;
      if (cat !== groupIdFor(b, task.cat) || (due || undefined) !== task.due) next = retargetTask(next, task.id, { cat, due });
      return next;
    });
    onClose();
  };
  const cancel = () => {
    done.current = true;
    onClose();
  };
  const isClass = binder.courses[cat]?.category === 'class';
  const noLesson = isClass && !!due && !lessonFor(binder, cat, due);
  return (
    <span
      className="task-editor"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) save();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          cancel();
        }
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') save();
      }}
    >
      <input className="task-edit" value={text} autoFocus onChange={(e) => setText(e.target.value)} aria-label="Task" />
      <span className="task-edit-row">
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Class or category">
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
        {due && (
          <button type="button" className="task-edit-clear" onClick={() => setDue('')} title="No due date" aria-label="Clear due date">
            ×
          </button>
        )}
      </span>
      {noLesson && <span className="task-add-hint">No {binder.courses[cat].code} lesson that day, so no 🔔 badge or reminder.</span>}
    </span>
  );
};

/** A class / category heading in its own colour. */
export const GroupHeader: React.FC<{ group: TaskGroup; count: number }> = ({ group, count }) => (
  <div
    className="task-group-hdr"
    style={{ background: group.color, color: inkFor(group.color), boxShadow: `inset 3px 0 0 ${inkFor(group.color)}` }}
  >
    <span className="truncate">{group.name}</span>
    <span className="task-group-n">{count}</span>
  </div>
);

// ---------- Add a task ----------

type DueChoice = 'none' | 'next' | 'after' | 'today' | 'tomorrow' | 'date';

/** A task asked for from a lesson's right-click menu: the class and the lesson's day. */
let pendingAdd: { cat: string; date: string } | null = null;

/** Opens the Tasks tab with "Add a task" ready for that class, due on that lesson's day. */
export function requestTaskAdd(cat: string, date: string): void {
  pendingAdd = { cat, date };
  usePlannerStore.getState().setNotesTab('tasks');
  window.dispatchEvent(new Event('mvp-task-add'));
}

export const AddTaskForm: React.FC<{
  binder: AcademicYearBinder;
  defaultCat: string;
  onDone: () => void;
  /** Start with this due date chosen (a task added from a lesson). */
  dueDate?: string;
}> = ({ binder, defaultCat, onDone, dueDate }) => {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const targets = taskTargets(binder);
  const [text, setText] = useState('');
  const [cat, setCat] = useState(defaultCat);
  const [dueChoice, setDueChoice] = useState<DueChoice>(dueDate ? 'date' : 'none');
  const [date, setDate] = useState(dueDate ?? '');
  const today = todayISO();
  const isClass = !!binder.courses[cat] && binder.courses[cat].category === 'class';
  const upcoming = useMemo(() => (isClass ? upcomingLessons(binder, cat, today, 2) : []), [binder, cat, isClass, today]);

  const resolveDue = (): { due?: string; dueKey?: string } => {
    if (dueChoice === 'next' && upcoming[0]) return { due: upcoming[0].date, dueKey: upcoming[0].key };
    if (dueChoice === 'after' && upcoming[1]) return { due: upcoming[1].date, dueKey: upcoming[1].key };
    if (dueChoice === 'today') return { due: today };
    if (dueChoice === 'tomorrow') return { due: addDays(today, 1) };
    if (dueChoice === 'date' && date) {
      // A class task due on a day that class meets is tied to that lesson (badge + reminder).
      return { due: date, dueKey: isClass ? lessonFor(binder, cat, date) : undefined };
    }
    return {};
  };

  const save = () => {
    if (!text.trim()) return;
    edit((b) => addTask(b, { text, cat, ...resolveDue() }));
    onDone();
  };

  return (
    <div className="task-add-card" onKeyDown={(e) => e.key === 'Escape' && onDone()}>
      <input
        className="task-add-input"
        value={text}
        autoFocus
        placeholder="What needs doing?"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && save()}
        aria-label="Task"
      />
      <label className="task-add-lbl">
        Class or category
        <select
          value={cat}
          onChange={(e) => {
            setCat(e.target.value);
            setDueChoice('none');
          }}
        >
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className="task-add-lbl">
        Due (optional)
        <select value={dueChoice} onChange={(e) => setDueChoice(e.target.value as DueChoice)}>
          <option value="none">No due date</option>
          {isClass && upcoming[0] && (
            <option value="next">Next lesson ({dueLabel(upcoming[0].date).replace(/ \w+$/, '')})</option>
          )}
          {isClass && upcoming[1] && (
            <option value="after">Lesson after ({dueLabel(upcoming[1].date).replace(/ \w+$/, '')})</option>
          )}
          {!isClass && <option value="today">Today</option>}
          {!isClass && <option value="tomorrow">Tomorrow</option>}
          <option value="date">Pick a date…</option>
        </select>
      </label>
      {dueChoice === 'date' && (
        <input type="date" className="task-add-date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Due date" />
      )}
      {isClass && dueChoice !== 'none' && (dueChoice !== 'date' || date) && (
        <span className="task-add-hint">
          {resolveDue().dueKey
            ? '🔔 Shows on that lesson and adds to its reminder.'
            : `No ${binder.courses[cat].code} lesson that day, so no 🔔 badge or reminder.`}
        </span>
      )}
      <div className="task-add-btns">
        <button type="button" className="sticky-btn" onClick={onDone}>
          Cancel
        </button>
        <button type="button" className="sticky-btn sticky-btn-primary" onClick={save} disabled={!text.trim()}>
          Add
        </button>
      </div>
    </div>
  );
};

// ---------- Your own categories ----------

export const CategoryEditor: React.FC<{ binder: AcademicYearBinder; onClose: () => void; startNew?: boolean }> = ({
  binder,
  onClose,
  startNew,
}) => {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const cats = binder.taskCategories ?? [];
  const [name, setName] = useState('');
  const [color, setColor] = useState(CATEGORY_SWATCHES[cats.length % CATEGORY_SWATCHES.length]);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const add = () => {
    if (!name.trim()) return;
    edit((b) => addCategory(b, name, color).binder);
    setName('');
    setColor(CATEGORY_SWATCHES[(cats.length + 1) % CATEGORY_SWATCHES.length]);
  };

  return (
    <div className="task-cat-editor" role="dialog" aria-label="Your categories">
      <div className="task-cat-title">Your categories</div>
      {cats.length === 0 && <div className="task-cat-empty">None yet. Classes come from your timetable.</div>}
      {cats.map((c) => (
        <div key={c.id} className="task-cat-row">
          <input
            type="color"
            value={c.color}
            onChange={(e) => edit((b) => updateCategory(b, c.id, { color: e.target.value }))}
            aria-label={`${c.name} colour`}
          />
          <input
            className="task-cat-name"
            defaultValue={c.name}
            onBlur={(e) => e.target.value.trim() !== c.name && edit((b) => updateCategory(b, c.id, { name: e.target.value }))}
            aria-label="Category name"
          />
          {confirmDel === c.id ? (
            <button
              type="button"
              className="task-cat-del sure"
              onClick={() => {
                edit((b) => deleteCategory(b, c.id));
                setConfirmDel(null);
              }}
              title="Its tasks move to Other"
            >
              Delete?
            </button>
          ) : (
            <button type="button" className="task-cat-del" onClick={() => setConfirmDel(c.id)} title="Delete category (its tasks move to Other)" aria-label={`Delete ${c.name}`}>
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      ))}
      <div className="task-cat-row new">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="New category colour" />
        <input
          className="task-cat-name"
          value={name}
          autoFocus={startNew}
          placeholder="New category (e.g. Admin)"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          aria-label="New category name"
        />
        <button type="button" className="task-cat-add" onClick={add} disabled={!name.trim()} aria-label="Add category" title="Add category">
          <Plus className="w-3 h-3" />
        </button>
      </div>
      <div className="task-cat-swatches">
        {CATEGORY_SWATCHES.map((c) => (
          <button key={c} type="button" style={{ background: c }} onClick={() => setColor(c)} aria-label={`Colour ${c}`} className={color === c ? 'on' : ''} />
        ))}
      </div>
      <button type="button" className="sticky-btn sticky-btn-primary self-end" onClick={onClose}>
        Done
      </button>
    </div>
  );
};

// ---------- Filter dropdown ----------

export const TaskFilterMenu: React.FC<{
  binder: AcademicYearBinder;
  filter: TaskFilter;
  onChange: (f: TaskFilter) => void;
  onCategories: () => void;
}> = ({ binder, filter, onChange, onCategories }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const groups = taskGroups(binder);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const current = groups.find((g) => g.id === filter);
  const label = filter === 'all' ? 'All classes' : filter === 'week' ? 'Due this week' : current?.name ?? 'All classes';
  const pick = (f: TaskFilter) => {
    onChange(f);
    setOpen(false);
  };
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="task-filter-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}>
        {current && <span className="task-dot" style={{ background: current.color }} />}
        <span className="truncate">{label}</span>
        <ChevronDown className="w-3 h-3 ml-auto opacity-60 shrink-0" />
      </button>
      {open && (
        <div className="task-menu" role="listbox">
          <button type="button" className={filter === 'all' ? 'on' : ''} onClick={() => pick('all')}>
            All classes
          </button>
          <button type="button" className={filter === 'week' ? 'on' : ''} onClick={() => pick('week')}>
            Due this week
          </button>
          <hr />
          {groups.map((g) => (
            <button key={g.id} type="button" className={filter === g.id ? 'on' : ''} onClick={() => pick(g.id)}>
              <span className="task-dot" style={{ background: g.color, boxShadow: `inset 0 0 0 1.5px ${inkFor(g.color)}` }} />
              <span className="truncate">{g.name}</span>
              <span className="task-menu-n">{g.tasks.length || ''}</span>
            </button>
          ))}
          {!binder.archived && (
            <>
              <hr />
              <button
                type="button"
                className="task-menu-action"
                onClick={() => {
                  setOpen(false);
                  onCategories();
                }}
              >
                + New / edit categories…
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

// ---------- Done archive ----------

export const DoneArchive: React.FC<{ binder: AcademicYearBinder }> = ({ binder }) => {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const [sure, setSure] = useState(false);
  const done = doneTasks(binder);
  const targets = taskTargets(binder);
  if (done.length === 0) return <div className="task-archive-empty">Nothing done yet.</div>;
  return (
    <div className="task-archive">
      {done.map((t) => (
        <div key={t.id} className="task-archive-row">
          <span className="task-archive-text">
            {t.text}
            <span className="task-archive-when">
              {targets.find((g) => g.id === groupIdFor(binder, t.cat))?.name ?? 'Other'} · done {dueLabel(t.doneAt!.slice(0, 10))}
            </span>
          </span>
          {!binder.archived && (
            <button
              type="button"
              className="task-back"
              onClick={() => edit((b) => restoreTask(b, t.id))}
              title="Put back in its class"
              aria-label={`Put back: ${t.text}`}
            >
              <Undo2 className="w-3 h-3" />
            </button>
          )}
        </div>
      ))}
      {!binder.archived && (
        <button
          type="button"
          className={`task-archive-clear${sure ? ' sure' : ''}`}
          onClick={() => {
            if (!sure) return setSure(true);
            edit((b) => clearDone(b));
            setSure(false);
          }}
          onBlur={() => setSure(false)}
        >
          {sure ? 'Click again to clear for good' : 'Clear archive…'}
        </button>
      )}
    </div>
  );
};

// ---------- The panel ----------

export const TasksPanel: React.FC<{ binder: AcademicYearBinder }> = ({ binder }) => {
  const { edit, tick, lingering } = useTaskActions();
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [adding, setAdding] = useState(false);
  const [addPreset, setAddPreset] = useState<{ cat: string; date: string } | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const dragId = useRef<string | null>(null);
  const readOnly = binder.archived;
  const today = todayISO();
  const groups = visibleGroups(binder, filter, lingering, today);
  const doneCount = doneTasks(binder).length;

  // A lesson badge was clicked: show that class
  useEffect(() => {
    const onShow = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id) setFilter(groupIdFor(binder, id));
    };
    window.addEventListener('mvp-show-tasks', onShow);
    return () => window.removeEventListener('mvp-show-tasks', onShow);
  }, [binder]);

  // "Add a task due this lesson" from a lesson's menu: open the form for that class and day
  useEffect(() => {
    const take = () => {
      if (!pendingAdd || binder.archived) return;
      const p = pendingAdd;
      pendingAdd = null;
      setFilter('all');
      setAddPreset(p);
      setAdding(true);
    };
    take();
    window.addEventListener('mvp-task-add', take);
    return () => window.removeEventListener('mvp-task-add', take);
  }, [binder.archived]);
  // The toolbar's Tasks board button
  useEffect(() => {
    const openBoard = () => setBoardOpen(true);
    window.addEventListener('mvp-board-open', openBoard);
    return () => window.removeEventListener('mvp-board-open', openBoard);
  }, []);

  const dropOnGroup = (groupId: string, beforeId?: string) => {
    const id = dragId.current;
    dragId.current = null;
    if (!id || id === beforeId) return;
    const g = taskGroups(binder).find((x) => x.id === groupId);
    const list = (g?.tasks ?? []).filter((t) => t.id !== id);
    const index = beforeId ? list.findIndex((t) => t.id === beforeId) : list.length;
    edit((b) => moveTask(b, id, groupId, index < 0 ? list.length : index));
  };

  const defaultCat = filter !== 'all' && filter !== 'week' ? filter : OTHER_CAT;

  return (
    <div className="tasks-panel">
      <div className="tasks-top">
        <TaskFilterMenu binder={binder} filter={filter} onChange={setFilter} onCategories={() => setCatsOpen(true)} />
      </div>
      {catsOpen && <CategoryEditor binder={binder} onClose={() => setCatsOpen(false)} startNew />}
      <div className="tasks-list">
        {groups.length === 0 && (
          <div className="tasks-empty">
            {filter === 'week' ? 'Nothing due this week.' : filter === 'all' ? 'No tasks yet. Add one below.' : 'No tasks here yet.'}
          </div>
        )}
        {groups.map((g) => (
          <div
            key={g.id}
            className="task-group"
            onDragOver={(e) => !readOnly && e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              dropOnGroup(g.id);
            }}
          >
            <GroupHeader group={g} count={g.tasks.filter((t) => !t.doneAt).length} />
            {g.tasks.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                binder={binder}
                readOnly={readOnly}
                onTick={tick}
                onDragStart={(id) => (dragId.current = id)}
                onDropBefore={(before) => dropOnGroup(g.id, before)}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="tasks-bottom">
        {!readOnly &&
          (adding ? (
            <AddTaskForm
              key={addPreset ? `${addPreset.cat}:${addPreset.date}` : 'plain'}
              binder={binder}
              defaultCat={addPreset?.cat ?? defaultCat}
              dueDate={addPreset?.date}
              onDone={() => {
                setAdding(false);
                setAddPreset(null);
              }}
            />
          ) : (
            <button type="button" className="task-add-btn" onClick={() => setAdding(true)}>
              <span className="task-add-plus">
                <Plus className="w-2.5 h-2.5" strokeWidth={3} />
              </span>
              Add a task
            </button>
          ))}
        {showDone && <DoneArchive binder={binder} />}
        <div className="tasks-bar">
          <button type="button" onClick={() => setBoardOpen(true)} title="Open the full-screen Board">
            <Maximize2 className="w-3 h-3" /> Board
          </button>
          <button
            type="button"
            className={showDone ? 'on' : ''}
            onClick={() => setShowDone((v) => !v)}
            title="Done archive: ticked tasks, ready to put back"
            aria-expanded={showDone}
          >
            <Archive className="w-3 h-3" /> Done {doneCount}
            {showDone ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>
      {boardOpen &&
        createPortal(<TasksBoard binder={binder} onClose={() => setBoardOpen(false)} />, document.body)}
    </div>
  );
};
