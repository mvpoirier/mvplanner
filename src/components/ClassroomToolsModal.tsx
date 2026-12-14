// Toolbar → Tools (T): Classes (class lists), Seating, Groups, Random (names, dice, range, coin) and Timer.
// Names are saved with the timetable (so they sync); absent ticks and who has been picked stay
// on this device only and are keyed by date or class.

import { pruneOldAbsent } from '../services/deviceNames';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { AcademicYearBinder } from '../types/planner';
import { usePlannerStore } from '../store/usePlannerStore';
import { parseNames, type GroupMode, type SelectSpeed } from '../engine/classroomTools';
import { SelectTab, type SelectMode } from './SelectTab';
import { DEFAULT_RANDOM, RandomTab, type RandomMode, type RandomSettings } from './RandomTab';
import { GroupsSeatingTab, type BigPlan } from './GroupsSeatingTab';
import { todayISO } from '../engine/dateUtils';
import { TimerTab } from './TimerTool';
import { useModal } from '../hooks/useModal';
import { useTimerStore } from '../store/timerStore';

// 'picker' is the Random tab (it was called Select before v1.21.0; the id is kept so a saved
// choice still opens it).
type Tab = 'lists' | 'groups' | 'seating' | 'picker' | 'timer';

const TABS: { id: Tab; label: string }[] = [
  { id: 'lists', label: 'Classes' },
  { id: 'seating', label: 'Seating' },
  { id: 'groups', label: 'Groups' },
  { id: 'picker', label: 'Random' },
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
  selectMode: SelectMode;
  sound: boolean;
  selectSpeed: SelectSpeed;
  randomMode: RandomMode;
  random: RandomSettings;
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
    selectMode: 'wheel',
    sound: true,
    selectSpeed: 'medium',
    randomMode: 'names',
    ...readJson<Partial<Prefs>>(PREFS_KEY, {}),
    random: { ...DEFAULT_RANDOM, ...readJson<Partial<Prefs>>(PREFS_KEY, {}).random },
  }));
  const update = (patch: Partial<Prefs>) =>
    setPrefs((p) => {
      const next = { ...p, ...patch };
      writeJson(PREFS_KEY, next);
      return next;
    });

  // Opens on the selected lesson's class (if it is a class, not a duty or meeting); after that
  // the dropdown decides. The window remounts each time it opens.
  const isClass = (id: string | null | undefined): id is string => !!id && classes.some((c) => c.id === id);
  const [chosenId, setChosenId] = useState<string | null>(() => (isClass(initialCourseId) ? initialCourseId : null));
  const courseId = isClass(chosenId) ? chosenId : isClass(prefs.courseId) ? prefs.courseId : classes[0]?.id ?? '';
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
  useEffect(() => pruneOldAbsent(todayISO()), [open]);
  useEffect(() => setAbsent(readJson<string[]>(absentKey(binder.id, courseId), [])), [binder.id, courseId, open]);
  const toggleAbsent = (name: string) => {
    const next = absent.includes(name) ? absent.filter((n) => n !== name) : [...absent, name];
    setAbsent(next);
    writeJson(absentKey(binder.id, courseId), next);
  };
  const present = names.filter((n) => !absent.includes(n));

  const [big, setBig] = useState<BigPlan | null>(null);

  // Select (random picker): who has been picked stays on this device, per class.
  const [picked, setPicked] = useState<string[]>([]);
  const [selectFull, setSelectFull] = useState(false);
  useEffect(() => {
    setPicked(readJson<string[]>(pickedKey(binder.id, courseId), []).filter((n) => names.includes(n)));
  }, [binder.id, courseId, names, open]);
  useEffect(() => {
    if (!open) setSelectFull(false);
  }, [open]);
  const onPicked = (name: string) => {
    if (!prefs.removePicked) return;
    setPicked((prev) => {
      const next = [...prev.filter((n) => n !== name), name];
      writeJson(pickedKey(binder.id, courseId), next);
      return next;
    });
  };
  const resetPicked = () => {
    setPicked([]);
    writeJson(pickedKey(binder.id, courseId), []);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (useTimerStore.getState().big) return; // Esc closes only the full-screen timer
      e.stopPropagation();
      if (big) setBig(null);
      else if (selectFull) setSelectFull(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, big, selectFull, onClose]);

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
        onChange={(e) => {
          setChosenId(e.target.value);
          update({ courseId: e.target.value });
        }}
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
        Add names in Classes
      </button>
      .
    </div>
  );
  const absentList = (
    <div className="flex flex-col min-h-0">
      <div className="rounded-lg border border-slate-200 overflow-y-auto max-h-[24vh] sm:max-h-[46vh]">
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
        <div className="flex items-end gap-1 px-5 pt-2 border-b border-slate-200 overflow-x-auto" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={prefs.tab === t.id}
              onClick={() => update({ tab: t.id })}
              className={`px-3 py-2 text-[13px] font-semibold whitespace-nowrap border-b-[3px] -mb-px cursor-pointer ${
                prefs.tab === t.id ? 'text-blue-900 border-blue-900' : 'text-slate-500 border-transparent hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto flex-1 min-h-0">
          {prefs.tab === 'timer' ? (
            <TimerTab />
          ) : prefs.tab === 'picker' ? (
            <RandomTab
              mode={prefs.randomMode}
              onMode={(m) => update({ randomMode: m })}
              sound={prefs.sound}
              onSound={(v) => update({ sound: v })}
              full={selectFull}
              onFull={setSelectFull}
              settings={prefs.random}
              onSettings={(patch) => update({ random: { ...prefs.random, ...patch } })}
              classSize={classes.length ? names.length : 0}
              names={
                classes.length === 0 ? (
                  <div className="text-slate-500">This timetable has no classes yet.</div>
                ) : (
                  <SelectTab
                    key={`${binder.id}-${courseId}`}
                    classSelect={classSelect}
                    absentList={absentList}
                    emptyList={emptyList}
                    names={names}
                    present={present}
                    picked={picked}
                    removePicked={prefs.removePicked}
                    onRemovePicked={(v) => update({ removePicked: v })}
                    mode={prefs.selectMode}
                    onMode={(m) => update({ selectMode: m })}
                    sound={prefs.sound}
                    onSound={(v) => update({ sound: v })}
                    speed={prefs.selectSpeed}
                    onSpeed={(s) => update({ selectSpeed: s })}
                    full={selectFull}
                    onFull={setSelectFull}
                    onPicked={onPicked}
                    onReset={resetPicked}
                    title={`${course?.code ?? ''} · Random`}
                    hideSound
                  />
                )
              }
            />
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
          ) : null}
        </div>
      </div>

      {big && (
        <div
          className="fixed inset-0 z-[60] bg-white flex flex-col p-8 overflow-y-auto"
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
                  <div key={n} className={`${big.tables.length > 8 ? 'text-lg' : 'text-2xl'} leading-snug break-words ${big.absent.includes(n) ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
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
