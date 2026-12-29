// Full-width Mon–Fri + NOTES flat bulk-edit grid view with inline double-click editing.
// Small windows and 200% zoom always get this view, with the notes behind a button (see useSmallWindow.ts).

import React, { useState } from 'react';
import type { AcademicYearBinder } from '../types/planner';
import { formatWeekHeading, type ResolvedSchedule, type ResolvedWeek } from '../engine/cycleEngine';
import type { SelectedCell } from '../store/usePlannerStore';
import { TimetableTable } from './TimetableTable';
import { NotesPanel } from './NotesPanel';
import { visibleItems } from '../engine/tasks';

interface FlatGridViewProps {
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  week: ResolvedWeek;
  selectedCell: SelectedCell | null;
  editingCell: SelectedCell | null;
  onSelectCell: (date: string, periodId: string) => void;
  onStartEdit: (
    date: string,
    periodId: string,
    rect: { top: number; bottom: number; left: number; width: number },
  ) => void;
  onStopEdit: () => void;
  onTabEdit?: (dir: 1 | -1) => void;
  /** Too narrow for the notes beside the timetable: they open from a button. */
  small: boolean;
  canPrev: boolean;
  canNext: boolean;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onJumpToday: () => void;
  searchSlot?: React.ReactNode;
}

export const FlatGridView: React.FC<FlatGridViewProps> = ({
  binder,
  schedule,
  week,
  selectedCell,
  editingCell,
  onSelectCell,
  onStartEdit,
  onStopEdit,
  onTabEdit,
  small,
  canPrev,
  canNext,
  onPrevWeek,
  onNextWeek,
  onJumpToday,
  searchSlot,
}) => {
  const [notesOpen, setNotesOpen] = useState(false);
  const notes = visibleItems(binder, 'all').length;
  return (
    <section className={`paper-sheet flat-sheet${small ? ' small' : ''}`}>
      <div className="page-meta-bar">
        <span className="flex items-center gap-1.5 min-w-0">
          <button type="button" className="flat-nav" onClick={onPrevWeek} disabled={!canPrev} aria-label="Previous week" title="Previous week">‹</button>
          <button type="button" className="flat-nav" onClick={onJumpToday} title="Go to today (D)">Today</button>
          <button type="button" className="flat-nav" onClick={onNextWeek} disabled={!canNext} aria-label="Next week" title="Next week">›</button>
          <span className="font-bold text-slate-800 truncate ml-1">
            {formatWeekHeading(week)} · {week.dateRange}
          </span>
        </span>
        {small ? (
          <span className="flex items-center gap-2">
            {searchSlot}
            <button type="button" className="flat-nav" aria-expanded={notesOpen} onClick={() => setNotesOpen((v) => !v)}>
              {notesOpen ? 'Close notes' : `Notes (${notes})`}
            </button>
          </span>
        ) : (
          <span className="text-[10.5px] text-slate-500">Flat Grid · Double-click any cell to edit</span>
        )}
      </div>
      <div className="flat-page-grid">
        <div className="table-fit">
          <TimetableTable
            binder={binder}
            week={week}
            dayIndices={[0, 1, 2, 3, 4]}
            selectedCell={selectedCell}
            editingCell={editingCell}
            onSelectCell={onSelectCell}
            onStartEdit={onStartEdit}
            onStopEdit={onStopEdit}
            onTabEdit={onTabEdit}
          />
        </div>
        {(!small || notesOpen) && (
          <div
            className="flat-notes"
            onKeyDown={(e) => {
              // Esc in an open note cancels that note first
              if (small && e.key === 'Escape' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) setNotesOpen(false);
            }}
          >
            <NotesPanel binder={binder} />
          </div>
        )}
      </div>
    </section>
  );
};
