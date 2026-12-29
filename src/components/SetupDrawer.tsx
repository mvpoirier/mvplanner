// Quick mid-year SetupDrawer for live edits to exceptions (holidays, PL days, cohort overrides,
// partial blocks, alternate bells), recurring weekday rules, and cycle grid tweaks.

import React, { useState } from 'react';
import { Calendar, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { AcademicYearBinder, CalendarException } from '../types/planner';
import { clampDate, longDate, todayISO } from '../engine/dateUtils';
import { BEHAVIOR_LABELS } from '../engine/exceptionResolver';
import { openEventsList } from './EventEditor';
import { useModal } from '../hooks/useModal';
import { useDayChange } from './DayChangeDialog';

interface SetupDrawerProps {
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
}

export const SetupDrawer: React.FC<SetupDrawerProps> = ({ open, onClose, binder }) => {

  const [tab, setTab] = useState<'exceptions' | 'recurring' | 'grid'>('exceptions');
  const [title, setTitle] = useState('');
  // Today, or the nearest day inside this school year
  const startDay = () => clampDate(todayISO(), binder.startDate, binder.endDate);
  const [start, setStart] = useState(startDay);
  const [end, setEnd] = useState(startDay);
  const [behavior, setBehavior] = useState<CalendarException['behavior']>('pause_cycle');
  const [yearGroup, setYearGroup] = useState('Y13');
  const [periodId, setPeriodId] = useState('P1');


  const yearGroups = [...new Set(Object.values(binder.courses).map((c) => c.yearGroup).filter((y): y is string => !!y))].sort();
  const dayChange = useDayChange(binder);
  const panelRef = useModal<HTMLDivElement>(open, onClose);
  if (!open) return null;

  const handleAddException = () => {
    if (!title.trim() || !start || (behavior === 'cohort_override' && !yearGroups.length)) return;
    const ex: CalendarException = {
      id: `ex-${Date.now()}`,
      title: title.trim(),
      start,
      end: end >= start ? end : start,
      behavior,
      yearGroups: behavior === 'cohort_override' ? [yearGroups.includes(yearGroup) ? yearGroup : yearGroups[0]] : undefined,
      periodIds:
        behavior === 'partial_block'
          ? [periodId]
          : behavior === 'event'
            ? ['AM']
            : undefined,
      bellLabel: behavior === 'custom_bell' ? title.trim() : undefined,
    };
    dayChange.propose([...binder.exceptions, ex], `Added “${ex.title}”.`, () => {
      setTitle('');
      setEnd(start); // so the next one doesn't start with this one's last day
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
      {dayChange.dialog}
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Holidays and overrides" className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Holidays & overrides</h2>
              <p className="text-[11px] text-slate-500">{binder.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 text-xs font-semibold">
          {(
            [
              ['exceptions', 'Holidays & overrides'],
              ['recurring', 'Events'],
              ['grid', 'Cycle info'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 py-2.5 border-b-2 cursor-pointer ${
                tab === id
                  ? 'border-blue-700 text-blue-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="p-4 overflow-y-auto flex-1 text-xs space-y-4">
          {binder.archived && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-amber-900">
              This binder is archived (read-only). Unarchive it from your timetables list to edit.
            </div>
          )}

          {tab === 'exceptions' && (
            <>
              {!binder.archived && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-blue-700" />
                    Add a day off or a change
                  </div>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    aria-label="Name"
                    placeholder="e.g. Snow day, Y13 mock exams, early finish"
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      aria-label="First day"
                      value={start}
                      onChange={(e) => {
                        setStart(e.target.value);
                        // One day off stays one day off
                        if (end === start || e.target.value > end) setEnd(e.target.value);
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    />
                    <input
                      type="date"
                      aria-label="Last day"
                      min={start}
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    />
                  </div>
                  <select
                    aria-label="What happens"
                    value={behavior}
                    onChange={(e) => setBehavior(e.target.value as CalendarException['behavior'])}
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                  >
                    {Object.entries(BEHAVIOR_LABELS).filter(([k]) => k !== 'event').map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>

                  {behavior === 'cohort_override' && (
                    // Only year groups your classes use: any other would change nothing
                    yearGroups.length ? (
                      <select
                        value={yearGroups.includes(yearGroup) ? yearGroup : yearGroups[0]}
                        onChange={(e) => setYearGroup(e.target.value)}
                        aria-label="Year group with no lessons"
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                      >
                        {yearGroups.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-slate-600">None of your classes has a year group yet. Add them in Edit schedule → Classes first.</p>
                    )
                  )}
                  {behavior === 'partial_block' && (
                    <select
                      aria-label="Blocked period"
                      value={periodId}
                      onChange={(e) => setPeriodId(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                    >
                      {binder.periods
                        .filter((p) => p.kind === 'period')
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label} blocked
                          </option>
                        ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={handleAddException}
                    className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-bold text-slate-700">
                  Added so far ({binder.exceptions.filter((ex) => ex.behavior !== 'event').length})
                </div>
                {binder.exceptions.filter((ex) => ex.behavior !== 'event').map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-start justify-between gap-2 p-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{ex.title}</div>
                      <div className="text-[10.5px] text-slate-500">
                        {longDate(ex.start)}
                        {ex.end && ex.end !== ex.start ? ` to ${longDate(ex.end)}` : ''} · {BEHAVIOR_LABELS[ex.behavior]}
                      </div>
                    </div>
                    {!binder.archived && (
                      <button
                        type="button"
                        onClick={() =>
                          dayChange.propose(binder.exceptions.filter((x) => x.id !== ex.id), `Removed “${ex.title}”.`)
                        }
                        aria-label={`Remove ${ex.title}`}
                        title="Remove"
                        className="p-1 text-slate-500 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'recurring' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="font-bold text-slate-800">Weekday rules and event banners are now Events</div>
              <p className="text-slate-600 leading-relaxed">
                Events can repeat every week, every few weeks, on cycle days or on picked dates, sit on any period or
                break, and keep or replace the lesson. Your old rules and banners are listed there too.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openEventsList();
                }}
                className="w-full py-1.5 rounded-lg bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer"
              >
                Open 📅 Events
              </button>
            </div>
          )}

          {tab === 'grid' && (
            <div className="space-y-2">
              <div className="rounded-lg border border-slate-200 p-3 space-y-1">
                <div>
                  <span className="text-slate-500">Span:</span>{' '}
                  <strong>
                    {longDate(binder.startDate)} to {longDate(binder.endDate)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">First cycle day:</span>{' '}
                  <strong>{longDate(binder.firstCycleDate)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Cycle:</span>{' '}
                  <strong>{binder.cycleLetters.join(' · ')}</strong>
                </div>
              </div>
              <div className="font-bold text-slate-700 pt-1">Classes and colours</div>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(binder.courses).map((c) => (
                  <span
                    key={c.id}
                    className="px-2 py-1 rounded font-bold text-[11px] border border-slate-300"
                    style={{ backgroundColor: c.color, color: c.textColor ?? '#0f172a' }}
                  >
                    {c.code}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
