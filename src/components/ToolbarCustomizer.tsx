// "Customise toolbar" (v1.29.0): tick the buttons you want above Notes, drag them into order
// (or use the arrows), and Reset puts the starting set back. Up to eight fit; Settings always stays.

import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, GripVertical, RotateCcw, Settings, X } from 'lucide-react';
import { useModal } from '../hooks/useModal';
import {
  DEFAULT_TOOLBAR,
  TOOLBAR_IDS,
  TOOLBAR_MAX,
  TOOLBAR_MAX_CHOSEN,
  moveToolbarButton,
  setToolbar,
  toggleToolbarButton,
  useToolbar,
  type ToolbarId,
} from '../store/toolbarPrefs';
import { TOOLBAR_BUTTONS } from './BinderToolbar';

export const ToolbarCustomizer: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const shown = useToolbar();
  const panelRef = useModal<HTMLDivElement>(open, onClose);
  const dragId = useRef<ToolbarId | null>(null);
  const [over, setOver] = useState<ToolbarId | null>(null);
  if (!open) return null;

  const full = shown.length >= TOOLBAR_MAX_CHOSEN;
  const others = TOOLBAR_IDS.filter((id) => !shown.includes(id));
  const isDefault = shown.join() === DEFAULT_TOOLBAR.join();

  const row = (id: ToolbarId, on: boolean, index: number) => {
    const { label, key, Icon, about } = TOOLBAR_BUTTONS[id];
    const blocked = !on && full;
    return (
      <li
        key={id}
        draggable={on}
        onDragStart={(e) => {
          dragId.current = id;
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', label);
        }}
        onDragOver={(e) => {
          if (!on || !dragId.current || dragId.current === id) return;
          e.preventDefault();
          setOver(id);
        }}
        onDragLeave={() => setOver((o) => (o === id ? null : o))}
        onDrop={(e) => {
          e.preventDefault();
          if (on && dragId.current) setToolbar(moveToolbarButton(shown, dragId.current, index));
          dragId.current = null;
          setOver(null);
        }}
        onDragEnd={() => {
          dragId.current = null;
          setOver(null);
        }}
        className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${over === id ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'} ${blocked ? 'opacity-50' : ''}`}
      >
        <span className={`text-slate-400 ${on ? 'cursor-grab' : 'invisible'}`} aria-hidden="true">
          <GripVertical className="w-3.5 h-3.5" />
        </span>
        <label className={`flex flex-1 min-w-0 items-center gap-2 ${blocked ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
          <input
            type="checkbox"
            checked={on}
            disabled={blocked}
            onChange={() => setToolbar(toggleToolbarButton(shown, id))}
            className="w-4 h-4 accent-blue-700"
          />
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-slate-300 bg-white text-slate-700 flex-none">
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="font-bold text-slate-900">{label}</span>
            {key && <kbd className="ml-1.5 rounded border border-slate-300 bg-slate-50 px-1 text-[10px] font-semibold text-slate-600">{key}</kbd>}
            <span className="block text-[11px] text-slate-500 truncate">{about}</span>
          </span>
        </label>
        {on && (
          <span className="flex flex-none">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => setToolbar(moveToolbarButton(shown, id, index - 1))}
              aria-label={`Move ${label} earlier`}
              className="p-1 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer disabled:cursor-default"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={index === shown.length - 1}
              onClick={() => setToolbar(moveToolbarButton(shown, id, index + 1))}
              aria-label={`Move ${label} later`}
              className="p-1 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer disabled:cursor-default"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </span>
        )}
      </li>
    );
  };

  return (
    <div className="fixed inset-0 z-[66] bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="toolbar-custom-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[13px] text-slate-900"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-200">
          <div>
            <h2 id="toolbar-custom-title" className="text-[15px] font-extrabold">
              Customise toolbar
            </h2>
            <p className="text-[12px] text-slate-500">
              Tick the buttons you want and drag them into order. Saved on this computer.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3">
          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">On the toolbar</span>
              <span className={`text-[11px] font-semibold ${full ? 'text-amber-700' : 'text-slate-500'}`} aria-live="polite">
                {shown.length + 1} of {TOOLBAR_MAX} buttons{full ? ' · the row is full' : ''}
              </span>
            </div>
            <ul className="space-y-1.5">
              {shown.map((id, i) => row(id, true, i))}
              <li className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2 py-1.5 text-slate-600">
                <span className="invisible">
                  <GripVertical className="w-3.5 h-3.5" />
                </span>
                <input type="checkbox" checked disabled readOnly className="w-4 h-4" aria-label="Settings is always shown" />
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-slate-300 bg-white flex-none">
                  <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span>
                  <span className="font-bold">Settings &amp; menu</span>
                  <span className="block text-[11px] text-slate-500">Always last, so you can always get back here</span>
                </span>
              </li>
            </ul>
          </div>

          {others.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">More buttons</div>
              {full && <p className="text-[11.5px] text-amber-800 mb-1.5">Eight buttons fit the row. Untick one above to add another.</p>}
              <ul className="space-y-1.5">{others.map((id) => row(id, false, -1))}</ul>
            </div>
          )}
          <p className="text-[11.5px] text-slate-500">
            Keyboard shortcuts keep working for buttons you take off, and everything is still in the ⚙ Settings menu. The phone view keeps its More tab.
          </p>
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200">
          <button
            type="button"
            disabled={isDefault}
            onClick={() => setToolbar(DEFAULT_TOOLBAR)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-lg bg-blue-700 text-white font-bold hover:bg-blue-800 cursor-pointer">
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
