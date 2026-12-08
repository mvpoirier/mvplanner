// "U2 L3" in a lesson's corner. Hover shows the unit's name and progress; a click opens a small
// editor to renumber this lesson, move it to another unit, edit the unit, or take the unit off.
// Both are drawn above the page, so the cell's edges never clip them.

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus } from 'lucide-react';
import type { AcademicYearBinder } from '../types/planner';
import { usePlannerStore } from '../store/usePlannerStore';
import { modKey } from '../platform/keys';
import { useModal } from '../hooks/useModal';
import {
  moveLessonToUnit,
  removeUnit,
  removeUnitFromLesson,
  renameUnit,
  setUnitLength,
  setUnitLesson,
  unitLessonKeys,
} from '../engine/unitsAndSequences';

const fmtEnds = (key?: string) =>
  key
    ? new Date(`${key.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      })
    : null;

export const UnitTag: React.FC<{
  binder: AcademicYearBinder;
  unit: { id: string; lesson: number };
  /** The lesson this tag sits on; without it the tag only shows its hover tip. */
  cellKey?: string;
}> = ({ binder, unit, cellKey }) => {
  const [tip, setTip] = useState<{ top: number; right: number } | null>(null);
  const [menu, setMenu] = useState<{ top: number; right: number } | null>(null);
  const u = binder.units?.[unit.id];
  if (!u) return null;
  const keys = unitLessonKeys(binder, unit.id);
  const ends = fmtEnds(keys[keys.length - 1]);
  const pct = Math.round((unit.lesson / Math.max(1, u.total)) * 100);
  const editable = !!cellKey && !binder.archived;
  const place = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) };
  };

  return (
    <span
      className={`unit-tag${editable ? ' unit-tag-btn' : ''}${menu ? ' open' : ''}`}
      tabIndex={0}
      role={editable ? 'button' : undefined}
      aria-haspopup={editable ? 'dialog' : undefined}
      aria-expanded={editable ? !!menu : undefined}
      onMouseEnter={(e) => !menu && setTip(place(e.currentTarget))}
      onMouseLeave={() => setTip(null)}
      onFocus={(e) => !menu && setTip(place(e.currentTarget))}
      onBlur={() => setTip(null)}
      onClick={(e) => {
        if (!editable) return;
        e.stopPropagation();
        setTip(null);
        const at = place(e.currentTarget);
        setMenu((m) => (m ? null : at));
      }}
      onDoubleClick={(e) => editable && e.stopPropagation()}
      onKeyDown={(e) => {
        if (editable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.stopPropagation();
          setTip(null);
          setMenu(place(e.currentTarget));
        }
      }}
      aria-label={`Unit ${u.number}${u.name ? `, ${u.name}` : ''}: lesson ${unit.lesson} of ${u.total}${editable ? '. Click to edit' : ''}`}
    >
      U{u.number} L{unit.lesson}
      {tip &&
        !menu &&
        createPortal(
          <span className="unit-tip" role="tooltip" style={{ top: tip.top, right: tip.right }}>
            <strong>
              Unit {u.number}
              {u.name ? ` · ${u.name}` : ''}
            </strong>
            <span>
              Lesson {unit.lesson} of {u.total}
              {ends ? ` · ends ${ends}` : ''}
            </span>
            <span className="unit-tip-bar">
              <span style={{ width: `${pct}%` }} />
            </span>
            {editable && <span className="unit-tip-hint">Click to edit</span>}
          </span>,
          document.body,
        )}
      {menu &&
        cellKey &&
        createPortal(
          <UnitEditor
            binder={binder}
            unitId={unit.id}
            lesson={unit.lesson}
            cellKey={cellKey}
            ends={ends}
            pos={menu}
            onClose={() => setMenu(null)}
          />,
          document.body,
        )}
    </span>
  );
};

const UnitEditor: React.FC<{
  binder: AcademicYearBinder;
  unitId: string;
  lesson: number;
  cellKey: string;
  ends: string | null;
  pos: { top: number; right: number };
  onClose: () => void;
}> = ({ binder, unitId, lesson, cellKey, ends, pos, onClose }) => {
  const ref = useModal<HTMLDivElement>(true, onClose);
  const updateActiveBinder = usePlannerStore((s) => s.updateActiveBinder);
  const showToast = usePlannerStore((s) => s.showToast);
  const u = binder.units?.[unitId];
  const [editing, setEditing] = useState(false);
  const [num, setNum] = useState(u?.number ?? '');
  const [name, setName] = useState(u?.name ?? '');
  const [len, setLen] = useState(String(u?.total ?? 1));

  // A click outside closes it
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!ref.current?.contains(t) && !t.closest?.('.unit-tag.open')) onClose();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [onClose, ref]);

  if (!u) return null;
  const label = `Unit ${u.number}`;
  const count = unitLessonKeys(binder, unitId).length;
  const pct = Math.round((lesson / Math.max(1, u.total)) * 100);
  const siblings = Object.values(binder.units ?? {})
    .filter((x) => x.courseId === u.courseId)
    .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
  const top = Math.min(pos.top, window.innerHeight - (editing ? 400 : 320));

  const act = (fn: (b: AcademicYearBinder) => AcademicYearBinder, msg?: string, close = false) => {
    updateActiveBinder(fn);
    if (msg) showToast(msg);
    if (close) onClose();
  };
  const saveEdit = () => {
    const n = Math.max(1, Math.min(200, Number(len) || u.total));
    act((b) => setUnitLength(renameUnit(b, unitId, num, name), unitId, n), `${label} updated. ${modKey()}Z to undo.`, true);
  };

  const item = 'w-full text-left px-2 py-1.5 rounded-md hover:bg-slate-100 cursor-pointer';
  const field = 'h-7 px-2 rounded-md border border-slate-300 text-[12px] w-full';
  const stepBtn = 'w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-40 disabled:cursor-default';

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Edit ${label}`}
      className="unit-editor"
      style={{ top: Math.max(8, top), right: pos.right }}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <div className="font-bold text-[13px] text-slate-900">
        {label}
        {u.name ? ` · ${u.name}` : ''}
      </div>
      <div className="text-slate-500 text-[11.5px]">
        Lesson {lesson} of {u.total}
        {ends ? ` · ends ${ends}` : ''}
      </div>
      <div className="unit-editor-bar">
        <span style={{ width: `${pct}%` }} />
      </div>

      <div className="unit-editor-label">THIS LESSON IS</div>
      <div className="flex items-center gap-1.5">
        <button type="button" className={stepBtn} aria-label="One lesson earlier" disabled={lesson <= 1} onClick={() => act((b) => setUnitLesson(b, cellKey, lesson - 1))}>
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="min-w-[38px] h-7 px-2 inline-flex items-center justify-center rounded-md border border-slate-400 font-bold">L{lesson}</span>
        <button type="button" className={stepBtn} aria-label="One lesson later" onClick={() => act((b) => setUnitLesson(b, cellKey, lesson + 1))}>
          <Plus className="w-3.5 h-3.5" />
        </button>
        <span className="text-[11px] text-slate-500 ml-1">later lessons renumber</span>
      </div>

      {siblings.length > 1 && (
        <>
          <div className="unit-editor-label">UNIT</div>
          <select
            className={field}
            value={unitId}
            aria-label="Move this lesson to another unit"
            onChange={(e) => {
              const to = binder.units?.[e.target.value];
              act((b) => moveLessonToUnit(b, cellKey, e.target.value), to ? `Lesson moved to Unit ${to.number}. ${modKey()}Z to undo.` : undefined, true);
            }}
          >
            {siblings.map((x) => (
              <option key={x.id} value={x.id}>
                Unit {x.number}
                {x.name ? ` · ${x.name}` : ''}
              </option>
            ))}
          </select>
        </>
      )}

      <div className="h-px bg-slate-200 my-2" />
      {editing ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex gap-1.5">
            <label className="w-14 text-[10.5px] text-slate-500">
              Unit
              <input className={field} value={num} onChange={(e) => setNum(e.target.value)} />
            </label>
            <label className="flex-1 text-[10.5px] text-slate-500">
              Name
              <input className={field} value={name} autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveEdit()} />
            </label>
          </div>
          <label className="text-[10.5px] text-slate-500">
            Lessons in the unit
            <input
              className={field}
              type="number"
              min={1}
              max={200}
              value={len}
              onChange={(e) => setLen(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveEdit()}
            />
          </label>
          <div className="text-[10.5px] text-slate-500 leading-snug">
            Longer tags the class's next lessons after the last one. Shorter takes the tag off the last lessons; their notes stay.
          </div>
          <div className="flex gap-1.5 mt-0.5">
            <button type="button" className="flex-1 h-7 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer" onClick={saveEdit}>
              Save
            </button>
            <button type="button" className="flex-1 h-7 rounded-md border border-slate-300 bg-white font-semibold cursor-pointer" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col">
          <button
            type="button"
            className={item}
            onClick={() => {
              setNum(u.number);
              setName(u.name);
              setLen(String(u.total));
              setEditing(true);
            }}
          >
            Edit unit (name, length)…
          </button>
          <button
            type="button"
            className={item}
            onClick={() => act((b) => removeUnitFromLesson(b, cellKey), `Unit tag removed from this lesson. ${modKey()}Z to undo.`, true)}
          >
            Remove from this lesson only
          </button>
          <button
            type="button"
            className={`${item} text-red-700`}
            onClick={() => act((b) => removeUnit(b, unitId), `${label} removed from ${count} lesson${count === 1 ? '' : 's'}; notes kept. ${modKey()}Z to undo.`, true)}
          >
            Remove {label} from all {count} lesson{count === 1 ? '' : 's'}
          </button>
        </div>
      )}
    </div>
  );
};
