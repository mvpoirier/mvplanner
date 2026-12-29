// Pixel-locked Full-Screen 3D 2-Ring Binder Spread with bottom-corner page turning,
// 3D page-flip animation, double-click inline editing, and right-edge monthly tabs.

import React, { useRef } from 'react';
import type { AcademicYearBinder, BinderCoverTheme } from '../types/planner';
import { locateToday, formatWeekHeading, formatWeekCompact, type ResolvedSchedule, type ResolvedWeek } from '../engine/cycleEngine';
import { usePlannerStore, type SelectedCell } from '../store/usePlannerStore';
import { BinderTitle } from './BinderTitle';
import { PageTurn } from './PageTurn';
import { useActiveTheme, useChosenCoverHex } from '../themes/useTheme';
import { isPlainDefault, monthTabColor } from '../themes/engine';
import { TimetableTable } from './TimetableTable';
import { useEvenRows } from './useEvenRows';
import { NotesPanel } from './NotesPanel';
import { monthLabel } from '../engine/dateUtils';
import { usePeriodLook } from '../periods/usePeriodLook';
import { labelColPct } from '../periods/render';

const TAB_COLORS = [
  { bg: '#dbeafe', text: '#1e3a8a' },
  { bg: '#dcfce7', text: '#166534' },
  { bg: '#fef3c7', text: '#92400e' },
  { bg: '#fce7f3', text: '#9d174d' },
  { bg: '#ede9fe', text: '#5b21b6' },
  { bg: '#e0f2fe', text: '#075985' },
  { bg: '#ffedd5', text: '#9a3412' },
  { bg: '#f1f5f9', text: '#334155' },
];

interface BinderSpreadProps {
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  week: ResolvedWeek;
  coverTheme: BinderCoverTheme;
  flipDir: 'next' | 'prev' | null;
  flipKey: number;
  canPrev: boolean;
  canNext: boolean;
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
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onJumpWeek: (weekIdx: number) => void;
  onJumpToday: () => void;
  todayIso: string;
  searchSlot?: React.ReactNode;
  statusSlot?: React.ReactNode;
  /** The sync pill, at the top of page 2. */
  syncSlot?: React.ReactNode;
  /** Buttons in the strip above Notes (Tools, Class View, Reminders, Print). */
  toolbarSlot?: React.ReactNode;
  /** Demo binder: buttons on the card shown on weeks that aren't filled in. */
  onStartWizard?: () => void;
  onOpenSync?: () => void;
}

export const BinderSpread: React.FC<BinderSpreadProps> = ({
  binder,
  schedule,
  week,
  coverTheme,
  flipDir,
  flipKey,
  canPrev,
  canNext,
  selectedCell,
  editingCell,
  onSelectCell,
  onStartEdit,
  onStopEdit,
  onTabEdit,
  onPrevWeek,
  onNextWeek,
  onJumpWeek,
  onJumpToday,
  todayIso,
  searchSlot,
  statusSlot,
  syncSlot,
  toolbarSlot,
  onStartWizard,
  onOpenSync,
}) => {
  const demoWeekIdx = binder.demoWeek ? schedule.weeks.findIndex((w) => w.mondayIso === binder.demoWeek) : -1;
  const showDemoCard = demoWeekIdx >= 0 && week.mondayIso !== binder.demoWeek;
  const todayTip = (() => {
    const pos = locateToday(schedule, todayIso);
    const w = schedule.weeks[pos.weekIndex];
    const d = w?.days.find((x) => x.iso === todayIso);
    const wk = w?.teachingWeekNumber ? ` (Week ${w.teachingWeekNumber})` : '';
    if (!w) return 'Go to today';
    return d
      ? `Go to today · ${d.dow} ${d.shortDate}${wk}`
      : `Go to this week · ${w.dateRange}${wk}`;
  })();
  const totalTeaching = schedule.summary.totalTeachingWeeks;
  const progressPct =
    week.isTeachingWeek && week.teachingWeekNumber && totalTeaching
      ? Math.round((week.teachingWeekNumber / totalTeaching) * 100)
      : null;

  // Page 2 has no period column: Thu and Fri keep page 1's day width, Notes get the rest
  const { look } = usePeriodLook(week.mondayIso);
  const dayShare = (2 * (100 - labelColPct(look))) / 3;
  const rightCols = { gridTemplateColumns: `${dayShare.toFixed(2)}% ${(100 - dayShare).toFixed(2)}%` } as React.CSSProperties;
  const leftFit = useRef<HTMLDivElement>(null);
  const rightFit = useRef<HTMLDivElement>(null);
  const rowPct = useEvenRows([leftFit, rightFit]);
  const weekCorner = (
    <span title={formatWeekHeading(week)}>
      {week.isTeachingWeek && week.teachingWeekNumber ? (
        <>
          <span className="wk-k">WEEK</span>
          <span className="wk-n">{week.teachingWeekNumber}</span>
          {totalTeaching ? <span className="wk-of">of {totalTeaching}</span> : null}
          {progressPct !== null && (
            <span className="wk-bar" role="progressbar" aria-label="Teaching weeks completed" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${progressPct}%` }} />
            </span>
          )}
        </>
      ) : (
        <span className="wk-k">{formatWeekCompact(week)}</span>
      )}
    </span>
  );
  const theme = useActiveTheme(week.mondayIso);
  const themed = !isPlainDefault(theme);
  const chosenCover = useChosenCoverHex();
  const monthTabs: { label: string; weekIndex: number; color: { bg: string; text: string } }[] = [];
  const seenMonths = new Set<string>();
  schedule.weeks.forEach((w, idx) => {
    const m = monthLabel(w.mondayIso);
    if (!seenMonths.has(m)) {
      seenMonths.add(m);
      monthTabs.push({
        label: m,
        weekIndex: idx,
        color: themed
          ? monthTabColor(theme, monthTabs.length, w.mondayIso, chosenCover)
          : TAB_COLORS[monthTabs.length % TAB_COLORS.length],
      });
    }
  });

  const activeMonth = monthLabel(week.mondayIso);
  const binding = usePlannerStore((s) => s.workspace.uiPreferences.binding ?? 'ring2');

  return (
    <div className={`binder-shell cover-${coverTheme} binding-${binding}`}>
      {/* Right-edge monthly binder divider tabs */}
      <div className="binder-tabs hidden lg:flex">
        {/* Today marker: same size as a month tab, soft red, above the first month */}
        <button
          type="button"
          onClick={onJumpToday}
          className="binder-tab binder-tab-today"
          aria-label={todayTip}
          title={`${todayTip} (D)`}
        >
          Today
        </button>
        {monthTabs.map((tab) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => onJumpWeek(tab.weekIndex)}
            className={`binder-tab ${activeMonth === tab.label ? 'active' : ''}`}
            aria-current={activeMonth === tab.label ? 'page' : undefined}
            style={{ backgroundColor: tab.color.bg, color: tab.color.text }}
            title={`Jump to ${tab.label}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="spread-wrapper">
        <div className="spine-crease" />

        {/* Binding: stitched notebook seam, or 2 / 3 metal rings */}
        {binding === 'notebook' ? (
          <div className="notebook-stitch" />
        ) : (
          (binding === 'ring3' ? ['22%', '50%', '78%'] : ['34%', '66%']).map((top) => (
            <div key={top} className="binder-ring-assembly" style={{ top }}>
              <div className="punch-hole" />
              <div className="metal-ring" />
              <div className="punch-hole" />
            </div>
          ))
        )}

        {/* Page turn: a bending sheet with the old page on the front, the new one on the back */}
        <PageTurn dir={flipDir} turnKey={flipKey} effect={theme.pageTurn} speed={theme.turnSpeed} />

        {/* Left Page (Verso): Mon–Wed */}
        <section className="paper-sheet paper-left">
          <div
            className={`corner-curl corner-curl-prev ${!canPrev ? 'disabled' : ''}`}
            onClick={() => canPrev && onPrevWeek()}
            title="Previous week"
          />
          {canPrev && <div className="corner-hint corner-hint-prev">‹ Prev Week</div>}

          <div className="page-meta-bar page-meta-bar-left">
            {binder.archived && <span className="text-[10px] text-slate-500 flex-none">Archived · Read-Only</span>}
            <BinderTitle title={binder.title} readOnly={binder.archived} isDemo={!!binder.demoWeek} mondayIso={week.mondayIso} />
          </div>
          {showDemoCard && (
            <div className="demo-week-card" role="note">
              <div className="font-bold text-[15px] text-slate-900">This is the Demo Timetable</div>
              <p className="text-slate-600 leading-relaxed">
                Only the week of {schedule.weeks[demoWeekIdx].dateRange.replace(/ \d{4}$/, '')} is filled in, so you can see how
                MVPlanner works. Ready to plan for real?
              </p>
              {onStartWizard && (
                <button type="button" className="demo-card-primary" onClick={onStartWizard}>
                  Set up a new year
                </button>
              )}
              {onOpenSync && (
                <button type="button" className="demo-card-secondary" onClick={onOpenSync}>
                  Open my sync file (.json)
                </button>
              )}
              <button type="button" className="demo-card-link" onClick={() => onJumpWeek(demoWeekIdx)}>
                ← Back to the demo week
              </button>
            </div>
          )}

          <div className="table-fit" ref={leftFit}>
            <TimetableTable
              rowPct={rowPct}
              binder={binder}
              week={week}
              dayIndices={[0, 1, 2]}
              corner={weekCorner}
              selectedCell={selectedCell}
              editingCell={editingCell}
              onSelectCell={onSelectCell}
              onStartEdit={onStartEdit}
              onStopEdit={onStopEdit}
              onTabEdit={onTabEdit}
            />
          </div>
        </section>

        {/* Right Page (Recto): Thu–Fri + side-by-side NOTES panel */}
        <section className="paper-sheet paper-right">
          <div
            className={`corner-curl corner-curl-next ${!canNext ? 'disabled' : ''}`}
            onClick={() => canNext && onNextWeek()}
            title="Next week"
          />
          {canNext && <div className="corner-hint corner-hint-next">Next Week ›</div>}

          {/* Sync status: bottom-right of the planner */}
          {statusSlot && <div className="binder-status-slot">{statusSlot}</div>}

          {/* Same columns as the grid below, so search sits right above Friday */}
          <div className="page-meta-bar page-meta-bar-right" style={rightCols}>
            <span className="flex items-center justify-between gap-2 min-w-0">
              <span className="flex-none" title={week.dateRange}>
                {syncSlot ?? <span className="text-[10.5px] font-semibold text-slate-600 whitespace-nowrap">{week.dateRange}</span>}
              </span>
              {searchSlot}
            </span>
            {toolbarSlot ?? <span />}
          </div>
          <div className="right-page-grid" style={rightCols}>
            <div className="table-fit" ref={rightFit}>
              <TimetableTable
                rowPct={rowPct}
                binder={binder}
                week={week}
                dayIndices={[3, 4]}
                labels={false}
                selectedCell={selectedCell}
                editingCell={editingCell}
                onSelectCell={onSelectCell}
                onStartEdit={onStartEdit}
                onStopEdit={onStopEdit}
              onTabEdit={onTabEdit}
              />
            </div>
            <NotesPanel binder={binder} />
          </div>
        </section>
      </div>
    </div>
  );
};
