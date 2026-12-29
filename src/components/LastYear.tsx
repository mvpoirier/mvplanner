// Last year's lessons: the window that brings a class's lessons across (☰ → Timetable, Class View,
// phone → More), the Keep / ✕ buttons on each lesson that came across, and the bar at the bottom.

import React, { useMemo, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { parseCellKey, type AcademicYearBinder } from '../types/planner';
import type { ResolvedSchedule, ResolvedWeek } from '../engine/cycleEngine';
import {
  applyBring,
  emptyLessons,
  isLastYear,
  keepLastYear,
  lastYearKeys,
  lastYearWaiting,
  matchingClass,
  notOver,
  planBring,
  removeLastYear,
  sourceBinders,
  suggestedStart,
} from '../engine/lastYear';
import { listValidCourseSlots } from '../engine/smartBumpEngine';
import { plainText } from '../engine/richText';
import { parseISO, todayISO } from '../engine/dateUtils';
import { DEMO_BINDER_ID } from '../presets/demoBinder';
import { usePlannerStore } from '../store/usePlannerStore';
import { usePrivacy } from '../store/privacy';
import { isTouch, undoHint } from '../platform/keys';
import { useModal } from '../hooks/useModal';
import './lastYear.css';

const count = (n: number) => `${n} lesson${n === 1 ? '' : 's'}`;
const first = (text: string) => plainText(text).trim().split('\n')[0];

const edit = (change: (b: AcademicYearBinder) => AcademicYearBinder, message: string) => {
  const st = usePlannerStore.getState();
  st.updateActiveBinder(change);
  st.showToast(`${message} ${undoHint()}`);
};

/** Keyboard only: the button just pressed goes, so carry on at the next lesson to check (or this lesson). */
const carryOn = (e: React.MouseEvent, cellKey: string) => {
  if (e.detail !== 0) return;
  const all = [...document.querySelectorAll<HTMLElement>('.ly-keep')];
  const at = all.findIndex((b) => b.closest('[data-cell]')?.getAttribute('data-cell') === cellKey);
  const next = (all[at + 1] ?? all[at - 1])?.closest('[data-cell]')?.getAttribute('data-cell');
  requestAnimationFrame(() => {
    const cell = (k?: string | null) => (k ? document.querySelector<HTMLElement>(`[data-cell="${k}"]`) : null);
    (cell(next)?.querySelector<HTMLElement>('.ly-keep') ?? cell(cellKey))?.focus();
  });
};

/** Under a lesson that came across: Last year · ✓ Keep · ✕ */
export const LastYearTag: React.FC<{ cellKey: string; archived: boolean }> = ({ cellKey, archived }) => (
  <div className="ly-tag" onDoubleClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
    <span>Last year</span>
    {!archived && (
      <>
        <button
          type="button"
          className="ly-keep"
          title="Keep this lesson"
          aria-label="Keep last year’s lesson"
          onClick={(e) => {
            e.stopPropagation();
            carryOn(e, cellKey);
            usePlannerStore.getState().updateActiveBinder((b) => keepLastYear(b, [cellKey]));
          }}
        >
          ✓<i> Keep</i>
        </button>
        <button
          type="button"
          title="Remove this lesson"
          aria-label="Remove last year’s lesson"
          onClick={(e) => {
            e.stopPropagation();
            carryOn(e, cellKey);
            edit((b) => removeLastYear(b, [cellKey]), 'Lesson removed.');
          }}
        >
          ✕
        </button>
      </>
    )}
  </div>
);

/** Shown while the week on screen has lessons that came across and are not checked yet. */
export const LastYearBar: React.FC<{ binder: AcademicYearBinder; week: ResolvedWeek; phone: boolean }> = ({ binder, week, phone }) => {
  const { hidden } = usePrivacy();
  const keys = useMemo(() => lastYearKeys(binder), [binder]);
  if (binder.archived || hidden || !keys.length) return null;
  const days = new Set(week.days.map((d) => d.iso));
  const here = keys.filter((k) => days.has(parseCellKey(k).date));
  if (!here.length) return null;
  const waiting = lastYearWaiting(binder);
  const all = `${count(keys.length)}${waiting ? `, and ${waiting} not placed` : ''}`;
  return (
    <div className={`ly-bar${phone ? ' phone' : ''}`} role="region" aria-label="Last year’s lessons">
      <span>{count(keys.length)} from last year to check{waiting > 0 && `, and ${waiting} not placed`}</span>
      <button type="button" onClick={() => edit((b) => keepLastYear(b, here), `Kept ${count(here.length)}.`)}>Keep this week</button>
      <button type="button" onClick={() => edit((b) => keepLastYear(b), `Kept ${all}.`)}>Keep all</button>
      <button type="button" onClick={() => edit((b) => removeLastYear(b), `Removed ${all}.`)}>Remove all</button>
    </div>
  );
};

const LIST = 6;
const field = 'w-full h-9 rounded-lg border border-slate-300 bg-white px-2 font-semibold text-slate-900';

export const LastYearModal: React.FC<{
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  initialCourseId?: string | null;
  onDone: (firstKey: string | null) => void;
}> = ({ open, onClose, binder, schedule, initialCourseId, onDone }) => {
  const binders = usePlannerStore((s) => s.workspace.binders);
  const sources = useMemo(() => (open ? sourceBinders(Object.values(binders), binder, DEMO_BINDER_ID) : []), [open, binders, binder]);
  const classes = useMemo(
    () => Object.values(binder.courses).filter((c) => c.category === 'class').sort((a, b) => a.code.localeCompare(b.code)),
    [binder.courses],
  );
  const [srcId, setSrcId] = useState<string | null>(null);
  const [srcCourse, setSrcCourse] = useState<string | null>(null);
  const [toCourse, setToCourse] = useState<string | null>(null);
  const [startKey, setStartKey] = useState<string | null>(null);
  const [fromAt, setFromAt] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const panelRef = useModal<HTMLDivElement>(open, onClose);

  const src = sources.find((s) => s.binder.id === srcId) ?? sources[0];
  const target =
    classes.find((c) => c.id === toCourse) ??
    classes.find((c) => c.id === initialCourseId) ??
    classes.find((c) => matchingClass(src?.classes.map((x) => x.course) ?? [], c)) ??
    classes[0];
  const srcMatch = matchingClass(src?.classes.map((x) => x.course) ?? [], target);
  const from = src?.classes.find((c) => c.course.id === srcCourse) ?? src?.classes.find((c) => c.course.id === srcMatch?.id);
  const lessons = from?.lessons ?? [];

  const today = todayISO();
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const empty = useMemo(
    () => (open && target ? notOver(binder, emptyLessons(binder, schedule, target.id), today, nowMinutes) : []),
    [open, binder, schedule, target?.id, today, nowMinutes],
  );
  const allKeys = useMemo(() => (open && target ? listValidCourseSlots(binder, target.id, schedule).map((s) => s.key) : []), [open, binder, schedule, target?.id]);
  if (!open) return null;

  const start = startKey && empty.includes(startKey) ? startKey : empty[0];
  const at = Math.min(fromAt ?? (src ? suggestedStart(lessons, src.binder, binder, start, start === allKeys[0]) : 0), Math.max(0, lessons.length - 1));
  const moves = planBring(lessons, at, empty, start);
  const placed = moves.filter((m) => m.toKey).length;
  const over = moves.length - placed;
  const waiting = allKeys.filter((k) => isLastYear(binder.cellPlans[k])).length;

  const when = (key: string, b: AcademicYearBinder, year = false) => {
    const { date, periodId } = parseCellKey(key);
    const d = parseISO(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' }).replace(',', '');
    return `${d}, ${b.periods.find((p) => p.id === periodId)?.label ?? periodId}`;
  };

  const go = () => {
    if (!target || !placed) return;
    edit((b) => applyBring(b, target.id, moves), `Brought ${count(placed)} across.${over ? ` ${over} more are in Class View, under Not placed.` : ''}`);
    onDone(moves[0].toKey);
  };

  // A new choice of class or start works the first lesson out again
  const pick = (change: () => void) => {
    change();
    setFromAt(null);
    setShowAll(false);
  };

  const body = !src ? (
    <p className="px-5 py-8 text-[13px] leading-relaxed text-slate-600">
      There is no other timetable with written lessons here. If last year’s is in a Full backup file, open it from
      {isTouch() ? '☰' : '⚙ Settings'} → your timetables first. When you set up next year, this year’s timetable stays on the shelf, so its lessons
      will be here to bring across.
    </p>
  ) : (
    <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold tracking-wider text-slate-500">FROM</span>
          <select aria-label="From timetable" className={field} value={src.binder.id} onChange={(e) => pick(() => { setSrcId(e.target.value); setSrcCourse(null); })}>
            {sources.map((s) => (
              <option key={s.binder.id} value={s.binder.id}>{s.binder.title}</option>
            ))}
          </select>
          <select aria-label="From class" className={field} value={from?.course.id ?? ''} onChange={(e) => pick(() => setSrcCourse(e.target.value))}>
            {!from && <option value="">Choose a class…</option>}
            {src.classes.map((c) => (
              <option key={c.course.id} value={c.course.id}>{c.course.code} ({count(c.lessons.length)})</option>
            ))}
          </select>
          {from && (
            <select aria-label="First lesson to bring" className={field} value={at} onChange={(e) => setFromAt(Number(e.target.value))}>
              {lessons.map((l, i) => (
                <option key={l.key} value={i}>From {when(l.key, src.binder)}: {first(l.text).slice(0, 60)}</option>
              ))}
            </select>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold tracking-wider text-slate-500">TO</span>
          <div className={`${field} flex items-center`}><span className="truncate">{binder.title}</span></div>
          <select aria-label="To class" className={field} value={target?.id ?? ''} onChange={(e) => pick(() => { setToCourse(e.target.value); setSrcCourse(null); setStartKey(null); })}>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.code}</option>
            ))}
          </select>
          {empty.length > 0 ? (
            <select aria-label="First lesson to fill" className={field} value={start} onChange={(e) => pick(() => setStartKey(e.target.value))}>
              {empty.map((k) => (
                <option key={k} value={k}>Starting {when(k, binder)}</option>
              ))}
            </select>
          ) : (
            <p className="text-slate-600">This class has no empty lessons left this year.</p>
          )}
        </div>
      </div>

      {waiting > 0 && (
        <p className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-amber-900">
          {target?.code} still has {count(waiting)} from last year to check. Keep or remove them first, or these are added after them.
        </p>
      )}

      {from && empty.length > 0 && (
        <div>
          <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-500">HOW THEY LINE UP</div>
          <ol className="flex flex-col gap-1.5">
            {(showAll ? moves : moves.slice(0, LIST)).map((m) => (
              <li key={m.lesson.key} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <span className="flex-1 min-w-0">
                  <b className="block truncate text-slate-900">{first(m.lesson.text)}</b>
                  <span className="text-slate-500">{when(m.lesson.key, src.binder, true)}</span>
                </span>
                <ArrowRight className="w-4 h-4 shrink-0 text-slate-500" aria-hidden />
                <span className={`w-28 shrink-0 ${m.toKey ? 'text-slate-800' : 'text-orange-700'}`}>{m.toKey ? when(m.toKey, binder) : 'No room'}</span>
              </li>
            ))}
          </ol>
          {moves.length > LIST && (
            <button type="button" onClick={() => setShowAll(!showAll)} className="mt-2 font-semibold text-blue-700 cursor-pointer">
              {showAll ? 'Show fewer' : `Show all ${moves.length}`}
            </button>
          )}
          {over > 0 && <p className="mt-1.5 text-slate-600">{count(over)} don’t fit this year and will wait in Class View, under Not placed.</p>}
        </div>
      )}
      {!from && target && <p className="text-slate-600">{src.binder.title} has {matchingClass(Object.values(src.binder.courses), target) ? 'no written lessons for' : 'no class called'} {target.code}. Choose the class to copy from.</p>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lastyear-title"
        className="w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div>
            <h2 id="lastyear-title" className="text-base font-bold text-slate-900">Bring last year’s lessons across</h2>
            <p className="text-slate-500">Only empty lessons are filled. Nothing you have written changes, and lessons with a unit are left as they are.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {body}
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-t border-slate-200">
          <span className="flex-1 min-w-[180px] text-slate-500">{src ? 'Marked “Last year” until you keep, edit or remove them.' : ''}</span>
          <button type="button" onClick={onClose} className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer hover:bg-slate-50">
            {src ? 'Cancel' : 'Close'}
          </button>
          {src && (
            <button type="button" onClick={go} disabled={!placed} className="h-9 px-3 rounded-lg bg-blue-800 text-white font-semibold cursor-pointer disabled:opacity-50">
              {placed ? `Bring ${placed} across` : 'Bring across'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
