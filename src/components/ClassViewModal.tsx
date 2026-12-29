// Toolbar / ☰ → Class View: every lesson for one class down one list, week by week, with unit
// progress. Click a lesson to type in it (Tab → the class's next lesson, Shift+Tab → previous,
// Enter saves, Shift+Enter adds a line, Esc stops). ↗ opens the lesson in the binder.
// Lessons with no room this year(after a bump or a schedule change) are listed at the top under "Not placed".

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Trash2, X } from 'lucide-react';
import { cellKey, type AcademicYearBinder } from '../types/planner';
import { resolveSlot, type ResolvedSchedule } from '../engine/cycleEngine';
import { plainText } from '../engine/richText';
import { parseISO, todayISO } from '../engine/dateUtils';
import { listValidCourseSlots } from '../engine/smartBumpEngine';
import { isLastYear } from '../engine/lastYear';
import { usePlannerStore } from '../store/usePlannerStore';
import { readableOn } from '../themes/colour';
import { useModal } from '../hooks/useModal';

interface Row {
  iso: string;
  dow: string;
  date: string;
  periodId: string;
  periodLabel: string;
  text: string;
  /** The lesson's text as saved (with formatting marks), for editing. */
  raw: string;
  unitTag: string | null;
  lastYear?: boolean;
  skipped?: string;
}
interface WeekGroup {
  weekIndex: number;
  label: string;
  rows: Row[];
}

const fmtKey = (key: string) => {
  const [date, periodId] = key.split('__');
  return `${parseISO(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })} ${periodId}`;
};

export const ClassViewModal: React.FC<{
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  initialCourseId?: string | null;
  onLastYear: () => void;
  onTwoClasses: (courseId: string) => void;
  onOpenLesson: (weekIndex: number, date: string, periodId: string) => void;
}> = ({ open, onClose, binder, schedule, initialCourseId, onLastYear, onTwoClasses, onOpenLesson }) => {
  const classes = useMemo(
    () => Object.values(binder.courses).filter((c) => c.category === 'class').sort((a, b) => a.code.localeCompare(b.code)),
    [binder.courses],
  );
  // A duty or meeting selected in the binder isn't a class: start on the first class instead
  const [courseId, setCourseId] = useState<string>(
    classes.some((c) => c.id === initialCourseId) ? (initialCourseId as string) : (classes[0]?.id ?? ''),
  );
  const terms = binder.terms ?? [];
  const today = todayISO();
  const [termId, setTermId] = useState<string>(() => terms.find((t) => t.start <= today && today <= t.end)?.id ?? 'all');
  const [showEmpty, setShowEmpty] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);

  const { groups, total, planned } = useMemo(() => {
    const term = terms.find((t) => t.id === termId);
    const out: WeekGroup[] = [];
    let total = 0;
    let planned = 0;
    for (const w of schedule.weeks) {
      if (term && (w.fridayIso < term.start || w.mondayIso > term.end)) continue;
      const rows: Row[] = [];
      for (const d of w.days) {
        if (!d.inBinderRange) continue;
        if (term && (d.iso < term.start || d.iso > term.end)) continue;
        for (const p of binder.periods) {
          if (p.kind !== 'period') continue;
          const slot = resolveSlot(binder, d, p);
          if (slot.courseId !== courseId) continue;
          const plan = binder.cellPlans[cellKey(d.iso, p.id)];
          const unit = plan?.unit && binder.units?.[plan.unit.id];
          const text = plainText(plan?.text ?? '').trim();
          if (slot.exceptionKind) {
            rows.push({ iso: d.iso, dow: d.dow, date: d.shortDate, periodId: p.id, periodLabel: p.label, text, raw: '', unitTag: null, skipped: slot.exceptionLabel ?? 'No lesson' });
            continue;
          }
          total++;
          if (text) planned++;
          if (!text && !showEmpty && editing !== cellKey(d.iso, p.id)) continue; // the one being typed in stays
          rows.push({ iso: d.iso, dow: d.dow, date: d.shortDate, periodId: p.id, periodLabel: p.label, text, raw: plan?.text ?? '', unitTag: unit ? `U${unit.number} L${plan!.unit!.lesson}` : null, lastYear: isLastYear(plan) });
        }
      }
      if (rows.length) out.push({ weekIndex: w.index, label: `${w.teachingWeekNumber ? `Week ${w.teachingWeekNumber} · ` : ''}${w.dateRange}`, rows });
    }
    return { groups: out, total, planned };
  }, [schedule, binder, courseId, termId, showEmpty, terms, editing]);

  const units = useMemo(() => {
    return Object.values(binder.units ?? {})
      .filter((u) => u.courseId === courseId)
      .map((u) => {
        const lessons = Object.entries(binder.cellPlans)
          .filter(([, p]) => p.unit?.id === u.id)
          .map(([k, p]) => ({ date: k.split('__')[0], n: p.unit!.lesson }))
          .sort((a, b) => a.date.localeCompare(b.date));
        const done = lessons.filter((l) => l.date <= today).length;
        return { ...u, done, end: lessons[lessons.length - 1]?.date, start: lessons[0]?.date };
      });
  }, [binder.units, binder.cellPlans, courseId, today]);

  // Open at the current week rather than the start of the year (unless there are lessons in
  // "Not placed" at the top, which would then be out of sight)
  const listRef = useRef<HTMLDivElement>(null);
  const hasUnplaced = (binder.unplaced ?? []).some((u) => u.courseId === courseId);
  useEffect(() => {
    if (!open || hasUnplaced) return;
    const el = listRef.current?.querySelector<HTMLElement>('[data-current="true"]');
    if (el && listRef.current) listRef.current.scrollTop = el.offsetTop - 8;
  }, [open, courseId, termId]);

  // ----- Typing in a lesson -----
  const updateCellPlan = usePlannerStore((st) => st.updateCellPlan);
  const updateActiveBinder = usePlannerStore((st) => st.updateActiveBinder);
  const showToast = usePlannerStore((st) => st.showToast);
  const endEditGroup = usePlannerStore((st) => st.endEditGroup);
  // Every keystroke is saved, as in the binder: nothing is lost if the page closes, and an open
  // lesson can never put old words back over newer ones from another tab or the sync file.
  const editingRef = useRef<string | null>(null);
  const order = useMemo(() => groups.flatMap((g) => g.rows.filter((r) => !r.skipped).map((r) => `${r.iso}__${r.periodId}`)), [groups]);
  const startEdit = (key: string) => {
    if (binder.archived) return;
    endEditGroup();
    editingRef.current = key;
    setEditing(key);
  };
  const type = (key: string, text: string) => {
    const [date, periodId] = key.split('__');
    updateCellPlan(date, periodId, { text });
  };
  const stopEdit = () => {
    const key = editingRef.current;
    endEditGroup();
    editingRef.current = null;
    setEditing(null);
    // Keep focus in the dialog (so Esc closes it and Tab carries on from here)
    if (key) requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>(`[data-row="${key}"]`)?.focus());
  };
  const step = (dir: 1 | -1) => {
    if (!editing) return;
    const next = order[order.indexOf(editing) + dir];
    if (next) startEdit(next);
    else stopEdit();
  };
  useEffect(() => {
    if (!editing) return;
    const el = listRef.current?.querySelector<HTMLTextAreaElement>(`[data-edit="${editing}"]`);
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editing]);

  // ----- Not placed (after a schedule change) -----
  const unplaced = (binder.unplaced ?? []).filter((u) => u.courseId === courseId);
  const placeNext = (id: string) => {
    const item = unplaced.find((u) => u.id === id);
    if (!item) return;
    const free = listValidCourseSlots(binder, courseId, schedule).find(
      (sl) => sl.date >= today && !(binder.cellPlans[sl.key]?.text.trim() || binder.cellPlans[sl.key]?.unit),
    );
    if (!free) {
      showToast('No empty lesson left for this class this year.');
      return;
    }
    updateActiveBinder((b) => ({
      ...b,
      cellPlans: { ...b.cellPlans, [free.key]: item.plan },
      unplaced: (b.unplaced ?? []).filter((u) => u.id !== id),
    }));
    showToast(`Placed in ${fmtKey(free.key)}.`);
  };
  const dropUnplaced = (id: string) =>
    updateActiveBinder((b) => ({ ...b, unplaced: (b.unplaced ?? []).filter((u) => u.id !== id) }));

  const closeWindow = () => {
    endEditGroup();
    onClose();
  };
  const panelRef = useModal<HTMLDivElement>(open, closeWindow);
  if (!open) return null;
  const course = binder.courses[courseId];

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={closeWindow}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="classview-title"
        className="w-full max-w-5xl h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-2.5 px-5 py-3.5 border-b border-slate-200 max-sm:[&>select]:order-2 max-sm:[&>label]:order-2 max-sm:[&>span]:order-2">
          <h2 id="classview-title" className="max-sm:basis-[calc(100%-48px)] text-base font-bold text-slate-900 mr-1">Class View</h2>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            aria-label="Class"
            className="h-8 rounded-full border border-slate-300 px-3 font-semibold text-slate-900"
            style={course?.color ? { background: course.color, color: course.textColor ?? readableOn(course.color, '#0f172a', '#ffffff') } : undefined}
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.code}</option>
            ))}
          </select>
          {terms.length > 0 && (
            <select value={termId} onChange={(e) => setTermId(e.target.value)} aria-label="Term" className="h-8 rounded-full border border-slate-300 px-3 font-semibold bg-white">
              <option value="all">Whole year</option>
              {terms.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          )}
          <label className="h-8 rounded-full border border-slate-300 px-3 font-semibold flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={showEmpty} onChange={(e) => setShowEmpty(e.target.checked)} />
            Show empty lessons
          </label>
          <span className="ml-auto font-semibold text-slate-500">{total} lessons · {planned} planned</span>
          <button type="button" onClick={closeWindow} aria-label="Close" className="max-sm:order-1 p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          <aside className="hidden md:flex w-60 flex-col gap-4 p-4 border-r border-slate-200 bg-slate-50 overflow-y-auto">
            <div className="text-[10.5px] font-bold tracking-wider text-slate-500">UNITS</div>
            {units.length === 0 && <p className="text-slate-500 leading-relaxed">No units planned for this class yet. Use Extras → Plan a unit from here… in the lesson editor.</p>}
            {units.map((u) => (
              <div key={u.id} className="flex flex-col gap-1">
                <div className="font-bold text-slate-900 text-[12.5px]">U{u.number} · {u.name}</div>
                <div className="h-1.5 rounded bg-slate-200 overflow-hidden">
                  <div className="h-full bg-[#1d3f7a]" style={{ width: `${Math.round((u.done / Math.max(1, u.total)) * 100)}%` }} />
                </div>
                <div className="text-slate-500">
                  {u.done >= u.total ? `Done · ${u.total} lessons` : u.done === 0 ? `${u.total} lessons · starts ${u.start ?? '—'}` : `L${u.done} of ${u.total} · ends ${u.end ?? '—'}`}
                </div>
              </div>
            ))}
            {!binder.archived && (
              <button
                type="button"
                onClick={onLastYear}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-left cursor-pointer hover:bg-slate-50"
              >
                Bring last year’s lessons across…
              </button>
            )}
            {!binder.archived && classes.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  endEditGroup();
                  onTwoClasses(courseId);
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-left cursor-pointer hover:bg-slate-50"
              >
                Same course, two classes…
              </button>
            )}
            <p className="mt-auto text-slate-500 leading-relaxed">
              Click a lesson to type in it. <b>Tab</b> goes to the next lesson, <b>Esc</b> stops. <ArrowUpRight className="inline w-3 h-3" /> opens it in the binder.
            </p>
          </aside>

          <div ref={listRef} className="relative flex-1 min-w-0 overflow-y-auto">
            {units.length > 0 && (
              <div className="md:hidden flex gap-1.5 overflow-x-auto px-3 pt-3" aria-label="Units">
                {units.map((u) => (
                  <span key={u.id} className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 whitespace-nowrap">
                    <b>U{u.number}</b> {u.name} · {u.done >= u.total ? 'done' : `L${u.done}/${u.total}`}
                  </span>
                ))}
              </div>
            )}
            {unplaced.length > 0 && (
              <div className="m-3 rounded-xl border border-orange-200 bg-orange-50">
                <div className="px-3 py-2 border-b border-orange-200 text-[12px] font-bold text-orange-900">
                  Not placed · {unplaced.length} lesson{unplaced.length === 1 ? '' : 's'} with no room this year
                </div>
                {unplaced.map((u) => (
                  <div key={u.id} className="flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-1 px-3 py-1.5 border-b border-orange-100 last:border-0">
                    <span className="flex-1 max-sm:basis-full min-w-0 sm:truncate text-slate-800">{plainText(u.plan.text) || 'Unit lesson'}</span>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">{u.wasKey && (isLastYear(u.plan) ? 'last year, ' : 'was ') + fmtKey(u.wasKey)}</span>
                    {!binder.archived && (
                      <>
                        <button type="button" onClick={() => placeNext(u.id)} className="h-7 px-2 rounded-md border border-slate-300 bg-white font-semibold cursor-pointer hover:bg-slate-50 whitespace-nowrap">
                          Put in next empty lesson
                        </button>
                        <button type="button" onClick={() => dropUnplaced(u.id)} aria-label="Delete" title="Delete" className="w-7 h-7 flex items-center justify-center rounded-md text-red-700 hover:bg-red-100 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            {groups.length === 0 && <p className="p-6 text-slate-500">No lessons for this class in this period.</p>}
            {groups.map((g) => (
              <div key={g.weekIndex} data-current={g.rows.some((r) => r.iso >= today) && !groups.slice(0, groups.indexOf(g)).some((x) => x.rows.some((r) => r.iso >= today))}>
                <div className="sticky top-0 px-4 py-2 bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">{g.label}</div>
                {g.rows.map((r) => {
                  const key = `${r.iso}__${r.periodId}`;
                  const isEditing = editing === key;
                  return (
                    <div
                      key={key}
                      className={`grid grid-cols-[74px_36px_minmax(0,1fr)_28px] sm:grid-cols-[110px_48px_64px_minmax(0,1fr)_32px] gap-2 sm:gap-3 items-start px-2 sm:px-4 py-1.5 border-b border-slate-100 ${r.iso === today ? 'bg-orange-50' : ''}`}
                    >
                      <span className={`pt-1 whitespace-nowrap ${r.iso === today ? 'font-bold text-orange-700' : ''}`}>{r.dow} {r.date}</span>
                      <b className="pt-1 break-words">
                        {r.skipped ? '—' : r.periodLabel}
                        {/* Phones: the unit tag sits under the period to leave room for the lesson */}
                        {r.unitTag && <span className="sm:hidden block mt-0.5 w-fit text-[10px] font-bold text-[#1d3f7a] border border-blue-300 rounded px-1">{r.unitTag}</span>}
                      </b>
                      <span className="pt-1 hidden sm:block">{r.unitTag && <span className="text-[10px] font-bold text-[#1d3f7a] border border-blue-300 rounded px-1">{r.unitTag}</span>}</span>
                      {r.skipped ? (
                        <span className="pt-1 italic text-slate-500">No lesson · {r.skipped}{r.text && ` · Plan kept: ${r.text.split('\n')[0]}`}</span>
                      ) : isEditing ? (
                        <textarea
                          data-edit={key}
                          value={r.raw}
                          rows={Math.max(1, r.raw.split('\n').length)}
                          aria-label={`Lesson ${r.dow} ${r.date} ${r.periodLabel}`}
                          onChange={(e) => type(key, e.target.value)}
                          onBlur={() => {
                            if (editingRef.current === key) stopEdit();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Tab') {
                              e.preventDefault();
                              step(e.shiftKey ? -1 : 1);
                            } else if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              stopEdit();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              stopEdit();
                            }
                          }}
                          className="w-full resize-none rounded-md border border-[#1d3f7a] px-2 py-1 text-[12.5px] leading-snug text-slate-900 outline-none ring-2 ring-[#1d3f7a]/15"
                          placeholder="Type a lesson…"
                        />
                      ) : (
                        <button
                          type="button"
                          data-row={key}
                          disabled={binder.archived}
                          onClick={() => startEdit(key)}
                          className={`text-left rounded-md border border-transparent px-2 py-1 whitespace-pre-line cursor-text hover:border-slate-300 hover:bg-white disabled:cursor-default disabled:hover:border-transparent ${r.text ? 'text-slate-800' : 'italic text-slate-500'}`}
                        >
                          {r.lastYear && <span className="mr-1.5 text-[10px] font-bold text-slate-500 border border-slate-300 rounded px-1">Last year</span>}
                          {r.text || (binder.archived ? 'Nothing planned' : 'Type a lesson…')}
                        </button>
                      )}
                      {!r.skipped && (
                        <button
                          type="button"
                          onClick={() => onOpenLesson(g.weekIndex, r.iso, r.periodId)}
                          aria-label="Open in the binder"
                          title="Open in the binder"
                          className="w-7 h-7 flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
