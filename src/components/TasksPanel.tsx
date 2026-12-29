// The Notes panel: your notes in one list. Nothing is tied to a week: a note shows every week
// until it is archived (📥) or deleted; the Archive keeps them (↩ puts one back).

import React, { useEffect, useRef, useState } from 'react';
import { Archive, ChevronDown, ChevronUp, GripVertical, Plus, Trash2, Undo2, X } from 'lucide-react';
import { DEFAULT_NOTES_DISPLAY, type AcademicYearBinder, type InkTone, type TaskItem } from '../types/planner';
import { usePlannerStore } from '../store/usePlannerStore';
import { useSaveOnClose } from '../hooks/useSaveOnClose';
import { undoHint } from '../platform/keys';
import { dowLabel, localDayOf, parseISO, todayISO } from '../engine/dateUtils';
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
  filterCounts,
  groupIdFor,
  restoreTask,
  taskTargets,
  updateCategory,
  moveTask,
  visibleItems,
  updateTask,
} from '../engine/tasks';
import { useTouchEdit } from './phone/touchEdit';

/** 'all' or a class / category id. */
export type TaskFilter = string;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Thu 10 Dec" */
export const dueLabel = (iso: string) => {
  const d = parseISO(iso);
  return `${dowLabel(iso)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

/** Darker text for a light class colour (group headers). */
function inkFor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#334155';
  const n = parseInt(m[1], 16);
  const mix = (c: number) => Math.round(c * 0.45);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

export function useNoteActions() {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const showToast = usePlannerStore((s) => s.showToast);
  /** 📥 hides a note and keeps it in the Archive. */
  const archive = (t: TaskItem) => {
    edit((b) => completeTask(b, t.id));
    showToast(`“${t.text.slice(0, 40)}” moved to the Archive. ${undoHint()}`);
  };
  const remove = (t: TaskItem) => {
    edit((b) => deleteTask(b, t.id));
    showToast(`“${t.text.slice(0, 40)}” deleted. ${undoHint()}`);
  };
  return { edit, archive, remove };
}

/**
 * Editing one note: its words, ink and class or
 * category. Enter (Ctrl/⌘+Enter in a note) or clicking away saves, Esc cancels.
 */
const INKS: { tone: InkTone; hex: string }[] = [
  { tone: 'pencil', hex: '#3a3f47' },
  { tone: 'blue', hex: '#1648a8' },
  { tone: 'red', hex: '#c02323' },
];

const InkPicker: React.FC<{ value: InkTone; onChange: (t: InkTone) => void }> = ({ value, onChange }) => (
  <span className="flex items-center">
    {INKS.map((i) => (
      <button
        key={i.tone}
        type="button"
        onClick={() => onChange(i.tone)}
        className="ink-pick"
        aria-label={`${i.tone === 'pencil' ? 'black' : i.tone} ink`}
        aria-pressed={value === i.tone}
      >
        <span className={`w-3.5 h-3.5 rounded-full border ${value === i.tone ? 'ring-2 ring-offset-1 ring-blue-500' : ''}`} style={{ background: i.hex }} />
      </button>
    ))}
  </span>
);

const TaskEditor: React.FC<{ task: TaskItem; binder: AcademicYearBinder; onClose: () => void }> = ({ task, binder, onClose }) => {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const [text, setText] = useState(task.text);
  const [ink, setInk] = useState<InkTone>(task.ink ?? 'pencil');
  const [cat, setCat] = useState(groupIdFor(binder, task.cat));
  const done = useRef(false);
  /** The note as it was when opened: only what you changed is saved, never old words over newer ones. */
  const [was] = useState({ text: task.text, ink: task.ink ?? 'pencil', cat });
  const targets = taskTargets(binder);
  const save = () => {
    if (done.current) return;
    done.current = true;
    edit((b) => {
      let next = text.trim() && text !== was.text && text.trim() !== was.text ? updateTask(b, task.id, { text }) : b;
      if (ink !== was.ink) next = updateTask(next, task.id, { ink });
      if (cat !== was.cat) next = updateTask(next, task.id, { cat });
      return next;
    });
    onClose();
  };
  useSaveOnClose(text !== was.text, save);
  const cancel = () => {
    done.current = true;
    onClose();
  };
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
        const target = e.target as HTMLElement;
        if (e.key === 'Enter' && target.tagName === 'TEXTAREA' && (e.metaKey || e.ctrlKey)) save();
      }}
    >
      <textarea
        className={`task-edit sticky-textarea ${ink === 'red' ? 'ink-red' : ink === 'blue' ? 'ink-blue' : 'ink-pencil'}`}
        rows={3}
        value={text}
        autoFocus
        onChange={(e) => setText(e.target.value)}
        aria-label="Note"
      />
      <span className="task-edit-row">
        <InkPicker value={ink} onChange={setInk} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Class or category">
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.kind === 'other' ? 'No class' : t.name}
            </option>
          ))}
        </select>
      </span>
    </span>
  );
};

// ---------- Add a note ----------

export const AddTaskForm: React.FC<{ binder: AcademicYearBinder; defaultCat: string; onDone: () => void }> = ({
  binder,
  defaultCat,
  onDone,
}) => {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const targets = taskTargets(binder);
  const [text, setText] = useState('');
  const [ink, setInk] = useState<InkTone>('pencil');
  const [cat, setCat] = useState(defaultCat);
  const added = useRef(false);

  const save = () => {
    if (!text.trim() || added.current) return;
    added.current = true;
    edit((b) => addTask(b, { text, cat, ink }));
    onDone();
  };
  useSaveOnClose(!!text.trim(), save);

  return (
    <div className="task-add-card" onKeyDown={(e) => e.key === 'Escape' && onDone()}>
      <textarea
        className={`task-add-input sticky-textarea ${ink === 'red' ? 'ink-red' : ink === 'blue' ? 'ink-blue' : 'ink-pencil'}`}
        rows={3}
        value={text}
        autoFocus
        placeholder="Type a note…"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && save()}
        aria-label="Note"
      />
      <span className="task-edit-row">
        <InkPicker value={ink} onChange={setInk} />
      </span>
      <label className="task-add-lbl">
        Class or category (optional)
        <select value={cat} onChange={(e) => setCat(e.target.value)}>
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.kind === 'other' ? 'No class' : t.name}
            </option>
          ))}
        </select>
      </label>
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
              title="Its notes move to No class"
            >
              Delete?
            </button>
          ) : (
            <button type="button" className="task-cat-del" onClick={() => setConfirmDel(c.id)} title="Delete category (its notes move to No class)" aria-label={`Delete ${c.name}`}>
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
  const counts = filterCounts(binder);
  const targets = taskTargets(binder);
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
  const current = targets.find((g) => g.id === filter);
  const label = filter === 'all' ? 'Everything' : (current ? (current.kind === 'other' ? 'No class' : current.name) : 'Everything');
  const pick = (f: TaskFilter) => {
    onChange(f);
    setOpen(false);
  };
  const row = (id: string, text: string) => (
    <button key={id} type="button" className={filter === id ? 'on' : ''} onClick={() => pick(id)}>
      <span className="truncate">{text}</span>
      <span className="task-menu-n">{counts[id] || ''}</span>
    </button>
  );
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="task-filter-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}>
        {current && <span className="task-dot" style={{ background: current.color }} />}
        <span className="truncate">{label}</span>
        <ChevronDown className="w-3 h-3 ml-auto opacity-60 shrink-0" />
      </button>
      {open && (
        <div className="task-menu" role="listbox">
          {row('all', 'Everything')}
          <hr />
          {targets.map((g) => (
            <button key={g.id} type="button" className={filter === g.id ? 'on' : ''} onClick={() => pick(g.id)}>
              <span className="task-dot" style={{ background: g.color, boxShadow: `inset 0 0 0 1.5px ${inkFor(g.color)}` }} />
              <span className="truncate">{g.kind === 'other' ? 'No class' : g.name}</span>
              <span className="task-menu-n">{counts[g.id] || ''}</span>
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

// ---------- Archive ----------

/** Archived notes, newest first, each with ↩ to put it back. */
export const DoneArchive: React.FC<{ binder: AcademicYearBinder }> = ({ binder }) => {
  const edit = usePlannerStore((s) => s.editNotesAndTasks);
  const [sure, setSure] = useState(false);
  const done = doneTasks(binder);
  const targets = taskTargets(binder);
  if (done.length === 0) return <div className="task-archive-empty">Nothing archived yet.</div>;
  return (
    <div className="task-archive">
      {done.map((t) => {
        const cls = targets.find((g) => g.id === groupIdFor(binder, t.cat));
        return (
          <div key={t.id} className="task-archive-row">
            <span className="task-archive-text">
              {t.text}
              <span className="task-archive-when">
                {cls && cls.kind !== 'other' ? `${cls.name} · ` : ''}archived{' '}
                {dueLabel(localDayOf(t.doneAt!))}
              </span>
            </span>
            {!binder.archived && (
              <button
                type="button"
                className="task-back"
                onClick={() => edit((b) => restoreTask(b, t.id))}
                title="Put back in the list"
                aria-label={`Put back: ${t.text}`}
              >
                <Undo2 className="w-3 h-3" />
              </button>
            )}
          </div>
        );
      })}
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
          {sure ? 'Click again to delete them for good' : 'Delete everything in the Archive…'}
        </button>
      )}
    </div>
  );
};

// ---------- A note ----------

const TILT = ['-1.6deg', '1.2deg', '-0.8deg', '1.6deg'];
const inkClass = (t?: InkTone) => (t === 'red' ? 'ink-red' : t === 'blue' ? 'ink-blue' : 'ink-pencil');

/** A note, drawn the way "How notes look" says (one colour, your palette or a list). */
const NoteCard: React.FC<{
  task: TaskItem;
  index: number;
  binder: AcademicYearBinder;
  readOnly: boolean;
  onArchive: (t: TaskItem) => void;
  /** Starts a drag from the ⠿ grip (see TasksPanel). */
  onGripDown?: (e: React.PointerEvent, id: string) => void;
  dragging?: boolean;
}> = ({ task, index, binder, readOnly, onArchive, onGripDown, dragging }) => {
  const { remove } = useNoteActions();
  const display = usePlannerStore((s) => s.workspace.uiPreferences.notesDisplay ?? DEFAULT_NOTES_DISPLAY);
  const touchEdit = useTouchEdit();
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menuOpen]);
  const isList = display.mode === 'list';
  const isModern = display.mode === 'modern';
  const look: React.CSSProperties = isList || isModern
    ? {}
    : {
        transform: (display.tilt ?? 'straight') === 'straight' ? 'none' : `rotate(${TILT[index % TILT.length]})`,
        background: display.mode === 'palette' ? display.palette[index % display.palette.length] : display.color,
      };
  const target = taskTargets(binder).find((g) => g.id === groupIdFor(binder, task.cat));
  if (isModern) {
    (look as Record<string, string>)['--note-bg'] = display.color;
    if (target && target.kind !== 'other') (look as Record<string, string>)['--cls'] = target.color;
  }
  const hasCls = isModern && !!target && target.kind !== 'other';
  const boxClass = isList ? 'note-list-item' : isModern ? `note-modern${hasCls ? ' has-cls' : ''}` : 'sticky-note';
  const meta = target && target.kind !== 'other' ? target.name : '';
  const startEdit = () => !readOnly && setEditing(true);
  if (editing) {
    return (
      <div className={boxClass} style={look}>
        <TaskEditor task={task} binder={binder} onClose={() => setEditing(false)} />
      </div>
    );
  }
  return (
    <div
      className={`${boxClass} note-card group ${inkClass(task.ink)}${dragging ? ' note-dragging' : ''}`}
      data-note-id={task.id}
      style={look}
      onDoubleClick={startEdit}
      onClick={(e) => {
        // Phones: one tap edits (not on the archive or delete buttons)
        if (!touchEdit || (e.target as HTMLElement).closest('button')) return;
        startEdit();
      }}
      title={touchEdit ? undefined : 'Double-click to edit'}
      tabIndex={readOnly ? undefined : 0}
      role={readOnly ? undefined : 'group'}
      aria-label={readOnly ? undefined : `Note${meta ? `, ${meta}` : ''}: ${task.text}. Press Enter to edit.`}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || readOnly || e.key !== 'Enter') return;
        e.preventDefault();
        setEditing(true);
      }}
    >
      {!readOnly && onGripDown && (
        <span
          className="note-grip"
          title="Drag to move"
          aria-hidden="true"
          onPointerDown={(e) => onGripDown(e, task.id)}
        >
          <GripVertical className="w-3 h-3" />
        </span>
      )}
      <span className="note-tr" ref={menuRef}>
        {meta && <span className="note-class-pill">{meta}</span>}
        {!readOnly && (
          <>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="note-x"
              title="Remove…"
              aria-label="Remove note"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <X className="w-3 h-3" />
            </button>
            {menuOpen && (
              <span className="note-x-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onArchive(task);
                  }}
                >
                  Archive
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="del"
                  onClick={() => {
                    setMenuOpen(false);
                    remove(task);
                  }}
                >
                  Delete
                </button>
              </span>
            )}
          </>
        )}
      </span>
      <span className="whitespace-pre-wrap break-words">{task.text}</span>
    </div>
  );
};

// ---------- The panel ----------

/** The box that scrolls the notes: the list itself on a computer, the page on a phone. */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el; p; p = p.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

export const TasksPanel: React.FC<{ binder: AcademicYearBinder }> = ({ binder }) => {
  const { archive } = useNoteActions();
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [adding, setAdding] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const readOnly = binder.archived;
  const items = visibleItems(binder, filter);
  const edit = usePlannerStore((st) => st.editNotesAndTasks);
  const listRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; before: string | null } | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;
  const endDragRef = useRef<(() => void) | null>(null);
  useEffect(() => () => endDragRef.current?.(), []);
  /** Pointer-based drag (works with a mouse and with touch). Near an edge the list scrolls; Esc cancels. */
  const startDrag = (e: React.PointerEvent, id: string) => {
    e.preventDefault();
    endDragRef.current?.();
    const list = listRef.current;
    const scroller = scrollParent(list);
    let y = e.clientY;
    let frame = 0;
    /** The part of the list that is on screen. */
    const view = () => {
      const r = scroller?.getBoundingClientRect();
      return { top: Math.max(0, r?.top ?? 0), bottom: Math.min(window.innerHeight, r?.bottom ?? window.innerHeight) };
    };
    const place = () => {
      const { top, bottom } = view();
      const at = Math.min(Math.max(y, top), bottom); // never lands among cards out of sight
      const cards = Array.from(list?.querySelectorAll<HTMLElement>('[data-note-id]') ?? []).filter((c) => c.dataset.noteId !== id);
      const next = cards.find((c) => {
        const r = c.getBoundingClientRect();
        return at < r.top + r.height / 2;
      });
      const before = next?.dataset.noteId ?? null;
      if (dragRef.current?.id !== id || dragRef.current.before !== before) setDrag({ id, before });
    };
    const scroll = () => {
      const { top, bottom } = view();
      const EDGE = 32;
      const past = y < top + EDGE ? y - (top + EDGE) : y > bottom - EDGE ? y - (bottom - EDGE) : 0;
      if (past && scroller) {
        const was = scroller.scrollTop;
        scroller.scrollTop += Math.sign(past) * Math.min(12, 2 + Math.abs(past) / 4);
        if (scroller.scrollTop !== was) place();
      }
      frame = requestAnimationFrame(scroll);
    };
    const move = (ev: PointerEvent) => {
      y = ev.clientY;
      place();
    };
    const end = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', esc, true);
      endDragRef.current = null;
      setDrag(null);
    };
    const drop = () => {
      const d = dragRef.current;
      end();
      if (d) edit((b) => moveTask(b, d.id, d.before));
    };
    const esc = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopPropagation();
      end();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', end); // a call or a system gesture: the note stays where it was
    window.addEventListener('keydown', esc, true);
    endDragRef.current = end;
    place();
    frame = requestAnimationFrame(scroll);
  };
  const doneCount = doneTasks(binder).length;
  const defaultCat = filter !== 'all' ? filter : OTHER_CAT;

  return (
    <div className="tasks-panel">
      <div className="tasks-top">
        <TaskFilterMenu binder={binder} filter={filter} onChange={setFilter} onCategories={() => setCatsOpen(true)} />
      </div>
      {catsOpen && <CategoryEditor binder={binder} onClose={() => setCatsOpen(false)} startNew />}
      <div className="tasks-list" ref={listRef}>
        {items.length === 0 && <div className="tasks-empty">{filter === 'all' ? 'Nothing here yet. Tap + Add below.' : 'Nothing here yet.'}</div>}
        {items.map((t, i) => (
          <React.Fragment key={t.id}>
            {drag && drag.before === t.id && drag.id !== t.id && <div className="note-drop-line" />}
            <NoteCard
              task={t}
              index={i}
              binder={binder}
              readOnly={readOnly}
              onArchive={archive}
              onGripDown={startDrag}
              dragging={drag?.id === t.id}
            />
          </React.Fragment>
        ))}
        {drag && drag.before === null && <div className="note-drop-line" />}
      </div>
      <div className="tasks-bottom">
        {showDone && <DoneArchive binder={binder} />}
        {!readOnly &&
          (adding ? (
            <AddTaskForm binder={binder} defaultCat={defaultCat} onDone={() => setAdding(false)} />
          ) : (
            <button type="button" className="task-add-btn" onClick={() => setAdding(true)}>
              <span className="task-add-plus">
                <Plus className="w-2.5 h-2.5" strokeWidth={3} />
              </span>
              Add
            </button>
          ))}
        <div className="tasks-bar">
          <button
            type="button"
            className={showDone ? 'on' : ''}
            onClick={() => setShowDone((v) => !v)}
            title="Archive: archived notes, ready to put back"
            aria-expanded={showDone}
          >
            <Archive className="w-3 h-3" /> Archive {doneCount}
            {showDone ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>
    </div>
  );
};
