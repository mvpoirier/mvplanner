// Toolbar / ☰ → Edit schedule: change the timetable from a chosen date onward.
// Cycle grid (which class is in which period), classes (add, rename, recolour, take off the
// timetable) and the year's last day and cycle can all change. Bell times are locked.
// "Preview changes" shows which lessons move before anything is saved; saving makes a saved
// version first, and Undo puts it all back.

import React, { useMemo, useState } from 'react';
import { ArrowLeft, Lock, X } from 'lucide-react';
import type { AcademicYearBinder, CourseCategory, CourseDefinition } from '../types/planner';
import type { ResolvedSchedule } from '../engine/cycleEngine';
import { planScheduleChange, scheduleOn, type ScheduleEdit } from '../engine/scheduleChanges';
import { addDays, isWeekend, mondayOf, parseISO, todayISO } from '../engine/dateUtils';
import { usePlannerStore } from '../store/usePlannerStore';
import { readableOn } from '../themes/colour';
import { saveVersion } from '../services/savedVersions';
import { useModal } from '../hooks/useModal';
import { modKey } from '../platform/keys';
import { CLASS_SWATCHES, CYCLE_PRESETS } from '../presets/cycles';

const CATEGORY_LABEL: Record<CourseCategory, string> = { class: 'Class', advisory: 'Advisory', meeting: 'Meeting', duty: 'Duty', other: 'Other' };

const fmt = (iso: string) =>
  parseISO(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const slotLabel = (key: string) => {
  const [date, periodId] = key.split('__');
  return `${parseISO(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })} ${periodId}`;
};

/** First school day of next week (or the year's first day, if that's later). */
function defaultFrom(binder: AcademicYearBinder): string {
  let d = addDays(mondayOf(todayISO()), 7);
  if (d < binder.startDate) d = binder.startDate;
  while (isWeekend(d)) d = addDays(d, 1);
  return d > binder.endDate ? binder.endDate : d;
}

type Tab = 'grid' | 'classes' | 'year';

export const EditScheduleModal: React.FC<{
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
}> = ({ open, onClose, binder }) => {
  if (!open) return null;
  return <EditScheduleInner onClose={onClose} binder={binder} />;
};

const EditScheduleInner: React.FC<{ onClose: () => void; binder: AcademicYearBinder }> = ({ onClose, binder }) => {
  const panelRef = useModal<HTMLDivElement>(true, onClose);
  const updateActiveBinder = usePlannerStore((s) => s.updateActiveBinder);
  const showToast = usePlannerStore((s) => s.showToast);

  const initial = useMemo(() => {
    const from = defaultFrom(binder);
    const s = scheduleOn(binder, from);
    return { from, grid: structuredClone(s.cycleGrid), letters: [...s.cycleLetters] };
  }, [binder]);

  const [from, setFrom] = useState(initial.from);
  const [grid, setGrid] = useState(initial.grid);
  const [letters, setLetters] = useState(initial.letters);
  const [startLetter, setStartLetter] = useState(initial.letters[0]);
  const [endDate, setEndDate] = useState(binder.endDate);
  const [courses, setCourses] = useState<Record<string, CourseDefinition>>(() => structuredClone(binder.courses));
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<Tab>('grid');
  const [brush, setBrush] = useState<string>(() => Object.values(binder.courses).find((c) => c.category === 'class')?.id ?? '');
  const [step, setStep] = useState<'edit' | 'preview'>('edit');
  const [showAll, setShowAll] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const base = useMemo(() => scheduleOn(binder, from), [binder, from]);
  const gridPeriods = binder.periods.filter((p) => p.acceptsCourses);
  const courseList = Object.values(courses).sort((a, b) => a.code.localeCompare(b.code));
  const fromOk = from >= binder.startDate && from <= binder.endDate && endDate >= from;

  const changeFrom = (v: string) => {
    setFrom(v);
    // Nothing edited yet: show the schedule that applies on the new date
    if (!dirty && v >= binder.startDate && v <= binder.endDate) {
      const s = scheduleOn(binder, v);
      setGrid(structuredClone(s.cycleGrid));
      setLetters([...s.cycleLetters]);
      setStartLetter(s.cycleLetters[0]);
    }
  };
  const touch = () => setDirty(true);

  const paint = (letter: string, periodId: string) => {
    touch();
    setGrid((g) => {
      const row = { ...(g[letter] ?? {}) };
      if (!brush || row[periodId] === brush) delete row[periodId];
      else row[periodId] = brush;
      return { ...g, [letter]: row };
    });
  };

  const changeCycle = (next: string[]) => {
    touch();
    // Keep each day's classes by position (old 1st day → new 1st day…)
    setGrid((g) => {
      const out: Record<string, Record<string, string>> = {};
      next.forEach((l, i) => (out[l] = { ...(g[letters[i]] ?? g[l] ?? {}) }));
      return out;
    });
    setLetters(next);
    setStartLetter(next[0]);
  };

  const patchCourse = (id: string, patch: Partial<CourseDefinition>) => {
    touch();
    setCourses((c) => ({ ...c, [id]: { ...c[id], ...patch } }));
  };
  const addCourse = () => {
    touch();
    const id = `c-${Date.now()}`;
    const color = CLASS_SWATCHES[Object.keys(courses).length % CLASS_SWATCHES.length];
    setCourses((c) => ({ ...c, [id]: { id, code: 'NEW', name: '', category: 'class', color } }));
    setBrush(id);
  };
  const takeOff = (id: string) => {
    touch();
    setGrid((g) => {
      const out: Record<string, Record<string, string>> = {};
      for (const [l, row] of Object.entries(g)) out[l] = Object.fromEntries(Object.entries(row).filter(([, c]) => c !== id));
      return out;
    });
  };

  const edit: ScheduleEdit = { from, cycleGrid: grid, cycleLetters: letters, startLetter, endDate, courses };
  const plan = useMemo(
    () => (step === 'preview' && fromOk ? planScheduleChange(binder, edit) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [step, binder, from, grid, letters, startLetter, endDate, courses, fromOk],
  );

  const changedSlots = useMemo(() => {
    let n = 0;
    for (const l of new Set([...base.cycleLetters, ...letters])) {
      const a = base.cycleGrid[l] ?? {};
      const b = grid[l] ?? {};
      for (const p of new Set([...Object.keys(a), ...Object.keys(b)])) if ((a[p] || '') !== (b[p] || '')) n++;
    }
    return n;
  }, [base, grid, letters]);
  const cycleChanged = letters.join('|') !== base.cycleLetters.join('|');
  const perCycle = (id: string) => letters.reduce((n, l) => n + Object.values(grid[l] ?? {}).filter((c) => c === id).length, 0);

  const save = async () => {
    if (!plan) return;
    setBusy(true);
    const st = usePlannerStore.getState();
    try {
      await saveVersion(st.workspace, 'before-schedule', st.lockPassphrase);
    } catch {
      /* Undo still works */
    }
    // Worked out again from the timetable as it is now, in case another tab or the sync file changed it meanwhile
    let lost = 0;
    updateActiveBinder((b) => {
      const now = planScheduleChange(b, edit);
      lost = now.unplaced.length;
      return now.next;
    });
    const undoKey = `${modKey()}Z`;
    showToast(
      `New schedule from ${fmt(from)}.${lost ? ` ${lost} lesson${lost === 1 ? '' : 's'} or note${lost === 1 ? '' : 's'} moved to Not placed in Class View.` : ''} Press ${undoKey} to undo.`,
    );
    setBusy(false);
    onClose();
  };

  const tabBtn = (id: Tab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => setTab(id)}
      className={`px-3 py-2 text-[13px] font-semibold border-b-2 cursor-pointer ${tab === id ? 'border-[#1d3f7a] text-[#1d3f7a]' : 'border-transparent text-slate-600 hover:text-slate-900'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sched-title"
        className="w-full max-w-4xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col text-xs text-slate-700 overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {step === 'edit' ? (
          <>
            <div className="px-5 pt-4 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <h2 id="sched-title" className="text-base font-bold text-slate-900">Edit schedule</h2>
                <span className="text-slate-500">{binder.title}</span>
                <button type="button" onClick={onClose} aria-label="Close" className="ml-auto p-1 rounded hover:bg-slate-100 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 rounded-xl bg-orange-50 border border-orange-200">
                <label htmlFor="sched-from" className="text-[13px] font-bold text-orange-900">Changes start on</label>
                <input
                  id="sched-from"
                  type="date"
                  value={from}
                  min={binder.startDate}
                  max={binder.endDate}
                  onChange={(e) => changeFrom(e.target.value)}
                  className="h-8 border border-orange-300 rounded-lg px-2 font-semibold bg-white"
                />
                <span className="text-orange-900">
                  {fromOk ? `${fmt(from)}. Weeks before this keep the schedule they have now.` : 'Pick a date inside the school year.'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="font-bold text-slate-700">Clock</span>
                <span role="radiogroup" aria-label="Clock format" className="inline-flex bg-slate-100 rounded-lg p-0.5 gap-0.5">
                  {(
                    [
                      ['24', '13:45'],
                      ['12', '1:45'],
                      ['12ap', '1:45 pm'],
                    ] as const
                  ).map(([v, l]) => {
                    const on = (binder.clockFormat ?? '24') === v;
                    return (
                      <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() =>
                          updateActiveBinder((b) => {
                            const next = { ...b };
                            if (v === '24') delete next.clockFormat;
                            else next.clockFormat = v;
                            return next;
                          })
                        }
                        className={`px-2.5 py-1 rounded-md text-[12.5px] font-semibold cursor-pointer ${on ? 'bg-white text-[#1d3f7a] shadow-sm' : 'text-slate-600'}`}
                      >
                        {l}
                      </button>
                    );
                  })}
                </span>
                <span className="text-slate-500 text-[12px]">How bell times show on screen, on the phone and in print. Changes right away, for the whole year.</span>
              </div>
              <div role="tablist" className="flex gap-1 border-b border-slate-200">
                {tabBtn('grid', 'Cycle grid')}
                {tabBtn('classes', 'Classes')}
                {tabBtn('year', 'Year & cycle')}
                <span
                  className="px-3 py-2 text-[13px] font-semibold text-slate-500 flex items-center gap-1.5 cursor-not-allowed"
                  title="Period times are set when you set up the year and can't change during the year"
                >
                  <Lock className="w-3 h-3" /> Bell times (locked)
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {tab === 'grid' && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_minmax(0,1fr)] gap-5">
                  <div className="flex flex-col gap-1.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">Paint with</div>
                    {courseList.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setBrush(c.id)}
                        aria-pressed={brush === c.id}
                        className={`text-left px-2.5 py-1.5 rounded-lg border-2 font-bold text-[12px] cursor-pointer ${brush === c.id ? 'border-[#1d3f7a]' : 'border-transparent'}`}
                        style={{ backgroundColor: c.color, color: c.textColor ?? '#0f172a' }}
                      >
                        {c.code} <span className="font-medium opacity-70">· {perCycle(c.id)}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setBrush('')}
                      aria-pressed={brush === ''}
                      className={`text-left px-2.5 py-1.5 rounded-lg border-2 bg-white font-semibold text-[12px] cursor-pointer ${brush === '' ? 'border-[#1d3f7a]' : 'border-slate-200'}`}
                    >
                      Free (no class)
                    </button>
                    <p className="text-[11px] text-slate-500 leading-relaxed mt-1">
                      Pick a class, then click slots. Click a slot that already has that class to clear it. The number is lessons per cycle. Changed slots have an orange outline.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[11px]">
                      <thead>
                        <tr>
                          <th className="w-24 bg-slate-100 border border-slate-300"><span className="sr-only">Period</span></th>
                          {letters.map((l) => (
                            <th key={l} className="bg-slate-100 border border-slate-300 py-1.5 font-bold">Day {l}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {gridPeriods.map((p) => (
                          <tr key={p.id}>
                            <th className="bg-slate-50 border border-slate-300 px-2 py-1 text-left font-bold">
                              {p.label}
                              {p.start && (
                                <span className="flex items-center gap-1 font-normal text-[10px] text-slate-500">
                                  <Lock className="w-2.5 h-2.5" /> {p.start}–{p.end}
                                </span>
                              )}
                            </th>
                            {letters.map((l) => {
                              const cid = grid[l]?.[p.id] ?? '';
                              const was = base.cycleGrid[l]?.[p.id] ?? '';
                              const c = cid ? courses[cid] : null;
                              const changed = cycleChanged ? false : cid !== was;
                              return (
                                <td key={l} className="border border-slate-300 p-0">
                                  <button
                                    type="button"
                                    onClick={() => paint(l, p.id)}
                                    aria-label={`Day ${l} ${p.label}: ${c?.code ?? 'free'}`}
                                    className={`w-full font-bold cursor-pointer hover:brightness-95 ${p.kind === 'divider' ? 'h-7' : 'h-11'}`}
                                    style={{
                                      backgroundColor: c?.color ?? '#fff',
                                      color: c?.textColor ?? '#0f172a',
                                      outline: changed ? '2px dashed #ea580c' : undefined,
                                      outlineOffset: -3,
                                    }}
                                  >
                                    {c?.code ?? ''}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'classes' && (
                <div className="flex flex-col gap-2 max-w-2xl">
                  {courseList.map((c) => (
                    <div key={c.id} className="grid grid-cols-[36px_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[36px_110px_minmax(0,1fr)_64px_100px_auto] gap-2 items-center px-2.5 py-2 border border-slate-200 rounded-xl">
                      <input
                        type="color"
                        value={c.color}
                        onChange={(e) => patchCourse(c.id, { color: e.target.value, textColor: readableOn(e.target.value, '#1e2022', '#ffffff') })}
                        aria-label={`${c.code} colour`}
                        className="w-8 h-8 rounded cursor-pointer border border-slate-300"
                      />
                      <input value={c.code} onChange={(e) => patchCourse(c.id, { code: e.target.value })} aria-label="Code" className="h-8 border border-slate-300 rounded-lg px-2 font-bold" />
                      <input value={c.name ?? ''} onChange={(e) => patchCourse(c.id, { name: e.target.value })} aria-label="Name" placeholder="Full name" className="h-8 border border-slate-300 rounded-lg px-2" />
                      <input value={c.yearGroup ?? ''} onChange={(e) => patchCourse(c.id, { yearGroup: e.target.value.trim() || undefined })} aria-label="Year group" title="Year group, such as Y12. Year-group overrides (mock exams, trips) use it." placeholder="Year" className="h-8 border border-slate-300 rounded-lg px-2" />
                      <select value={c.category} onChange={(e) => patchCourse(c.id, { category: e.target.value as CourseCategory })} aria-label="Kind" className="h-8 border border-slate-300 rounded-lg px-1.5">
                        {(Object.keys(CATEGORY_LABEL) as CourseCategory[]).map((k) => (
                          <option key={k} value={k}>{CATEGORY_LABEL[k]}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={perCycle(c.id) === 0}
                        onClick={() => takeOff(c.id)}
                        title="Takes this class off the timetable from the start date. Earlier weeks keep it."
                        className="h-8 px-2.5 rounded-lg border border-red-200 text-red-700 font-semibold hover:bg-red-50 cursor-pointer disabled:opacity-40 disabled:cursor-default"
                      >
                        {perCycle(c.id) === 0 ? 'Not on timetable' : 'Take off timetable'}
                      </button>
                    </div>
                  ))}
                  <button type="button" onClick={addCourse} className="self-start h-9 px-3 rounded-lg border border-dashed border-[#1d3f7a] bg-[#eef3fb] text-[#1d3f7a] font-semibold cursor-pointer">
                    + Add class or duty
                  </button>
                  <p className="text-[11.5px] text-slate-500 leading-relaxed">
                    New classes are placed with the Cycle grid tab. Renaming or recolouring a class changes it for the whole year. Taking a class off the timetable
                    removes it from the start date; its planned lessons from then on go to “Not placed” in Class View, so nothing is lost.
                  </p>
                </div>
              )}

              {tab === 'year' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                  <label className="flex flex-col gap-1 font-semibold text-slate-800">
                    Last day of the year
                    <input type="date" value={endDate} min={from} onChange={(e) => { touch(); setEndDate(e.target.value); }} className="h-9 border border-slate-300 rounded-lg px-2 font-medium" />
                  </label>
                  <label className="flex flex-col gap-1 font-semibold text-slate-800">
                    Cycle
                    <select
                      value={CYCLE_PRESETS.findIndex((c) => c.letters.join('|') === letters.join('|'))}
                      onChange={(e) => {
                        const i = Number(e.target.value);
                        changeCycle(i === -1 ? base.cycleLetters : CYCLE_PRESETS[i].letters);
                      }}
                      className="h-9 border border-slate-300 rounded-lg px-2 font-medium"
                    >
                      {!CYCLE_PRESETS.some((c) => c.letters.join('|') === letters.join('|')) && (
                        <option value={-1}>{letters.length}-day ({letters[0]}–{letters[letters.length - 1]})</option>
                      )}
                      {CYCLE_PRESETS.map((c, i) => (
                        <option key={c.label} value={i}>{c.label}</option>
                      ))}
                    </select>
                  </label>
                  {cycleChanged && (
                    <label className="flex flex-col gap-1 font-semibold text-slate-800">
                      Cycle day on {fmt(from)}
                      <select value={startLetter} onChange={(e) => setStartLetter(e.target.value)} className="h-9 border border-slate-300 rounded-lg px-2 font-medium">
                        {letters.map((l) => (
                          <option key={l} value={l}>Day {l}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <p className="col-span-2 text-[11.5px] text-slate-500 leading-relaxed">
                    The first day of the year can't change, because earlier weeks keep their schedule. A new cycle restarts its days on the start date; each day keeps the
                    classes of the old day in the same position, which you can then change in the Cycle grid tab. Holidays stay in ⚙ Settings → Holidays &amp;
                    overrides, and events in 📅 Events.
                  </p>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 flex items-center gap-2">
              <span className="text-[13px] text-slate-700">
                {cycleChanged ? 'New cycle' : <><strong>{changedSlots}</strong> slot{changedSlots === 1 ? '' : 's'} changed</>}
                {endDate !== binder.endDate && ' · new last day'}
              </span>
              <button type="button" onClick={onClose} className="ml-auto h-9 px-4 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer">Cancel</button>
              <button
                type="button"
                disabled={!fromOk || !dirty}
                onClick={() => setStep('preview')}
                className="h-9 px-4 rounded-lg bg-[#1d3f7a] hover:bg-[#15376f] text-white font-bold cursor-pointer disabled:opacity-40 disabled:cursor-default"
              >
                Preview changes →
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 id="sched-title" className="text-base font-bold text-slate-900">Check before saving</h2>
              <p className="text-[13px] text-slate-600 mt-0.5">
                New schedule from <strong className="text-slate-900">{fmt(from)}</strong>. Lessons before this date stay exactly where they are.
              </p>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3">
              {plan && plan.courses.length === 0 && (
                <div className="px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-[13px]">No planned lessons move.</div>
              )}
              {plan?.courses.map((c) => {
                const course = plan.next.courses[c.courseId];
                const list = showAll[c.courseId] ? c.moves : c.moves.slice(0, 5);
                return (
                  <section key={c.courseId} className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="flex items-center gap-2.5 px-3 py-2 bg-slate-50 border-b border-slate-200 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md font-bold" style={{ backgroundColor: course?.color, color: course?.textColor ?? '#0f172a' }}>
                        {course?.code ?? c.courseId}
                      </span>
                      <span className="text-[13px]">
                        {c.perCycleBefore === c.perCycleAfter ? `${c.perCycleAfter} lessons per cycle` : `${c.perCycleBefore} → ${c.perCycleAfter} lessons per cycle`}
                      </span>
                      <span className="ml-auto text-[13px] text-slate-700">
                        {c.moves.length === 0 ? 'No planned lessons move' : <><strong>{c.moves.length}</strong> planned lesson{c.moves.length === 1 ? '' : 's'} move, in order</>}
                      </span>
                    </div>
                    {list.length > 0 && (
                      <div className="divide-y divide-slate-100">
                        {list.map((m) => (
                          <div key={m.wasKey} className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:grid-cols-[minmax(0,1fr)_120px_16px_130px] gap-2 items-center px-3 py-1.5 text-[12.5px]">
                            <span className="truncate">{m.plan.text.split('\n')[0] || (m.plan.unit ? 'Unit lesson' : '')}</span>
                            <span className="text-slate-500">{slotLabel(m.wasKey)}</span>
                            <span className="text-slate-500" aria-hidden="true">→</span>
                            <span className={`font-semibold ${m.nowKey ? 'text-slate-900' : 'text-orange-700'}`}>{m.nowKey ? slotLabel(m.nowKey) : 'Not placed'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {c.moves.length > 5 && (
                      <button
                        type="button"
                        onClick={() => setShowAll((s) => ({ ...s, [c.courseId]: !s[c.courseId] }))}
                        className="px-3 py-1.5 text-[12px] font-semibold text-[#1d3f7a] cursor-pointer"
                      >
                        {showAll[c.courseId] ? 'Show fewer ▴' : `Show all ${c.moves.length} ▾`}
                      </button>
                    )}
                  </section>
                );
              })}
              {plan && plan.unplaced.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-orange-50 border border-orange-200 text-[13px] text-orange-900 leading-relaxed">
                  <strong>
                    {plan.unplaced.length} lesson{plan.unplaced.length === 1 ? '' : 's'} no longer fit{plan.unplaced.length === 1 ? 's' : ''}.
                  </strong>{' '}
                  They go to a “Not placed” list at the top of Class View (so does a note in a free period that a class now has), where you can put each one in a free lesson or delete it. Nothing is thrown away.
                </div>
              )}
              {plan && plan.replacedChanges.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-orange-50 border border-orange-200 text-[13px] text-orange-900 leading-relaxed">
                  <strong>
                    {plan.replacedChanges.length === 1 ? 'A later schedule change goes' : `${plan.replacedChanges.length} later schedule changes go`}: {plan.replacedChanges.map((c) => `from ${fmt(c.from)}`).join(', ')}.
                  </strong>{' '}
                  This new schedule runs to the end of the year instead. To keep a later change, make it again after saving.
                </div>
              )}
              {plan && plan.orphanedEvents.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-orange-50 border border-orange-200 text-[13px] text-orange-900 leading-relaxed">
                  <strong>
                    {plan.orphanedEvents.length} event{plan.orphanedEvents.length === 1 ? '' : 's'} use{plan.orphanedEvents.length === 1 ? 's' : ''} cycle days that no longer come up.
                  </strong>{' '}
                  {[...new Set(plan.orphanedEvents)].join(', ')}: open Events afterwards and pick new days, or they will stop appearing.
                </div>
              )}
              <div className="px-3.5 py-2.5 rounded-xl bg-green-50 border border-green-200 text-[13px] text-green-900 leading-relaxed">
                A saved version is made before anything changes, and Undo ({modKey()}Z) puts it all back. Unit tags (U4 L9…) move
                with their lessons.
              </div>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 flex items-center gap-2">
              <button type="button" onClick={() => setStep('edit')} className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer flex items-center gap-1.5">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to editing
              </button>
              <button
                type="button"
                disabled={!plan || busy}
                onClick={() => void save()}
                className="ml-auto h-9 px-4 rounded-lg bg-green-700 hover:bg-green-800 text-white font-bold cursor-pointer disabled:opacity-40"
              >
                Save new schedule
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
