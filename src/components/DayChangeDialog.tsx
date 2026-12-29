// Asked when a day off (or an override) is added or removed and lessons are already written after
// it: move each class's lessons along with the class, or leave them on their dates.

import React, { useState } from 'react';
import type { AcademicYearBinder, CalendarException } from '../types/planner';
import { planDayChange, type DayChangePlan } from '../engine/dayChange';
import { longDate } from '../engine/dateUtils';
import { plainText } from '../engine/richText';
import { usePlannerStore } from '../store/usePlannerStore';
import { useModal } from '../hooks/useModal';
import { modKey } from '../platform/keys';

interface Pending {
  exceptions: CalendarException[];
  plan: DayChangePlan;
  done: string;
  after?: () => void;
}

const SHOWN = 5;

/** Checks a change to the days off, asks when lessons are affected, then saves it. */
export function useDayChange(binder: AcademicYearBinder): {
  propose: (exceptions: CalendarException[], done: string, after?: () => void) => void;
  dialog: React.ReactNode;
} {
  const updateActiveBinder = usePlannerStore((s) => s.updateActiveBinder);
  const showToast = usePlannerStore((s) => s.showToast);
  const [pending, setPending] = useState<Pending | null>(null);

  // Worked out again from the timetable as it is now, in case a sync changed it while this was open
  const save = (exceptions: CalendarException[], how: 'move' | 'stay', message: string, after?: () => void) => {
    setPending(null);
    updateActiveBinder((b) => planDayChange(b, exceptions)[how]);
    showToast(message);
    after?.();
  };

  return {
    propose: (exceptions, done, after) => {
      const plan = planDayChange(binder, exceptions);
      if (plan.moves.length || plan.noRoom) setPending({ exceptions, plan, done, after });
      else save(exceptions, 'stay', done, after);
    },
    dialog: pending && (
      <DayChangeDialog
        binder={binder}
        plan={pending.plan}
        onCancel={() => setPending(null)}
        onMove={() => {
          const n = pending.plan.moves.filter((m) => m.nowKey).length;
          const spare = pending.plan.noRoom ? ` ${pending.plan.noRoom} couldn’t be placed: see “Not placed” in Class View.` : '';
          save(pending.exceptions, 'move', `${pending.done} Moved ${n} lesson${n === 1 ? '' : 's'} with ${n === 1 ? 'its' : 'their'} class.${spare} ${modKey()}Z to undo.`, pending.after);
        }}
        onStay={() => save(pending.exceptions, 'stay', `${pending.done} Lessons stayed on their dates. ${modKey()}Z to undo.`, pending.after)}
      />
    ),
  };
}

const DayChangeDialog: React.FC<{
  binder: AcademicYearBinder;
  plan: DayChangePlan;
  onCancel: () => void;
  onMove: () => void;
  onStay: () => void;
}> = ({ binder, plan, onCancel, onMove, onStay }) => {
  const ref = useModal<HTMLDivElement>(true, onCancel);
  const when = (key: string) => {
    const [iso, periodId] = key.split('__');
    return `${longDate(iso)}, ${binder.periods.find((p) => p.id === periodId)?.label ?? periodId}`;
  };
  const n = plan.moves.length;
  const classes = new Set(plan.moves.map((m) => m.courseId)).size;
  return (
    <div
      className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        e.stopPropagation();
        onCancel();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-change-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl p-5 flex flex-col gap-3 text-xs text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 id="day-change-title" className="text-base font-bold text-slate-900">Move Lessons With Their Class?</h2>
        <p className="leading-relaxed">
          This changes which class you have on later days.{' '}
          {n > 0 && (
            <b>
              {n} written lesson{n === 1 ? '' : 's'} in {classes} class{classes === 1 ? '' : 'es'}
            </b>
          )}
          {n > 0 && ` would no longer be on ${n === 1 ? 'its' : 'their'} own class.`}
        </p>
        {n > 0 && (
          <ul className="rounded-xl border border-slate-200 divide-y divide-slate-100">
            {plan.moves.slice(0, SHOWN).map((m) => (
              <li key={m.wasKey} className="px-3 py-2">
                <div className="font-semibold text-slate-900 truncate day-change-text">
                  {binder.courses[m.courseId]?.code ?? m.courseId} · {plainText(m.plan.text).trim().split('\n')[0] || 'Unit lesson'}
                </div>
                <div className="text-slate-500">
                  {when(m.wasKey)} → {m.nowKey ? when(m.nowKey) : 'no room left'}
                </div>
              </li>
            ))}
            {n > SHOWN && <li className="px-3 py-2 text-slate-500">and {n - SHOWN} more</li>}
          </ul>
        )}
        {plan.noRoom > 0 && (
          <p>
            {plan.noRoom} {plan.noRoom === 1 ? 'plan can’t' : 'plans can’t'} be placed (no lesson left for it, or another class now has that time) and would go to “Not placed” in Class View.
          </p>
        )}
        <p className="text-slate-500">A note in a free period stays there, unless a class now has that time. Break notes, events and the Notes list don’t move. You can undo either choice.</p>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" onClick={onCancel} className="h-9 px-3 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            Cancel
          </button>
          <button type="button" onClick={onStay} className="h-9 px-3 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            Leave on Their Dates
          </button>
          <button type="button" autoFocus onClick={onMove} className="h-9 px-3 rounded-lg bg-[#1d3f7a] font-semibold !text-white hover:opacity-90 cursor-pointer">
            Move Lessons
          </button>
        </div>
      </div>
    </div>
  );
};
