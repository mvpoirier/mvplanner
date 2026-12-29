// ☰ → Clear lessons…: clear what's written in lessons over a week, month, term, the year or
// custom dates, optionally for one class, plus unit tags and weekly notes. Undo brings it back,
// and a saved version is made first.

import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { AcademicYearBinder } from '../types/planner';
import type { ResolvedSchedule } from '../engine/cycleEngine';
import { applyClear, planClear, type ClearOptions } from '../engine/clearLessons';
import { addDays, mondayOf, parseISO, todayISO } from '../engine/dateUtils';
import { usePlannerStore } from '../store/usePlannerStore';
import { saveVersion } from '../services/savedVersions';
import { useModal } from '../hooks/useModal';
import { modKey } from '../platform/keys';

type Preset = 'week' | 'month' | 'term' | 'year' | 'custom';

const fmt = (iso: string) =>
  parseISO(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const ClearLessonsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  /** Monday of the week being viewed. */
  viewMonday: string;
}> = ({ open, onClose, binder, schedule, viewMonday }) => {
  const updateActiveBinder = usePlannerStore((s) => s.updateActiveBinder);
  const showToast = usePlannerStore((s) => s.showToast);
  const [preset, setPreset] = useState<Preset>('week');
  const [from, setFrom] = useState(viewMonday);
  const [to, setTo] = useState(addDays(viewMonday, 6));
  const [courseId, setCourseId] = useState('');
  const [units, setUnits] = useState(false);
  const [notes, setNotes] = useState(false);

  const term = useMemo(() => {
    // The term of the week being viewed, like "This week" and "This month"
    const terms = binder.terms ?? [];
    const t = todayISO();
    const inView = t >= viewMonday && t <= addDays(viewMonday, 6) ? terms.find((x) => x.start <= t && t <= x.end) : undefined;
    return inView ?? terms.find((x) => x.start <= addDays(viewMonday, 4) && viewMonday <= x.end) ?? null;
  }, [binder.terms, viewMonday]);

  const range = useMemo((): [string, string] => {
    if (preset === 'week') return [viewMonday, addDays(viewMonday, 6)];
    if (preset === 'month') {
      const d = parseISO(viewMonday);
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const first = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
      const last = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
      return [first, last];
    }
    if (preset === 'term' && term) return [term.start, term.end];
    if (preset === 'year') return [binder.startDate, binder.endDate];
    return [from, to];
  }, [preset, viewMonday, term, binder.startDate, binder.endDate, from, to]);

  const opts: ClearOptions = { from: range[0], to: range[1], courseId: courseId || null, units, notes };
  const plan = useMemo(
    () => (open ? planClear(binder, schedule, opts) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, binder, schedule, range[0], range[1], courseId, units, notes],
  );

  const panelRef = useModal<HTMLDivElement>(open, onClose);
  if (!open || !plan) return null;
  const classes = Object.values(binder.courses)
    .filter((c) => c.category === 'class')
    .sort((a, b) => a.code.localeCompare(b.code));
  const nothing = plan.keys.length === 0 && plan.notes === 0;
  const what = [
    plan.lessons ? `${plan.lessons} lesson${plan.lessons === 1 ? '' : 's'}` : '',
    plan.notes ? `${plan.notes} note${plan.notes === 1 ? '' : 's'}` : '',
    plan.tagsOnly ? `${plan.tagsOnly} unit tag${plan.tagsOnly === 1 ? '' : 's'}` : '',
  ]
    .filter(Boolean)
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1');

  const doClear = async () => {
    const st = usePlannerStore.getState();
    try {
      await saveVersion(st.workspace, 'before-clear', st.lockPassphrase);
    } catch {
      /* a failed backup shouldn't block; Undo still works */
    }
    updateActiveBinder((b) => applyClear(b, plan, opts));
    showToast(`Cleared ${what}. Press ${modKey()}Z to undo.`);
    onClose();
  };

  const presetBtn = (p: Preset, label: string, disabled = false) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (p === 'custom') {
          setFrom(range[0]);
          setTo(range[1]);
        }
        setPreset(p);
      }}
      className={`h-8 px-2 rounded-lg border text-[12px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-default ${
        preset === p ? 'bg-[#1d3f7a] border-[#1d3f7a] text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
      }`}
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
        aria-labelledby="clear-title"
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-xs text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="clear-title" className="text-base font-bold text-slate-900">Clear lessons</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">When</div>
          <div className="grid grid-cols-3 gap-1.5">
            {presetBtn('week', 'This week')}
            {presetBtn('month', 'This month')}
            {presetBtn('term', 'This term', !term)}
            {presetBtn('year', 'Whole year')}
            <span className="col-span-2 grid">{presetBtn('custom', 'Custom dates…')}</span>
          </div>
          <div className="flex gap-2">
            <label className="flex-1 flex flex-col gap-0.5">
              From
              <input type="date" value={range[0]} disabled={preset !== 'custom'} onChange={(e) => setFrom(e.target.value)} className="h-8 border border-slate-300 rounded-md px-2 font-semibold disabled:bg-slate-50" />
            </label>
            <label className="flex-1 flex flex-col gap-0.5">
              To
              <input type="date" value={range[1]} disabled={preset !== 'custom'} onChange={(e) => setTo(e.target.value)} className="h-8 border border-slate-300 rounded-md px-2 font-semibold disabled:bg-slate-50" />
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">What</div>
          <label className="flex items-center gap-2 min-h-6 font-semibold text-slate-900"><input type="checkbox" className="w-4 h-4 shrink-0" checked disabled />Lesson text</label>
          <label className="flex items-center gap-2 min-h-6"><input type="checkbox" className="w-4 h-4 shrink-0" checked={units} onChange={(e) => setUnits(e.target.checked)} />Unit and sequence tags (U2 L3, 1/3)</label>
          <label className={`flex items-center gap-2 ${courseId ? 'opacity-50' : ''}`}>
            <input type="checkbox" className="w-4 h-4 shrink-0" checked={notes && !courseId} disabled={!!courseId} onChange={(e) => setNotes(e.target.checked)} />
            Notes written in these dates{courseId ? ' (not when one class is chosen)' : ''}
          </label>
          <label className="flex items-center gap-2 mt-1">
            Only for
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="h-7 border border-slate-300 rounded-md px-1.5 font-semibold">
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.code}</option>
              ))}
            </select>
          </label>
        </div>

        <div className={`px-3 py-2.5 rounded-lg border font-semibold ${nothing ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {nothing
            ? `Nothing to clear between ${fmt(range[0])} and ${fmt(range[1])}.`
            : `This clears ${what} between ${fmt(range[0])} and ${fmt(range[1])}.`}
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500">
          Your timetable, holidays and class colours are never touched. Undo brings everything back, and a copy is kept in Saved versions first.
        </p>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer">Cancel</button>
          <button
            type="button"
            disabled={nothing || range[0] > range[1]}
            onClick={() => void doClear()}
            className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer disabled:opacity-40 disabled:cursor-default"
          >
            {nothing ? 'Clear' : `Clear ${what}`}
          </button>
        </div>
      </div>
    </div>
  );
};

/** Monday-of helper re-exported for callers. */
export { mondayOf };
