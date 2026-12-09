// Tasks → Board: the same tasks with more room, one column per class or category.
// Drag cards to reorder them or move them to another column.

import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { AcademicYearBinder } from '../types/planner';
import { useModal } from '../hooks/useModal';
import { todayISO } from '../engine/dateUtils';
import { moveTask, taskGroups } from '../engine/tasks';
import { AddTaskForm, CategoryEditor, DoneArchive, GroupHeader, TaskRow, useTaskActions, visibleGroups } from './TasksPanel';

export const TasksBoard: React.FC<{ binder: AcademicYearBinder; onClose: () => void }> = ({ binder, onClose }) => {
  const panelRef = useModal<HTMLDivElement>(true, onClose);
  const { edit, tick, lingering } = useTaskActions();
  const [weekOnly, setWeekOnly] = useState(false);
  const [addingIn, setAddingIn] = useState<string | null>(null);
  const [catsOpen, setCatsOpen] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const dragId = useRef<string | null>(null);
  const readOnly = binder.archived;
  // The Board shows every class and category (empty ones too, so you can drop or add there),
  // or only what's due this week.
  const shown = weekOnly ? visibleGroups(binder, 'week', lingering, todayISO()) : visibleGroups(binder, 'all', lingering, todayISO());
  const groups = weekOnly
    ? shown
    : taskGroups(binder).map((g) => shown.find((s) => s.id === g.id) ?? g);

  const dropOnGroup = (groupId: string, beforeId?: string) => {
    const id = dragId.current;
    dragId.current = null;
    if (!id || id === beforeId) return;
    const list = (taskGroups(binder).find((x) => x.id === groupId)?.tasks ?? []).filter((t) => t.id !== id);
    const index = beforeId ? list.findIndex((t) => t.id === beforeId) : list.length;
    edit((b) => moveTask(b, id, groupId, index < 0 ? list.length : index));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tasks-board-title"
        className="tasks-board w-full max-w-[1400px] max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-2.5 px-5 py-3.5 border-b border-slate-200">
          <h2 id="tasks-board-title" className="text-base font-bold text-slate-900 mr-1">
            Tasks board
          </h2>
          <div className="flex rounded-full border border-slate-300 overflow-hidden" role="radiogroup" aria-label="Show">
            {[
              [false, 'All'],
              [true, 'Due this week'],
            ].map(([v, label]) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={weekOnly === v}
                onClick={() => setWeekOnly(v as boolean)}
                className={`px-3 h-7 font-semibold ${weekOnly === v ? 'bg-[#1d3f7a] text-white' : 'bg-white text-slate-600'}`}
              >
                {label as string}
              </button>
            ))}
          </div>
          <span className="ml-auto text-slate-500 tasks-board-hint">Drag cards to reorder or move them to another class.</span>
          {!readOnly && (
            <button type="button" className="h-7 px-3 rounded-full border border-slate-300 font-semibold" onClick={() => setCatsOpen((v) => !v)}>
              Categories…
            </button>
          )}
          <button type="button" className="h-7 px-3 rounded-full border border-slate-300 font-semibold" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
            Done archive
          </button>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        {(catsOpen || showDone) && (
          <div className="flex gap-4 px-5 pt-3 items-start">
            {catsOpen && (
              <div className="w-72">
                <CategoryEditor binder={binder} onClose={() => setCatsOpen(false)} />
              </div>
            )}
            {showDone && (
              <div className="w-80">
                <DoneArchive binder={binder} />
              </div>
            )}
          </div>
        )}
        <div className="tasks-board-cols">
          {groups.length === 0 && <div className="tasks-empty p-4">Nothing due this week.</div>}
          {groups.map((g) => (
            <div
              key={g.id}
              className="tasks-board-col"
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
                  card
                  task={t}
                  binder={binder}
                  readOnly={readOnly}
                  onTick={tick}
                  onDragStart={(id) => (dragId.current = id)}
                  onDropBefore={(before) => dropOnGroup(g.id, before)}
                />
              ))}
              {!readOnly &&
                (addingIn === g.id ? (
                  <AddTaskForm binder={binder} defaultCat={g.id} onDone={() => setAddingIn(null)} />
                ) : (
                  <button type="button" className="tasks-board-add" onClick={() => setAddingIn(g.id)}>
                    + Add
                  </button>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
