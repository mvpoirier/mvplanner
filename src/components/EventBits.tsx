// Small pieces of Events and break notes on the timetable (v1.23.0): event chips, a lesson an
// event replaced, the break-note box, and the right-click menu on a lesson or break.

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AcademicYearBinder, PlannerEvent } from '../types/planner';
import { cellKey } from '../types/planner';
import { resolveSlot, type ResolvedWeek } from '../engine/cycleEngine';
import { eventLabel } from '../engine/events';
import { plainText } from '../engine/richText';
import { openEventEditor } from './EventEditor';
import { usePlannerStore } from '../store/usePlannerStore';
import { copyCell, copyDayOf, copyWeekOf, pasteAt, useLessonClip } from './LessonClipboard';
import { enterKey, modKey } from '../platform/keys';

export interface CellMenuState {
  x: number;
  y: number;
  date: string;
  periodId: string;
}

/** A coloured chip on a lesson: the lesson stays. Click to edit the event. */
export const EventChip: React.FC<{ ev: PlannerEvent; onDay: string; className?: string }> = ({ ev, onDay, className }) => (
  <button
    type="button"
    className={`ev-chip${className ? ` ${className}` : ''}`}
    style={{ '--ev': ev.color } as React.CSSProperties}
    title={`${eventLabel(ev)}${ev.place ? ` · ${ev.place}` : ''} (click to edit)`}
    onClick={(e) => {
      e.stopPropagation();
      openEventEditor({ id: ev.id, onDay });
    }}
    onDoubleClick={(e) => e.stopPropagation()}
  >
    <span>
      {eventLabel(ev)}
      {ev.place ? ` · ${ev.place}` : ''}
    </span>
  </button>
);

/** A lesson an event replaced: hatched in the event's colour, the plan kept, and a Move button. */
export const ReplacedSlot: React.FC<{
  ev: PlannerEvent;
  code: string | null;
  planLine: string;
  canMove: boolean;
  onOpen: () => void;
  onMove: () => void;
}> = ({ ev, code, planLine, canMove, onOpen, onMove }) => (
  <div
    className="ev-replaced"
    style={{ '--ev': ev.color } as React.CSSProperties}
    title={`${eventLabel(ev)} (click to edit the event)`}
    onClick={(e) => {
      e.stopPropagation();
      onOpen();
    }}
    onDoubleClick={(e) => e.stopPropagation()}
  >
    <div className="ev-title">{eventLabel(ev)}</div>
    <div className="ev-sub">
      {code ? (
        <>
          Lesson cancelled · <s>{code}</s>
        </>
      ) : (
        'Replaces this slot'
      )}
      {ev.place ? ` · ${ev.place}` : ''}
    </div>
    {planLine && <div className="ev-plan">{planLine}</div>}
    {canMove && (
      <button
        type="button"
        className="ev-move"
        onClick={(e) => {
          e.stopPropagation();
          onMove();
        }}
      >
        ↪ Move plan to next {code} lesson
      </button>
    )}
  </div>
);

/** A lesson that doesn't happen (its year group is out, or part of the day is blocked): the plan kept, and a Move button. */
export const CancelledLesson: React.FC<{
  label: string | null;
  code: string | null;
  planLine: string;
  canMove: boolean;
  onMove: () => void;
}> = ({ label, code, planLine, canMove, onMove }) => (
  <>
    {code && (
      <div className="course-tag opacity-60 line-through">
        <span>{code}</span>
      </div>
    )}
    <div className="text-[9.5px] font-bold text-amber-950 mt-0.5 leading-tight">{label}</div>
    {planLine && <div className="cancelled-plan">{planLine}</div>}
    {canMove && (
      <button
        type="button"
        className="ev-move cancelled-move"
        onClick={(e) => {
          e.stopPropagation();
          onMove();
        }}
      >
        ↪ Move plan to next {code} lesson
      </button>
    )}
  </>
);

/** The box for typing a break note. Enter or clicking away saves, Esc cancels; 🔔 = remind me. */
export const BreakNoteInput: React.FC<{
  initial: string;
  remind: boolean;
  onSave: (text: string, remind: boolean) => void;
  onCancel: () => void;
}> = ({ initial, remind: remindAtStart, onSave, onCancel }) => {
  const [text, setText] = useState(initial);
  const [remind, setRemind] = useState(remindAtStart);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save) onSave(text.trim(), remind);
    else onCancel();
  };
  return (
    <>
      <input
        ref={ref}
        className="tt-break-input"
        value={text}
        placeholder="Quick note, e.g. Meet Sam re: coursework"
        aria-label="Break note"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') finish(true);
          if (e.key === 'Escape') finish(false);
        }}
        onBlur={(e) => {
          if ((e.relatedTarget as HTMLElement | null)?.classList.contains('tt-break-bell')) return;
          finish(true);
        }}
        onDoubleClick={(e) => e.stopPropagation()}
      />
      <button
        type="button"
        className={`tt-break-bell${remind ? ' on' : ''}`}
        title={remind ? 'Reminder on: tap to turn off' : 'Remind me when the break starts'}
        aria-pressed={remind}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          setRemind((r) => !r);
          ref.current?.focus();
        }}
      >
        🔔
      </button>
    </>
  );
};

/**
 * Right-click (long-press on a phone) on a lesson or break. Since v1.29.0 a lesson's menu has
 * everything you can do with it: edit, copy and paste, bump, plan a unit or add an event,
 * turn its reminder off and clear it.
 */
export const CellMenu: React.FC<{
  menu: CellMenuState;
  binder: AcademicYearBinder;
  week: ResolvedWeek;
  reminderSkips: string[];
  onClose: () => void;
  onWriteBreak: (key: string) => void;
  onToggleSkip: (key: string, label: string) => void;
  onMove: (date: string, periodId: string) => void;
  onBreakBell: (date: string, periodId: string, on: boolean) => void;
  /** Open the lesson for typing (the binder's inline editor, or the phone's lesson sheet). */
  onEdit?: (date: string, periodId: string) => void;
  /** Phone: no keyboard hints. */
  compact?: boolean;
}> = ({ menu, binder, week, reminderSkips, onClose, onWriteBreak, onToggleSkip, onMove, onBreakBell, onEdit, compact }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: menu.x, top: menu.y });
  const [bumpOpen, setBumpOpen] = useState(false);
  const clip = useLessonClip((st) => st.clip);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      left: Math.max(6, Math.min(menu.x, window.innerWidth - r.width - 6)),
      top: Math.max(6, Math.min(menu.y, window.innerHeight - r.height - 6)),
    });
    if (!el.contains(document.activeElement)) el.querySelector<HTMLButtonElement>('button')?.focus();
  }, [menu.x, menu.y, bumpOpen]);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const t = setTimeout(() => document.addEventListener('pointerdown', onDown), 0);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onClose);
    return () => {
      clearTimeout(t);
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  const day = week.days.find((d) => d.iso === menu.date);
  const period = binder.periods.find((p) => p.id === menu.periodId);
  if (!day || !period) return null;
  const slot = resolveSlot(binder, day, period);
  const key = cellKey(day.iso, period.id);
  const plan = binder.cellPlans[key];
  const note = plainText(plan?.text ?? '').trim();
  const evs = [...(slot.replacedBy ? [slot.replacedBy] : []), ...slot.events];
  const writable = !binder.archived && slot.exceptionKind !== 'full';
  const where = `${day.dow} ${day.shortDate} · ${period.label}`;
  const remindable = !!slot.course || slot.banners.length > 0 || (period.kind === 'divider' && !!note);
  const skipped = reminderSkips.includes(key);
  const act = (fn: () => void) => () => {
    onClose();
    fn();
  };

  // A lesson (or free period) you can type in: the full menu
  const lesson = period.kind !== 'divider' && writable && !slot.exceptionKind;
  const hasWords = !!note;
  const course = lesson ? slot.course : null;
  const canBump = !!course && (hasWords || !!plan?.unit);
  const k = (keys: string) => <span className="k">{keys}</span>;
  const bump = (scope: 'next' | 'blank' | 'term') =>
    act(() => {
      if (slot.courseId) usePlannerStore.getState().bumpCourseForward(slot.courseId, day.iso, period.id, scope);
    });
  const pasteLabel = clip?.kind === 'day' ? 'Paste day here' : clip?.kind === 'week' ? 'Paste week here' : 'Paste';

  // Drawn on the page itself: the desk behind the binder has its own scroll and depth, which would shift the menu
  return createPortal(
    <div ref={ref} className="cell-menu" role="menu" aria-label={where} style={pos}>
      <div className="head">{where}</div>
      {lesson && (
        <>
          {onEdit && (
            <button type="button" role="menuitem" onClick={act(() => onEdit(day.iso, period.id))}>
              ✏️ {compact ? 'Open' : 'Edit'}
              {!compact && k(enterKey())}
            </button>
          )}
          {hasWords && (
            <button type="button" role="menuitem" onClick={act(() => copyCell(day.iso, period.id))}>
              📋 Copy{!compact && k(`${modKey()}C`)}
            </button>
          )}
          {clip && (
            <button type="button" role="menuitem" onClick={act(() => pasteAt(day.iso, period.id))}>
              📥 {pasteLabel}
              {!compact && k(`${modKey()}V`)}
            </button>
          )}
          <button type="button" role="menuitem" onClick={act(() => copyDayOf(day.iso))}>
            🗓 Copy the whole day
          </button>
          <button type="button" role="menuitem" onClick={act(() => copyWeekOf(day.iso))}>
            🗂 Copy the whole week
          </button>
          <hr />
          {canBump && (
            <>
              <button type="button" role="menuitem" aria-expanded={bumpOpen} onClick={() => setBumpOpen((o) => !o)}>
                ⤵ Bump…{k(bumpOpen ? '▴' : '▾')}
              </button>
              {bumpOpen && (
                <>
                  <button type="button" role="menuitem" className="sub" disabled={!hasWords} onClick={bump('next')}>
                    Text to next lesson
                  </button>
                  <button type="button" role="menuitem" className="sub" disabled={!hasWords} onClick={bump('blank')}>
                    Text to next blank lesson
                  </button>
                  <button type="button" role="menuitem" className="sub" onClick={bump('term')}>
                    Move all lessons from here
                  </button>
                </>
              )}
            </>
          )}
          {course && (
            <button
              type="button"
              role="menuitem"
              onClick={act(() => window.dispatchEvent(new CustomEvent('mvp-plan-unit', { detail: { courseId: course.id, key } })))}
            >
              🏷 Plan a unit from here…
            </button>
          )}
        </>
      )}
      {!binder.archived && day.inBinderRange && (
        <button type="button" role="menuitem" onClick={act(() => openEventEditor({ date: day.iso, periodId: period.id }))}>
          📅 Add event here…
        </button>
      )}
      {evs.map((ev) => (
        <button key={ev.id} type="button" role="menuitem" onClick={act(() => openEventEditor({ id: ev.id, onDay: day.iso }))}>
          ✏️ Edit “{eventLabel(ev)}”
        </button>
      ))}
      {slot.exceptionKind && slot.course && !binder.archived && (plan?.text.trim() || plan?.unit) && (
        <button type="button" role="menuitem" onClick={act(() => onMove(day.iso, period.id))}>
          ↪ Move plan to next {slot.course.code} lesson
        </button>
      )}
      {period.kind === 'divider' && writable && (
        <>
          <hr />
          <button type="button" role="menuitem" onClick={act(() => onWriteBreak(key))}>
            📝 {note ? 'Edit the note' : 'Write a note'}
          </button>
          {note && (
            <button type="button" role="menuitem" onClick={act(() => onBreakBell(day.iso, period.id, !plan?.remind))}>
              🔔 {plan?.remind ? 'Stop reminding me' : 'Remind me when the break starts'}
            </button>
          )}
        </>
      )}
      {remindable && slot.exceptionKind !== 'full' && (
        <>
          <hr />
          <button type="button" role="menuitem" onClick={act(() => onToggleSkip(key, where))}>
            {skipped ? '🔔 Turn the reminder back on' : '🔕 No reminder here'}
          </button>
        </>
      )}
      {lesson && hasWords && (
        <button
          type="button"
          role="menuitem"
          className="danger"
          onClick={act(() => window.dispatchEvent(new CustomEvent('mvp-ask-clear', { detail: { date: day.iso, periodId: period.id } })))}
        >
          🗑 Clear this lesson{!compact && k('⌫')}
        </button>
      )}
    </div>,
    document.body,
  );
};
