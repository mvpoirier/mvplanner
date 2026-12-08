// Lesson editor toolbar, anchored above the lesson being edited:
//   Ink ▾ · Style ▾ (incl. Link) · List ▾ · Extras ▾ (Unit, Bump) | ✓ Done · 🗑 Clear
// Formatting is stored as light markup in the note text (see engine/richText.ts).

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Link2, List, Sparkles, Trash2 } from 'lucide-react';
import { cellKey, type AcademicYearBinder, type InkTone } from '../types/planner';
import { resolveSlot, type ResolvedSchedule, type ResolvedWeek } from '../engine/cycleEngine';
import { usePlannerStore } from '../store/usePlannerStore';
import type { BumpScope } from '../engine/smartBumpEngine';
import { insertLink, setList, toggleWrap, type EditResult, type WrapStyle } from '../engine/richText';
import { backspaceKey, enterKey, modKey, withShift } from '../platform/keys';

export interface ActiveEditTarget {
  date: string;
  periodId: string;
  rect: { top: number; bottom: number; left: number; width: number };
}

interface FloatingEditBarProps {
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  week: ResolvedWeek;
  target: ActiveEditTarget;
  onDone: () => void;
  onPlanUnit?: () => void;
  onMakeSequence?: () => void;
  onRemoveUnit?: () => void;
  /** Extra Unit-menu items, e.g. removing a sequence's added lines. */
  extraUnitItems?: { label: string; onClick: () => void }[];
}

const INKS: [InkTone, string, string][] = [
  ['pencil', 'Black', '#111827'],
  ['blue', 'Blue', '#1648a8'],
  ['red', 'Red', '#c02323'],
];

type MenuId = 'ink' | 'style' | 'list' | 'link' | 'extras' | 'clear' | null;

const mod = modKey();

/** Apply an edit to the open lesson's textarea, keeping the selection. */
export function editActiveTextarea(
  fn: (value: string, s: number, e: number) => EditResult,
  save: (text: string) => void,
): void {
  const ta = document.querySelector<HTMLTextAreaElement>('textarea.inline-cell-editor');
  if (!ta) return;
  const res = fn(ta.value, ta.selectionStart, ta.selectionEnd);
  // Update the textarea right away so fast typing lands in the right place,
  // then save (React re-renders with the same value and leaves the caret alone).
  ta.value = res.value;
  ta.setSelectionRange(res.selStart, res.selEnd);
  save(res.value);
  if (document.activeElement !== ta) {
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(res.selStart, res.selEnd);
    });
  }
}

export const FloatingEditBar: React.FC<FloatingEditBarProps> = ({
  binder,
  schedule,
  target,
  onDone,
  onPlanUnit,
  onMakeSequence,
  onRemoveUnit,
  extraUnitItems = [],
}) => {
  const updateCellPlan = usePlannerStore((s) => s.updateCellPlan);
  const bumpCourseForward = usePlannerStore((s) => s.bumpCourseForward);
  const [open, setOpen] = useState<MenuId>(null);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const barRef = useRef<HTMLDivElement>(null);

  // Close a menu when clicking elsewhere
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpen(null);
    };
    // Esc closes the open menu (not the whole editor)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(null);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  // ⌘K (link) and ⌘⌫ (clear) typed in the lesson open the matching menu
  useEffect(() => {
    const onLink = () => {
      const ta = document.querySelector<HTMLTextAreaElement>('textarea.inline-cell-editor');
      setLinkText(ta ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : '');
      setLinkUrl('');
      setOpen('link');
    };
    const onClear = () => {
      const ta = document.querySelector<HTMLTextAreaElement>('textarea.inline-cell-editor');
      if (ta?.value.trim()) setOpen('clear');
    };
    window.addEventListener('mvp-editor-link', onLink);
    window.addEventListener('mvp-editor-clear', onClear);
    return () => {
      window.removeEventListener('mvp-editor-link', onLink);
      window.removeEventListener('mvp-editor-clear', onClear);
    };
  }, []);

  const day = schedule.daysByIso[target.date];
  const period = binder.periods.find((p) => p.id === target.periodId);
  if (!day || !period) return null;

  const slot = resolveSlot(binder, day, period);
  const plan = binder.cellPlans[cellKey(target.date, target.periodId)];
  const ink = INKS.find(([t]) => t === (plan?.ink ?? 'pencil')) ?? INKS[0];
  const canBump =
    !binder.archived && Boolean(slot.courseId) && slot.course?.category !== 'duty' && period.kind === 'period';
  const hasText = Boolean(plan?.text.trim());

  const save = (text: string) => updateCellPlan(target.date, target.periodId, { text });
  const wrap = (style: WrapStyle) => {
    editActiveTextarea((v, s, e) => toggleWrap(v, s, e, style), save);
    setOpen(null);
  };
  const list = (kind: 'bullet' | 'number' | 'none') => {
    editActiveTextarea((v, s, e) => setList(v, s, e, kind), save);
    setOpen(null);
  };
  const bump = (scope: BumpScope) => {
    if (slot.courseId) {
      bumpCourseForward(slot.courseId, target.date, target.periodId, scope);
      setOpen(null);
      onDone();
    }
  };

  const openLink = () => {
    const ta = document.querySelector<HTMLTextAreaElement>('textarea.inline-cell-editor');
    setLinkText(ta ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : '');
    setLinkUrl('');
    setOpen('link');
  };
  const clearLesson = () => {
    editActiveTextarea(() => ({ value: '', selStart: 0, selEnd: 0 }), save);
    setOpen(null);
  };

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const top = target.rect.top > 56 ? target.rect.top - 46 : target.rect.bottom + 6;
  const left = Math.min(Math.max(12, target.rect.left - 20), Math.max(12, vw - 600));

  const btn = 'inline-flex items-center gap-1 h-7 px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer';
  const item = 'w-full flex items-center gap-2 h-7 px-2 rounded-md text-left hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-default';
  const kbd = 'ml-auto pl-3 text-[10px] text-slate-500';
  const menu = 'absolute top-full mt-1 left-0 z-10 min-w-[190px] p-1 rounded-lg bg-white border border-slate-200 shadow-lg';
  const chev = <ChevronDown className="w-3 h-3 text-slate-500" />;
  const toggle = (m: MenuId) => setOpen((o) => (o === m ? null : m));

  return (
    <div
      ref={barRef}
      className="floating-toolbar"
      style={{ top: `${top}px`, left: `${left}px` }}
      onMouseDown={(e) => {
        // Keep the caret in the lesson unless typing in the link box
        if ((e.target as HTMLElement).tagName !== 'INPUT') e.preventDefault();
      }}
    >
      {/* Ink */}
      <span className="relative">
        <button type="button" className={btn} onClick={() => toggle('ink')} aria-haspopup="menu" title="Ink: pen colour (black, blue or red)">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: ink[2] }} />
          {ink[1]}
          {chev}
        </button>
        {open === 'ink' && (
          <div className={menu} role="menu">
            {INKS.map(([tone, label, color]) => (
              <button
                key={tone}
                type="button"
                role="menuitemradio"
                aria-checked={ink[0] === tone}
                className={item}
                onClick={() => {
                  updateCellPlan(target.date, target.periodId, { ink: tone });
                  setOpen(null);
                }}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
                <span style={{ color }}>{label}</span>
                {ink[0] === tone && <span className="ml-auto text-blue-700">✓</span>}
              </button>
            ))}
          </div>
        )}
      </span>

      {/* Style */}
      <span className="relative">
        <button type="button" className={btn} onClick={() => toggle('style')} aria-haspopup="menu" title={`Style: bold ${mod}B, italic ${mod}I, strikethrough ${withShift('X')}, highlight ${withShift('H')}, link ${mod}K`}>
          <b>B</b>
          <i className="-ml-0.5 font-serif">I</i>
          Style
          {chev}
        </button>
        {open === 'style' && (
          <div className={menu} role="menu">
            <button type="button" className={item} onClick={() => wrap('bold')}>
              <b className="w-4 text-center">B</b>Bold<span className={kbd}>{mod}B</span>
            </button>
            <button type="button" className={item} onClick={() => wrap('italic')}>
              <i className="w-4 text-center font-serif">I</i>Italic<span className={kbd}>{mod}I</span>
            </button>
            <button type="button" className={item} onClick={() => wrap('strike')}>
              <s className="w-4 text-center">S</s>Strikethrough<span className={kbd}>{withShift('X')}</span>
            </button>
            <button type="button" className={item} onClick={() => wrap('mark')}>
              <span className="w-4 h-3.5 rounded-sm bg-yellow-300 text-[9px] font-bold flex items-center justify-center">ab</span>
              Highlight<span className={kbd}>{withShift('H')}</span>
            </button>
            <div className="h-px bg-slate-100 my-1" />
            <button type="button" className={item} onClick={openLink}>
              <Link2 className="w-3.5 h-3.5 mx-px" />Link…<span className={kbd}>{mod}K</span>
            </button>
          </div>
        )}
        {open === 'link' && (
          <form
            className={`${menu} w-64 p-2.5 space-y-2`}
            onSubmit={(e) => {
              e.preventDefault();
              if (!linkUrl.trim()) return;
              const text = linkText;
              editActiveTextarea((v, s, en) => insertLink(v, s, en, text, linkUrl), save);
              setOpen(null);
            }}
          >
            <label className="block text-[10.5px] font-semibold text-slate-500">
              Text
              <input
                value={linkText}
                onChange={(e) => setLinkText(e.target.value)}
                className="mt-0.5 w-full h-7 rounded-md border border-slate-300 px-2 text-[11.5px] text-slate-900"
              />
            </label>
            <label className="block text-[10.5px] font-semibold text-slate-500">
              Link
              <input
                autoFocus
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://"
                className="mt-0.5 w-full h-7 rounded-md border border-slate-300 px-2 text-[11.5px] text-slate-900"
              />
            </label>
            <button
              type="submit"
              disabled={!linkUrl.trim()}
              className="w-full h-7 rounded-md bg-[#1d3f7a] text-white font-bold cursor-pointer disabled:opacity-40"
            >
              Add link
            </button>
          </form>
        )}
      </span>

      {/* Lists */}
      <span className="relative">
        <button type="button" className={btn} onClick={() => toggle('list')} aria-haspopup="menu" title="List: bulleted or numbered">
          <List className="w-3.5 h-3.5" />
          List
          {chev}
        </button>
        {open === 'list' && (
          <div className={menu} role="menu">
            <button type="button" className={item} onClick={() => list('bullet')}>
              <span className="w-4 text-center">•</span>Bulleted list
            </button>
            <button type="button" className={item} onClick={() => list('number')}>
              <span className="w-4 text-center text-[11px] font-bold">1.</span>Numbered list
            </button>
            <button type="button" className={`${item} text-slate-500`} onClick={() => list('none')}>
              <span className="w-4" />
              No list
            </button>
          </div>
        )}
      </span>

      {/* Extras: unit planning and bumping */}
      <span className="relative">
        <button
          type="button"
          className={btn}
          onClick={() => toggle('extras')}
          aria-haspopup="menu"
          disabled={!slot.courseId}
          title="Extras: plan a unit, make a sequence, bump lessons along"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {plan?.unit && binder.units?.[plan.unit.id]
            ? `U${binder.units[plan.unit.id].number} L${plan.unit.lesson}`
            : 'Extras'}
          {chev}
        </button>
        {open === 'extras' && (
          <div className={`${menu} min-w-[250px]`} role="menu">
            <div className="px-2 pt-1 pb-0.5 text-[9.5px] font-bold tracking-wider text-slate-500">UNIT</div>
            <button type="button" className={item} onClick={() => { setOpen(null); onPlanUnit?.(); }}>
              Plan a unit from here…
            </button>
            <button
              type="button"
              className={item}
              disabled={!hasText}
              onClick={() => { setOpen(null); onMakeSequence?.(); }}
            >
              Make this a 1/3 sequence…
            </button>
            {plan?.unit && binder.units?.[plan.unit.id] && (
              <button type="button" className={`${item} text-slate-500`} onClick={() => { setOpen(null); onRemoveUnit?.(); }}>
                Remove U{binder.units[plan.unit.id].number} from its lessons
              </button>
            )}
            {extraUnitItems.map((x) => (
              <button key={x.label} type="button" className={`${item} text-slate-500`} onClick={() => { setOpen(null); x.onClick(); }}>
                {x.label}
              </button>
            ))}
            {canBump && (
              <>
                <div className="h-px bg-slate-100 my-1" />
                <div className="px-2 pt-1 pb-0.5 text-[9.5px] font-bold tracking-wider text-slate-500">BUMP</div>
                <button type="button" className={item} disabled={!hasText} onClick={() => bump('next')}>
                  Text to next lesson<span className={kbd}>default</span>
                </button>
                <button type="button" className={item} disabled={!hasText} onClick={() => bump('blank')}>
                  Text to next blank lesson
                </button>
                <button type="button" className={item} onClick={() => bump('term')}>
                  Move all lessons from here
                </button>
              </>
            )}
          </div>
        )}
      </span>

      <span className="w-px h-5 bg-slate-200 mx-0.5" />

      <button
        type="button"
        onClick={onDone}
        aria-label="Done"
        title={`Done: keeps your changes (Esc or ${mod}${enterKey()})`}
        className="inline-flex items-center justify-center h-7 w-8 rounded-md bg-green-600 hover:bg-green-700 border border-green-700 text-white cursor-pointer"
      >
        <Check className="w-4 h-4" strokeWidth={3} />
      </button>
      <span className="relative">
        <button
          type="button"
          onClick={() => toggle('clear')}
          aria-label="Clear this lesson"
          title={`Clear this lesson (${mod}${backspaceKey()}). Undo brings it back.`}
          disabled={!hasText}
          className="inline-flex items-center justify-center h-7 w-8 rounded-md bg-white hover:bg-red-50 border border-red-200 text-red-600 cursor-pointer disabled:opacity-40 disabled:cursor-default"
        >
          <Trash2 className="w-4 h-4" />
        </button>
        {open === 'clear' && (
          <div className={`${menu} left-auto right-0 w-56 p-2.5 space-y-2`} role="alertdialog" aria-label="Clear this lesson?">
            <div className="font-bold text-slate-900">Clear this lesson?</div>
            <div className="flex gap-1.5">
              <button type="button" autoFocus onClick={clearLesson} className="flex-1 h-7 rounded-md bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer">
                Clear
              </button>
              <button type="button" onClick={() => setOpen(null)} className="flex-1 h-7 rounded-md border border-slate-300 bg-white font-semibold cursor-pointer">
                Cancel
              </button>
            </div>
          </div>
        )}
      </span>
    </div>
  );
};
