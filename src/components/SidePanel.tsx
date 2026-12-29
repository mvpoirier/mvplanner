// Option 2: Single Auto-Hide Corner Button (☰) + Clean Slide-Out Overlay Side Panel.

import { openEventsList } from './EventEditor';
import React from 'react';
import {
  BookOpen,
  Download,
  FolderSync,
  Lock,
  Menu,
  Redo2,
  SlidersHorizontal,
  CalendarPlus,
  Laptop,
  Bell,
  Sparkles,
  RotateCcw,
  Trash2,
  Undo2,
  Wrench,
  X,
  ChevronRight,
  ShieldCheck, CalendarDays, EyeOff } from 'lucide-react';
import { usePrivacy } from '../store/privacy';
import { openPrivacySettings } from './PrivacyMode';
import type {
  AcademicYearBinder,
  BinderCoverTheme,
  BindingStyle,
  NoteFontMode,
  ViewMode,
} from '../types/planner';
import { drawAppIcon } from '../platform/appIcon';
import { modKey, redoKeys } from '../platform/keys';
import { usePlannerStore } from '../store/usePlannerStore';
import { downloadBackup } from '../services/backup';
import { readBackupReminder, setBackupReminder } from '../services/backupReminder';

export type PanelTool = 'class' | 'toplan' | 'lastyear' | 'twoclasses' | 'schedule' | 'versions' | 'clear' | 'demo' | 'delete' | 'tools' | 'startup';

const BINDINGS: { id: BindingStyle; label: string; title: string }[] = [
  { id: 'notebook', label: 'Notebook', title: 'Stitched notebook, no rings' },
  { id: 'ring2', label: '2-ring', title: '2-ring binder (default)' },
  { id: 'ring3', label: '3-ring', title: '3-ring binder' },
];
import { formatWeekShortLabel, type ResolvedSchedule } from '../engine/cycleEngine';
import type { FileSyncStatus } from '../hooks/useLocalFileSync';
import type { DesktopAppControls } from '../hooks/useDesktopApp';
import { useReminderPrefs } from '../store/reminderPrefs';
import { useModal } from '../hooks/useModal';
import { setTextSize, useTextSize } from '../store/textSize';
import { OpensOffline } from './UpdateBar';

export type PhoneLayout = 'rotate' | 'binder' | 'phone';

const SECTIONS_KEY = 'mvplanner.menuSections';
const DEFAULT_OPEN: Record<string, boolean> = { timetable: true };

function readOpenSections(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(SECTIONS_KEY);
    return raw ? { ...DEFAULT_OPEN, ...(JSON.parse(raw) as Record<string, boolean>) } : DEFAULT_OPEN;
  } catch {
    return DEFAULT_OPEN;
  }
}

/** A heading in the ☰ menu that opens and closes its section; the open ones are remembered. */
const MenuSection: React.FC<{
  id: string;
  title: string;
  hint?: string;
  hintClass?: string;
  children: React.ReactNode;
}> = ({ id, title, hint, hintClass, children }) => {
  const [open, setOpen] = React.useState(() => !!readOpenSections()[id]);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(SECTIONS_KEY, JSON.stringify({ ...readOpenSections(), [id]: next }));
    } catch {
      /* private window: just don't remember */
    }
  };
  return (
    <section className="border-t border-slate-200">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 py-2.5 px-0.5 text-[12.5px] font-bold text-slate-900 cursor-pointer hover:text-blue-800"
      >
        <span>{title}</span>
        <span className="flex items-center gap-1.5 min-w-0">
          {hint && !open && (
            <span className={`truncate text-[10.5px] font-medium ${hintClass ?? 'text-slate-500'}`}>{hint}</span>
          )}
          <ChevronRight
            className={`w-3.5 h-3.5 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-90' : ''}`}
            aria-hidden="true"
          />
        </span>
      </button>
      {open && <div className="space-y-1.5 pb-3">{children}</div>}
    </section>
  );
};

const COVERS: { id: BinderCoverTheme; bg: string; label: string }[] = [
  { id: 'nist-blue', bg: '#1e4b94', label: 'NIST Blue' },
  { id: 'charcoal', bg: '#2c313b', label: 'Charcoal' },
  { id: 'forest', bg: '#1d4f3d', label: 'Forest' },
  { id: 'burgundy', bg: '#6d1f32', label: 'Burgundy' },
  { id: 'linen', bg: '#a89880', label: 'Warm Linen' },
];

interface SidePanelProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  weekIndex: number;
  coverTheme: BinderCoverTheme;
  noteFont: NoteFontMode;
  viewMode: ViewMode;
  /** The binder has its own ⚙ button in the toolbar, so the floating ☰ isn't needed there. */
  hideCornerButton?: boolean;
  /** The binder is chosen, but the window is too small for it. */
  smallWindow?: boolean;
  isLockedEnabled: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onSelectWeek: (idx: number) => void;
  onJumpToday: () => void;
  onCoverChange: (cover: BinderCoverTheme) => void;
  onToggleFont: () => void;
  onViewChange: (mode: ViewMode) => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenShelf: () => void;
  onOpenWizard: () => void;
  isPhone: boolean;
  phoneLayout: PhoneLayout;
  onPhoneLayout: (l: PhoneLayout) => void;
  onOpenSetup: () => void;
  onOpenCalendarImport: () => void;
  /** Class View, Edit schedule, Saved versions, Clear lessons, and the Your data actions. */
  onOpenTool: (tool: PanelTool) => void;
  onOpenExport: () => void;
  /** ☰ → Look → Themes… */
  onOpenThemes: () => void;
  /** Customise toolbar (computer only). */
  onOpenToolbar: () => void;
  /** The name of the theme in use. */
  themeName: string;
  fileSyncStatus: FileSyncStatus;
  fileSyncName: string | null;
  onOpenFileSync: () => void;
  desktopApp: DesktopAppControls;
  onOpenReminders: () => void;
  onOpenClassroomTools: () => void;
}

export const SidePanel: React.FC<SidePanelProps> = ({
  open,
  onToggle,
  onClose,
  binder,
  schedule,
  weekIndex,
  coverTheme,
  noteFont,
  viewMode,
  hideCornerButton = false,
  smallWindow = false,
  isLockedEnabled,
  canUndo,
  canRedo,
  onPrevWeek,
  onNextWeek,
  onSelectWeek,
  onJumpToday,
  onCoverChange,
  onToggleFont,
  onViewChange,
  onUndo,
  onRedo,
  onOpenShelf,
  onOpenWizard,
  isPhone,
  phoneLayout,
  onPhoneLayout,
  onOpenSetup,
  onOpenCalendarImport,
  onOpenExport,
  onOpenThemes,
  onOpenToolbar,
  themeName,
  fileSyncStatus,
  fileSyncName,
  onOpenFileSync,
  desktopApp,
  onOpenReminders,
  onOpenTool,
  onOpenClassroomTools,
}) => {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0); // the backup reminder choice lives outside React
  const titleLook = usePlannerStore((s) => s.workspace.uiPreferences.titleLook);
  const panelRef = useModal<HTMLElement>(open, onClose);
  const panelIcon = React.useMemo(() => {
    try {
      return drawAppIcon(64);
    } catch {
      return '';
    }
  }, []);
  const setTitleLook = usePlannerStore((s) => s.setTitleLook);
  const textSize = useTextSize();
  const showToast = usePlannerStore((s) => s.showToast);
  const reminders = useReminderPrefs();
  const privacy = usePrivacy();
  const binding = usePlannerStore((s) => s.workspace.uiPreferences.binding ?? 'ring2');
  const setBinding = usePlannerStore((s) => s.setBinding);
  const fileLabel: Record<FileSyncStatus, string> = {
    unsupported: 'Backup file',
    unlinked: 'Set up sync file',
    'needs-permission': 'Reconnect sync file',
    idle: 'Synced',
    saving: 'Saving…',
    conflict: 'Conflict',
    error: 'Error',
  };
  // Corner dot on the menu button when the sync file needs attention or is saving
  const syncDot =
    fileSyncStatus === 'saving'
      ? 'bg-blue-500 animate-pulse'
      : fileSyncStatus === 'needs-permission'
        ? 'bg-blue-500'
        : fileSyncStatus === 'conflict'
          ? 'bg-amber-500'
          : fileSyncStatus === 'error'
            ? 'bg-red-500'
            : null;
  const fileLinked = ['idle', 'saving', 'conflict', 'error'].includes(fileSyncStatus);
  const fileTone =
    fileSyncStatus === 'idle' || fileSyncStatus === 'saving'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
      : fileSyncStatus === 'conflict' || fileSyncStatus === 'error'
        ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
        : 'border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100';

  return (
    <>
      {/* Auto-hide single corner menu button */}
      {!hideCornerButton && (
      <button
        type="button"
        onClick={onToggle}
        className={`corner-menu-btn ${open ? 'active' : ''}`}
        title="Open the MVPlanner menu, settings and sync"
        aria-label="Toggle the MVPlanner menu"
        aria-expanded={open}
      >
        {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        {syncDot && (
          <span
            className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${syncDot}`}
          />
        )}
      </button>
      )}

      {/* Backdrop click closes overlay panel */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/15"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Slide-out compact overlay side panel */}
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={!open}
        className={`fixed left-3 top-14 bottom-3 w-[292px] max-w-[calc(100vw-24px)] z-45 rounded-2xl border border-slate-200 bg-white/98 backdrop-blur shadow-2xl flex flex-col transition-all duration-200 ${
          open
            ? 'translate-x-0 opacity-100 pointer-events-auto'
            : '-translate-x-[120%] opacity-0 pointer-events-none'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <img src={panelIcon} alt="" width={28} height={28} className="w-7 h-7" />
            <div>
              <div className="text-xs font-bold text-slate-900 leading-tight">MVPlanner</div>
              <div className="text-[10.5px] text-slate-500 leading-tight">
                {schedule.summary.totalTeachingWeeks} teaching weeks · {schedule.summary.totalInstructionalDays} days
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
              title={`Undo (${modKey()}Z)`}
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
              title={`Redo (${redoKeys()})`}
              aria-label="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="p-3.5 space-y-4 overflow-y-auto flex-1 text-xs">
          {/* Active Binder & Shelf */}
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Current timetable
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShelf();
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-900 cursor-pointer"
            >
              <span className="flex items-center gap-1.5 truncate">
                <BookOpen className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                <span className="truncate">{binder.title}</span>
              </span>
              <span className="flex items-center gap-1 shrink-0">
                {binder.archived && (
                  <span className="text-[9px] uppercase bg-amber-100 text-amber-800 px-1 rounded">
                    Archived
                  </span>
                )}
                {isLockedEnabled && <Lock className="w-3 h-3 text-emerald-700" />}
              </span>
            </button>
          </div>

          {/* Week Jumper */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                Jump to week
              </span>
              <button
                type="button"
                onClick={onJumpToday}
                className="px-2 py-0.5 rounded-md border border-blue-200 bg-blue-50 text-blue-800 text-[10.5px] font-bold hover:bg-blue-100 cursor-pointer"
                title="Go to today (D)"
              >
                Today
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPrevWeek}
                disabled={weekIndex <= 0}
                aria-label="Previous week"
                title="Previous week (←)"
                className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 font-bold cursor-pointer"
              >
                ←
              </button>
              <select
                value={weekIndex}
                onChange={(e) => onSelectWeek(Number(e.target.value))}
                className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold cursor-pointer"
                aria-label="Select week"
              >
                {schedule.weeks.map((w, i) => (
                  <option key={w.mondayIso} value={i}>
                    {formatWeekShortLabel(w)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onNextWeek}
                disabled={weekIndex >= schedule.weeks.length - 1}
                aria-label="Next week"
                title="Next week (→)"
                className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 font-bold cursor-pointer"
              >
                →
              </button>
            </div>
          </div>

          <div>
          <MenuSection id="look" title="Look" hint="theme, view, text size, cover, font, title">
            {/* Themes */}
            <button
              type="button"
              onClick={onOpenThemes}
              className="w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-gradient-to-r from-blue-50 to-violet-50 px-2.5 py-2 text-left hover:border-blue-300 cursor-pointer"
            >
              <span>
                <span className="block text-[11.5px] font-bold text-slate-800">Themes…</span>
                <span className="block text-[10.5px] text-slate-500">In use: {themeName}</span>
              </span>
              <span aria-hidden className="text-[15px]">🎨</span>
            </button>
            {!isPhone && (
              <button
                type="button"
                onClick={onOpenToolbar}
                className="w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:bg-slate-50 cursor-pointer"
              >
                <span>
                  <span className="block text-[11.5px] font-bold text-slate-800">Customise toolbar…</span>
                  <span className="block text-[10.5px] text-slate-500">Choose and reorder the buttons above Notes</span>
                </span>
                <span aria-hidden className="text-[15px]">🧰</span>
              </button>
            )}
            {/* View Mode */}
            <div>
              <div className="text-[10.5px] font-semibold text-slate-500 mb-1">View mode</div>
              <div
                className={`grid ${isPhone ? 'grid-cols-3' : 'grid-cols-2'} bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-[11px]`}
              >
                {(
                  [
                    ['binder', '3D Binder'],
                    ['flat', 'Flat Grid'],
                    ...(isPhone ? [['phone', 'Phone']] : []),
                  ] as [ViewMode, string][]
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onViewChange(m)}
                    className={`py-1 rounded-md font-semibold cursor-pointer transition ${
                      viewMode === m
                        ? 'bg-blue-700 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {isPhone && (
                <label className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                  Phone layout
                  <select
                    value={phoneLayout}
                    onChange={(e) => onPhoneLayout(e.target.value as PhoneLayout)}
                    className="rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-800"
                  >
                    <option value="rotate">Follow rotation</option>
                    <option value="binder">Always binder</option>
                    <option value="phone">Always phone view</option>
                  </select>
                </label>
              )}
            </div>


            {smallWindow && (
              <p className="text-[10.5px] text-slate-600">This window is small, so it shows the Flat Grid. Make it wider to see the binder.</p>
            )}
            {viewMode !== 'phone' && (
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600">Text size</span>
                <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="radiogroup" aria-label="Text size" title="For this computer only">
                  {(['normal', 'large'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="radio"
                      aria-checked={textSize === t}
                      onClick={() => setTextSize(t)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                        textSize === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {t === 'normal' ? 'Normal' : 'Large'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Cover Swatches & Font */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600">Binder cover</span>
                <div className="flex items-center gap-1.5">
                  {COVERS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onCoverChange(c.id)}
                      className={`w-5 h-5 rounded-full cursor-pointer transition ${
                        coverTheme === c.id ? 'ring-2 ring-offset-1 ring-blue-600 scale-110' : ''
                      }`}
                      style={{ backgroundColor: c.bg }}
                      title={c.label}
                      aria-label={`Cover: ${c.label}`}
                      aria-pressed={coverTheme === c.id}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600">Binding</span>
                <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="radiogroup" aria-label="Binding">
                  {BINDINGS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      role="radio"
                      aria-checked={binding === b.id}
                      onClick={() => setBinding(b.id)}
                      title={b.title}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                        binding === b.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600">Note font</span>
                <button
                  type="button"
                  onClick={onToggleFont}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-800 cursor-pointer"
                >
                  {noteFont === 'handwritten' ? 'Aa: Handwritten' : 'Aa: Clean Sans'}
                </button>
              </div>
            </div>


              <label className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 cursor-pointer">
                Show title
                <input
                  type="checkbox"
                  role="switch"
                  checked={!titleLook?.hidden}
                  onChange={(e) => setTitleLook({ hidden: !e.target.checked })}
                  className="accent-green-600 w-4 h-4"
                />
              </label>


          </MenuSection>

          <MenuSection id="timetable" title="Timetable">
            <button
              type="button"
              title="Classes, seating, groups, random (names, dice, numbers, coin) and timer (T)"
              onClick={() => {
                onClose();
                onOpenClassroomTools();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Wrench className="w-3.5 h-3.5 text-blue-700" />
                Tools…
              </span>
              <span className="text-[10px] text-slate-500">T</span>
            </button>
            {([
              ['class', 'Class View…', 'Every lesson for one class, with unit progress (C)', 'text-slate-800'],
              ['toplan', 'To plan…', 'Lessons with no plan yet, for the next two weeks', 'text-slate-800'],
              ['schedule', 'Edit schedule…', 'Change which class is in which period from a date onward (S)', 'text-slate-800'],
            ] as const).map(([id, label, title, color]) => (
              <button
                key={id}
                type="button"
                title={title}
                onClick={() => {
                  onClose();
                  onOpenTool(id);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold cursor-pointer ${color}`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWizard();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-700" />
              Set up a new year
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSetup();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600" />
              Holidays &amp; overrides
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                openEventsList();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5 text-slate-600" />
              Events…
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCalendarImport();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-slate-600" />
              Import school calendar (.ics / .csv)
            </button>

            {([
              ['twoclasses', 'Same course, two classes…', 'Copy lessons to another class that takes the same course', 'text-slate-800'],
              ['lastyear', 'Bring last year’s lessons across…', 'Put a class’s lessons from another timetable into this one', 'text-slate-800'],
              ['clear', 'Clear lessons…', 'Clear lesson text for a week, month, term or dates', 'text-red-700'],
            ] as const).map(([id, label, title, color]) => (
              <button
                key={id}
                type="button"
                title={title}
                onClick={() => {
                  onClose();
                  onOpenTool(id);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold cursor-pointer ${color}`}
              >
                {label}
              </button>
            ))}

          </MenuSection>

          <MenuSection id="print" title="Print &amp; export">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenExport();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-700 text-white hover:bg-blue-800 font-semibold cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Print / Export
            </button>
          </MenuSection>

          <MenuSection
            id="sync"
            title="Sync &amp; backup"
            hint={fileLinked ? fileLabel[fileSyncStatus] : undefined}
            hintClass={fileSyncStatus === 'idle' ? 'text-emerald-600' : fileLinked ? 'text-amber-600' : undefined}
          >
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFileSync();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border font-semibold cursor-pointer transition ${fileTone}`}
              title="Sync to a file in your Google Drive / OneDrive / Dropbox / iCloud folder — no sign-in needed"
            >
              <span className="flex items-center gap-2 truncate">
                <FolderSync className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {fileLinked && fileSyncName ? fileSyncName : fileLabel[fileSyncStatus]}
                </span>
              </span>
              {fileLinked && <span className="text-[10px] opacity-80">{fileLabel[fileSyncStatus]}</span>}
            </button>

            {([
              ['versions', 'Saved versions…', 'Daily backups for the last 30 days', 'text-slate-800'],
            ] as const).map(([id, label, title, color]) => (
              <button
                key={id}
                type="button"
                title={title}
                onClick={() => {
                  onClose();
                  onOpenTool(id);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold cursor-pointer ${color}`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              title="Download every timetable, note and setting as one file"
              onClick={() => {
                void downloadBackup().then((name) => showToast(`Backup saved as ${name} in your Downloads.`));
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              Full backup (.json)
            </button>
            {!fileLinked && (
              <label className="flex items-center gap-2 px-3 py-1 text-slate-700 cursor-pointer" title="A small reminder when nothing has been backed up for two weeks">
                <input
                  type="checkbox"
                  checked={!readBackupReminder().off}
                  onChange={(e) => {
                    setBackupReminder(e.target.checked);
                    redraw();
                  }}
                  className="w-3.5 h-3.5 accent-blue-700"
                />
                Remind me to back up
              </label>
            )}
            <button
              type="button"
              title="Unlinks the sync file (without changing it) and opens the Demo Timetable on this week"
              onClick={() => {
                onClose();
                onOpenTool('demo');
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
              Return to Demo mode…
            </button>
            <button
              type="button"
              title="Removes every timetable from this device. The Demo Timetable always stays."
              onClick={() => {
                onClose();
                onOpenTool('delete');
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 font-semibold text-red-700 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete all timetables…
            </button>
          </MenuSection>

          <MenuSection id="app" title="App" hint={desktopApp.isApp || desktopApp.installState === 'available' ? 'reminders, Mac app' : 'reminders'}>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenReminders();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Bell className="w-3.5 h-3.5 text-slate-600" />
                Reminders
              </span>
              <span
                className={`text-[10px] ${
                  reminders.enabled && desktopApp.notifyAccess !== 'granted' ? 'text-amber-700' : 'text-slate-500'
                }`}
              >
                {!reminders.enabled
                  ? 'Off'
                  : desktopApp.notifyAccess !== 'granted'
                    ? 'Allow notifications'
                    : reminders.leadMin === 0
                      ? 'On · at start'
                      : `On · ${reminders.leadMin} min before`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                openPrivacySettings();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                Privacy mode
              </span>
              <span className="text-[10px] text-slate-500">
                {privacy.forced ? 'Hidden' : 'Shown'} · H{privacy.autoMin ? ` · auto ${privacy.autoMin} min` : ''}
              </span>
            </button>

            {desktopApp.isApp && (
              <button
                type="button"
                title="Check notifications, file access, the sync file and today's timetable"
                onClick={() => {
                  onClose();
                  onOpenTool('startup');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-800 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-slate-600" />
                Startup check…
              </button>
            )}

            {desktopApp.installState === 'available' && (
              <button
                type="button"
                onClick={() => void desktopApp.install()}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-slate-900 text-white hover:bg-slate-800 font-semibold cursor-pointer"
              >
                <Laptop className="w-3.5 h-3.5" />
                Install as Mac app
              </button>
            )}

          </MenuSection>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-[10.5px] text-slate-500 leading-relaxed">
            <strong>Quick Tips:</strong> Double-click any cell or note to edit inline. Click the bottom page corners (or press <kbd className="px-1 rounded bg-white border border-slate-300">←</kbd>/<kbd className="px-1 rounded bg-white border border-slate-300">→</kbd>) to turn pages.
          </div>

          <div>
            <a
              href="https://github.com/mvpoirier/mvplanner/releases"
              target="_blank"
              rel="noopener noreferrer"
              className="block text-center text-[10.5px] text-slate-500 hover:text-slate-600"
              title="What's new"
            >
              MVPlanner v{__APP_VERSION__}
              <OpensOffline />
            </a>
            <a
              href="https://mvpoirier.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="block mt-0.5 text-center text-[10.5px] text-slate-500 hover:text-slate-600"
            >
              by Mike Poirier
            </a>
          </div>
        </div>
      </aside>
    </>
  );
};
