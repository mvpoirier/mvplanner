// The toolbar in the strip above Notes on the right page: Tools, Class View, Events, Reminders and
// Print / Export. Each button's tooltip gives its name and shortcut.

import React from 'react';
import { Bell, CalendarDays, ListChecks, Printer, Wrench, Settings } from 'lucide-react';


export const BinderToolbar: React.FC<{
  onTools: () => void;
  onClassView: () => void;
  onPrint: () => void;
  onReminders: () => void;
  onEvents: () => void;
  /** Opens the ☰ menu (settings, sync, timetables). */
  onSettings?: () => void;
}> = ({ onTools, onClassView, onPrint, onReminders, onEvents, onSettings }) => {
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
