// Phone view → Week: the whole week as a small grid, like a mini binder page.
// A dot marks a lesson with a note, a red line shows the time now. Tap a lesson to open it.

import React, { useMemo, useRef } from 'react';
import { cellKey, type AcademicYearBinder } from '../../types/planner';
import { noSchoolRows, resolveSlot, type ResolvedWeek } from '../../engine/cycleEngine';
import { eventLabel } from '../../engine/events';
import { timesFor } from '../../engine/todayAgenda';
import { nowInfo, swipeDirection } from '../../engine/phoneDay';
import { todayISO } from '../../engine/dateUtils';
import { classVars, isPlainDefault } from '../../themes/engine';
import { useActiveTheme } from '../../themes/useTheme';
import { usePeriodLook } from '../../periods/usePeriodLook';
import { periodName } from '../../periods/format';
import { openNotes } from '../../engine/tasks';
import { usePrivacy } from '../../store/privacy';

interface PhoneWeekViewProps {
  binder: AcademicYearBinder;
  week: ResolvedWeek;
  nowMin: number;
  dayIndex: number;
  onOpenLesson: (dayIndex: number, date: string, periodId: string) => void;
  onPickDay: (dayIndex: number) => void;
  onSwipe: (dir: 'next' | 'prev') => void;
  onOpenNotes: () => void;
}

export const PhoneWeekView: React.FC<PhoneWeekViewProps> = ({
  binder,
  week,
  nowMin,
  dayIndex,
  onOpenLesson,
  onPickDay,
  onSwipe,
  onOpenNotes,
}) => {
  const theme = useActiveTheme(week.mondayIso);
  const { look } = usePeriodLook(week.mondayIso);
  const themed = !isPlainDefault(theme);
  const today = todayISO();
  const { hidden } = usePrivacy();
  const touch = useRef<{ x: number; y: number } | null>(null);
  const notes = openNotes(binder);
  const rows = binder.periods;

  return (
    <div
      className="ph-week"
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const t = touch.current;
        touch.current = null;
        if (!t) return;
        const dir = swipeDirection(e.changedTouches[0].clientX - t.x, e.changedTouches[0].clientY - t.y);
        if (dir) onSwipe(dir);
      }}
    >
      <div className="ph-wgrid" style={{ gridTemplateColumns: `34px repeat(${week.days.length}, 1fr)` }}>
        <div />
        {week.days.map((d, di) => (
          <button
            key={d.iso}
            type="button"
            className={`ph-wh${di === dayIndex ? ' on' : ''}${d.iso === today ? ' today' : ''}`}
            onClick={() => onPickDay(di)}
            title="Open this day"
          >
            {d.dow}
            <b>{d.cycleLetter ?? '★'}</b>
          </button>
        ))}
        {rows.map((p) => {
          const pi = binder.periods.indexOf(p);
          const { start, end } = timesFor(binder.periods, pi);
          return (
            <React.Fragment key={p.id}>
              <div className={`ph-wp${p.kind === 'divider' ? ' div' : ''}`}>{periodName(p.label, look.names)}</div>
              {week.days.map((d, di) => {
                if (d.classification.pause || !d.inBinderRange) {
                  // One tall cell for a day with no lessons
                  if (p !== rows[0]) return null;
                  const off = d.inBinderRange ? noSchoolRows(binder, d) : [];
                  const offEvents = [...new Set(off.flatMap((r) => r.events.map(eventLabel)))];
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      className="ph-wc hol"
                      style={{ gridRow: `span ${rows.length}` }}
                      onClick={() => onPickDay(di)}
                    >
                      {d.classification.pause?.title ?? 'Outside this school year'}
                      {offEvents.map((title) => (
                        <span key={title} className="ph-wevent">
                          {title}
                        </span>
                      ))}
                      {off.some((r) => r.plan) && <i className="ph-wdot" title="Has a note" />}
                    </button>
                  );
                }
                const slot = resolveSlot(binder, d, p);
                const key = cellKey(d.iso, p.id);
                const plan = binder.cellPlans[key];
                const label = slot.course?.code ?? (slot.banners[0] || (slot.exceptionLabel ?? ''));
                const now = look.now.on && d.iso === today ? nowInfo(start, end, nowMin) : null;
                const cancelled = !!slot.course && !!slot.exceptionKind;
                const reason = cancelled ? (slot.replacedBy ? eventLabel(slot.replacedBy) : slot.exceptionLabel ?? '') : '';
                const clsCell = themed && slot.course && !slot.exceptionKind;
                const style: React.CSSProperties = clsCell
                  ? (classVars(slot.course!.color, theme) as React.CSSProperties)
                  : !themed && slot.course && !cancelled
                    ? { backgroundColor: slot.course.color, color: slot.course.textColor ?? '#1e2022' }
                    : {};
                return (
                  <button
                    key={d.iso}
                    type="button"
                    className={`ph-wc${slot.course ? '' : ' empty'}${p.kind === 'divider' ? ' div' : ''}${slot.exceptionKind ? ' exception' : ''}`}
                    data-cls={clsCell ? '' : undefined}
                    style={style}
                    onClick={() => onOpenLesson(di, d.iso, p.id)}
                    aria-label={`${d.dow} ${p.label}${label && (slot.course || !hidden) ? ` ${label}` : ''}${cancelled ? `, cancelled${hidden ? '' : `: ${reason}`}` : ''}`}
                  >
                    {cancelled ? (
                      <>
                        {reason && <span className="ph-wreason ph-wevent">{reason}</span>}
                        <s className="course-tag">{label}</s>
                      </>
                    ) : (
                      <span className={`course-tag${slot.course ? '' : ' ph-wevent'}`}>{label}</span>
                    )}
                    {plan?.text.trim() && <i className="ph-wdot" title="Has a note" />}
                    {(slot.replacedBy ?? slot.events[0]) && (
                      <i className="ph-wev" style={{ background: (slot.replacedBy ?? slot.events[0]).color }} title={hidden ? undefined : slot.banners.join(' · ')} />
                    )}
                    {now && <i className="ph-wnow" style={{ top: `${Math.round(now.progress * 100)}%` }} />}
                  </button>
                );
              })}
            </React.Fragment>
          );
        })}
      </div>
      <div className="ph-hint">Tap a lesson to open it · swipe for another week · dot = has a note</div>
      {notes.length > 0 && (
        <button type="button" className="ph-wnotes" onClick={onOpenNotes}>
          <div className="ph-section">NOTES</div>
          {notes.slice(0, 4).map((note) => (
            <div key={note.id} className="ph-wnote">
              {note.text}
            </div>
          ))}
          {notes.length > 4 && <div className="ph-hint">+ {notes.length - 4} more</div>}
        </button>
      )}
    </div>
  );
};
