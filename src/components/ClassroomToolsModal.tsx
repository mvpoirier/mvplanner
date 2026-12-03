// Toolbar → Tools (T): class lists, groups, seating plan, random picker and timer.
// Names are saved with the timetable (so they sync); absent ticks and who has been picked stay
// on this device only and are keyed by date or class.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { AcademicYearBinder } from '../types/planner';
import { usePlannerStore } from '../store/usePlannerStore';
import { parseNames, pickName, type GroupMode } from '../engine/classroomTools';
import { GroupsSeatingTab, type BigPlan } from './GroupsSeatingTab';
import { todayISO } from '../engine/dateUtils';
import { TimerTab } from './TimerTool';
import { useModal } from '../hooks/useModal';

type Tab = 'lists' | 'groups' | 'seating' | 'picker' | 'timer';

const TABS: { id: Tab; label: string }[] = [
  { id: 'lists', label: 'Class lists' },
  { id: 'groups', label: 'Groups' },
  { id: 'seating', label: 'Seating plan' },
  { id: 'picker', label: 'Random picker' },
  { id: 'timer', label: 'Timer' },
];

// ---- small per-device memory (never required: everything works without it) ----
function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private window */
  }
}
const absentKey = (binderId: string, courseId: string) => `mvplanner.absent.${binderId}.${courseId}.${todayISO()}`;
const pickedKey = (binderId: string, courseId: string) => `mvplanner.picked.${binderId}.${courseId}`;
const PREFS_KEY = 'mvplanner.toolsPrefs';

interface Prefs {
  tab: Tab;
  courseId?: string;
  mode: GroupMode;
  n: number;
  seatMode: GroupMode;
  seatN: number;
  removePicked: boolean;
}

export const ClassroomToolsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  initialCourseId?: string | null;
}> = ({ open, onClose, binder, initialCourseId }) => {
  const setClassList = usePlannerStore((s) => s.setClassList);
  const showToast = usePlannerStore((s) => s.showToast);
  const classes = useMemo(
    () => Object.values(binder.courses).filter((c) => c.category === 'class').sort((a, b) => a.code.localeCompare(b.code)),
    [binder.courses],
  );
  const [prefs, setPrefs] = useState<Prefs>(() => ({
    tab: 'lists',
    mode: 'count',
    n: 4,
    seatMode: 'count',
    seatN: 6,
    removePicked: true,
    ...readJson<Partial<Prefs>>(PREFS_KEY, {}),
  }));
  const update = (patch: Partial<Prefs>) =>
    setPrefs((p) => {
      const next = { ...p, ...patch };
      writeJson(PREFS_KEY, next);
      return next;
    });

  const courseId =
    (initialCourseId && binder.courses[initialCourseId] ? initialCourseId : undefined) ??
    (prefs.courseId && binder.courses[prefs.courseId] ? prefs.courseId : classes[0]?.id ?? '');
  const course = binder.courses[courseId];
  const names = useMemo(() => binder.classLists?.[courseId] ?? [], [binder.classLists, courseId]);

  // Class list editing: the textarea keeps its own text while typing and saves on a pause or blur.
  const [draft, setDraft] = useState(names.join('\n'));
  const lastCourse = useRef(courseId);
  useEffect(() => {
    if (lastCourse.current !== courseId || parseNames(draft).join('\n') !== names.join('\n')) {
      setDraft(names.join('\n'));
      lastCourse.current = courseId;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, names]);
  const saveDraft = (text: string) => {
    const parsed = parseNames(text);
    if (parsed.join('\n') !== names.join('\n')) setClassList(courseId, parsed);
  };
  const saveTimer = useRef<number | undefined>(undefined);

  // Absent today (this device)
  const [absent, setAbsent] = useState<string[]>([]);
  useEffect(() => setAbsent(readJson<string[]>(absentKey(binder.id, courseId), [])), [binder.id, courseId, open]);
  const toggleAbsent = (name: string) => {
    const next = absent.includes(name) ? absent.filter((n) => n !== name) : [...absent, name];
    setAbsent(next);
    writeJson(absentKey(binder.id, courseId), next);
  };
  const present = names.filter((n) => !absent.includes(n));

  const [big, setBig] = useState<BigPlan | null>(null);

  // Picker
  const [picked, setPicked] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    setPicked(readJson<string[]>(pickedKey(binder.id, courseId), []).filter((n) => names.includes(n)));
    setCurrent(null);
  }, [binder.id, courseId, names, open]);
  const pool = prefs.removePicked ? present.filter((n) => !picked.includes(n)) : present;
  const pick = () => {
    const name = pickName(pool, current);
    if (!name) return;
    setCurrent(name);
    if (prefs.removePicked) {
      const next = [...picked.filter((n) => n !== name), name];
      setPicked(next);
      writeJson(pickedKey(binder.id, courseId), next);
    }
  };
  const resetPicked = () => {
    setPicked([]);
    setCurrent(null);
    writeJson(pickedKey(binder.id, courseId), []);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (big) setBig(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, big, onClose]);

  const panelRef = useModal<HTMLDivElement>(open, onClose, { escape: false });
  if (!open) return null;

  const readOnly = binder.archived;
  const classSelect = (
    <label className="flex items-center gap-2">
      <span
        className="w-3 h-3 rounded-[3px] shrink-0 border border-black/10"
        style={{ backgroundColor: course?.color ?? '#e2e8f0' }}
        aria-hidden="true"
      />
      <select
        value={courseId}
        onChange={(e) => update({ courseId: e.target.value })}
        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[13px] font-semibold text-slate-800 cursor-pointer"
        aria-label="Class"
      >
        {classes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.code}
            {binder.classLists?.[c.id]?.length ? ` · ${binder.classLists[c.id].length} students` : ''}
          </option>
        ))}
      </select>
    </label>
  );
  const emptyList = (
    <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
      No students in {course?.code ?? 'this class'} yet.{' '}
      <button type="button" className="font-semibold text-blue-700 underline cursor-pointer" onClick={() => update({ tab: 'lists' })}>
        Add names in Class lists
      </button>
      .
    </div>
  );
  const absentList = (
    <div className="flex flex-col min-h-0">
      <div className="rounded-lg border border-slate-200 overflow-y-auto max-h-[46vh]">
        {names.map((n) => {
          const out = absent.includes(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => toggleAbsent(n)}
              aria-pressed={out}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 border-b border-slate-100 last:border-0 text-left cursor-pointer hover:bg-slate-50 ${
                out ? 'text-slate-500 line-through' : 'text-slate-800'
              }`}
            >
              <span className="truncate">{n}</span>
              <span className={`text-[10.5px] no-underline ${out ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
                {out ? 'absent' : 'absent?'}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 text-[11px] text-slate-500">
        Click anyone absent today ({present.length} of {names.length} here). Absent ticks clear tomorrow.
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Tools"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-700"
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-base font-bold text-slate-900">Tools</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-md hover:bg-slate-100 cursor-pointer" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-end gap-1 px-5 pt-2 border-b border-slate-200" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={prefs.tab === t.id}
              onClick={() => update({ tab: t.id })}
              className={`px-3 py-2 text-[13px] font-semibold border-b-[3px] -mb-px cursor-pointer ${
                prefs.tab === t.id ? 'text-blue-900 border-blue-900' : 'text-slate-500 border-transparent hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
          <span className="ml-auto pb-2 text-[11px] text-slate-500">more tools later</span>
        </div>

        <div className="p-5 overflow-y-auto flex-1 min-h-0">
          {prefs.tab === 'timer' ? (
            <TimerTab />
          ) : classes.length === 0 ? (
            <div className="text-slate-500">This timetable has no classes yet.</div>
          ) : prefs.tab === 'lists' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {classSelect}
                <span className="text-[11.5px] text-slate-500">
                  {parseNames(draft).length} student{parseNames(draft).length === 1 ? '' : 's'}
                </span>
              </div>
              <textarea
                value={draft}
                readOnly={readOnly}
                onChange={(e) => {
                  const text = e.target.value;
                  setDraft(text);
                  window.clearTimeout(saveTimer.current);
                  saveTimer.current = window.setTimeout(() => saveDraft(text), 800);
                }}
                onBlur={() => {
                  window.clearTimeout(saveTimer.current);
                  saveDraft(draft);
                }}
                placeholder={'One name per line, for example:\nAva Lindqvist\nBen Okafor'}
                rows={14}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] leading-relaxed text-slate-800 font-sans resize-y focus:outline-none focus:ring-2 focus:ring-blue-300"
                aria-label={`Students in ${course?.code ?? 'this class'}`}
              />
              <div className="text-[11.5px] text-slate-500">
                {readOnly
                  ? 'This timetable is archived, so its lists can be used but not changed.'
                  : 'One name per line. You can paste a whole list from a spreadsheet or your school system. Saved with this timetable, so it syncs with your sync file and backups.'}
              </div>
            </div>
          ) : prefs.tab === 'groups' || prefs.tab === 'seating' ? (
            <GroupsSeatingTab
              key={`${prefs.tab}-${binder.id}-${courseId}`}
              kind={prefs.tab}
              binder={binder}
              courseId={courseId}
              classSelect={classSelect}
              absentList={absentList}
              emptyList={emptyList}
              names={names}
              absent={absent}
              mode={prefs.tab === 'groups' ? prefs.mode : prefs.seatMode}
              n={prefs.tab === 'groups' ? prefs.n : prefs.seatN}
              onSettings={(mode, n) => update(prefs.tab === 'groups' ? { mode, n } : { seatMode: mode, seatN: n })}
              onShowBig={setBig}
            />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {classSelect}
                <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-[12.5px]" role="radiogroup" aria-label="After a pick">
                  {(
                    [
                      [false, 'Keep names'],
                      [true, 'Remove names'],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={prefs.removePicked === v}
                      title={v ? 'No repeats until you press Reset' : 'Anyone can come up again'}
                      onClick={() => update({ removePicked: v })}
                      className={`px-3 py-1.5 font-semibold cursor-pointer ${prefs.removePicked === v ? 'bg-blue-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {names.length === 0 ? (
                emptyList
              ) : (
                <div className="grid grid-cols-[230px_1fr] gap-4 items-start">
                  {absentList}
                  <div className="text-center">
                    <div className="min-h-[96px] flex items-center justify-center px-2 py-4 text-[44px] leading-tight font-extrabold text-blue-900 break-words" aria-live="polite">
                      {current ?? <span className="text-[16px] font-semibold text-slate-500">Press Pick</span>}
                    </div>
                    <div className="text-[12px] text-slate-500 mb-3">
                      {prefs.removePicked ? `${picked.filter((n) => present.includes(n)).length} picked · ${pool.length} left` : `${present.length} in the draw`}
                    </div>
                    <div className="flex items-center justify-center gap-2 mb-4">
                      <button
                        type="button"
                        onClick={pick}
                        disabled={pool.length === 0}
                        className="px-7 py-2 rounded-lg bg-blue-900 text-white text-[15px] font-bold hover:bg-blue-800 disabled:opacity-40 cursor-pointer"
                      >
                        Pick
                      </button>
                      {prefs.removePicked && (
                        <button type="button" onClick={resetPicked} className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer">
                          <RotateCcw className="w-3.5 h-3.5" /> Reset
                        </button>
                      )}
                    </div>
                    {prefs.removePicked && pool.length === 0 && present.length > 0 && (
                      <div className="text-[12px] text-slate-500 mb-3">Everyone has been picked. Press Reset to start again.</div>
                    )}
                    {prefs.removePicked && (
                      <div className="flex flex-wrap justify-center gap-1">
                        {present.map((n) => {
                          const gone = picked.includes(n);
                          return (
                            <span
                              key={n}
                              className={`px-2 py-0.5 rounded-full text-[11.5px] ${gone ? 'bg-slate-100 text-slate-500 line-through' : 'bg-indigo-50 text-indigo-900'}`}
                            >
                              {n}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {big && (
        <div
          className="fixed inset-0 z-[60] bg-white flex flex-col p-8"
          onMouseDown={(e) => {
            e.stopPropagation();
            setBig(null);
          }}
          role="dialog"
          aria-label={big.title}
        >
          <div className="flex items-center justify-between mb-6">
            <div className="text-3xl font-extrabold text-blue-900">{big.title}</div>
            <div className="text-sm text-slate-500">Click or press Esc to close</div>
          </div>
          <div
            className="grid gap-5 flex-1 content-start"
            style={{ gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, Math.ceil(Math.sqrt(big.tables.length))))}, minmax(0, 1fr))` }}
          >
            {big.tables.map((g, i) => (
              <div key={i} className="rounded-2xl border-2 border-slate-200 bg-slate-50 px-5 py-4">
                <div className="text-base font-bold uppercase tracking-wide text-blue-900 mb-1">
                  {big.label} {i + 1}
                </div>
                {g.map((n) => (
                  <div key={n} className={`text-2xl leading-snug ${big.absent.includes(n) ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                    {n}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
