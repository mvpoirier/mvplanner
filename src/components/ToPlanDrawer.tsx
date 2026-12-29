// "To plan" (☰ menu, toolbar button, phone → More): the lessons of the next school days that have
// no words yet, by day or by class. Click one to open it.

import React, { useMemo, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import type { AcademicYearBinder } from '../types/planner';
import type { ResolvedSchedule } from '../engine/cycleEngine';
import { lessonsToPlan, type LessonToPlan } from '../engine/toPlan';
import { minutesNow } from '../engine/phoneDay';
import { addDays, longDate } from '../engine/dateUtils';
import { clockText } from '../periods/format';
import { useClockFormat } from '../periods/usePeriodLook';
import { readableOn } from '../themes/colour';
import { useModal } from '../hooks/useModal';

const PREF_KEY = 'mvplanner-toplan';
interface Prefs {
  by: 'day' | 'class';
  weeks: 1 | 2 | 4;
}
function readPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') as Partial<Prefs>;
    return { by: p.by === 'class' ? 'class' : 'day', weeks: p.weeks === 1 || p.weeks === 4 ? p.weeks : 2 };
  } catch {
    return { by: 'day', weeks: 2 };
  }
}

export const ToPlanDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  today: string;
  onOpenLesson: (lesson: LessonToPlan) => void;
}> = ({ open, onClose, binder, schedule, today, onOpenLesson }) => {
  const [prefs, setPrefsState] = useState(readPrefs);
  const setPrefs = (p: Partial<Prefs>) => {
    const next = { ...prefs, ...p };
    setPrefsState(next);
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  };
  const clock = useClockFormat();
  const panelRef = useModal<HTMLDivElement>(open, onClose);
  const list = useMemo(
    () => (open ? lessonsToPlan(binder, schedule, today, minutesNow(), prefs.weeks * 5) : { lessons: [], until: null }),
    [open, binder, schedule, today, prefs.weeks],
  );
  const groups = useMemo(() => {
    const out = new Map<string, LessonToPlan[]>();
    for (const l of list.lessons) {
      const k = prefs.by === 'day' ? l.date : l.course.id;
      out.set(k, [...(out.get(k) ?? []), l]);
    }
    const all = [...out.values()];
    return prefs.by === 'day' ? all : all.sort((a, b) => a[0].course.code.localeCompare(b[0].course.code));
  }, [list, prefs.by]);
  if (!open) return null;

  const n = list.lessons.length;
  const dayName = (l: LessonToPlan) => `${l.dow} ${l.shortDate.replace('-', ' ')}`;
  const near = (iso: string) => (iso === today ? 'today' : iso === addDays(today, 1) ? 'tomorrow' : '');
  const chip = (l: LessonToPlan) => (
    <span
      className="shrink-0 min-w-[76px] text-center rounded-md px-2 py-1 text-[11px] font-bold"
      style={{ background: l.course.color, color: l.course.textColor ?? readableOn(l.course.color, '#0f172a', '#ffffff') }}
    >
      {l.course.code}
    </span>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="toplan-title"
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col text-xs text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200">
          <div>
            <h2 id="toplan-title" className="text-sm font-bold text-slate-900">To plan</h2>
            <p className="text-[11px] text-slate-500">
              {list.until
                ? `${n === 0 ? 'Every lesson has a plan' : `${n} lesson${n === 1 ? ' has' : 's have'} no plan`}, up to ${longDate(list.until)}`
                : 'No school days left in this timetable'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center justify-between gap-2 px-4 pt-3">
          <div className="flex gap-1" role="group" aria-label="Group by">
            {(['day', 'class'] as const).map((by) => (
              <button
                key={by}
                type="button"
                aria-pressed={prefs.by === by}
                onClick={() => setPrefs({ by })}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${prefs.by === by ? 'bg-blue-800 text-white' : 'border border-slate-300 bg-white hover:bg-slate-50'}`}
              >
                By {by}
              </button>
            ))}
          </div>
          <select
            value={prefs.weeks}
            onChange={(e) => setPrefs({ weeks: Number(e.target.value) as Prefs['weeks'] })}
            aria-label="How far ahead"
            title="School weeks: holidays don’t count"
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 font-semibold"
          >
            <option value={1}>Next school week</option>
            <option value={2}>Next 2 school weeks</option>
            <option value={4}>Next 4 school weeks</option>
          </select>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {n === 0 && list.until && <p className="py-10 text-center text-slate-500">Nothing to plan here. 🎉</p>}
          {groups.map((g) => (
            <section key={g[0].key} className="mt-4">
              <h3 className="flex items-center justify-between mb-1.5 text-[13px] font-bold text-slate-900">
                {prefs.by === 'day' ? (
                  <>
                    {dayName(g[0])}
                    <span className="text-[11px] font-medium text-slate-500">{near(g[0].date)}</span>
                  </>
                ) : (
                  <>
                    {g[0].course.code}
                    <span className="text-[11px] font-medium text-slate-500">{g.length} to plan</span>
                  </>
                )}
              </h3>
              <div className="flex flex-col gap-1.5">
                {g.map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    onClick={() => onOpenLesson(l)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
                  >
                    {chip(l)}
                    <span className="flex-1 min-w-0 text-left text-slate-800">
                      {prefs.by === 'class' && <b>{dayName(l)} · </b>}
                      {l.periodLabel}
                      {l.start ? `, ${clockText(l.start, clock)}` : ''}
                      {prefs.by === 'class' && near(l.date) && <span className="text-slate-500"> ({near(l.date)})</span>}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-500" aria-hidden />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
