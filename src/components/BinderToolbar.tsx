// The toolbar in the strip above Notes on the right page. You choose its buttons and their order
// in "Customise toolbar" (right-click the toolbar, or ⚙ Settings → Look); up to eight fit the row,
// and Settings is always the last one. Each button's tooltip gives its name and shortcut.

import React from 'react';
import {
  Bell,
  ClipboardList,
  CalendarDays,
  CalendarOff,
  Copy,
  Dices,
  ArrowRightToLine,
  Contact,
  Download,
  Redo2,
  Shuffle,
  Undo2,
  Users,
  ListChecks,
  Eye,
  EyeOff,
  GraduationCap,
  History,
  Link2,
  Palette,
  Printer,
  Settings,
  Sparkles,
  Table2,
  Timer,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { modKey, redoKeys } from '../platform/keys';
import { setPrivate, usePrivacy } from '../store/privacy';
import { usePlannerStore } from '../store/usePlannerStore';
import { useToolbar, type ToolbarId } from '../store/toolbarPrefs';
import { openPrivacySettings } from './PrivacyMode';

export interface ToolbarButtonInfo {
  label: string;
  /** Keyboard shortcut, if it has one (it works whether or not the button is shown). */
  key: string;
  Icon: LucideIcon;
  /** One line for the Customise window. */
  about: string;
}

export const TOOLBAR_BUTTONS: Record<ToolbarId, ToolbarButtonInfo> = {
  privacy: { label: 'Privacy mode', key: 'H', Icon: Eye, about: 'Hide or show your plans on a projector' },
  tools: { label: 'Tools', key: 'T', Icon: Wrench, about: 'Classes, seating, groups, random, timer' },
  class: { label: 'Class View', key: 'C', Icon: GraduationCap, about: 'Every lesson for one class' },
  toplan: { label: 'To plan', key: '', Icon: ClipboardList, about: 'Lessons with no plan yet' },
  events: { label: 'Events', key: 'E', Icon: CalendarDays, about: 'One-off and repeating events' },
  reminders: { label: 'Reminders', key: 'R', Icon: Bell, about: 'A notification before each lesson' },
  print: { label: 'Print / Export', key: 'P', Icon: Printer, about: 'Binder pages, ID card, Excel, calendar' },
  schedule: { label: 'Edit schedule', key: 'S', Icon: Table2, about: 'Classes, periods and the cycle' },
  themes: { label: 'Themes', key: '', Icon: Palette, about: 'Change how the timetable looks' },
  timer: { label: 'Timer', key: '', Icon: Timer, about: 'Opens Tools on the Timer' },
  random: { label: 'Random pick', key: '', Icon: Dices, about: 'Opens Tools on Random' },
  seating: { label: 'Seating plans', key: '', Icon: Users, about: 'Opens Tools on Seating' },
  groups: { label: 'Groups', key: '', Icon: Shuffle, about: 'Opens Tools on Groups' },
  classes: { label: 'Class lists', key: '', Icon: ListChecks, about: 'Opens Tools on Classes' },
  today: { label: 'Go to today', key: 'D', Icon: ArrowRightToLine, about: 'Jump to this week' },
  idcard: { label: 'ID cards', key: '', Icon: Contact, about: 'Opens Print / Export on the ID card' },
  undo: { label: 'Undo', key: `${modKey()}Z`, Icon: Undo2, about: 'Take back the last change' },
  redo: { label: 'Redo', key: redoKeys(), Icon: Redo2, about: 'Put back what you undid' },
  sync: { label: 'Sync file', key: '', Icon: Link2, about: 'Link or check your sync file' },
  holidays: { label: 'Holidays & overrides', key: '', Icon: CalendarOff, about: 'No-school days and changed days' },
  versions: { label: 'Saved versions', key: '', Icon: History, about: 'Go back to an earlier copy' },
  copyweek: { label: 'Copy this week', key: '', Icon: Copy, about: 'Copy the week on screen, to paste elsewhere' },
  backup: { label: 'Full backup', key: '', Icon: Download, about: 'Download everything in one file' },
  newyear: { label: 'Set up a new year', key: '', Icon: Sparkles, about: 'Start next year’s timetable' },
};

const Tip: React.FC<{ label: string; k?: string; extra?: string }> = ({ label, k, extra }) => (
  <span className="binder-tip" role="tooltip">
    <span>
      <strong>{label}</strong>
      {k && <kbd>{k}</kbd>}
    </span>
    {extra && <span className="block font-normal opacity-80">{extra}</span>}
  </span>
);

export const BinderToolbar: React.FC<{
  /** A button other than Privacy or Settings was pressed. */
  onAction: (id: Exclude<ToolbarId, 'privacy'>) => void;
  /** Opens the ☰ menu (settings, sync, timetables). */
  onSettings: () => void;
  onCustomize: () => void;
}> = ({ onAction, onSettings, onCustomize }) => {
  const { forced: hidden } = usePrivacy();
  const shown = useToolbar();
  const canUndo = usePlannerStore((s) => s.past.length > 0);
  const canRedo = usePlannerStore((s) => s.future.length > 0);
  return (
    <nav
      className="binder-toolbar"
      aria-label="Binder toolbar"
      onContextMenu={(e) => {
        e.preventDefault();
        onCustomize();
      }}
    >
      {shown.map((id) => {
        if (id === 'privacy')
          return (
            <button
              key={id}
              type="button"
              className={`binder-toolbar-btn${hidden ? ' privacy-btn-on' : ''}`}
              onClick={() => setPrivate(!hidden)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                openPrivacySettings();
              }}
              aria-label={hidden ? 'Show plans' : 'Hide plans (privacy mode)'}
              aria-pressed={hidden}
              aria-keyshortcuts="H"
            >
              {hidden ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
              <Tip label={hidden ? 'Show plans' : 'Hide plans'} k="H" extra="Right-click for settings" />
            </button>
          );
        const { label, key, Icon } = TOOLBAR_BUTTONS[id];
        return (
          <button
            key={id}
            type="button"
            className="binder-toolbar-btn"
            onClick={() => onAction(id)}
            disabled={(id === 'undo' && !canUndo) || (id === 'redo' && !canRedo)}
            aria-label={label} aria-keyshortcuts={key || undefined}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <Tip label={label} k={key} />
          </button>
        );
      })}
      <button type="button" className="binder-toolbar-btn" onClick={onSettings} aria-label="Settings & menu">
        <Settings className="w-3.5 h-3.5" aria-hidden="true" />
        <Tip label="Settings & menu" extra="Right-click the toolbar to change its buttons" />
      </button>
    </nav>
  );
};
