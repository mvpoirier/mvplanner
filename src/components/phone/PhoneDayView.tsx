// Phone view → Day: every lesson of one day, the one happening now outlined with the time left.
// Empty lessons stay one line; tap any lesson to open the lesson sheet. Swipe sideways to change day.

import React, { useMemo, useRef } from 'react';
import { cellKey, type AcademicYearBinder, type PeriodRow } from '../../types/planner';
import { resolveSlot, type ResolvedDay } from '../../engine/cycleEngine';
import { timesFor } from '../../engine/todayAgenda';
import { nowInfo, swipeDirection } from '../../engine/phoneDay';
import { isLate, tasksByLesson } from '../../engine/tasks';
import { todayISO } from '../../engine/dateUtils';
import { classVars, isPlainDefault } from '../../themes/engine';
import { useActiveTheme } from '../../themes/useTheme';
import { RichLine } from '../RichText';
import { UnitTag } from '../UnitTag';
import type { SelectedCell } from '../../store/usePlannerStore';

interface PhoneDayViewProps {
  binder: AcademicYearBinder;
  day: ResolvedDay;
  mondayIso: string;
  nowMin: number;
  selectedCell: SelectedCell | null;
  onOpenLesson: (date: string, periodId: string) => void;
  onShowTasks: (courseId: string) => void;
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
  onShowTasks,
  onSwipe,
}) => {
  const theme = useActiveTheme(mondayIso);
  const themed = !isPlainDefault(theme);
  const lessonTasks = useMemo(() => tasksByLesson(binder), [binder]);
  const today = todayISO();
  const isToday = day.iso === today;
  const touch = useRef<{ x: number; y: number } | null>(null);

  return (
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
        <div className="ph-pause">
          {day.classification.pause.title}
          <div>No lessons: the cycle resumes on the next school day.</div>
        </div>
      ) : !day.inBinderRange ? (
        <div className="ph-pause">Outside this school year</div>
      ) : (
        binder.periods.map((p, i) => {
          const slot = resolveSlot(binder, day, p);
          const { start, end } = timesFor(binder.periods, i);
          const key = cellKey(day.iso, p.id);
          const plan = binder.cellPlans[key];
          const hasText = !!plan?.text.trim();
          const now = isToday ? nowInfo(start, end, nowMin) : null;
          const timeCol = (
            <div className={`ph-time${now ? ' now' : ''}`}>
              {start ?? ''}
              {end && <span>{end}</span>}
            </div>
          );

          if (p.kind === 'divider') {
            if (!slot.course) return null;
            const style: React.CSSProperties = themed
              ? (classVars(slot.course.color, theme) as React.CSSProperties)
              : { backgroundColor: slot.course.color, color: slot.course.textColor ?? '#1e2022' };
            return (
              <div key={p.id} className="ph-row">
                {timeCol}
                <button
                  type="button"
                  className="ph-divider"
                  data-cls={themed ? '' : undefined}
                  style={style}
                  onClick={() => onOpenLesson(day.iso, p.id)}
                >
                  <span className="course-tag">{p.label}</span>
                  <span>{slot.course.code}</span>
                </button>
              </div>
            );
          }

          const title = slot.course
            ? slot.course.code
            : slot.banners.length > 0
              ? slot.banners.join(' · ')
              : '';
          const quiet = !slot.course && !slot.banners.length && !hasText && !slot.exceptionLabel;
          if (quiet) {
            return (
              <div key={p.id} className="ph-row">
                {timeCol}
                <button
                  type="button"
                  className={`ph-free${now ? ' now' : ''}`}
                  onClick={() => onOpenLesson(day.iso, p.id)}
                  aria-label={`${p.label}: free. Add a note`}
                >
                  <span>
                    {p.label}
                    {p.kind === 'period' ? ' · Free' : ''}
                  </span>
                  {now && <span className="ph-now-chip">NOW · {now.leftMin} min left</span>}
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
          const due = slot.course ? lessonTasks.get(key) : undefined;
          const late = !!due?.some((t) => isLate(t, today));

          return (
            <div key={p.id} className="ph-row">
              {timeCol}
              <div
                role="button"
                tabIndex={0}
                data-cell={key}
                data-cls={clsCell ? '' : undefined}
                className={`ph-card${now ? ' now' : ''}${isSelected ? ' selected' : ''}${slot.exceptionKind ? ' exception' : ''}`}
                style={style}
                onClick={() => onOpenLesson(day.iso, p.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenLesson(day.iso, p.id)}
              >
                <div className="ph-card-title">
                  <span className="course-tag">
                    {p.label}
                    {title ? ` · ${title}` : ''}
                  </span>
                  {now && <span className="ph-now-chip">NOW · {now.leftMin} min left</span>}
                  {plan?.unit && (
                    <span onClick={(e) => e.stopPropagation()}>
                      <UnitTag binder={binder} unit={plan.unit} />
                    </span>
                  )}
                </div>
                {slot.exceptionLabel ? (
                  <div className="ph-card-exception">{slot.exceptionLabel}</div>
                ) : (
                  hasText && (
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
                {due && due.length > 0 && (
                  <button
                    type="button"
                    className={`ph-task-badge${late ? ' late' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onShowTasks(slot.courseId!);
                    }}
                    title={due.map((t) => t.text).join('\n')}
                  >
                    ☑ {due.length} task{due.length > 1 ? 's' : ''} due{late ? ' · late' : ''}
                  </button>
                )}
                {now && (
                  <div className="ph-progress" aria-hidden>
                    <i style={{ width: `${Math.round(now.progress * 100)}%` }} />
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
