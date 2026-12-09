// Phone view: tapping a lesson slides this editor up from the bottom. The same tools as the
// binder's lesson editor (style, lists, star, circle, ink, Bump, Unit, Clear) plus that lesson's tasks.

import React, { useEffect, useRef, useState } from 'react';
import { Check, Redo2, Trash2, Undo2, X } from 'lucide-react';
import { cellKey, type AcademicYearBinder, type InkTone } from '../../types/planner';
import { resolveSlot, type ResolvedSchedule } from '../../engine/cycleEngine';
import { timesFor } from '../../engine/todayAgenda';
import { phoneDayTitle } from '../../engine/phoneDay';
import { useClockFormat } from '../../periods/usePeriodLook';
import { clockText } from '../../periods/format';
import { continueList, setList, toggleWrap, type WrapStyle } from '../../engine/richText';
import { addTask, lessonTaskKey, tasksByLesson } from '../../engine/tasks';
import { usePlannerStore, type SelectedCell } from '../../store/usePlannerStore';
import { editActiveTextarea } from '../FloatingEditBar';
import { TaskRow, useTaskActions } from '../TasksPanel';
import type { BumpScope } from '../../engine/smartBumpEngine';
import { useModal } from '../../hooks/useModal';
import { EventChip } from '../EventBits';
import { openEventEditor } from '../EventEditor';

interface PhoneLessonSheetProps {
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  cell: SelectedCell;
  onDone: () => void;
  onPlanUnit: (courseId: string, key: string) => void;
}

const INKS: [InkTone, string, string][] = [
  ['pencil', 'Black ink', '#111827'],
  ['blue', 'Blue ink', '#1648a8'],
  ['red', 'Red ink', '#c02323'],
];

export const PhoneLessonSheet: React.FC<PhoneLessonSheetProps> = ({ binder, schedule, cell, onDone, onPlanUnit }) => {
  const clock = useClockFormat();
  const updateCellPlan = usePlannerStore((s) => s.updateCellPlan);
  const bumpCourseForward = usePlannerStore((s) => s.bumpCourseForward);
  const moveReplaced = usePlannerStore((s) => s.moveReplacedLesson);
  const pinCellToWeeklyNotes = usePlannerStore((s) => s.pinCellToWeeklyNotes);
  const undo = usePlannerStore((s) => s.undo);
  const redo = usePlannerStore((s) => s.redo);
  const canUndo = usePlannerStore((s) => s.past.length > 0);
  const canRedo = usePlannerStore((s) => s.future.length > 0);
  const showToast = usePlannerStore((s) => s.showToast);
  const { edit, tick } = useTaskActions();
  const [menu, setMenu] = useState<'bump' | 'unit' | 'clear' | null>(null);
  const [newTask, setNewTask] = useState<string | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const drag = useRef<number | null>(null);
  const sheetRef = useModal<HTMLDivElement>(true, onDone);

  const day = schedule.daysByIso[cell.date];
  const pi = binder.periods.findIndex((p) => p.id === cell.periodId);
  const period = binder.periods[pi];

  // Put the caret at the end when the sheet opens (the keyboard comes up on a tap in the box)
  useEffect(() => {
    const ta = taRef.current;
    if (ta) ta.setSelectionRange(ta.value.length, ta.value.length);
  }, [cell.date, cell.periodId]);

  if (!day || !period) return null;
  const slot = resolveSlot(binder, day, period);
  const key = cellKey(cell.date, cell.periodId);
  const plan = binder.cellPlans[key];
  const readOnly = binder.archived || !!slot.exceptionKind; // same rule as the binder
  const { start, end } = timesFor(binder.periods, pi);
  const canBump = !readOnly && !!slot.courseId && slot.course?.category !== 'duty' && period.kind === 'period';
  const hasText = !!plan?.text.trim();
  const ink = plan?.ink ?? 'pencil';
  const inkClass = ink === 'red' ? 'ink-red' : ink === 'blue' ? 'ink-blue' : 'ink-pencil';
  const due = slot.course ? (tasksByLesson(binder).get(lessonTaskKey(key, slot.courseId!)) ?? []) : [];
  const evs = [...(slot.replacedBy ? [slot.replacedBy] : []), ...slot.events];

  const save = (text: string) => updateCellPlan(cell.date, cell.periodId, { text });
  const wrap = (style: WrapStyle) => editActiveTextarea((v, s, e) => toggleWrap(v, s, e, style), save);
  const list = (kind: 'bullet' | 'number') => editActiveTextarea((v, s, e) => setList(v, s, e, kind), save);
  const bump = (scope: BumpScope) => {
    if (!slot.courseId) return;
    bumpCourseForward(slot.courseId, cell.date, cell.periodId, scope);
    setMenu(null);
    onDone();
  };
  // Keep the text box's selection when a toolbar button is tapped
  const keepFocus = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault();

  const title = [
    period.label,
    slot.course?.code ?? (slot.notices.length ? slot.notices.join(' · ') : period.kind === 'period' ? 'Free' : ''),
  ]
    .filter(Boolean)
    .join(' · ');
  const sub = [
    phoneDayTitle(day),
    start && end ? `${clockText(start, clock)}–${clockText(end, clock)}` : start ? clockText(start, clock) : null,
    day.cycleLetter ? `Day ${day.cycleLetter} (${day.occurrenceTag})` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="ph-sheet-wrap">
      <div className="ph-sheet-dim" onClick={onDone} aria-hidden />
      <div
        ref={sheetRef}
        className="ph-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Lesson: ${title}`}
      >
        <div
          className="ph-sheet-grab"
          onTouchStart={(e) => (drag.current = e.touches[0].clientY)}
          onTouchEnd={(e) => {
            if (drag.current !== null && e.changedTouches[0].clientY - drag.current > 60) onDone();
            drag.current = null;
          }}
          aria-hidden
        />
        <div className="ph-sheet-head">
          <span className="ph-sheet-swatch" style={{ background: slot.course?.color ?? '#cbd5e1' }} />
          <div className="min-w-0 flex-1">
            <div className="ph-sheet-title">{title}</div>
            <div className="ph-sheet-sub">{sub}</div>
          </div>
          <button type="button" className="ph-icon-btn" onClick={onDone} aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {(slot.exceptionKind || binder.archived) && (
          <div className="ph-sheet-flag">
            {binder.archived ? 'Archived timetable: read only.' : `${slot.exceptionLabel ?? 'Changed for this day'}: read only.`}
          </div>
        )}

        {(evs.length > 0 || (!binder.archived && slot.exceptionKind !== 'full')) && (
          <div className="ph-sheet-events">
            {evs.map((ev) => (
              <EventChip key={ev.id} ev={ev} onDay={cell.date} className="ph-ev-chip" />
            ))}
            {slot.replacedBy && slot.course && !binder.archived && (plan?.text.trim() || plan?.unit) && (
              <button type="button" className="ph-ev-add" onClick={() => moveReplaced(cell.date, cell.periodId)}>
                ↪ Move plan to next {slot.course.code} lesson
              </button>
            )}
            {!binder.archived && slot.exceptionKind !== 'full' && (
              <button type="button" className="ph-ev-add" onClick={() => openEventEditor({ date: cell.date, periodId: cell.periodId })}>
                📅 Add event here
              </button>
            )}
          </div>
        )}

        <textarea
          ref={taRef}
          className={`inline-cell-editor ph-sheet-text ${inkClass}`}
          value={plan?.text ?? ''}
          readOnly={readOnly}
          placeholder={readOnly ? '' : period.kind === 'divider' ? 'Quick note, e.g. Meet Sam re: coursework' : 'Lesson note…'}
          onChange={(e) => save(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              const ta = e.currentTarget;
              if (ta.selectionStart !== ta.selectionEnd) return;
              const res = continueList(ta.value, ta.selectionStart);
              if (res) {
                e.preventDefault();
                editActiveTextarea(() => res, save);
              }
            }
          }}
          rows={4}
        />

        {!readOnly && (
          <div className="ph-sheet-tools" role="toolbar" aria-label="Style">
            <button type="button" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => wrap('bold')} aria-label="Bold">
              <b>B</b>
            </button>
            <button type="button" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => wrap('italic')} aria-label="Italic">
              <i>I</i>
            </button>
            <button type="button" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => wrap('strike')} aria-label="Strikethrough">
              <s>S</s>
            </button>
            <button type="button" className="hl" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => wrap('mark')} aria-label="Highlight">
              H
            </button>
            <button type="button" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => list('bullet')} aria-label="Bulleted list">
              •
            </button>
            <button type="button" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => list('number')} aria-label="Numbered list">
              1.
            </button>
            <button
              type="button"
              className={plan?.star ? 'on' : ''}
              onClick={() => updateCellPlan(cell.date, cell.periodId, { star: !plan?.star })}
              aria-pressed={!!plan?.star}
              aria-label="Star"
            >
              ★
            </button>
            <button
              type="button"
              className={plan?.circled ? 'on' : ''}
              onClick={() => updateCellPlan(cell.date, cell.periodId, { circled: !plan?.circled })}
              aria-pressed={!!plan?.circled}
              aria-label="Circle the first line"
            >
              ◯
            </button>
            <span className="ph-sheet-inks">
              {INKS.map(([tone, label, color]) => (
                <button
                  key={tone}
                  type="button"
                  className={`ink${ink === tone ? ' on' : ''}`}
                  style={{ background: color }}
                  onClick={() => updateCellPlan(cell.date, cell.periodId, { ink: tone })}
                  aria-pressed={ink === tone}
                  aria-label={label}
                />
              ))}
            </span>
          </div>
        )}

        {slot.course && slot.course.category === 'class' && (
          <div className="ph-sheet-tasks">
            <div className="ph-section">TASKS FOR THIS LESSON</div>
            {due.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                binder={binder}
                readOnly={binder.archived}
                onTick={tick}
                onDragStart={() => undefined}
                onDropBefore={() => undefined}
              />
            ))}
            {!binder.archived &&
              (newTask === null ? (
                <button type="button" className="ph-link-btn" onClick={() => setNewTask('')}>
                  ＋ Add a task due this lesson
                </button>
              ) : (
                <form
                  className="ph-sheet-newtask"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newTask.trim()) {
                      edit((b) => addTask(b, { text: newTask, cat: slot.courseId!, due: cell.date, dueKey: key }));
                      showToast('Task added. It shows on this lesson and in Tasks.');
                    }
                    setNewTask(null);
                  }}
                >
                  <input
                    autoFocus
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    placeholder="What needs doing?"
                    aria-label="New task"
                  />
                  <button type="submit" disabled={!newTask.trim()}>
                    Add
                  </button>
                </form>
              ))}
          </div>
        )}

        {!readOnly && (
          <div className="ph-sheet-actions">
            {canBump && (
              <span className="relative">
                <button type="button" onClick={() => setMenu(menu === 'bump' ? null : 'bump')} aria-haspopup="menu">
                  ⤳ Bump
                </button>
                {menu === 'bump' && (
                  <div className="ph-menu" role="menu">
                    <button type="button" disabled={!hasText} onClick={() => bump('next')}>
                      Text to next lesson
                    </button>
                    <button type="button" disabled={!hasText} onClick={() => bump('blank')}>
                      Text to next blank lesson
                    </button>
                    <button type="button" onClick={() => bump('term')}>
                      Move all lessons from here
                    </button>
                  </div>
                )}
              </span>
            )}
            {canBump && (
              <button
                type="button"
                onClick={() => {
                  onDone();
                  onPlanUnit(slot.courseId!, key);
                }}
              >
                🏷 Unit
              </button>
            )}
            {hasText && (
              <button
                type="button"
                className={plan?.pinNote ? 'on' : ''}
                onClick={() =>
                  pinCellToWeeklyNotes(
                    schedule.weeks.find((w) => w.days.some((d) => d.iso === cell.date))?.mondayIso ?? cell.date,
                    cell.date,
                    cell.periodId,
                    `${day.dow} ${period.label} ${slot.course?.code ?? ''}`.trim(),
                  )
                }
                title="Copy to this week's Notes"
              >
                → Notes
              </button>
            )}
            <span className="relative">
              <button
                type="button"
                disabled={!hasText}
                onClick={() => setMenu(menu === 'clear' ? null : 'clear')}
                aria-label="Clear this lesson"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              {menu === 'clear' && (
                <div className="ph-menu right" role="alertdialog" aria-label="Clear this lesson?">
                  <div className="px-2 py-1 font-bold">Clear this lesson?</div>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      save('');
                      setMenu(null);
                      showToast('Lesson cleared. Tap Undo to undo.');
                    }}
                  >
                    Clear
                  </button>
                  <button type="button" onClick={() => setMenu(null)}>
                    Cancel
                  </button>
                </div>
              )}
            </span>
            <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo">
              <Undo2 className="w-4 h-4" />
            </button>
            <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo">
              <Redo2 className="w-4 h-4" />
            </button>
            {period.kind === 'divider' && (
              <button
                type="button"
                aria-pressed={!!plan?.remind}
                disabled={!hasText}
                onClick={() => updateCellPlan(cell.date, cell.periodId, { remind: !plan?.remind })}
              >
                {plan?.remind ? '🔔 Reminder on' : '🔕 Remind me'}
              </button>
            )}
            <button type="button" className="done" onClick={onDone}>
              <Check className="w-4 h-4" strokeWidth={3} /> Done
            </button>
          </div>
        )}
        {readOnly && (
          <div className="ph-sheet-actions">
            <button type="button" className="done" onClick={onDone}>
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
