// Tools → Groups and Tools → Seating plan. Both shuffle the class into groups or tables with 📌
// locks, and both can save the result under a name (with the date it was made) to load later.
// Saved plans, locks and table sizes are saved with the timetable, per class, so they sync.

import { escHtml } from '../engine/html';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, FolderOpen, Maximize2, Pencil, Printer, Save, Shuffle, Trash2, UserPlus } from 'lucide-react';
import type { AcademicYearBinder, ClassSeating, SavedPlan, SavedPlanKind } from '../types/planner';
import { usePlannerStore } from '../store/usePlannerStore';
import {
  addToPlan,
  describeGroups,
  madeDate,
  makeTables,
  planOnToday,
  sortPlans,
  suggestPlanName,
  withClassTools,
  type GroupMode,
} from '../engine/classroomTools';
import { printHtmlDocument } from '../services/exporters/printHtml';

/** What the big-screen view shows. */
export interface BigPlan {
  title: string;
  label: string;
  tables: string[][];
  absent: string[];
}

type View =
  | { kind: 'saved'; id: string }
  | { kind: 'fresh'; tables: string[][]; unseated: string[]; fromId?: string };

const esc = escHtml;
const newId = () => `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const btn = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-40 disabled:cursor-default';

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

export const GroupsSeatingTab: React.FC<{
  kind: SavedPlanKind;
  binder: AcademicYearBinder;
  courseId: string;
  classSelect: React.ReactNode;
  absentList: React.ReactNode;
  emptyList: React.ReactNode;
  names: string[];
  absent: string[];
  mode: GroupMode;
  n: number;
  onSettings: (mode: GroupMode, n: number) => void;
  onShowBig: (plan: BigPlan) => void;
}> = ({ kind, binder, courseId, classSelect, absentList, emptyList, names, absent, mode, n, onSettings, onShowBig }) => {
  const updateActiveBinder = usePlannerStore((s) => s.updateActiveBinder);
  const showToast = usePlannerStore((s) => s.showToast);
  const readOnly = binder.archived;
  const course = binder.courses[courseId];
  const word = kind === 'groups' ? 'Group' : 'Table';
  const words = kind === 'groups' ? 'groups' : 'tables';
  const present = useMemo(() => names.filter((x) => !absent.includes(x)), [names, absent]);

  const seating: ClassSeating = binder.seating?.[courseId] ?? {};
  const locks = (kind === 'groups' ? seating.groupLocks : seating.locks) ?? {};
  const ownSizes = kind === 'seating' && seating.sizes && seating.sizes.length > 0 ? seating.sizes : null;
  const allPlans = binder.savedPlans?.[courseId] ?? [];
  const plans = sortPlans(allPlans.filter((p) => p.kind === kind));

  const write = (change: { seating?: ClassSeating; plans?: SavedPlan[] }) =>
    updateActiveBinder((b) => withClassTools(b, courseId, change));
  const withLocks = (next: Record<string, number>): ClassSeating =>
    kind === 'groups' ? { ...seating, groupLocks: next } : { ...seating, locks: next };

  const shuffle = (opts?: { sizes?: number[] | null; mode?: GroupMode; n?: number; locks?: Record<string, number> }) =>
    makeTables(present, {
      mode: opts?.mode ?? mode,
      n: opts?.n ?? n,
      sizes: (opts?.sizes === undefined ? ownSizes : opts.sizes) ?? undefined,
      locks: opts?.locks ?? locks,
    });

  // The Seating plan reopens on the plan last saved or loaded; otherwise a fresh shuffle.
  const [view, setView] = useState<View>(() => {
    const id = kind === 'seating' ? seating.activePlanId : undefined;
    if (id && plans.some((p) => p.id === id)) return { kind: 'saved', id };
    const r = shuffle();
    return { kind: 'fresh', tables: r.tables, unseated: r.unseated };
  });
  const source = plans.find((p) => p.id === (view.kind === 'saved' ? view.id : view.fromId));
  const shownOnOpen = useRef(view.kind === 'saved' && source && !source.sizes?.length ? source.tables.length : 0);
  const regroup = (opts?: Parameters<typeof shuffle>[0]) => {
    const r = shuffle(opts);
    setView({ kind: 'fresh', tables: r.tables, unseated: r.unseated, fromId: source?.id });
  };

  // A fresh shuffle follows who is here; a saved plan stays as it was (absent students are crossed out).
  const presentKey = present.join('|');
  const lastPresent = useRef(presentKey);
  useEffect(() => {
    if (lastPresent.current === presentKey) return;
    lastPresent.current = presentKey;
    if (view.kind === 'fresh') regroup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presentKey]);
  // The settings show the saved plan's number of groups or tables.
  useEffect(() => {
    if (shownOnOpen.current) onSettings('count', shownOnOpen.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A saved plan that was deleted (here or on another computer) becomes a plain shuffle.
  useEffect(() => {
    if (view.kind === 'saved' && !source) regroup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, source]);

  const shown = view.kind === 'saved' && source ? planOnToday(source.tables, names) : null;
  const tables = shown ? shown.tables : view.kind === 'fresh' ? view.tables : [];
  const unseated = view.kind === 'fresh' ? view.unseated : [];
  const notPlaced = shown ? shown.notPlaced.filter((x) => !absent.includes(x)) : [];
  const absentInPlan = shown ? tables.flat().filter((x) => absent.includes(x)) : [];
  const lockedHere = tables.flat().filter((x) => locks[x] !== undefined && locks[x] < tables.length).length;

  const setMode = (m: GroupMode) => {
    onSettings(m, n);
    regroup({ mode: m });
  };
  const setN = (v: number) => {
    onSettings(mode, v);
    regroup({ n: v });
  };
  const toggleLock = (name: string, table: number) => {
    const next = { ...locks };
    if (next[name] === table) delete next[name];
    else next[name] = table;
    write({ seating: withLocks(next) });
  };
  const unlockAll = () => write({ seating: withLocks({}) });
  const setOwnSizes = (on: boolean) => {
    const sizes = on ? (tables.length ? tables.map((g) => Math.max(1, g.length)) : [4, 4, 4, 4]) : undefined;
    write({ seating: { ...seating, sizes } });
    regroup({ sizes: sizes ?? null });
  };
  const changeSize = (table: number, delta: number) => {
    if (!ownSizes) return;
    const sizes = ownSizes.map((v, i) => (i === table ? Math.max(1, Math.min(12, v + delta)) : v));
    write({ seating: { ...seating, sizes } });
    regroup({ sizes });
  };
  const changeTableCount = (delta: number) => {
    if (!ownSizes) return;
    const sizes = delta > 0 ? [...ownSizes, ownSizes[ownSizes.length - 1] ?? 4] : ownSizes.slice(0, Math.max(1, ownSizes.length - 1));
    const keep = Object.fromEntries(Object.entries(locks).filter(([, t]) => t < sizes.length));
    write({ seating: { ...seating, sizes, locks: keep } });
    regroup({ sizes, locks: keep });
  };
  const placeNewStudents = () => {
    const r = addToPlan(tables, notPlaced, ownSizes ?? undefined);
    setView({ kind: 'fresh', tables: r.tables, unseated: r.unseated, fromId: source?.id });
  };

  // ---- Save / Saved list ----
  const [panel, setPanel] = useState<'save' | 'saved' | null>(null);
  const [saveName, setSaveName] = useState('');
  // Update keeps the plan's own name unless you typed a new one
  const [nameEdited, setNameEdited] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const openSave = () => {
    setSaveName(suggestPlanName(kind, new Date().toISOString(), plans.map((p) => p.name)));
    setNameEdited(false);
    setPanel(panel === 'save' ? null : 'save');
  };
  const doSave = (updateId?: string) => {
    const old = updateId ? allPlans.find((p) => p.id === updateId) : undefined;
    const name = old && (!nameEdited || !saveName.trim()) ? old.name : saveName.trim() || suggestPlanName(kind, new Date().toISOString(), plans.map((p) => p.name));
    const now = new Date().toISOString();
    const inPlan = new Set(tables.flat());
    const planLocks = Object.fromEntries(Object.entries(locks).filter(([who, t]) => inPlan.has(who) && t < tables.length));
    const base = { tables: tables.map((t) => [...t]), sizes: ownSizes ? [...ownSizes] : undefined, locks: planLocks };
    const plan: SavedPlan = old
      ? { ...old, ...base, name, updatedAt: now }
      : { id: newId(), kind, name, createdAt: now, ...base };
    const rest = allPlans.filter((p) => p.id !== plan.id);
    write({
      plans: [plan, ...rest],
      seating: kind === 'seating' ? { ...seating, activePlanId: plan.id } : undefined,
    });
    setView({ kind: 'saved', id: plan.id });
    setPanel(null);
    showToast(`${old ? 'Updated' : 'Saved'} “${name}” for ${course?.code ?? 'this class'}.`);
  };
  const load = (plan: SavedPlan) => {
    const planLocks = plan.locks ?? {};
    if (!plan.sizes?.length && plan.tables.length > 0) onSettings('count', plan.tables.length);
    write({
      seating:
        kind === 'seating'
          ? { ...seating, sizes: plan.sizes?.length ? [...plan.sizes] : undefined, locks: planLocks, activePlanId: plan.id }
          : { ...seating, groupLocks: planLocks },
    });
    setView({ kind: 'saved', id: plan.id });
    setPanel(null);
  };
  const rename = () => {
    if (!renaming) return;
    const name = renaming.name.trim();
    if (name) write({ plans: allPlans.map((p) => (p.id === renaming.id ? { ...p, name } : p)) });
    setRenaming(null);
  };
  const remove = (id: string) => {
    if (view.kind === 'saved' && view.id === id) setView({ kind: 'fresh', tables, unseated: [] });
    else if (view.kind === 'fresh' && view.fromId === id) setView({ ...view, fromId: undefined });
    write({
      plans: allPlans.filter((p) => p.id !== id),
      seating: kind === 'seating' && seating.activePlanId === id ? { ...seating, activePlanId: undefined } : undefined,
    });
    setConfirmDelete(null);
  };

  // ---- Copy / Print / Big screen ----
  const title = `${course?.code ?? ''} ${kind === 'groups' ? 'groups' : 'seating plan'}${shown && source ? ` · ${source.name}` : ''}`;
  const madeLine = shown && source ? `Made ${madeDate(source.createdAt)}` : new Date().toLocaleDateString();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${title}\n\n` + tables.map((g, i) => `${word} ${i + 1}: ${g.join(', ')}`).join('\n'));
      showToast(`${kind === 'groups' ? 'Groups' : 'Tables'} copied.`);
    } catch {
      showToast('Could not copy here. Try Print instead.');
    }
  };
  const print = () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${esc(title)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; }
  h1 { font-size: 20px; margin: 0 0 4px; } .meta { color: #475569; font-size: 12px; margin-bottom: 14px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .g { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; break-inside: avoid; font-size: 14px; line-height: 1.5; }
  .g s { color: #94a3b8; }
  .g b { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #1d3f7a; }
</style></head><body>
<h1>${esc(title)}</h1><div class="meta">${esc(madeLine)} · ${esc(describeGroups(tables).replace(/group/g, word.toLowerCase()))}</div>
<div class="grid">${tables.map((g, i) => `<div class="g"><b>${word} ${i + 1}</b>${g.map((x) => (absent.includes(x) ? `<s>${esc(x)}</s>` : esc(x))).join('<br/>')}</div>`).join('')}</div>
<script>window.onload = () => setTimeout(() => window.print(), 200);</script>
</body></html>`;
    void printHtmlDocument(html).then((o) => {
      if (o === 'failed') showToast('The print dialog could not open. Click the window and try again.');
    });
  };

  const sourceName = source ? `“${source.name}”` : '';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {classSelect}
        {!ownSizes && (
          <>
            <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-[12.5px]" role="radiogroup" aria-label={`${word}s by`}>
              {(
                [
                  ['size', `${word}s of`],
                  ['count', `Number of ${words}`],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={`px-3 py-1.5 font-semibold cursor-pointer ${mode === m ? 'bg-blue-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Stepper
              value={n}
              onMinus={() => setN(Math.max(mode === 'size' ? 2 : 1, n - 1))}
              onPlus={() => setN(Math.min(40, n + 1))}
            />
          </>
        )}
        {ownSizes && (
          <span className="flex items-center gap-2 text-[12.5px] font-semibold text-slate-700">
            Tables
            <Stepper value={ownSizes.length} onMinus={() => changeTableCount(-1)} onPlus={() => changeTableCount(1)} />
          </span>
        )}
        {kind === 'seating' && (
          <label className="flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" role="switch" className="accent-blue-800 w-4 h-4" checked={!!ownSizes} disabled={readOnly} onChange={(e) => setOwnSizes(e.target.checked)} />
            Own size per table
          </label>
        )}
        {tables.length > 0 && (
          <span className="text-[11.5px] text-slate-500">
            {present.length} present{lockedHere ? ` · ${lockedHere} locked` : ''} → {describeGroups(tables).replace(/group/g, word.toLowerCase())}
          </span>
        )}
      </div>
      {names.length === 0 ? (
        emptyList
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-[230px_1fr] gap-4 items-start">
          {absentList}
          <div className="space-y-3">
            {source && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-[12.5px] text-indigo-950">
                <FolderOpen className="w-4 h-4 text-indigo-700 shrink-0" />
                {shown ? (
                  <span>
                    <b>{source.name}</b> · made {madeDate(source.createdAt)}
                    {source.updatedAt ? ` · updated ${madeDate(source.updatedAt)}` : ''}
                  </span>
                ) : (
                  <span>
                    Changed from <b>{source.name}</b> · not saved yet
                  </span>
                )}
                {absentInPlan.length > 0 && (
                  <span className="ml-auto font-semibold text-indigo-700">
                    {absentInPlan.join(', ')} {absentInPlan.length === 1 ? 'is' : 'are'} absent today
                  </span>
                )}
              </div>
            )}
            {notPlaced.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
                <span>
                  Not in this plan yet: {notPlaced.join(', ')}.
                </span>
                <button type="button" onClick={placeNewStudents} className="flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-400 bg-white font-semibold hover:bg-amber-100 cursor-pointer">
                  <UserPlus className="w-3.5 h-3.5" /> {notPlaced.length === 1 ? `Add to a ${word.toLowerCase()}` : 'Add them'}
                </button>
              </div>
            )}
            {unseated.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
                {unseated.length} student{unseated.length === 1 ? " doesn't" : "s don't"} fit: {unseated.join(', ')}. Add a seat or a table.
              </div>
            )}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {tables.map((g, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12.5px] leading-relaxed text-slate-800">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[10.5px] font-bold uppercase tracking-wide text-blue-900">
                      {word} {i + 1}
                    </span>
                    {ownSizes && (
                      <span className="flex items-center gap-1 text-[10.5px] text-slate-500">
                        <button type="button" aria-label={`Fewer seats at table ${i + 1}`} className="px-1 rounded hover:bg-slate-200 cursor-pointer" onClick={() => changeSize(i, -1)}>
                          −
                        </button>
                        {ownSizes[i]} seats
                        <button type="button" aria-label={`More seats at table ${i + 1}`} className="px-1 rounded hover:bg-slate-200 cursor-pointer" onClick={() => changeSize(i, 1)}>
                          +
                        </button>
                      </span>
                    )}
                  </div>
                  {g.map((x) => {
                    const locked = locks[x] === i;
                    const out = absent.includes(x);
                    return (
                      <div key={x} className={`flex items-center justify-between gap-1 -mx-1 px-1 rounded ${locked ? 'bg-amber-100' : ''}`}>
                        <span className={`truncate ${out ? 'line-through text-slate-400' : ''}`} title={out ? `${x} is absent today` : undefined}>
                          {x}
                        </span>
                        <button
                          type="button"
                          disabled={readOnly}
                          aria-pressed={locked}
                          title={locked ? `Unlock ${x}` : `Lock ${x} to ${word.toLowerCase()} ${i + 1}`}
                          onClick={() => toggleLock(x, i)}
                          className={`shrink-0 text-[12px] cursor-pointer ${locked ? '' : 'opacity-25 hover:opacity-70'}`}
                        >
                          📌
                        </button>
                      </div>
                    );
                  })}
                  {ownSizes && g.length < (ownSizes[i] ?? 0) && <div className="text-slate-500 italic">{(ownSizes[i] ?? 0) - g.length} empty</div>}
                </div>
              ))}
            </div>
            {tables.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => regroup()} disabled={present.length === 0} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 text-white font-bold hover:bg-blue-800 cursor-pointer disabled:opacity-40">
                  <Shuffle className="w-3.5 h-3.5" /> Shuffle{lockedHere ? ' (keeps 📌 locked)' : shown ? '' : ' again'}
                </button>
                {!readOnly && (
                  <button type="button" onClick={openSave} aria-expanded={panel === 'save'} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-600 cursor-pointer">
                    <Save className="w-3.5 h-3.5" /> Save…
                  </button>
                )}
                <button type="button" onClick={() => setPanel(panel === 'saved' ? null : 'saved')} aria-expanded={panel === 'saved'} className={btn}>
                  <FolderOpen className="w-3.5 h-3.5" /> Saved ({plans.length}) ▾
                </button>
                {Object.keys(locks).length > 0 && !readOnly && (
                  <button type="button" onClick={unlockAll} className={btn}>
                    Unlock all
                  </button>
                )}
                <button type="button" onClick={() => void copy()} className={btn}>
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
                <button type="button" onClick={print} className={btn}>
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button type="button" onClick={() => onShowBig({ title, label: word, tables, absent })} className={btn}>
                  <Maximize2 className="w-3.5 h-3.5" /> Show big
                </button>
              </div>
            )}

            {panel === 'save' && (
              <div className="max-w-md rounded-xl border border-slate-300 bg-white p-3 shadow-lg space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Save {kind === 'groups' ? 'groups' : 'seating plan'} · {course?.code}
                </div>
                <input
                  autoFocus
                  value={saveName}
                  onChange={(e) => {
                    setSaveName(e.target.value);
                    setNameEdited(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') doSave();
                  }}
                  aria-label="Name"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[13px] focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
                <div className="text-[11.5px] text-slate-500">
                  Made today, {madeDate(new Date().toISOString())}. Saved with this timetable, so it syncs and is in your backups.
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" className={btn} onClick={() => setPanel(null)}>
                    Cancel
                  </button>
                  {source && (
                    <button type="button" className={btn} onClick={() => doSave(source.id)}>
                      Update {sourceName}
                    </button>
                  )}
                  <button type="button" className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-600 cursor-pointer" onClick={() => doSave()}>
                    {source ? 'Save as new' : 'Save'}
                  </button>
                </div>
              </div>
            )}

            {panel === 'saved' && (
              <div className="max-w-lg rounded-xl border border-slate-300 bg-white p-2.5 shadow-lg">
                <div className="px-1.5 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Saved {kind === 'groups' ? 'groups' : 'seating plans'} · {course?.code}
                </div>
                {plans.length === 0 && (
                  <div className="px-1.5 py-2 text-slate-500">Nothing saved yet. Press Save… to keep these {words} for later.</div>
                )}
                {plans.map((p) => (
                  <div key={p.id} className={`flex items-center gap-2 px-1.5 py-1.5 rounded-lg ${view.kind === 'saved' && view.id === p.id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}>
                    <div className="min-w-0 flex-1">
                      {renaming?.id === p.id ? (
                        <input
                          autoFocus
                          value={renaming.name}
                          onChange={(e) => setRenaming({ id: p.id, name: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') rename();
                          }}
                          onBlur={rename}
                          aria-label="New name"
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-[12.5px]"
                        />
                      ) : (
                        <div className="font-bold text-slate-900 text-[12.5px] truncate">{p.name}</div>
                      )}
                      <div className="text-[11px] text-slate-500">
                        Made {madeDate(p.createdAt)}
                        {p.updatedAt ? ` · updated ${madeDate(p.updatedAt)}` : ''} · {p.tables.length} {p.tables.length === 1 ? word.toLowerCase() : words}
                      </div>
                    </div>
                    {confirmDelete === p.id ? (
                      <span className="flex items-center gap-1.5 text-[11.5px]">
                        Delete?
                        <button type="button" className="px-2 py-0.5 rounded-md bg-red-600 text-white font-semibold cursor-pointer" onClick={() => remove(p.id)}>
                          Yes
                        </button>
                        <button type="button" className="px-2 py-0.5 rounded-md border border-slate-300 font-semibold cursor-pointer" onClick={() => setConfirmDelete(null)}>
                          No
                        </button>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        <button type="button" className="px-2.5 py-0.5 rounded-md bg-blue-900 text-white font-semibold hover:bg-blue-800 cursor-pointer" onClick={() => load(p)}>
                          Load
                        </button>
                        {!readOnly && (
                          <>
                            <button type="button" title="Rename" aria-label={`Rename ${p.name}`} className="p-1 rounded-md border border-slate-300 hover:bg-slate-100 cursor-pointer" onClick={() => setRenaming({ id: p.id, name: p.name })}>
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button type="button" title="Delete" aria-label={`Delete ${p.name}`} className="p-1 rounded-md border border-slate-300 hover:bg-red-50 text-red-700 cursor-pointer" onClick={() => setConfirmDelete(p.id)}>
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="text-[11px] text-slate-500">
              Click 📌 to lock a student to their {word.toLowerCase()}; Shuffle moves everyone else. Save… keeps these {words} for {course?.code ?? 'this class'} with today's date, to load later.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
