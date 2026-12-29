// Phone view → Day: every lesson of one day, the one happening now outlined with the time left.
// Empty lessons stay one line; tap any lesson to open the lesson sheet. Swipe sideways to change day.

import { isLastYear } from '../../engine/lastYear';
import { LastYearTag } from '../LastYear';
import React, { useMemo, useRef, useState } from 'react';
import { cellKey, type AcademicYearBinder, type PeriodRow } from '../../types/planner';
import { noSchoolRows, resolveSlot, type ResolvedDay, type ResolvedWeek } from '../../engine/cycleEngine';
import { swipeDirection } from '../../engine/phoneDay';
import { todayISO } from '../../engine/dateUtils';
import { classVars, isPlainDefault } from '../../themes/engine';
import { useActiveTheme } from '../../themes/useTheme';
import { RichLine } from '../RichText';
import { usePeriodLook } from '../../periods/usePeriodLook';
import { nowIn, parseClock, periodName, rowTimes } from '../../periods/format';
import { phoneTimeHtml } from '../../periods/render';
import { NextUpChip, NowOverlay, nowColour, useNowMinutes } from '../../periods/NowMarker';
import { UnitTag } from '../UnitTag';
import { CellMenu, EventChip, type CellMenuState } from '../EventBits';
import { toggleReminderSkip, useReminderPrefs } from '../../store/reminderPrefs';
import { usePlannerStore } from '../../store/usePlannerStore';
import { eventLabel } from '../../engine/events';
import { plainText } from '../../engine/richText';
import { openEventEditor } from '../EventEditor';
import type { SelectedCell } from '../../store/usePlannerStore';

interface PhoneDayViewProps {
  binder: AcademicYearBinder;
  day: ResolvedDay;
  mondayIso: string;
  nowMin: number;
  selectedCell: SelectedCell | null;
  onOpenLesson: (date: string, periodId: string) => void;
  onSwipe: (dir: 'next' | 'prev') => void;
}

/** Old inline colours for AM / ECA slots with an event but no class (plain Default look). */
function plainBg(period: PeriodRow, hasBanner: boolean, exception: string | null): string {
  if (exception === 'cohort' || exception === 'blocked') return '#f8ecd0';
  if (period.id === 'AM' && hasBanner) return '#fabe8f';
  if (period.id === 'ECA' && hasBanner) return '#dbeafe';
  return '#e2e8f0';
}

export const PhoneDayView: React.FC<PhoneDayViewProps> = ({
  binder,
  day,
  mondayIso,
  nowMin,
  selectedCell,
  onOpenLesson,
  onSwipe,
}) => {
  const theme = useActiveTheme(mondayIso);
  const themed = !isPlainDefault(theme);
  const today = todayISO();
  const isToday = day.iso === today;
  const touch = useRef<{ x: number; y: number } | null>(null);
  // Long-press a lesson (right-click with a mouse): copy, paste, add an event, reminder on or off
  const [menu, setMenu] = useState<CellMenuState | null>(null);
  const reminderSkips = useReminderPrefs().skips;
  const longPress = (periodId: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const box = e.currentTarget.getBoundingClientRect();
    const x = Number.isFinite(e.clientX) && e.clientX > 0 ? e.clientX : box.left + 40;
    const y = Number.isFinite(e.clientY) && e.clientY > 0 ? e.clientY : box.top + 20;
    setMenu({ x, y, date: day.iso, periodId });
  };
  const { look, clock } = usePeriodLook(mondayIso);
  const dayOff = day.classification.pause ? noSchoolRows(binder, day) : [];
  const nowOn = isToday && look.now.on && day.inBinderRange && !day.classification.pause;
  // A countdown needs a tick every second; otherwise the app's own clock is enough.
  const secNow = useNowMinutes(nowOn && look.now.label === 'countdown', 1);
  const nowM = nowOn && look.now.label === 'countdown' ? secNow : nowMin;
  const nextUp = (() => {
    if (!nowOn || !look.now.nextUp) return null;
    for (const p of binder.periods) {
      if (p.kind === 'divider') continue;
      const st = parseClock(p.start);
      if (st === null || st <= nowM) continue;
      if (st - nowM > 90) return null;
      const s = resolveSlot(binder, day, p);
      if (s.course && !s.exceptionKind) return { periodId: p.id, inMin: Math.ceil(st - nowM) };
    }
    return null;
  })();

  return (
    <>
    {menu && (
      <CellMenu
        menu={menu}
        binder={binder}
        week={{ days: [day] } as ResolvedWeek}
        compact
        reminderSkips={reminderSkips}
        onClose={() => setMenu(null)}
        onEdit={onOpenLesson}
        onWriteBreak={() => onOpenLesson(menu.date, menu.periodId)}
        onToggleSkip={(key, label) => {
          const nowSkipped = toggleReminderSkip(key);
          usePlannerStore.getState().showToast(nowSkipped ? `No reminder for ${label}.` : `Reminder back on for ${label}.`);
        }}
        onMove={(date, periodId) => usePlannerStore.getState().moveReplacedLesson(date, periodId)}
        onBreakBell={(date, periodId, on) => usePlannerStore.getState().updateCellPlan(date, periodId, { remind: on })}
      />
    )}
    <div
      className="ph-day"
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const t = touch.current;
        touch.current = null;
        if (!t) return;
        const dir = swipeDirection(e.changedTouches[0].clientX - t.x, e.changedTouches[0].clientY - t.y);
        if (dir) onSwipe(dir);
      }}
    >
      {day.classification.bellLabel && <div className="ph-bell">⏱ {day.classification.bellLabel}</div>}

      {day.classification.pause ? (
        <>
          <div className="ph-pause">
            {day.classification.pause.title}
            <div>No lessons: the cycle resumes on the next school day.</div>
            {!binder.archived && day.inBinderRange && (
              <button type="button" className="ph-ev-add" onClick={() => openEventEditor({ date: day.iso })}>
                📅 Add Event
              </button>
            )}
          </div>
          {/* Events and anything written on a no-school day still show */}
          {dayOff.length > 0 && (
            <div className="ph-off">
              {dayOff.map(({ period, events, plan }) => (
                <div key={period.id} className="ph-off-item">
                  <div className="ph-card-title">
                    <span className="course-tag">{periodName(period.label, look.names)}</span>
                  </div>
                  {events.length > 0 && (
                    <div className="ph-card-events">
                      {events.map((ev) => (
                        <EventChip key={ev.id} ev={ev} onDay={day.iso} className="ph-ev-chip" />
                      ))}
                    </div>
                  )}
                  {plan && (
                    <div className={`ph-card-note ${plan.ink === 'red' ? 'ink-red' : plan.ink === 'blue' ? 'ink-blue' : 'ink-pencil'}`}>
                      {plan.text.split('\n').map((line, li) => (
                        <div key={li} className="min-h-[1em]">
                          <RichLine line={line} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      ) : !day.inBinderRange ? (
        <div className="ph-pause">Outside this school year</div>
      ) : (
        binder.periods.map((p, i) => {
          const slot = resolveSlot(binder, day, p);
          const times = rowTimes(binder.periods, i);
          const key = cellKey(day.iso, p.id);
          const plan = binder.cellPlans[key];
          const hasText = !!plan?.text.trim();
          const now = nowOn ? nowIn(times.start, times.end, nowM) : null;
          const name = periodName(p.label, look.names);
          const tc = phoneTimeHtml(p, times, look, clock, i);
          const timeCol = (
            <div
              className={`ph-time ${tc.cls}${now ? ' now' : ''}`}
              style={tc.style ? (Object.fromEntries(tc.style.split(';').map((d) => [d.slice(0, d.indexOf(':')), d.slice(d.indexOf(':') + 1)])) as React.CSSProperties) : undefined}
              dangerouslySetInnerHTML={{ __html: tc.html }}
            />
          );
          const overlay = (classColour?: string) =>
            now ? (
              <NowOverlay look={look} info={now} end={times.end} clock={clock} nowMin={nowM} colour={nowColour(look, now, classColour)} withLabel />
            ) : nextUp?.periodId === p.id ? (
              <NextUpChip inMin={nextUp.inMin} colour={nowColour(look, null)} />
            ) : null;

          if (p.kind === 'divider') {
            const evs = [...(slot.replacedBy ? [slot.replacedBy] : []), ...slot.events];
            const band = evs[0];
            const note = plainText(plan?.text ?? '').trim().split('\n')[0] ?? '';
            const breakNow =
              now && look.breaks.countdown ? (
                <span className="pt-break-chip" style={{ '--pt-now': nowColour(look, now) } as React.CSSProperties}>
                  {now.leftMin} min left
                </span>
              ) : null;
            const style: React.CSSProperties | undefined = band
              ? ({ '--ev': band.color } as React.CSSProperties)
              : slot.course
                ? themed
                  ? (classVars(slot.course.color, theme) as React.CSSProperties)
                  : { backgroundColor: slot.course.color, color: slot.course.textColor ?? '#1e2022' }
                : undefined;
            return (
              <div key={p.id} className="ph-row">
                {timeCol}
                <button
                  type="button"
                  className={`ph-divider ph-break${band ? ` ev${band.mode === 'replace' ? ' replace' : ''}` : ''}${!slot.course && !band ? ' plain' : ''}`}
                  data-cls={themed && slot.course && !band ? '' : undefined}
                  style={style}
                  onClick={() => onOpenLesson(day.iso, p.id)}
                  aria-label={`${name}${note ? `: ${note}` : ': add a note'}`}
                >
                  <span className="course-tag">{name}</span>
                  <span className="ph-break-what">
                    {band && (
                      <b>
                        {eventLabel(band)}
                        {band.place ? ` · ${band.place}` : ''}
                        {evs.length > 1 ? ` +${evs.length - 1}` : ''}
                      </b>
                    )}
                    {slot.course && <b>{slot.course.code}</b>}
                    {note ? (
                      <span className="ph-break-note">
                        {plan?.remind ? '🔔 ' : ''}
                        {note}
                      </span>
                    ) : !band && !slot.course ? (
                      <span className="ph-break-add">＋ note</span>
                    ) : null}
                  </span>
                  {breakNow}
                </button>
              </div>
            );
          }

          const title = slot.course ? slot.course.code : slot.notices.join(' · ');
          const quiet = !slot.course && !slot.events.length && !slot.notices.length && !hasText && !slot.exceptionLabel;
          if (quiet) {
            return (
              <div key={p.id} className="ph-row">
                {timeCol}
                <button
                  type="button"
                  className="ph-free"
                  onClick={() => onOpenLesson(day.iso, p.id)}
                  onContextMenu={longPress(p.id)}
                  aria-label={`${name}: free. Add a note`}
                >
                  <span>
                    {name}
                    {p.kind === 'period' ? ' · Free' : ''}
                  </span>
                  {overlay()}
                  <span className="ph-free-plus" aria-hidden>
                    ＋
                  </span>
                </button>
              </div>
            );
          }

          const isSelected = selectedCell?.date === day.iso && selectedCell?.periodId === p.id;
          const inkClass = plan?.ink === 'red' ? 'ink-red' : plan?.ink === 'blue' ? 'ink-blue' : 'ink-pencil';
          const clsCell = themed && slot.course && !slot.exceptionKind;
          const style: React.CSSProperties = clsCell
            ? (classVars(slot.course!.color, theme) as React.CSSProperties)
            : themed
              ? {}
              : {
                  backgroundColor:
                    slot.exceptionKind === 'cohort' || slot.exceptionKind === 'blocked'
                      ? '#f8ecd0'
                      : slot.course?.color ?? plainBg(p, slot.banners.length > 0, slot.exceptionKind),
                  color: slot.course?.textColor ?? undefined,
                };

          return (
            <div key={p.id} className="ph-row">
              {timeCol}
              <div
                role="button"
                tabIndex={0}
                data-cell={key}
                data-cls={clsCell ? '' : undefined}
                className={`ph-card${isSelected ? ' selected' : ''}${slot.exceptionKind ? ' exception' : ''}${!slot.exceptionKind && isLastYear(plan) ? ' last-year' : ''}`}
                style={style}
                onClick={() => onOpenLesson(day.iso, p.id)}
                onContextMenu={longPress(p.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenLesson(day.iso, p.id)}
              >
                <div className="ph-card-title">
                  <span className="course-tag">
                    {name}
                    {title ? ` · ${title}` : ''}
                  </span>
                  {plan?.unit && (
                    <span onClick={(e) => e.stopPropagation()}>
                      <UnitTag binder={binder} unit={plan.unit} />
                    </span>
                  )}
                </div>
                {slot.events.length > 0 && (
                  <div className="ph-card-events">
                    {slot.events.map((ev) => (
                      <EventChip key={ev.id} ev={ev} onDay={day.iso} className="ph-ev-chip" />
                    ))}
                  </div>
                )}
                {slot.replacedBy && slot.exceptionKind === 'blocked' ? (
                  <div className="ph-card-exception ph-ev-replaced" style={{ '--ev': slot.replacedBy.color } as React.CSSProperties}>
                    {eventLabel(slot.replacedBy)}
                    {slot.replacedBy.place ? ` · ${slot.replacedBy.place}` : ''}
                    {slot.course ? ' · lesson cancelled' : ''}
                  </div>
                ) : (
                  slot.exceptionLabel && <div className="ph-card-exception">{slot.exceptionLabel}</div>
                )}
                {slot.exceptionKind && slot.course ? (
                  // The class doesn't happen, but what was planned for it is kept (tap to move it)
                  hasText && <div className="ph-card-note ph-card-kept">{plainText(plan!.text).trim().split('\n')[0]}</div>
                ) : (
                  !slot.exceptionLabel && hasText && (
                    <div className={`ph-card-note ${inkClass} ${plan!.strike ? 'marker-strike' : ''}`}>
                      {plan!.text.split('\n').map((line, li) => (
                        <div key={li} className="min-h-[1em]">
                          <span className={plan!.circled && li === 0 ? 'marker-circled' : ''}>
                            <RichLine line={line} prefix={plan!.star && li === 0 ? '★ ' : undefined} />
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                )}
                {!slot.exceptionKind && isLastYear(plan) && <LastYearTag cellKey={key} archived={!!binder.archived} />}
                {(!slot.exceptionKind || !!slot.replacedBy) && overlay(slot.course && themed ? undefined : slot.course?.color)}
              </div>
            </div>
          );
        })
      )}
    </div>
    </>
  );
};
