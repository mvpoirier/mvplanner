// "Same course, two classes" (⚙ Settings → Timetable, Class View, phone → More): one class's lessons
// beside another's, with the missing ones ready to copy across.

import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Check, X } from 'lucide-react';
import { parseCellKey, type AcademicYearBinder } from '../types/planner';
import type { ResolvedSchedule } from '../engine/cycleEngine';
import { notOver } from '../engine/lastYear';
import { compareClasses, copyAcross, likelyPartner, type ClassRow } from '../engine/twoClasses';
import { plainText } from '../engine/richText';
import { parseISO, todayISO } from '../engine/dateUtils';
import { usePlannerStore } from '../store/usePlannerStore';
import { undoHint } from '../platform/keys';
import { readableOn } from '../themes/colour';
import { useModal } from '../hooks/useModal';

const count = (n: number) => `${n} lesson${n === 1 ? '' : 's'}`;
const first = (text: string) => plainText(text).trim().split('\n')[0];
const GRID = 'sm:grid sm:grid-cols-[1.4fr_1fr_1.3fr] sm:items-center sm:gap-3';

export const TwoClassesModal: React.FC<{
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  initialCourseId?: string | null;
}> = ({ open, onClose, binder, schedule, initialCourseId }) => {
  const classes = useMemo(
    () => Object.values(binder.courses).filter((c) => c.category === 'class').sort((a, b) => a.code.localeCompare(b.code)),
    [binder.courses],
  );
  const [fromId, setFromId] = useState<string>(() => (classes.find((c) => c.id === initialCourseId) ?? classes[0])?.id ?? '');
  const [toId, setToId] = useState<string>(() => (open ? likelyPartner(binder, classes, fromId, schedule) ?? '' : ''));
  const [wholeYear, setWholeYear] = useState(false);
  const panelRef = useModal<HTMLDivElement>(open, onClose);

  // Undo by keyboard works in this window too, but only for copies made since it opened
  const [pastAtOpen] = useState(() => usePlannerStore.getState().past.length);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
    e.preventDefault();
    const st = usePlannerStore.getState();
    if (st.past.length > pastAtOpen) st.undo();
  };

  const today = todayISO();
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const monday = schedule.weeks.find((w) => w.days.some((d) => d.iso >= today))?.mondayIso ?? '';
  const compare = (a: string, b: string, since: string) => compareClasses(binder, schedule, a, b, (keys) => notOver(binder, keys, today, nowMinutes), since);
  const ready = open && !!fromId && !!toId && fromId !== toId;
  const rows = useMemo(() => (ready ? compare(fromId, toId, wholeYear ? '' : monday) : []), [ready, binder, schedule, fromId, toId, wholeYear, monday, today, nowMinutes]);
  const extra = useMemo(
    () => (ready ? compare(toId, fromId, wholeYear ? '' : monday).filter((r) => !r.has).length : 0),
    [ready, binder, schedule, fromId, toId, wholeYear, monday, today, nowMinutes],
  );
  if (!open) return null;

  const from = binder.courses[fromId];
  const to = binder.courses[toId];
  const missing = rows.filter((r) => !r.has);
  const fits = missing.filter((r) => r.toKey);
  const when = (key: string) => {
    const { date, periodId } = parseCellKey(key);
    const d = parseISO(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');
    return `${d}, ${binder.periods.find((p) => p.id === periodId)?.label ?? periodId}`;
  };
  const copy = (which: ClassRow[]) => {
    const st = usePlannerStore.getState();
    st.updateActiveBinder((b) => copyAcross(b, which));
    st.showToast(`Copied ${count(which.length)} to ${to.code}. ${undoHint()}`);
    // The button pressed is gone now: stay in the window for the keyboard
    requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>('[data-close]')?.focus());
  };

  const pick = (label: string, value: string, set: (id: string) => void) => {
    const c = binder.courses[value];
    return (
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
        className="h-9 min-w-0 flex-1 sm:flex-none rounded-full border border-slate-300 px-3 font-semibold"
        style={c?.color ? { background: c.color, color: c.textColor ?? readableOn(c.color, '#0f172a', '#ffffff') } : undefined}
      >
        {classes.map((x) => (
          <option key={x.id} value={x.id}>{x.code}</option>
        ))}
      </select>
    );
  };
  const swap = () => {
    setFromId(toId);
    setToId(fromId);
  };
  // Choosing the class that is already on the other side swaps the two
  const setFrom = (id: string) => (id === toId ? swap() : setFromId(id));
  const setTo = (id: string) => (id === fromId ? swap() : setToId(id));

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="twoclasses-title"
        onKeyDown={onKeyDown}
        className="w-full max-w-3xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[13px] text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200">
          <div>
            <h2 id="twoclasses-title" className="text-base font-bold text-slate-900">Same course, two classes</h2>
            <p className="text-slate-500">See which lessons the second class is missing, and copy them across.</p>
          </div>
          <button type="button" data-close onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {classes.length < 2 ? (
          <p className="px-5 py-8 text-slate-600">This timetable has only one class. Add another in ⚙ Settings → Edit schedule.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 px-5 pt-4">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                {pick('Copy from class', fromId, setFrom)}
                <button type="button" onClick={swap} aria-label="Swap the two classes" title="Swap the two classes" className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg border border-slate-300 bg-white cursor-pointer hover:bg-slate-50">
                  <ArrowRightLeft className="w-4 h-4" />
                </button>
                {pick('Copy to class', toId, setTo)}
              </div>
              <select aria-label="Which lessons" value={wholeYear ? 'year' : 'now'} onChange={(e) => setWholeYear(e.target.value === 'year')} className="sm:ml-auto h-9 rounded-lg border border-slate-300 bg-white px-2 font-semibold text-slate-900">
                <option value="now">From this week</option>
                <option value="year">Whole year</option>
              </select>
            </div>

            <div className="px-5 pt-3">
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                {rows.length === 0 ? (
                  <>{from?.code} has no written lessons {wholeYear ? 'this year' : 'from this week on'}.</>
                ) : missing.length === 0 ? (
                  <b className="text-slate-900">{to?.code} has every one of these lessons.</b>
                ) : (
                  <b className="text-slate-900">{to?.code} is missing {count(missing.length)}.</b>
                )}
                {extra > 0 && <> {to?.code} also has {count(extra)} that {from?.code} doesn’t: swap the classes to see {extra === 1 ? 'it' : 'them'}.</>}
              </p>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3">
              {rows.length > 0 && (
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className={`hidden ${GRID} px-3 py-2 bg-slate-50 font-bold text-slate-900`} aria-hidden>
                    <span>Lesson</span>
                    <span>{from?.code}</span>
                    <span>{to?.code}</span>
                  </div>
                  <ul>
                    {rows.map((r) => (
                      <li key={r.key} className={`${GRID} px-3 py-2 border-t border-slate-200 first:border-t-0 sm:first:border-t ${r.has ? '' : 'bg-amber-50'}`}>
                        <b className="block truncate text-slate-900" title={plainText(r.text)}>{first(r.text)}</b>
                        <span className="block text-slate-600"><span className="sm:hidden">{from?.code}: </span>{when(r.key)}</span>
                        {r.has ? (
                          <span className="block min-w-0">
                            <span className="flex items-center gap-1.5 text-slate-600">
                              <Check className="w-4 h-4 shrink-0 text-emerald-700" aria-hidden />
                              <span className="sm:hidden">{to?.code}: </span>
                              {r.has.key ? when(r.has.key) : 'Not placed (Class View)'}
                            </span>
                            {r.has.changed && <span className="block truncate text-slate-500" title={plainText(r.has.text)}>Different words: {first(r.has.text)}</span>}
                          </span>
                        ) : r.toKey ? (
                          binder.archived ? (
                            <span className="block text-slate-600">Not there</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => copy([r])}
                              aria-label={`Copy ${first(r.text)} to ${to?.code}, ${when(r.toKey)}`}
                              className="mt-1.5 sm:mt-0 h-8 px-2.5 justify-self-start rounded-lg border border-slate-300 bg-white font-semibold text-slate-900 cursor-pointer hover:bg-slate-50 whitespace-nowrap"
                            >
                              Copy to {when(r.toKey)}
                            </button>
                          )
                        ) : (
                          <span className="block text-orange-700">No empty lesson left</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-t border-slate-200">
              <span className="flex-1 min-w-[200px] text-slate-500">Only empty lessons are filled. Later changes to one class don’t change the other.</span>
              {!binder.archived && fits.length > 0 && (
                <button type="button" onClick={() => copy(fits)} className="h-9 px-3 rounded-lg bg-blue-800 text-white font-semibold cursor-pointer">
                  {fits.length === 1 ? `Copy it to ${to?.code}` : `Copy all ${fits.length} to ${to?.code}`}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
