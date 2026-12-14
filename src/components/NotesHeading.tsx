// The top of the right-page panel: the title, and a ⌄ menu to choose how notes look: all one
// colour (light yellow by default), your own palette, or a list.

import React, { useEffect, useRef, useState } from 'react';
import { useModal } from '../hooks/useModal';
import { ChevronDown } from 'lucide-react';
import { usePlannerStore } from '../store/usePlannerStore';
import { DEFAULT_NOTES_DISPLAY, type NotesDisplayMode } from '../types/planner';

const SWATCHES = ['#fff59d', '#f8c9dc', '#cdeccd', '#d3e5fb', '#fed7aa', '#e9d5ff'];

export const NotesHeading: React.FC = () => {
  const display = usePlannerStore((s) => s.workspace.uiPreferences.notesDisplay ?? DEFAULT_NOTES_DISPLAY);
  const setNotesDisplay = usePlannerStore((s) => s.setNotesDisplay);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);
  // Esc closes, Tab stays in the menu and the page's letter shortcuts pause while it's open
  const menuRef = useModal(open, () => setOpen(false));

  const mode = (m: NotesDisplayMode, label: string, hint: string) => (
    <label className="flex items-start gap-2 cursor-pointer">
      <input
        type="radio"
        name="notes-mode"
        checked={display.mode === m}
        onChange={() => setNotesDisplay({ mode: m })}
        className="mt-0.5 accent-[#1d3f7a]"
      />
      <span>
        <span className="block font-semibold text-slate-900">{label}</span>
        <span className="block text-[10.5px] text-slate-500">{hint}</span>
      </span>
    </label>
  );

  return (
    <div className="relative" ref={ref}>
      <div className="notes-panel-hdr notes-switch-row">
        <h2 className="notes-title">Notes</h2>
        <span className="flex-1" />
        <button
            type="button"
            className="notes-hdr-btn notes-look-btn"
            onClick={() => setOpen((o) => !o)}
            aria-haspopup="dialog"
            aria-label="How notes look"
            title="How notes look"
          >
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
      </div>
      {open && (
        <div ref={menuRef} className="notes-display-menu" role="dialog" aria-label="How notes look">
          {mode('modern', 'Modern', 'Flat cards, notes and to-dos alike (class colour down the side)')}
          {display.mode === 'modern' && <div className="pl-6 text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">Note colour</div>}
          {display.mode === 'modern' && (
            <div className="flex items-center gap-1.5 pl-6">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
                  onClick={() => setNotesDisplay({ color: c })}
                  className={`w-5 h-5 rounded border cursor-pointer ${display.color === c ? 'ring-2 ring-offset-1 ring-blue-600 border-transparent' : 'border-slate-300'}`}
                  style={{ background: c }}
                />
              ))}
              <input
                type="color"
                value={display.color}
                onChange={(e) => setNotesDisplay({ color: e.target.value })}
                aria-label="Any colour"
                className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer"
              />
            </div>
          )}
          {mode('single', 'Sticky notes, one colour', 'Every note the same colour')}
          {display.mode === 'single' && (
            <div className="flex items-center gap-1.5 pl-6">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
                  onClick={() => setNotesDisplay({ color: c })}
                  className={`w-5 h-5 rounded border cursor-pointer ${display.color === c ? 'ring-2 ring-offset-1 ring-blue-600 border-transparent' : 'border-slate-300'}`}
                  style={{ background: c }}
                />
              ))}
              <input
                type="color"
                value={display.color}
                onChange={(e) => setNotesDisplay({ color: e.target.value })}
                aria-label="Any colour"
                className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer"
              />
            </div>
          )}
          {mode('palette', 'Sticky notes, my palette', 'Notes cycle through your colours')}
          {display.mode === 'palette' && (
            <div className="flex items-center gap-1.5 pl-6">
              {display.palette.map((c, i) => (
                <input
                  key={i}
                  type="color"
                  value={c}
                  onChange={(e) => {
                    const palette = [...display.palette];
                    palette[i] = e.target.value;
                    setNotesDisplay({ palette });
                  }}
                  aria-label={`Palette colour ${i + 1}`}
                  className="w-7 h-7 p-0 border-0 bg-transparent cursor-pointer"
                />
              ))}
            </div>
          )}
          {mode('list', 'Bulleted list', 'Plain list, no sticky notes')}
          <div className="border-t border-slate-200 pt-2 mt-1">
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Tilt</div>
            <div
              className={`flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 ${(display.mode === 'list' || display.mode === 'modern') ? 'opacity-50' : ''}`}
              role="radiogroup"
              aria-label="Note tilt"
            >
              {(['tilted', 'straight'] as const).map((t) => {
                const on = (display.tilt ?? 'straight') === t;
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={display.mode === 'list' || display.mode === 'modern'}
                    onClick={() => setNotesDisplay({ tilt: t })}
                    className={`flex-1 rounded-md px-2 py-1 text-[11.5px] font-semibold cursor-pointer disabled:cursor-default ${on ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                  >
                    {t === 'tilted' ? 'Tilted' : 'Straight'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
