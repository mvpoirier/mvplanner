// ☰ → Look → Themes: pick how the timetable looks. Hover a theme to see it on your timetable,
// click to use it. Every theme can be edited and saved as your own; your own themes can be
// renamed, duplicated, exported and deleted. Themes change the look only.

import React, { useRef, useState } from 'react';
import { Check, Copy, Download, MoreHorizontal, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { usePlannerStore } from '../store/usePlannerStore';
import { useModal } from '../hooks/useModal';
import { BUILT_IN_THEMES, copyTheme, findTheme, parseThemeFile, themeFileJson } from '../themes/engine';
import type { ThemeDef } from '../themes/types';
import { ThemeSwatch } from './ThemeSwatch';
import { useChosenCoverHex } from '../themes/useTheme';

export function downloadThemeFile(t: ThemeDef) {
  const blob = new Blob([themeFileJson(t)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `MVPlanner-theme-${t.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'theme'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const ThemesModal: React.FC<{
  open: boolean;
  onClose: () => void;
  /** Opens the editor on a theme (a built-in one is edited as your own copy). */
  onEdit: (theme: ThemeDef) => void;
}> = ({ open, onClose, onEdit }) => {
  const custom = usePlannerStore((s) => s.workspace.customThemes) ?? [];
  const themeId = usePlannerStore((s) => s.workspace.binders[s.workspace.activeBinderId]?.themeId) ?? 'default';
  const setPreview = usePlannerStore((s) => s.setThemePreview);
  const setBinderTheme = usePlannerStore((s) => s.setBinderTheme);
  const saveCustomTheme = usePlannerStore((s) => s.saveCustomTheme);
  const deleteCustomTheme = usePlannerStore((s) => s.deleteCustomTheme);
  const showToast = usePlannerStore((s) => s.showToast);
  const coverHex = useChosenCoverHex();
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const close = () => {
    setPreview(null);
    setMenuFor(null);
    setRenaming(null);
    setConfirmDelete(null);
    onClose();
  };
  const panelRef = useModal<HTMLDivElement>(open, close);
  if (!open) return null;

  const use = (t: ThemeDef) => {
    setPreview(null);
    setBinderTheme(t.id);
    showToast(`Theme: ${t.name}. Your lessons and notes are unchanged.`);
  };
  const copy = (t: ThemeDef) => {
    const c = copyTheme(t);
    saveCustomTheme(c);
    showToast(`Saved “${c.name}” in your themes.`);
  };
  const importFile = async (file: File) => {
    const t = parseThemeFile(await file.text());
    if (!t) {
      showToast('That file isn’t an MVPlanner theme.');
      return;
    }
    saveCustomTheme(t);
    showToast(`Added “${t.name}” to your themes.`);
  };

  const card = (t: ThemeDef, mine: boolean) => {
    const inUse = t.id === themeId;
    return (
      <div
        key={t.id}
        className={`theme-card ${inUse ? 'on' : ''}`}
        onMouseEnter={() => setPreview(t)}
        onFocus={() => setPreview(t)}
      >
        <button type="button" className="theme-card-pick" onClick={() => use(t)} aria-label={`Use the ${t.name} theme`}>
          <ThemeSwatch theme={t} coverHex={coverHex} />
        </button>
        <div className="theme-card-actions">
          <button type="button" className="theme-act primary" onClick={() => use(t)}>
            Use
          </button>
          <button type="button" className="theme-act" onClick={() => onEdit(t)} title={t.builtIn ? 'Edit and save as your own' : 'Edit this theme'}>
            <Pencil className="w-3 h-3" /> Edit
          </button>
          {t.builtIn && (
            <button type="button" className="theme-act" onClick={() => copy(t)} title="Save a copy in your themes">
              <Copy className="w-3 h-3" /> Copy
            </button>
          )}
        </div>
        <div className="theme-card-meta">
          {renaming?.id === t.id ? (
            <form
              className="flex gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                const name = renaming.name.trim();
                if (name) saveCustomTheme({ ...t, name: name.slice(0, 40) });
                setRenaming(null);
              }}
            >
              <input
                autoFocus
                className="theme-rename"
                value={renaming.name}
                maxLength={40}
                onChange={(e) => setRenaming({ id: t.id, name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setRenaming(null);
                  }
                }}
                aria-label="Theme name"
              />
              <button type="submit" className="theme-act primary">
                OK
              </button>
            </form>
          ) : (
            <div className="theme-card-name">
              <span className="truncate">{t.name}</span>
              {inUse && (
                <span className="theme-inuse">
                  <Check className="w-3 h-3" /> In use
                </span>
              )}
              {mine && (
                <span className="relative ml-auto">
                  <button
                    type="button"
                    className="theme-more"
                    aria-label={`More for ${t.name}`}
                    onClick={() => setMenuFor(menuFor === t.id ? null : t.id)}
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                  {menuFor === t.id && (
                    <div className="theme-menu" role="menu">
                      <button type="button" role="menuitem" onClick={() => { setMenuFor(null); setRenaming({ id: t.id, name: t.name }); }}>
                        <Pencil className="w-3 h-3" /> Rename
                      </button>
                      <button type="button" role="menuitem" onClick={() => { setMenuFor(null); copy(t); }}>
                        <Copy className="w-3 h-3" /> Duplicate
                      </button>
                      <button type="button" role="menuitem" onClick={() => { setMenuFor(null); downloadThemeFile(t); }}>
                        <Download className="w-3 h-3" /> Export…
                      </button>
                      <button type="button" role="menuitem" className="danger" onClick={() => { setMenuFor(null); setConfirmDelete(t.id); }}>
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  )}
                </span>
              )}
            </div>
          )}
          {confirmDelete === t.id ? (
            <div className="theme-confirm">
              Delete “{t.name}”?
              <button type="button" className="theme-act danger" onClick={() => { deleteCustomTheme(t.id); setConfirmDelete(null); setPreview(null); showToast(`Deleted the theme “${t.name}”.`); }}>
                Delete
              </button>
              <button type="button" className="theme-act" onClick={() => setConfirmDelete(null)}>
                Keep
              </button>
            </div>
          ) : (
            <div className="theme-card-blurb">
              {t.blurb ?? (t.basedOn ? `Made from ${findTheme(t.basedOn, []).name}` : 'Your theme')}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="themes-backdrop" onMouseDown={close}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="themes-title"
        className="themes-sheet"
        onMouseDown={(e) => e.stopPropagation()}
        onMouseLeave={() => setPreview(null)}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="themes-title" className="text-lg font-bold text-slate-900">
              Themes
            </h2>
            <p className="text-[12.5px] text-slate-500">
              Change the look only. Lessons, notes, class colours and settings stay the same. Hover over a theme (or tap it) to try it on your timetable.
            </p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="themes-scroll">
          <div className="themes-sec">Built-in</div>
          <div className="themes-grid">{BUILT_IN_THEMES.map((t) => card(t, false))}</div>
          <div className="themes-sec">Mine</div>
          <div className="themes-grid">
            {custom.map((t) => card(t, true))}
            <button
              type="button"
              className="theme-new"
              onMouseEnter={() => setPreview(null)}
              onClick={() => {
                // Start from a copy of your own theme, so saving never overwrites it
                const cur = findTheme(themeId, custom);
                onEdit(cur.builtIn ? cur : copyTheme(cur));
              }}
            >
              <Plus className="w-6 h-6 text-blue-600" />
              New theme
              <span className="text-[11px] font-normal text-slate-500">Starts from the theme in use</span>
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <span className="themes-hint text-[11.5px] text-slate-500">
            ✎ Edit any theme · ⋯ on your own: Rename, Duplicate, Export, Delete · Themes sync with your timetables
          </span>
          <span className="flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importFile(f);
                e.target.value = '';
              }}
            />
            <button type="button" className="theme-btn" onClick={() => fileRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" /> Import theme…
            </button>
            <button type="button" className="theme-btn primary" onClick={close}>
              Done
            </button>
          </span>
        </div>
      </div>
    </div>
  );
};
