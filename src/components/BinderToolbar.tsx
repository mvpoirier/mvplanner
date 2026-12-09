// The toolbar in the strip above Notes on the right page: Privacy mode (eye), Tools, Class View,
// Events, Reminders and Print / Export. Each button's tooltip gives its name and shortcut.

import React from 'react';
import { Bell, CalendarDays, Eye, EyeOff, ListChecks, Printer, Wrench, Settings } from 'lucide-react';
import { setPrivate, usePrivacy } from '../store/privacy';
import { openPrivacySettings } from './PrivacyMode';


export const BinderToolbar: React.FC<{
  onTools: () => void;
  onClassView: () => void;
  onPrint: () => void;
  onReminders: () => void;
  onEvents: () => void;
  /** Opens the ☰ menu (settings, sync, timetables). */
  onSettings?: () => void;
}> = ({ onTools, onClassView, onPrint, onReminders, onEvents, onSettings }) => {
  const { hidden } = usePrivacy();
  const items: { label: string; key: string; Icon: typeof Bell; onClick: () => void; hidden?: boolean }[] = [
    { label: 'Tools', key: 'T', Icon: Wrench, onClick: onTools },
    { label: 'Class View', key: 'C', Icon: ListChecks, onClick: onClassView },
    { label: 'Events', key: 'E', Icon: CalendarDays, onClick: onEvents },
    { label: 'Reminders', key: 'R', Icon: Bell, onClick: onReminders },
    { label: 'Print / Export', key: 'P', Icon: Printer, onClick: onPrint },
    { label: 'Settings & menu', key: '', Icon: Settings, onClick: onSettings ?? (() => {}), hidden: !onSettings },
  ];
  return (
    <nav className="binder-toolbar" aria-label="Binder toolbar">
      <button
        type="button"
        className={`binder-toolbar-btn${hidden ? ' privacy-btn-on' : ''}`}
        onClick={() => setPrivate(!hidden)}
        onContextMenu={(e) => {
          e.preventDefault();
          openPrivacySettings();
        }}
        aria-label={hidden ? 'Show plans' : 'Hide plans (privacy mode)'}
        aria-pressed={hidden}
        aria-keyshortcuts="H"
      >
        {hidden ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
        <span className="binder-tip" role="tooltip">
          <span>
            <strong>{hidden ? 'Show plans' : 'Hide plans'}</strong>
            <kbd>H</kbd>
          </span>
          <span className="block font-normal opacity-80">Right-click for settings</span>
        </span>
      </button>
      {items
        .filter((i) => !i.hidden)
        .map(({ label, key, Icon, onClick }) => (
          <button key={label} type="button" className="binder-toolbar-btn" onClick={onClick} aria-label={label} aria-keyshortcuts={key || undefined}>
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="binder-tip" role="tooltip">
              <span>
                <strong>{label}</strong>
                {key && <kbd>{key}</kbd>}
              </span>
            </span>
          </button>
        ))}
    </nav>
  );
};
