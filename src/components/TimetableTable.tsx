// Shared pure timetable table (ZERO rowspan!) & sibling Weekly NOTES panel.
// Strictly enforces §4.1 pixel-lock across Left & Right pages while fitting 100% of the viewport height.
// Supports double-click inline cell editing & double-click inline weekly note editing.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pin, Trash2 } from 'lucide-react';
import {
  cellKey,
  type AcademicYearBinder,
  type InkTone,
  type PeriodRow,
  DEFAULT_NOTES_DISPLAY,
} from '../types/planner';
import { resolveSlot, type ResolvedWeek } from '../engine/cycleEngine';
import { todayISO } from '../engine/dateUtils';
import { toggleReminderSkip, useReminderPrefs } from '../store/reminderPrefs';
import { continueList, plainText, toggleWrap } from '../engine/richText';
import { eventLabel } from '../engine/events';
import { openEventEditor } from './EventEditor';
import { BreakNoteInput, CellMenu, EventChip, ReplacedSlot, type CellMenuState } from './EventBits';
import { dropLesson } from './LessonClipboard';
import { isPrivate } from '../store/privacy';
import { editActiveTextarea } from './FloatingEditBar';
import { RichLine } from './RichText';
import { NotesHeading } from './NotesHeading';
import { TasksPanel, dueLabel } from './TasksPanel';
import { useTouchEdit } from './phone/touchEdit';
import { deletePinnedNote, isLate, lessonTaskKey, notesForWeek, tasksByLesson, pinNote, unpinNote, updatePinnedNote } from '../engine/tasks';
import { removeSequenceLine } from '../engine/unitsAndSequences';
import { UnitTag } from './UnitTag';
import { usePlannerStore, type SelectedCell } from '../store/usePlannerStore';
import { isDark } from '../themes/colour';
import { useActiveTheme } from '../themes/useTheme';
import { classVars, isPlainDefault, paperIsDark } from '../themes/engine';
import { usePeriodLook } from '../periods/usePeriodLook';
import { labelCells, breakLabelHtml, tableAttrs, labelColPct, cycleColour } from '../periods/render';
import { nowIn, rowTimes, rowWeights, parseClock } from '../periods/format';
import { NextUpChip, NowOverlay, nowColour, useNowMinutes } from '../periods/NowMarker';

function getRowWeight(period: PeriodRow): number {
  if (period.height) return period.height;
  if (period.kind === 'divider') return 20;
  if (period.id === 'AM') return 48;
  if (period.id === 'ECA') return 54;
  return 82;
}

interface TimetableTableProps {
  binder: AcademicYearBinder;
  week: ResolvedWeek;
  dayIndices: number[];
  selectedCell: SelectedCell | null;
  editingCell: SelectedCell | null;
  onSelectCell: (date: string, periodId: string) => void;
  onStartEdit: (
    date: string,
    periodId: string,
    rect: { top: number; bottom: number; left: number; width: number },
  ) => void;
  onStopEdit: () => void;
  /** Tab / Shift+Tab while editing: save and open the next / previous lesson. */
  onTabEdit?: (dir: 1 | -1) => void;
  /** Draw the period column (page 1). Page 2 leaves it out and lines up with page 1's rows. */
  labels?: boolean;
  /** Shown in the top-left corner above the period column (the week number). */
  corner?: React.ReactNode;
}

/** The lesson being dragged (v1.29.0). Shared by the left and right pages, which are two tables. */
let dragFrom: { date: string; periodId: string; courseId: string } | null = null;

/** After an editor closes, put keyboard focus back on its cell (only when focus was lost). */
export const refocusCell = (key: string): void => {
  requestAnimationFrame(() => {
    const a = document.activeElement;
    if (a && a !== document.body) return;
    document.querySelector<HTMLElement>(`[data-cell="${key}"]`)?.focus({ preventScroll: true });
  });
};

/** What a screen reader says for a timetable cell: "Mon 9 Dec, Period 2, Y10 PHY: forces lab". */
const cellLabel = (dow: string, date: string, period: string, what: string | undefined, text: string | undefined): string => {
  const note = plainText(text ?? '').trim().replace(/\s+/g, ' ').slice(0, 120);
  return `${dow} ${date.replace('-', ' ')}, ${period}${what ? `, ${what}` : ''}${note ? `: ${note}` : ', empty'}. Enter to edit.`;
};

export const TimetableTable: React.FC<TimetableTableProps> = ({
  binder,
  week,
  dayIndices,
  selectedCell,
  editingCell,
  onSelectCell,
  onStartEdit,
  onStopEdit,
  onTabEdit,
  labels = true,
  corner,
}) => {
  const updateCellPlan = usePlannerStore((s) => s.updateCellPlan);
  const updateActiveBinder = usePlannerStore((s) => s.updateActiveBinder);
  const inlineRef = useRef<HTMLTextAreaElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [tableW, setTableW] = useState(0);
  useEffect(() => {
    const el = tableRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setTableW(Math.round(el.getBoundingClientRect().width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [labels]);
  // Themes: plain Default keeps the original inline colours exactly. Any other theme draws class
  // colours through CSS variables (the class colour itself stays the user's own).
  const theme = useActiveTheme(week.mondayIso);
  const themed = !isPlainDefault(theme);
  const darkPaper = themed && paperIsDark(theme);
  const clsStyle = (color: string): React.CSSProperties => classVars(color, theme) as React.CSSProperties;
  const soft = (hex: string): string => (darkPaper ? `color-mix(in srgb, ${hex} 38%, var(--th-paper))` : hex);

  useEffect(() => {
    if (editingCell && inlineRef.current) {
      const el = inlineRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editingCell?.date, editingCell?.periodId]);

  const today = todayISO();
  const lessonTasks = useMemo(() => tasksByLesson(binder), [binder]);
  const setNotesTab = usePlannerStore((st) => st.setNotesTab);
  const lastPeriodId = binder.periods[binder.periods.length - 1]?.id;
  const reminderSkips = useReminderPrefs().skips;
  const showToast = usePlannerStore((st) => st.showToast);
  const moveReplaced = usePlannerStore((st) => st.moveReplacedLesson);
  /** Break note being typed (cell key). */
  const [breakEdit, setBreakEdit] = useState<string | null>(null);
  const [menu, setMenu] = useState<CellMenuState | null>(null);
  /** Lesson a dragged lesson is over (cell key): it gets a dashed outline. */
  const [dropKey, setDropKey] = useState<string | null>(null);
  /** Outline today's whole column (screen only). */
  const todayCol = (iso: string, periodId?: string) =>
    iso === today ? ` today-col${periodId === lastPeriodId ? ' today-col-last' : ''}` : '';
  const { look, clock } = usePeriodLook(week.mondayIso);
  const weights = rowWeights(binder.periods, look, getRowWeight);
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;
  // Now marker: only while today is on this page and it is a school day.
  const todayDay = dayIndices.map((di) => week.days[di]).find((d) => d.iso === today && d.inBinderRange && !d.classification.pause);
  const needSeconds = look.now.label === 'countdown';
  const nowMin = useNowMinutes(!!todayDay && look.now.on, needSeconds ? 1 : 15);
  const nowOn = !!todayDay && look.now.on;
  const nowRows = binder.periods.map((p, i) => {
    if (!nowOn) return null;
    const tm = rowTimes(binder.periods, i);
    return nowIn(tm.start, tm.end, nowMin);
  });
  // Next up: the next lesson today with a class, within 90 minutes.
  const nextUp = (() => {
    if (!nowOn || !todayDay || !look.now.nextUp) return null;
    for (let i = 0; i < binder.periods.length; i++) {
      const p = binder.periods[i];
      if (p.kind === 'divider') continue;
      const st = parseClock(p.start);
      if (st === null || st <= nowMin) continue;
      if (st - nowMin > 90) return null;
      if (resolveSlot(binder, todayDay, p).course) return { periodId: p.id, inMin: Math.ceil(st - nowMin) };
    }
    return null;
  })();
  let labelIndex = -1;
  // Reserve ~7% for the header row; distribute the rest proportionally across periods
  const bodyBudgetPct = 93;
  // Period column: slim (one narrow column, times in the corners) or wide (name | times)
  const slim = look.column === 'slim';
  const labelSpan = slim ? 1 : 2;
  // The slim period column keeps at least 66 px so break names and times aren't cut when the page is narrow
  const labelPct = labels ? Math.min(30, Math.max(labelColPct(look), slim && tableW > 0 ? (66 / tableW) * 100 : 0)) : 0;
  const dayPct = (100 - labelPct) / Math.max(1, dayIndices.length);
  const colWidths = [
    ...(labels ? (slim ? [labelPct] : [labelPct * (8 / 19), labelPct * (11 / 19)]) : []),
    ...dayIndices.map(() => dayPct),
  ];

  return (
    <>
    {menu && (
      <CellMenu
        menu={menu}
        binder={binder}
        week={week}
        onClose={() => setMenu(null)}
        onWriteBreak={(key) => setBreakEdit(key)}
        reminderSkips={reminderSkips}
        onToggleSkip={(key, label) => {
          const nowSkipped = toggleReminderSkip(key);
          showToast(nowSkipped ? `No reminder for ${label}.` : `Reminder back on for ${label}.`);
        }}
        onMove={(date, periodId) => moveReplaced(date, periodId)}
        onBreakBell={(date, periodId, on) => updateCellPlan(date, periodId, { remind: on })}
        onEdit={(date, periodId) => {
          const el = document.querySelector<HTMLElement>(`[data-cell="${cellKey(date, periodId)}"]`);
          if (!el) return;
          const r = el.getBoundingClientRect();
          onSelectCell(date, periodId);
          onStartEdit(date, periodId, { top: r.top, bottom: r.bottom, left: r.left, width: r.width });
        }}
      />
    )}
    <table ref={tableRef} className="tt-table" {...tableAttrs(look)}>
      <colgroup>
        {colWidths.map((w, i) => (
          <col key={i} style={{ width: `${w.toFixed(3)}%` }} />
        ))}
      </colgroup>
      <tbody>
        <tr className="row-hdr-one">
          {labels && (
            <th colSpan={labelSpan} className="tt-hdr-corner">
              {corner}
            </th>
          )}
          {dayIndices.map((di) => {
            const d = week.days[di];
            return (
              <th key={d.iso} className={`tt-hdr-top tt-hdr-one${d.iso === today ? ' is-today today-col today-col-first' : ''}`}>
                <div className="tt-hdr-dd">
                  {d.dow} {d.shortDate.replace('-', ' ')}
                  {d.classification.bellLabel && (
                    <span title={d.classification.bellLabel} className="text-[9px] ml-0.5">
                      ⏱
                    </span>
                  )}
                </div>
                {d.cycleLetter ? (
                  <span className="tt-daypill" style={{ '--pill': cycleColour(d.cycleLetter) } as React.CSSProperties} title={`Cycle day ${d.cycleLetter} (${d.occurrenceTag})`}>
                    Day {d.cycleLetter}
                  </span>
                ) : (
                  <span className="tt-daypill none">—</span>
                )}
              </th>
            );
          })}
        </tr>

        {binder.periods.map((period, pi) => {
          const pct = ((weights[pi] / totalWeight) * bodyBudgetPct).toFixed(3);
          const times = rowTimes(binder.periods, pi);
          const nowHere = nowRows[pi];

          if (period.kind === 'divider') {
            const breakChip =
              nowHere && look.breaks.countdown ? (
                <span className="pt-break-chip" style={{ '--pt-now': nowColour(look, nowHere) } as React.CSSProperties}>
                  {nowHere.leftMin} min left
                </span>
              ) : null;
            return (
              <tr key={period.id} className="tt-divider-row" style={{ height: `${pct}%` }}>
                {labels && <td colSpan={labelSpan} title={period.label} dangerouslySetInnerHTML={{ __html: breakLabelHtml(period, times, look, clock) }} />}
                {dayIndices.map((di) => {
                  const d = week.days[di];
                  const slot = resolveSlot(binder, d, period);
                  const chip = d.iso === today ? breakChip : null;
                  const key = cellKey(d.iso, period.id);
                  const plan = binder.cellPlans[key];
                  const note = plainText(plan?.text ?? '').trim().split('\n')[0] ?? '';
                  const evs = [...(slot.replacedBy ? [slot.replacedBy] : []), ...slot.events];
                  const band = evs[0];
                  const canWrite = !binder.archived && slot.exceptionKind !== 'full';
                  const editing = breakEdit === key;
                  const filled = !!note || evs.length > 0 || editing;
                  const cls = `${todayCol(d.iso, period.id)}${filled ? ' has-break' : ''}${band ? ` ev-band${band.mode === 'replace' ? ' replace' : ''}` : ''}`;
                  const courseStyle: React.CSSProperties | undefined = slot.course
                    ? themed
                      ? { ...clsStyle(slot.course.color), fontWeight: 800 }
                      : { backgroundColor: slot.course.color, color: slot.course.textColor ?? '#1e2022', fontWeight: 800 }
                    : undefined;
                  const style = band ? ({ '--ev': band.color } as React.CSSProperties) : courseStyle;
                  const tip = [...evs.map((e) => `${eventLabel(e)}${e.place ? ` · ${e.place}` : ''}`), slot.course?.code, plainText(plan?.text ?? '').trim()]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <td
                      key={d.iso}
                      className={cls}
                      data-cls={slot.course && themed && !band ? '' : undefined}
                      data-cell={key}
                      style={style}
                      title={tip || undefined}
                      tabIndex={canWrite && !editing ? 0 : undefined}
                      aria-label={canWrite ? cellLabel(d.dow, d.shortDate, period.label, undefined, plan?.text) : undefined}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget || !canWrite || e.key !== 'Enter') return;
                        e.preventDefault();
                        e.stopPropagation();
                        setBreakEdit(key);
                      }}
                      onDoubleClick={(e) => {
                        if (!canWrite) return;
                        e.stopPropagation();
                        setBreakEdit(key);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setMenu({ x: e.clientX, y: e.clientY, date: d.iso, periodId: period.id });
                      }}
                    >
                      {editing ? (
                        <BreakNoteInput
                          initial={plan?.text ?? ''}
                          remind={!!plan?.remind}
                          onSave={(text, remind) => {
                            if (text !== (plan?.text ?? '') || remind !== !!plan?.remind)
                              updateCellPlan(d.iso, period.id, { text, remind: remind || undefined });
                            setBreakEdit(null);
                            refocusCell(key);
                          }}
                          onCancel={() => {
                            setBreakEdit(null);
                            refocusCell(key);
                          }}
                        />
                      ) : (
                        <span className={`tt-break-line${filled && !band && !slot.course ? ' lead' : ''}`}>
                          {band && (
                            <span
                              className="tt-break-ev"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEventEditor({ id: band.id, onDay: d.iso });
                              }}
                            >
                              {eventLabel(band)}
                              {band.place ? ` · ${band.place}` : ''}
                              {evs.length > 1 ? ` +${evs.length - 1}` : ''}
                            </span>
                          )}
                          {slot.course && <span>{slot.course.code}</span>}
                          {note && (
                            <span className="tt-break-note">
                              {(slot.course || band) && '· '}
                              {plan?.remind && <span className="bell">🔔</span>}
                              {note}
                            </span>
                          )}
                        </span>
                      )}
                      {chip}
                    </td>
                  );
                })}
              </tr>
            );
          }

          labelIndex++;
          const lc = labelCells(period, times, look, clock, labelIndex);
          const nowCol = nowHere ? nowColour(look, nowHere) : '';
          const labelStyle: React.CSSProperties = Object.fromEntries(
            lc.style.split(';').filter(Boolean).map((kv) => kv.split(':') as [string, string]),
          );
          if (nowHere) {
            (labelStyle as Record<string, string>)['--pt-now'] = nowCol;
            if (look.now.fillLabel)
              labelStyle.backgroundImage = `linear-gradient(color-mix(in srgb, ${nowCol} 22%, transparent) 0 ${(nowHere.progress * 100).toFixed(1)}%, transparent ${(nowHere.progress * 100).toFixed(1)}%)`;
          }
          const labelNow =
            nowHere && look.now.labelPlace === 'period' && look.now.label !== 'off' ? (
              <div>
                <span className="pt-label-now">
                  {look.now.label === 'countdown'
                    ? `${Math.floor(nowHere.leftSec / 60)}:${String(nowHere.leftSec % 60).padStart(2, '0')}`
                    : `${nowHere.leftMin} min`}
                </span>
              </div>
            ) : null;
          const labelCls = `tt-time-col text-[10px] ${lc.cls}${nowHere && look.now.highlightLabel ? ' pt-now-hl' : ''}`;
          return (
            <tr key={period.id} style={{ height: `${pct}%` }}>
              {!labels ? null : lc.merged ? (
                <td colSpan={labelSpan} className={labelCls} style={labelStyle}>
                  <div dangerouslySetInnerHTML={{ __html: lc.html }} />
                  {labelNow}
                </td>
              ) : (
                <>
                  <td className={labelCls} style={labelStyle}>
                    <div dangerouslySetInnerHTML={{ __html: lc.html }} />
                    {labelNow}
                  </td>
                  <td style={{ padding: 0, verticalAlign: 'stretch' }} dangerouslySetInnerHTML={{ __html: lc.subHtml ?? '' }} />
                </>
              )}
              {dayIndices.map((di) => {
                const day = week.days[di];
                const slot = resolveSlot(binder, day, period);
                const plan = binder.cellPlans[cellKey(day.iso, period.id)];
                const isSelected =
                  selectedCell?.date === day.iso && selectedCell?.periodId === period.id;
                const isEditing =
                  editingCell?.date === day.iso && editingCell?.periodId === period.id;
                const canEdit = !binder.archived && !slot.exceptionKind;

                let bgStyle: React.CSSProperties = {};
                let extraClass = '';

                let clsCell = false;
                const empty = themed ? 'var(--th-empty)' : '#e2e4e8';
                if (slot.exceptionKind === 'full') {
                  bgStyle = { backgroundColor: period.id === 'AM' ? '#f6df00' : empty };
                } else if (slot.exceptionKind === 'cohort' || slot.exceptionKind === 'blocked') {
                  extraClass = 'c-cohort';
                } else if (period.kind === 'banner') {
                  if (period.id === 'AM') {
                    bgStyle = { backgroundColor: slot.banners.length > 0 ? soft('#fabe8f') : themed ? empty : '#d1d5db' };
                  } else {
                    bgStyle = { backgroundColor: slot.banners.length > 0 ? soft('#dbeafe') : themed ? empty : '#e2e8f0' };
                  }
                } else if (slot.course) {
                  if (themed) {
                    bgStyle = clsStyle(slot.course.color);
                    clsCell = true;
                  } else {
                    bgStyle = { backgroundColor: slot.course.color };
                    if (isDark(slot.course.color)) extraClass = 'cls-dark'; // light ink on a dark class colour
                  }
                } else {
                  bgStyle = { backgroundColor: empty };
                }

                const inkClass =
                  plan?.ink === 'red'
                    ? 'ink-red'
                    : plan?.ink === 'blue'
                      ? 'ink-blue'
                      : 'ink-pencil';
                const lines = (plan?.text ?? '').split('\n').filter(Boolean);

                return (
                  <td
                    key={day.iso}
                    className={`tt-slot ${extraClass} ${isSelected ? 'selected' : ''} ${
                      isEditing ? 'editing' : ''
                    }${dropKey === cellKey(day.iso, period.id) ? ' drop-target' : ''}${todayCol(day.iso, period.id)}${reminderSkips.includes(cellKey(day.iso, period.id)) ? ' no-reminder' : ''}`}
                    style={slot.replacedBy && slot.exceptionKind === 'blocked' ? { ...bgStyle, position: 'relative' } : bgStyle}
                    data-cls={clsCell ? '' : undefined}
                    data-cell={cellKey(day.iso, period.id)}
                    onClick={() => onSelectCell(day.iso, period.id)}
                    // Drag a lesson onto another lesson of the same class to move it (or swap the two)
                    draggable={canEdit && !isEditing && !!slot.courseId && !!(plan?.text.trim() || plan?.unit)}
                    onDragStart={(e) => {
                      if (isPrivate() || !slot.courseId) return e.preventDefault();
                      dragFrom = { date: day.iso, periodId: period.id, courseId: slot.courseId };
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', plainText(plan?.text ?? ''));
                    }}
                    onDragEnd={() => {
                      dragFrom = null;
                      setDropKey(null);
                    }}
                    onDragOver={(e) => {
                      const key = cellKey(day.iso, period.id);
                      if (!dragFrom || !canEdit || dragFrom.courseId !== slot.courseId || cellKey(dragFrom.date, dragFrom.periodId) === key) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dropKey !== key) setDropKey(key);
                    }}
                    onDragLeave={() => {
                      if (dropKey === cellKey(day.iso, period.id)) setDropKey(null);
                    }}
                    onDrop={(e) => {
                      const from = dragFrom;
                      dragFrom = null;
                      setDropKey(null);
                      if (!from) return;
                      e.preventDefault();
                      dropLesson(from, { date: day.iso, periodId: period.id });
                    }}
                    tabIndex={isEditing ? -1 : 0}
                    aria-label={cellLabel(day.dow, day.shortDate, period.label, slot.course?.code ?? slot.exceptionLabel ?? undefined, plan?.text)}
                    onFocus={(e) => {
                      if (e.target === e.currentTarget && !isSelected) onSelectCell(day.iso, period.id);
                    }}
                    onKeyDown={(e) => {
                      // Enter (or F2) opens the lesson, like a double-click
                      if (e.target !== e.currentTarget || !canEdit || (e.key !== 'Enter' && e.key !== 'F2')) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const r = e.currentTarget.getBoundingClientRect();
                      onStartEdit(day.iso, period.id, { top: r.top, bottom: r.bottom, left: r.left, width: r.width });
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMenu({ x: e.clientX, y: e.clientY, date: day.iso, periodId: period.id });
                    }}
                    onDoubleClick={(e) => {
                      if (!canEdit) return;
                      e.stopPropagation();
                      const r = e.currentTarget.getBoundingClientRect();
                      onStartEdit(day.iso, period.id, {
                        top: r.top,
                        bottom: r.bottom,
                        left: r.left,
                        width: r.width,
                      });
                    }}
                    data-date={day.iso}
                    data-period={period.id}
                  >
                    {slot.exceptionKind === 'full' && period.id === 'AM' ? (
                      <div className="slot-inner items-center justify-center text-center font-extrabold text-[9.5px] leading-tight text-[#1f2937]">
                        {slot.exceptionLabel}
                      </div>
                    ) : slot.exceptionKind === 'full' ? (
                      <div className="slot-inner opacity-35" />
                    ) : slot.replacedBy && slot.exceptionKind === 'blocked' ? (
                      <ReplacedSlot
                        ev={slot.replacedBy}
                        code={slot.course?.code ?? null}
                        planLine={plainText(plan?.text ?? '').trim().split('\n')[0] ?? ''}
                        canMove={!binder.archived && !!slot.course && !!(plan?.text.trim() || plan?.unit)}
                        onOpen={() => openEventEditor({ id: slot.replacedBy!.id, onDay: day.iso })}
                        onMove={() => moveReplaced(day.iso, period.id)}
                      />
                    ) : slot.exceptionKind === 'cohort' || slot.exceptionKind === 'blocked' ? (
                      <div className="slot-inner">
                        {slot.course && (
                          <div className="course-tag opacity-60 line-through">
                            <span>{slot.course.code}</span>
                          </div>
                        )}
                        <div className="text-[9.5px] font-bold text-amber-950 mt-0.5 leading-tight">
                          {slot.exceptionLabel}
                        </div>
                      </div>
                    ) : (
                      <div className="slot-inner">
                        {slot.events.map((ev) => (
                          <EventChip key={ev.id} ev={ev} onDay={day.iso} />
                        ))}
                        {slot.course ? (
                          <div
                            className="course-tag"
                            style={
                              slot.course.textColor && !themed ? { color: slot.course.textColor } : undefined
                            }
                          >
                            <span>{slot.course.code}</span>
                            <span className="flex items-center gap-1">
                              {plan?.seqFrom && !binder.archived && (
                                <button
                                  type="button"
                                  className="seq-remove"
                                  title={`Added from the 1/N on ${plan.seqFrom.slice(0, 10)} — click to remove`}
                                  aria-label="Remove this added sequence line"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const key = cellKey(day.iso, period.id);
                                    updateActiveBinder((b) => ({ ...b, cellPlans: removeSequenceLine(b, key) }));
                                  }}
                                  onDoubleClick={(e) => e.stopPropagation()}
                                >
                                  ✕
                                </button>
                              )}
                              {plan?.unit && binder.units?.[plan.unit.id] && (
                                <UnitTag binder={binder} unit={plan.unit} cellKey={cellKey(day.iso, period.id)} />
                              )}
                            </span>
                          </div>
                        ) : slot.notices.length > 0 ? (
                          <div className="text-[9.5px] font-extrabold text-[#1f2937] leading-tight mb-0.5">
                            {slot.notices.join(' · ')}
                          </div>
                        ) : null}

                        {isEditing ? (
                          <textarea
                            ref={inlineRef}
                            value={plan?.text ?? ''}
                            onChange={(e) =>
                              updateCellPlan(day.iso, period.id, { text: e.target.value })
                            }
                            onKeyDown={(e) => {
                              const mod = e.metaKey || e.ctrlKey;
                              const save = (t: string) => updateCellPlan(day.iso, period.id, { text: t });
                              if (e.key === 'Escape' || (mod && e.key === 'Enter')) {
                                e.preventDefault();
                                onStopEdit();
                              } else if (e.key === 'Tab') {
                                e.preventDefault();
                                onTabEdit?.(e.shiftKey ? -1 : 1);
                              } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'k') {
                                // ⌘K adds a link while editing (outside the editor it opens search)
                                e.preventDefault();
                                e.stopPropagation();
                                window.dispatchEvent(new Event('mvp-editor-link'));
                              } else if (mod && e.key === 'Backspace') {
                                e.preventDefault();
                                window.dispatchEvent(new Event('mvp-editor-clear'));
                              } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'b') {
                                e.preventDefault();
                                editActiveTextarea((v, a, b) => toggleWrap(v, a, b, 'bold'), save);
                              } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'i') {
                                e.preventDefault();
                                editActiveTextarea((v, a, b) => toggleWrap(v, a, b, 'italic'), save);
                              } else if (mod && e.shiftKey && e.key.toLowerCase() === 'x') {
                                e.preventDefault();
                                editActiveTextarea((v, a, b) => toggleWrap(v, a, b, 'strike'), save);
                              } else if (mod && e.shiftKey && e.key.toLowerCase() === 'h') {
                                e.preventDefault();
                                editActiveTextarea((v, a, b) => toggleWrap(v, a, b, 'mark'), save);
                              } else if (e.key === 'Enter' && !e.shiftKey && !mod) {
                                const ta = e.currentTarget;
                                if (ta.selectionStart !== ta.selectionEnd) return;
                                const res = continueList(ta.value, ta.selectionStart);
                                if (res) {
                                  e.preventDefault();
                                  editActiveTextarea(() => res, save);
                                }
                              }
                            }}
                            onClick={(e) => e.stopPropagation()}
                            placeholder="Type lesson note…"
                            className={`inline-cell-editor ${inkClass}`}
                          />
                        ) : (
                          <div className="flex-1 overflow-hidden">
                            {lines.map((line, i) => {
                              const cls = [
                                'note-line',
                                inkClass,
                                plan?.circled && i === 0 ? 'marker-circled' : '',
                                plan?.strike ? 'marker-strike' : '',
                                plan?.seqFrom && i === 0 ? 'seq-added' : '',
                              ]
                                .filter(Boolean)
                                .join(' ');
                              return (
                                <div key={i} className="my-0.5">
                                  <span className={cls}>
                                    <RichLine line={line} prefix={plan?.star && i === 0 ? '★ ' : undefined} />
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {slot.course && !isEditing && (() => {
                          const due = lessonTasks.get(lessonTaskKey(cellKey(day.iso, period.id), slot.courseId!));
                          if (!due?.length) return null;
                          const late = due.some((t) => isLate(t, today));
                          return (
                            <button
                              type="button"
                              className={`lesson-task-badge${late ? ' late' : ''}`}
                              title={`Task${due.length > 1 ? 's' : ''} due: ${due.map((t) => t.text).join(' · ')} (click to see ${slot.course!.code} tasks)`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setNotesTab('tasks');
                                const id = slot.course!.id;
                                window.setTimeout(() => window.dispatchEvent(new CustomEvent('mvp-show-tasks', { detail: id })), 0);
                              }}
                              onDoubleClick={(e) => e.stopPropagation()}
                            >
                              🔔 <span>{due.length > 1 ? `${due.length} tasks: ${due[0].text}` : due[0].text}{late ? ' · late' : ''}</span>
                            </button>
                          );
                        })()}
                      </div>
                    )}
                    {canEdit && !isEditing && !!plan?.text.trim() && (
                      <button
                        type="button"
                        className="cell-trash"
                        title="Clear this lesson (Undo brings it back)"
                        aria-label="Clear this lesson"
                        onClick={(e) => {
                          e.stopPropagation();
                          window.dispatchEvent(
                            new CustomEvent('mvp-ask-clear', { detail: { date: day.iso, periodId: period.id } }),
                          );
                        }}
                        onDoubleClick={(e) => e.stopPropagation()}
                      >
                        <Trash2 className="w-3 h-3" strokeWidth={2.2} />
                      </button>
                    )}
                    {nowHere && day.iso === today && !slot.exceptionKind && (
                      <NowOverlay
                        look={look}
                        info={nowHere}
                        end={times.end}
                        clock={clock}
                        nowMin={nowMin}
                        colour={nowColour(look, nowHere, slot.course && themed ? undefined : slot.course?.color)}
                        withLabel={look.now.labelPlace === 'lesson' || !labels}
                      />
                    )}
                    {nextUp && nextUp.periodId === period.id && day.iso === today && (
                      <NextUpChip inMin={nextUp.inMin} colour={nowColour(look, null)} />
                    )}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
    </>
  );
};

interface NotesPanelProps {
  binder: AcademicYearBinder;
  week: ResolvedWeek;
  /** Phone view: always show this side (its own tab at the bottom) without the Notes | Tasks switch. */
  forceTab?: 'notes' | 'tasks';
}

export const WeeklyNotesPanel: React.FC<NotesPanelProps> = ({ binder, week, forceTab }) => {
  const addWeeklyNote = usePlannerStore((s) => s.addWeeklyNote);
  const updateWeeklyNote = usePlannerStore((s) => s.updateWeeklyNote);
  const deleteWeeklyNote = usePlannerStore((s) => s.deleteWeeklyNote);
  const editNotesAndTasks = usePlannerStore((s) => s.editNotesAndTasks);
  const savedTab = usePlannerStore((s) => s.workspace.uiPreferences.notesTab ?? 'notes');
  const notesTab = forceTab ?? savedTab;
  const touchEdit = useTouchEdit();
  const notesDisplay = usePlannerStore((s) => s.workspace.uiPreferences.notesDisplay ?? DEFAULT_NOTES_DISPLAY);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [ink, setInk] = useState<InkTone>('blue');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const notes = notesForWeek(binder, week.mondayIso);
  const saveEdit = (id: string, isPinned: boolean, text: string) => {
    if (!text.trim()) return;
    if (isPinned) editNotesAndTasks((b) => updatePinnedNote(b, id, text.trim()));
    else updateWeeklyNote(week.mondayIso, id, text.trim());
  };

  const handleSave = () => {
    if (draft.trim()) {
      addWeeklyNote(week.mondayIso, draft.trim(), ink);
      setDraft('');
      setAdding(false);
    }
  };

  const TILT = ['-1.6deg', '1.2deg', '-0.8deg', '1.6deg'];
  const isList = notesDisplay.mode === 'list';
  const noteClass = isList ? 'note-list-item' : 'sticky-note';
  const lookFor = (i: number): React.CSSProperties =>
    isList
      ? {}
      : {
          transform: notesDisplay.tilt === 'straight' ? 'none' : `rotate(${TILT[i % TILT.length]})`,
          background:
            notesDisplay.mode === 'palette'
              ? notesDisplay.palette[i % notesDisplay.palette.length]
              : notesDisplay.color,
        };
  const inkClass = (t: InkTone) => (t === 'red' ? 'ink-red' : t === 'blue' ? 'ink-blue' : 'ink-pencil');

  const inkPicker = (value: InkTone, onChange: (t: InkTone) => void) => (
    <div className="flex items-center gap-1">
      {(['pencil', 'blue', 'red'] as InkTone[]).map((tone) => (
        <button
          key={tone}
          type="button"
          onClick={() => onChange(tone)}
          className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
            tone === 'pencil' ? 'bg-[#3a3f47]' : tone === 'blue' ? 'bg-[#1648a8]' : 'bg-[#c02323]'
          } ${value === tone ? 'ring-2 ring-offset-1 ring-blue-500' : ''}`}
          aria-label={`${tone} ink`}
        />
      ))}
    </div>
  );

  return (
    <div className={`notes-panel ${notesDisplay.tilt === 'straight' ? 'notes-straight' : ''}`}>
      {!forceTab && <NotesHeading />}
      {notesTab === 'tasks' ? (
        <TasksPanel binder={binder} />
      ) : (
      <div className="notes-panel-body">
        {notes.map(({ note: n, pinned }, i) => {
          const look = lookFor(i);
          if (editingId === n.id) {
            return (
              <div key={n.id} className={noteClass} style={look}>
                <textarea
                  rows={3}
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  className={`sticky-textarea ${inkClass(n.ink)}`}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setEditingId(null);
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      saveEdit(n.id, !!pinned, editDraft);
                      setEditingId(null);
                    }
                  }}
                />
                <div className="flex justify-end gap-1 mt-1">
                  <button type="button" onClick={() => setEditingId(null)} className="sticky-btn">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      saveEdit(n.id, !!pinned, editDraft);
                      setEditingId(null);
                    }}
                    className="sticky-btn sticky-btn-primary"
                  >
                    Save
                  </button>
                </div>
              </div>
            );
          }
          return (
            <div
              key={n.id}
              className={`${noteClass} group ${inkClass(n.ink)}${pinned ? ' note-pinned' : ''}`}
              style={look}
              onDoubleClick={() => {
                if (binder.archived) return;
                setEditingId(n.id);
                setEditDraft(n.text);
              }}
              onClick={(e) => {
                // Phones: one tap edits (not on the pin or delete buttons)
                if (!touchEdit || binder.archived || (e.target as HTMLElement).closest('button')) return;
                setEditingId(n.id);
                setEditDraft(n.text);
              }}
              title={touchEdit ? undefined : 'Double-click to edit'}
              tabIndex={binder.archived ? undefined : 0}
              role={binder.archived ? undefined : 'button'}
              aria-label={binder.archived ? undefined : `Note: ${n.text.slice(0, 120)}. Enter to edit.`}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || binder.archived || e.key !== 'Enter') return;
                e.preventDefault();
                setEditingId(n.id);
                setEditDraft(n.text);
              }}
            >
              <span className="whitespace-pre-wrap break-words">{n.text}</span>
              {pinned && <span className="note-pinned-since">Pinned since {dueLabel(pinned.since).slice(4)} · every week</span>}
              {!binder.archived ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      editNotesAndTasks((b) =>
                        pinned ? unpinNote(b, week.mondayIso, n.id) : pinNote(b, week.mondayIso, n.id),
                      )
                    }
                    className={`note-pin${pinned ? ' on' : ''}`}
                    title={pinned ? 'Unpin (keep it on this week only)' : 'Pin to every week'}
                    aria-label={pinned ? 'Unpin note' : 'Pin note to every week'}
                  >
                    <Pin className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      pinned
                        ? editNotesAndTasks((b) => deletePinnedNote(b, n.id))
                        : deleteWeeklyNote(week.mondayIso, n.id)
                    }
                    className="note-trash"
                    title="Delete note"
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </>
              ) : (
                pinned && <Pin className="note-pin on w-3 h-3" aria-label="Pinned" />
              )}
            </div>
          );
        })}

        {!binder.archived &&
          (adding ? (
            <div className={noteClass} style={lookFor(notes.length)}>
              <textarea
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Reminder for this week…"
                className={`sticky-textarea ${inkClass(ink)}`}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSave();
                  if (e.key === 'Escape') setAdding(false);
                }}
              />
              <div className="flex items-center justify-between gap-1 mt-1">
                {inkPicker(ink, setInk)}
                <div className="flex gap-1">
                  <button type="button" onClick={() => setAdding(false)} className="sticky-btn">
                    Cancel
                  </button>
                  <button type="button" onClick={handleSave} className="sticky-btn sticky-btn-primary">
                    Stick
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className={isList ? 'note-list-add' : 'sticky-add'}>
              {isList ? '+ add a note' : '+ stick a note'}
            </button>
          ))}
      </div>
      )}
    </div>
  );
};
