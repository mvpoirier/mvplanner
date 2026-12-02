// Toolbar → Tools (T): class lists, random groups and a random picker.
// Names are saved with the timetable (so they sync); absent ticks and who has been picked stay
// on this device only and are keyed by date or class.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Maximize2, Printer, RotateCcw, Shuffle, X } from 'lucide-react';
import type { AcademicYearBinder, ClassSeating } from '../types/planner';
import { usePlannerStore } from '../store/usePlannerStore';
import { describeGroups, makeTables, parseNames, pickName, type GroupMode } from '../engine/classroomTools';
import { printHtmlDocument } from '../services/exporters/printHtml';
import { todayISO } from '../engine/dateUtils';
import { TimerTab } from './TimerTool';
import { useModal } from '../hooks/useModal';

type Tab = 'lists' | 'groups' | 'picker' | 'timer';

const TABS: { id: Tab; label: string }[] = [
  { id: 'lists', label: 'Class lists' },
  { id: 'groups', label: 'Groups & seating' },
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
  removePicked: boolean;
}

const Stepper: React.FC<{ value: number; onMinus: () => void; onPlus: () => void }> = ({ value, onMinus, onPlus }) => (
  <div className="inline-flex items-center rounded-lg border border-slate-300 text-[13px]">
    <button type="button" className="px-2.5 py-1 cursor-pointer" aria-label="Fewer" onClick={onMinus}>
      −
    </button>
    <span className="px-3 py-1 font-bold border-x border-slate-200 min-w-[2.5em] text-center">{value}</span>
    <button type="button" className="px-2.5 py-1 cursor-pointer" aria-label="More" onClick={onPlus}>
      +
    </button>
  </div>
);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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

  // Groups & seating (tables). Locks and own sizes are saved with the timetable, per class.
  const setSeating = usePlannerStore((s) => s.setSeating);
  const seating: ClassSeating = binder.seating?.[courseId] ?? {};
  const locks = seating.locks ?? {};
  const ownSizes = seating.sizes && seating.sizes.length > 0 ? seating.sizes : null;
  const [groups, setGroups] = useState<string[][]>([]);
  const [unseated, setUnseated] = useState<string[]>([]);
  const [bigGroups, setBigGroups] = useState(false);
  const seatOpts = () => ({ mode: prefs.mode, n: prefs.n, sizes: ownSizes ?? undefined, locks });
  const regroup = () => {
    const r = makeTables(present, seatOpts());
    setGroups(r.tables);
    setUnseated(r.unseated);
  };
  useEffect(() => {
    if (open && prefs.tab === 'groups') regroup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefs.tab, courseId, prefs.mode, prefs.n, present.join('|'), (ownSizes ?? []).join(',')]);
  const toggleLock = (name: string, table: number) => {
    const next = { ...locks };
    if (next[name] === table) delete next[name];
    else next[name] = table;
    setSeating(courseId, { ...seating, locks: next });
  };
  const unlockAll = () => setSeating(courseId, { ...seating, locks: {} });
  const setOwnSizes = (on: boolean) =>
    setSeating(courseId, { ...seating, sizes: on ? (groups.length ? groups.map((g) => Math.max(1, g.length)) : [4, 4, 4, 4]) : undefined });
  const changeSize = (table: number, delta: number) => {
    if (!ownSizes) return;
    const sizes = ownSizes.map((v, i) => (i === table ? Math.max(1, Math.min(12, v + delta)) : v));
    setSeating(courseId, { ...seating, sizes });
  };
  const changeTableCount = (delta: number) => {
    if (!ownSizes) return;
    const sizes = delta > 0 ? [...ownSizes, ownSizes[ownSizes.length - 1] ?? 4] : ownSizes.slice(0, Math.max(1, ownSizes.length - 1));
    const keep = Object.fromEntries(Object.entries(locks).filter(([, t]) => t < sizes.length));
    setSeating(courseId, { ...seating, sizes, locks: keep });
  };
  const lockedHere = present.filter((n) => locks[n] !== undefined && locks[n] < groups.length).length;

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
      if (bigGroups) setBigGroups(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, bigGroups, onClose]);

  const panelRef = useModal<HTMLDivElement>(open, onClose, { escape: false });
  if (!open) return null;

  const groupsText = () =>
    `${course?.code ?? ''} tables\n\n` + groups.map((g, i) => `Table ${i + 1}: ${g.join(', ')}`).join('\n');
  const copyGroups = async () => {
    try {
      await navigator.clipboard.writeText(groupsText());
      showToast('Tables copied.');
    } catch {
      showToast('Could not copy here. Try Print instead.');
    }
  };
  const printGroups = () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${esc(course?.code ?? 'Class')} seating plan</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; }
  h1 { font-size: 20px; margin: 0 0 4px; } .meta { color: #475569; font-size: 12px; margin-bottom: 14px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .g { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; break-inside: avoid; font-size: 14px; line-height: 1.5; }
  .g b { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #1d3f7a; }
</style></head><body>
<h1>${esc(course?.code ?? '')} seating plan</h1><div class="meta">${esc(new Date().toLocaleDateString())} · ${esc(describeGroups(groups).replace(/group/g, 'table'))}</div>
<div class="grid">${groups.map((g, i) => `<div class="g"><b>Table ${i + 1}</b>${g.map(esc).join('<br/>')}</div>`).join('')}</div>
<script>window.onload = () => setTimeout(() => window.print(), 200);</script>
</body></html>`;
    void printHtmlDocument(html).then((o) => {
      if (o === 'failed') showToast('The print dialog could not open. Click the window and try again.');
    });
  };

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
          ) : prefs.tab === 'groups' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                {classSelect}
                {!ownSizes && (
                  <>
                    <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-[12.5px]" role="radiogroup" aria-label="Tables by">
                      {(
                        [
                          ['size', 'Tables of'],
                          ['count', 'Number of tables'],
                        ] as const
                      ).map(([m, label]) => (
                        <button
                          key={m}
                          type="button"
                          role="radio"
                          aria-checked={prefs.mode === m}
                          onClick={() => update({ mode: m })}
                          className={`px-3 py-1.5 font-semibold cursor-pointer ${prefs.mode === m ? 'bg-blue-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <Stepper
                      value={prefs.n}
                      onMinus={() => update({ n: Math.max(prefs.mode === 'size' ? 2 : 1, prefs.n - 1) })}
                      onPlus={() => update({ n: Math.min(40, prefs.n + 1) })}
                    />
                  </>
                )}
                {ownSizes && (
                  <span className="flex items-center gap-2 text-[12.5px] font-semibold text-slate-700">
                    Tables
                    <Stepper value={ownSizes.length} onMinus={() => changeTableCount(-1)} onPlus={() => changeTableCount(1)} />
                  </span>
                )}
                <label className="flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" role="switch" className="accent-blue-800 w-4 h-4" checked={!!ownSizes} disabled={readOnly} onChange={(e) => setOwnSizes(e.target.checked)} />
                  Own size per table
                </label>
                {groups.length > 0 && (
                  <span className="text-[11.5px] text-slate-500">
                    {present.length} present{lockedHere ? ` · ${lockedHere} locked` : ''} → {describeGroups(groups).replace(/group/g, 'table')}
                  </span>
                )}
              </div>
              {names.length === 0 ? (
                emptyList
              ) : (
                <div className="grid grid-cols-[230px_1fr] gap-4 items-start">
                  {absentList}
                  <div className="space-y-3">
                    {unseated.length > 0 && (
                      <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
                        {unseated.length} student{unseated.length === 1 ? " doesn't" : "s don't"} fit: {unseated.join(', ')}. Add a seat or a table.
                      </div>
                    )}
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                      {groups.map((g, i) => (
                        <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12.5px] leading-relaxed text-slate-800">
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-[10.5px] font-bold uppercase tracking-wide text-blue-900">Table {i + 1}</span>
                            {ownSizes && (
                              <span className="flex items-center gap-1 text-[10.5px] text-slate-500">
                                <button type="button" aria-label={`Fewer seats at table ${i + 1}`} className="px-1 rounded hover:bg-slate-200 cursor-pointer" onClick={() => changeSize(i, -1)}>−</button>
                                {ownSizes[i]} seats
                                <button type="button" aria-label={`More seats at table ${i + 1}`} className="px-1 rounded hover:bg-slate-200 cursor-pointer" onClick={() => changeSize(i, 1)}>+</button>
                              </span>
                            )}
                          </div>
                          {g.map((n) => {
                            const locked = locks[n] === i;
                            return (
                              <div key={n} className={`flex items-center justify-between gap-1 -mx-1 px-1 rounded ${locked ? 'bg-amber-100' : ''}`}>
                                <span className="truncate">{n}</span>
                                <button
                                  type="button"
                                  disabled={readOnly}
                                  aria-pressed={locked}
                                  title={locked ? `Unlock ${n}` : `Lock ${n} to table ${i + 1}`}
                                  onClick={() => toggleLock(n, i)}
                                  className={`shrink-0 text-[12px] cursor-pointer ${locked ? '' : 'opacity-25 hover:opacity-70'}`}
                                >
                                  📌
                                </button>
                              </div>
                            );
                          })}
                          {ownSizes && g.length < (ownSizes[i] ?? 0) && (
                            <div className="text-slate-500 italic">{(ownSizes[i] ?? 0) - g.length} empty</div>
                          )}
                        </div>
                      ))}
                    </div>
                    {present.length > 0 && groups.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={regroup} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 text-white font-bold hover:bg-blue-800 cursor-pointer">
                          <Shuffle className="w-3.5 h-3.5" /> Shuffle{lockedHere ? ' (keeps 📌 locked)' : ' again'}
                        </button>
                        {Object.keys(locks).length > 0 && !readOnly && (
                          <button type="button" onClick={unlockAll} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer">
                            Unlock all
                          </button>
                        )}
                        <button type="button" onClick={() => void copyGroups()} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer">
                          <Copy className="w-3.5 h-3.5" /> Copy
                        </button>
                        <button type="button" onClick={printGroups} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer">
                          <Printer className="w-3.5 h-3.5" /> Print
                        </button>
                        <button type="button" onClick={() => setBigGroups(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer">
                          <Maximize2 className="w-3.5 h-3.5" /> Show big on screen
                        </button>
                      </div>
                    )}
                    <div className="text-[11px] text-slate-500">
                      Click 📌 to lock a student to their table; Shuffle moves everyone else. Locks and table sizes are saved with this class.
                    </div>
                  </div>
                </div>
              )}
            </div>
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

      {bigGroups && (
        <div
          className="fixed inset-0 z-[60] bg-white flex flex-col p-8"
          onMouseDown={(e) => {
            e.stopPropagation();
            setBigGroups(false);
          }}
          role="dialog"
          aria-label={`${course?.code ?? ''} groups`}
        >
          <div className="flex items-center justify-between mb-6">
            <div className="text-3xl font-extrabold text-blue-900">{course?.code} seating plan</div>
            <div className="text-sm text-slate-500">Click or press Esc to close</div>
          </div>
          <div
            className="grid gap-5 flex-1 content-start"
            style={{ gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, Math.ceil(Math.sqrt(groups.length))))}, minmax(0, 1fr))` }}
          >
            {groups.map((g, i) => (
              <div key={i} className="rounded-2xl border-2 border-slate-200 bg-slate-50 px-5 py-4">
                <div className="text-base font-bold uppercase tracking-wide text-blue-900 mb-1">Table {i + 1}</div>
                {g.map((n) => (
                  <div key={n} className="text-2xl leading-snug text-slate-900">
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
