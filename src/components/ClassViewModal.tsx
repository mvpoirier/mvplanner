// ☰ → Class view: every lesson for one class down one list, week by week, with unit progress.
// Click a lesson to jump to it in the binder.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { cellKey, type AcademicYearBinder } from '../types/planner';
import { resolveSlot, type ResolvedSchedule } from '../engine/cycleEngine';
import { plainText } from '../engine/richText';
import { todayISO } from '../engine/dateUtils';

interface Row {
  iso: string;
  dow: string;
  date: string;
  periodId: string;
  periodLabel: string;
  text: string;
  unitTag: string | null;
  skipped?: string;
}
interface WeekGroup {
  weekIndex: number;
  label: string;
  rows: Row[];
}

export const ClassViewModal: React.FC<{
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  initialCourseId?: string | null;
  onOpenLesson: (weekIndex: number, date: string, periodId: string) => void;
}> = ({ open, onClose, binder, schedule, initialCourseId, onOpenLesson }) => {
  const classes = useMemo(
    () => Object.values(binder.courses).filter((c) => c.category === 'class').sort((a, b) => a.code.localeCompare(b.code)),
    [binder.courses],
  );
  const [courseId, setCourseId] = useState<string>(initialCourseId ?? classes[0]?.id ?? '');
  const terms = binder.terms ?? [];
  const today = todayISO();
  const [termId, setTermId] = useState<string>(() => terms.find((t) => t.start <= today && today <= t.end)?.id ?? 'all');
  const [showEmpty, setShowEmpty] = useState(true);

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
            rows.push({ iso: d.iso, dow: d.dow, date: d.shortDate, periodId: p.id, periodLabel: p.label, text: '', unitTag: null, skipped: slot.exceptionLabel ?? 'No lesson' });
            continue;
          }
          total++;
          if (text) planned++;
          if (!text && !showEmpty) continue;
          rows.push({ iso: d.iso, dow: d.dow, date: d.shortDate, periodId: p.id, periodLabel: p.label, text, unitTag: unit ? `U${unit.number} L${plan!.unit!.lesson}` : null });
        }
      }
      if (rows.length) out.push({ weekIndex: w.index, label: `${w.teachingWeekNumber ? `Week ${w.teachingWeekNumber} · ` : ''}${w.dateRange}`, rows });
    }
    return { groups: out, total, planned };
  }, [schedule, binder, courseId, termId, showEmpty, terms]);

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

  // Open at the current week rather than the start of the year
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>('[data-current="true"]');
    if (el && listRef.current) listRef.current.scrollTop = el.offsetTop - 8;
  }, [open, courseId, termId]);

  if (!open) return null;
  const course = binder.courses[courseId];

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="classview-title"
        className="w-full max-w-5xl h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <div className="flex flex-wrap items-center gap-2.5 px-5 py-3.5 border-b border-slate-200">
          <h2 id="classview-title" className="text-base font-bold text-slate-900 mr-1">Class view</h2>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            aria-label="Class"
            className="h-8 rounded-full border border-slate-300 px-3 font-semibold text-slate-900"
            style={{ background: course?.color }}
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
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          <aside className="hidden md:flex w-60 flex-col gap-4 p-4 border-r border-slate-200 bg-slate-50 overflow-y-auto">
            <div className="text-[10.5px] font-bold tracking-wider text-slate-500">UNITS</div>
            {units.length === 0 && <p className="text-slate-500 leading-relaxed">No units planned for this class yet. Use Extras → Plan a unit in the lesson editor.</p>}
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
            <p className="mt-auto text-slate-500 leading-relaxed">Click any lesson to jump to it in the binder.</p>
          </aside>

          <div ref={listRef} className="relative flex-1 min-w-0 overflow-y-auto">
            {groups.length === 0 && <p className="p-6 text-slate-500">No lessons for this class in this period.</p>}
            {groups.map((g) => (
              <div key={g.weekIndex} data-current={g.rows.some((r) => r.iso >= today) && !groups.slice(0, groups.indexOf(g)).some((x) => x.rows.some((r) => r.iso >= today))}>
                <div className="sticky top-0 px-4 py-2 bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">{g.label}</div>
                {g.rows.map((r) => (
                  <button
                    key={`${r.iso}-${r.periodId}`}
                    type="button"
                    disabled={!!r.skipped}
                    onClick={() => onOpenLesson(g.weekIndex, r.iso, r.periodId)}
                    className={`w-full grid grid-cols-[110px_48px_64px_minmax(0,1fr)] gap-3 items-start px-4 py-2 border-b border-slate-100 text-left cursor-pointer hover:bg-blue-50 disabled:cursor-default disabled:hover:bg-transparent ${r.iso === today ? 'bg-orange-50' : ''}`}
                  >
                    <span className={r.iso === today ? 'font-bold text-orange-700' : ''}>{r.dow} {r.date}</span>
                    <b>{r.skipped ? '—' : r.periodLabel}</b>
                    <span>{r.unitTag && <span className="text-[10px] font-bold text-[#1d3f7a] border border-blue-300 rounded px-1">{r.unitTag}</span>}</span>
                    <span className={r.skipped ? 'italic text-slate-400' : r.text ? 'text-slate-800' : 'italic text-slate-400'}>
                      {r.skipped ? `No lesson · ${r.skipped}` : r.text || 'Nothing planned yet'}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
