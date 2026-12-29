// Events (v1.23.0): the New / Edit event window and the 📅 Events list.
// Opened from right-click → "Add event here…", a chip on the timetable, the toolbar, ☰ or the
// phone's lesson sheet (all through the 'mvp-event-open' window event, see openEventEditor).

import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { AcademicYearBinder, PlannerEvent } from '../types/planner';
import type { ResolvedSchedule } from '../engine/cycleEngine';
import { allCycleLetters } from '../engine/cycleEngine';
import {
  EVENT_COLOURS,
  EVENT_ICONS,
  allEvents,
  describeRepeat,
  describeRows,
  eventProblem,
  isLegacyEvent,
  nextOccurrence,
} from '../engine/events';
import { longDate, shortDate, todayISO } from '../engine/dateUtils';
import { isTouch } from '../platform/keys';
import { useModal } from '../hooks/useModal';
import { usePlannerStore } from '../store/usePlannerStore';

/** Opens the event window: an event by id, or a new one for a day and row (row null = whole day). */
export function openEventEditor(detail: { id?: string; date?: string; periodId?: string | null; onDay?: string }) {
  window.dispatchEvent(new CustomEvent('mvp-event-open', { detail }));
}

/** Opens the 📅 Events list. */
export function openEventsList() {
  window.dispatchEvent(new Event('mvp-events-list'));
}

const WEEKDAYS: [number, string][] = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
];

const chip = (on: boolean, dashed = false) =>
  `px-2.5 py-1 rounded-full border text-[12px] cursor-pointer select-none ${
    on
      ? 'bg-blue-900 border-blue-900 text-white font-bold'
      : `bg-white text-slate-700 border-slate-300 hover:border-slate-400${dashed ? ' border-dashed' : ''}`
  }`;

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mt-3.5 mb-1.5">{children}</div>
);

interface EditorProps {
  binder: AcademicYearBinder;
  initial: { ev: PlannerEvent; isNew: boolean; onDay?: string } | null;
  onClose: () => void;
}

export const EventEditor: React.FC<EditorProps> = ({ binder, initial, onClose }) => {
  const open = !!initial;
  const panelRef = useModal<HTMLDivElement>(open, onClose);
  if (!initial) return null;
  return (
    <div className="fixed inset-0 z-[65] bg-black/40 flex items-center justify-center sm:p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-editor-title"
        className="event-editor w-full sm:max-w-[520px] h-full sm:h-auto sm:max-h-[94vh] bg-white sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[13px] text-slate-900"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <EditorBody key={initial.ev.id} binder={binder} initial={initial} onClose={onClose} />
      </div>
    </div>
  );
};

const EditorBody: React.FC<{ binder: AcademicYearBinder; initial: NonNullable<EditorProps['initial']>; onClose: () => void }> = ({
  binder,
  initial,
  onClose,
}) => {
  const saveEvent = usePlannerStore((s) => s.saveEvent);
  const deleteEvent = usePlannerStore((s) => s.deleteEvent);
  const [ev, setEv] = useState<PlannerEvent>(initial.ev);
  const [tried, setTried] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [pick, setPick] = useState(initial.ev.start);
  const set = (patch: Partial<PlannerEvent>) => setEv((e) => ({ ...e, ...patch }));
  const letters = useMemo(() => allCycleLetters(binder), [binder]);
  const problem = eventProblem(ev);
  const readOnly = binder.archived;
  const repeating = ev.repeat !== 'once' || (ev.end && ev.end !== ev.start);

  const setRepeat = (repeat: PlannerEvent['repeat']) => {
    const patch: Partial<PlannerEvent> = { repeat };
    if ((repeat === 'weekly' || repeat === 'cycle') && ev.end <= ev.start) patch.end = binder.endDate;
    if (repeat === 'once') patch.end = ev.start;
    if (repeat === 'weekly' && !(ev.weekdays ?? []).length) {
      const wd = new Date(`${ev.start}T12:00:00`).getDay();
      patch.weekdays = wd >= 1 && wd <= 5 ? [wd] : [];
    }
    if (repeat === 'dates' && !(ev.dates ?? []).length) patch.dates = [ev.start];
    set(patch);
  };

  const toggle = <T,>(list: T[] | undefined, v: T): T[] => {
    const l = list ?? [];
    return l.includes(v) ? l.filter((x) => x !== v) : [...l, v];
  };

  const save = () => {
    setTried(true);
    if (problem || readOnly) return;
    saveEvent(ev);
    onClose();
  };

  return (
    <>
      <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-200">
        <h2 id="event-editor-title" className="text-[15px] font-extrabold">
          📅 {initial.isNew ? 'New event' : 'Edit event'}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-5 pb-4 overflow-y-auto flex-1 min-h-0">
        <Label>What</Label>
        <input
          autoFocus
          value={ev.title}
          onChange={(e) => set({ title: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          placeholder="e.g. Y10 Assembly, Fire drill, Parents' meeting"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          disabled={readOnly}
        />
        <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
          <span className="text-[12px] text-slate-500 mr-0.5">Icon</span>
          <button type="button" className={chip(!ev.icon)} onClick={() => set({ icon: undefined })} aria-label="No icon">
            –
          </button>
          {EVENT_ICONS.map((ic) => (
            <button key={ic} type="button" className={chip(ev.icon === ic)} style={{ padding: '2px 7px' }} onClick={() => set({ icon: ic })} aria-label={`Icon ${ic}`}>
              {ic}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 mt-2.5">
          <span className="text-[12px] text-slate-500 mr-0.5">Colour</span>
          {EVENT_COLOURS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Colour ${c}`}
              aria-pressed={ev.color === c}
              onClick={() => set({ color: c })}
              className="w-5 h-5 rounded-full cursor-pointer"
              style={{ background: c, boxShadow: ev.color === c ? '0 0 0 2px #fff, 0 0 0 4px #1e3a8a' : undefined }}
            />
          ))}
        </div>

        <Label>Repeats</Label>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['once', 'Once'],
              ['dates', 'Pick dates'],
              ['weekly', 'Weekly'],
              ['cycle', 'Cycle day'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" className={chip(ev.repeat === k)} onClick={() => setRepeat(k)}>
              {l}
            </button>
          ))}
        </div>
        {ev.repeat === 'once' && (
          <div className="flex flex-wrap items-center gap-2 mt-2 text-[12px] text-slate-600">
            On
            <input type="date" value={ev.start} min={binder.startDate} max={binder.endDate} onChange={(e) => e.target.value && set({ start: e.target.value, end: ev.end < e.target.value || ev.end === ev.start ? e.target.value : ev.end })} className="rounded border border-slate-300 px-2 py-1" />
            until
            <input type="date" value={ev.end} min={ev.start} max={binder.endDate} onChange={(e) => set({ end: e.target.value || ev.start })} className="rounded border border-slate-300 px-2 py-1" />
            <span className="text-slate-400">(same day = one day)</span>
          </div>
        )}
        {ev.repeat === 'dates' && (
          <div className="mt-2">
            <div className="flex items-center gap-2 text-[12px]">
              <input type="date" value={pick} min={binder.startDate} max={binder.endDate} onChange={(e) => setPick(e.target.value)} className="rounded border border-slate-300 px-2 py-1" />
              <button
                type="button"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 cursor-pointer font-semibold"
                onClick={() => pick && set({ dates: [...new Set([...(ev.dates ?? []), pick])].sort() })}
              >
                <Plus className="w-3 h-3" /> Add day
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(ev.dates ?? []).map((d) => (
                <span key={d} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-blue-50 text-blue-900 border border-blue-200 text-[12px] font-semibold">
                  {shortDate(d)}
                  <button type="button" aria-label={`Remove ${d}`} className="p-0.5 rounded-full hover:bg-blue-100 cursor-pointer" onClick={() => set({ dates: (ev.dates ?? []).filter((x) => x !== d) })}>
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
        {ev.repeat === 'weekly' && (
          <div className="mt-2 space-y-2 text-[12px] text-slate-600">
            <div className="flex flex-wrap items-center gap-1.5">
              On
              {WEEKDAYS.map(([n, l]) => (
                <button key={n} type="button" className={chip((ev.weekdays ?? []).includes(n))} onClick={() => set({ weekdays: toggle(ev.weekdays, n).sort() })}>
                  {l}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              Every
              <select value={ev.everyWeeks ?? 1} onChange={(e) => set({ everyWeeks: Number(e.target.value) })} className="rounded border border-slate-300 px-1.5 py-1">
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? 'week' : `${n} weeks`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
        {ev.repeat === 'cycle' && (
          <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[12px] text-slate-600">
            On day
            {letters.map((l) => (
              <button key={l} type="button" className={chip((ev.cycleDays ?? []).includes(l))} onClick={() => set({ cycleDays: toggle(ev.cycleDays, l) })}>
                {l}
              </button>
            ))}
          </div>
        )}
        {(ev.repeat === 'weekly' || ev.repeat === 'cycle') && (
          <div className="flex flex-wrap items-center gap-2 mt-2 text-[12px] text-slate-600">
            From
            <input type="date" value={ev.start} min={binder.startDate} max={binder.endDate} onChange={(e) => e.target.value && set({ start: e.target.value })} className="rounded border border-slate-300 px-2 py-1" />
            until
            <input type="date" value={ev.end} min={ev.start} max={binder.endDate} onChange={(e) => set({ end: e.target.value || binder.endDate })} className="rounded border border-slate-300 px-2 py-1" />
            <span className="text-slate-400">· school days only</span>
          </div>
        )}
        {(ev.repeat === 'once' || ev.repeat === 'dates') && (
          <label className="flex items-center gap-2 mt-2 text-[12px] text-slate-600 cursor-pointer">
            <input type="checkbox" checked={!!ev.skipHolidays} onChange={(e) => set({ skipHolidays: e.target.checked })} />
            Skip holidays and no-school days
          </label>
        )}

        <Label>Where in the day</Label>
        <div className="flex flex-wrap gap-1.5">
          {binder.periods.map((p) => (
            <button
              key={p.id}
              type="button"
              className={chip(!ev.wholeDay && !ev.at && ev.rows.includes(p.id), p.kind === 'divider')}
              onClick={() => set({ wholeDay: false, at: undefined, rows: toggle(ev.wholeDay || ev.at ? [] : ev.rows, p.id) })}
            >
              {p.label}
            </button>
          ))}
          <button type="button" className={chip(!!ev.wholeDay)} onClick={() => set({ wholeDay: !ev.wholeDay, at: undefined })}>
            Whole day
          </button>
          <button type="button" className={chip(!!ev.at)} onClick={() => set({ at: ev.at ? undefined : '10:00', wholeDay: false })}>
            ⏰ At a time
          </button>
          {ev.at !== undefined && (
            <input type="time" value={ev.at} onChange={(e) => set({ at: e.target.value })} className="rounded border border-slate-300 px-2 py-0.5 text-[12px]" aria-label="Time" />
          )}
        </div>
        <p className="text-[11.5px] text-slate-500 mt-1.5">Not tied to a class: it lands on whatever is in that slot that day.</p>

        <Label>The lesson underneath</Label>
        {(
          [
            ['keep', 'Keep it', 'show the event on top', 'Fire drill, observation, visitor…'],
            ['replace', 'Replace it', "the class doesn't happen", 'Assembly, trip, exam. Its plan stays, and you can move it to the next lesson.'],
          ] as const
        ).map(([k, a, b, hint]) => (
          <label
            key={k}
            className={`flex gap-2.5 items-start px-3 py-2 rounded-xl border mb-1.5 cursor-pointer ${ev.mode === k ? 'border-blue-900 bg-blue-50' : 'border-slate-200'}`}
          >
            <input type="radio" name="ev-mode" className="mt-1" checked={ev.mode === k} onChange={() => set({ mode: k })} />
            <span>
              <b>{a}</b> · {b}
              <span className="block text-[11.5px] text-slate-500">{hint}</span>
            </span>
          </label>
        ))}

        <div className="flex items-center gap-2 mt-3">
          <span className="text-[12px] text-slate-500">📍</span>
          <input
            value={ev.place ?? ''}
            onChange={(e) => set({ place: e.target.value })}
            placeholder="Place (optional), e.g. Hall"
            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <label className="flex items-center justify-between gap-2 mt-3 cursor-pointer">
          <span>🔔 Always remind me <span className="text-slate-500 text-[12px]">(at your usual reminder time)</span></span>
          <input type="checkbox" className="w-4 h-4" checked={!!ev.remind} onChange={(e) => set({ remind: e.target.checked })} />
        </label>
        {isLegacyEvent(ev.id) && (
          <p className="mt-3 text-[11.5px] text-slate-500 bg-slate-50 rounded-lg px-2.5 py-2">
            This came from your old event banners or weekday rules. Saving it makes it a normal event.
          </p>
        )}
        {tried && problem && <p className="mt-3 text-[12px] font-semibold text-red-700">{problem}</p>}
      </div>

      <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50">
        {!initial.isNew && !readOnly ? (
          askDelete ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {repeating && initial.onDay && (
                <button
                  type="button"
                  className="px-2.5 py-1.5 rounded-lg border border-red-300 text-red-700 font-semibold hover:bg-red-50 cursor-pointer"
                  onClick={() => {
                    deleteEvent(initial.ev, initial.onDay);
                    onClose();
                  }}
                >
                  Just {shortDate(initial.onDay)}
                </button>
              )}
              <button
                type="button"
                className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer"
                onClick={() => {
                  deleteEvent(initial.ev);
                  onClose();
                }}
              >
                {repeating ? 'Delete all' : 'Delete'}
              </button>
              <button type="button" className="px-2 py-1.5 text-slate-500 cursor-pointer" onClick={() => setAskDelete(false)}>
                Keep
              </button>
            </div>
          ) : (
            <button type="button" className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 cursor-pointer" onClick={() => setAskDelete(true)}>
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          <button type="button" className="px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer" onClick={onClose}>
            Cancel
          </button>
          {!readOnly && (
            <button type="button" className="px-4 py-2 rounded-lg bg-blue-900 text-white font-bold hover:bg-blue-800 cursor-pointer" onClick={save}>
              {initial.isNew ? 'Add event' : 'Save'}
            </button>
          )}
        </div>
      </div>
    </>
  );
};

/** 📅 Events: every event of the timetable, soonest first. */
export const EventsList: React.FC<{
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
}> = ({ open, onClose, binder, schedule }) => {
  const panelRef = useModal<HTMLDivElement>(open, onClose);
  const [showPast, setShowPast] = useState(false);
  const today = todayISO();
  const rows = useMemo(() => {
    if (!open) return [];
    const from = today < binder.startDate ? binder.startDate : today;
    return allEvents(binder)
      .map((ev) => ({ ev, next: nextOccurrence(ev, from, (iso) => schedule.daysByIso[iso]) }))
      .sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999') || a.ev.title.localeCompare(b.ev.title));
  }, [open, binder, schedule, today]);
  if (!open) return null;
  const upcoming = rows.filter((r) => r.next);
  const past = rows.filter((r) => !r.next);
  const list = showPast ? past : upcoming;

  return (
    <div className="fixed inset-0 z-[64] bg-black/40 flex items-center justify-center sm:p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="events-list-title"
        className="w-full sm:max-w-[560px] h-full sm:h-auto sm:max-h-[88vh] bg-white sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[13px] text-slate-900"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-200">
          <div>
            <h2 id="events-list-title" className="text-[15px] font-extrabold">
              📅 Events
            </h2>
            <p className="text-[12px] text-slate-500">One-off and repeating events. {isTouch() ? 'Hold' : 'Right-click'} any lesson or break to add one there.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center justify-between px-5 py-2.5">
          <div className="flex bg-slate-100 rounded-lg p-0.5 text-[12px]">
            {(
              [
                [false, `Coming up (${upcoming.length})`],
                [true, `Past (${past.length})`],
              ] as const
            ).map(([p, l]) => (
              <button
                key={l}
                type="button"
                onClick={() => setShowPast(p)}
                className={`px-3 py-1 rounded-md cursor-pointer ${showPast === p ? 'bg-white shadow font-bold' : 'text-slate-600'}`}
              >
                {l}
              </button>
            ))}
          </div>
          {!binder.archived && (
            <button
              type="button"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-900 text-white font-bold hover:bg-blue-800 cursor-pointer"
              onClick={() => openEventEditor({ date: today >= binder.startDate && today <= binder.endDate ? today : binder.startDate, periodId: null })}
            >
              <Plus className="w-3.5 h-3.5" /> New event
            </button>
          )}
        </div>
        <div className="px-5 pb-4 overflow-y-auto flex-1 min-h-0 space-y-1.5">
          {list.length === 0 && (
            <p className="text-slate-500 text-center py-8">{showPast ? 'No past events.' : 'No events coming up. Add one with New event.'}</p>
          )}
          {list.map(({ ev, next }) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => openEventEditor({ id: ev.id, onDay: next ?? undefined })}
              className="w-full text-left flex items-start gap-3 px-3 py-2 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
              style={{ boxShadow: `inset 4px 0 0 ${ev.color}` }}
            >
              <span className="flex-1 min-w-0">
                <span className="block font-bold truncate">
                  {ev.icon ? `${ev.icon} ` : ''}
                  {ev.title}
                  {ev.mode === 'replace' && (
                    <span className="ml-1.5 align-middle text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-violet-100 text-violet-800">replaces lesson</span>
                  )}
                </span>
                <span className="block text-[12px] text-slate-500 truncate">
                  {describeRepeat(ev)} · {describeRows(ev, binder.periods)}
                  {ev.place ? ` · ${ev.place}` : ''}
                  {ev.remind ? ' · 🔔' : ''}
                </span>
              </span>
              {next && <span className="text-[12px] font-semibold text-slate-600 whitespace-nowrap">{next === today ? 'Today' : longDate(next).replace(/,? \d{4}$/, '')}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
