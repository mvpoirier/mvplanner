// Small pieces of Events and break notes on the timetable (v1.23.0): event chips, a lesson an
// event replaced, the break-note box, and the right-click menu on a lesson or break.

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AcademicYearBinder, PlannerEvent } from '../types/planner';
import { cellKey } from '../types/planner';
import { resolveSlot, type ResolvedWeek } from '../engine/cycleEngine';
import { eventLabel } from '../engine/events';
import { plainText } from '../engine/richText';
import { openEventEditor } from './EventEditor';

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

/** Right-click on a lesson or break: add an event here, edit events, notes and reminders. */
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
}> = ({ menu, binder, week, reminderSkips, onClose, onWriteBreak, onToggleSkip, onMove, onBreakBell }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: menu.x, top: menu.y });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      left: Math.max(6, Math.min(menu.x, window.innerWidth - r.width - 6)),
      top: Math.max(6, Math.min(menu.y, window.innerHeight - r.height - 6)),
    });
    el.querySelector<HTMLButtonElement>('button')?.focus();
  }, [menu.x, menu.y]);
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

  return (
    <div ref={ref} className="cell-menu" role="menu" aria-label={where} style={pos}>
      <div className="head">{where}</div>
      {writable && (
        <button type="button" role="menuitem" onClick={act(() => openEventEditor({ date: day.iso, periodId: period.id }))}>
          📅 Add event here…
        </button>
      )}
      {evs.map((ev) => (
        <button key={ev.id} type="button" role="menuitem" onClick={act(() => openEventEditor({ id: ev.id, onDay: day.iso }))}>
          ✏️ Edit “{eventLabel(ev)}”
        </button>
      ))}
      {slot.replacedBy && slot.course && !binder.archived && (plan?.text.trim() || plan?.unit) && (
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
    </div>
  );
};
