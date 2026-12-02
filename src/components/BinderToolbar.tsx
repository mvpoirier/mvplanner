// The toolbar in the strip above Notes on the right page: Class view, Edit schedule,
// Print / Export and Reminders. Each button's tooltip gives its name and shortcut.

import React from 'react';
import { Bell, CalendarCog, ListChecks, Printer } from 'lucide-react';

const mod = () => (typeof navigator !== 'undefined' && navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+');

export const BinderToolbar: React.FC<{
  onClassView: () => void;
  onEditSchedule: () => void;
  onPrint: () => void;
  onReminders: () => void;
  readOnly?: boolean;
}> = ({ onClassView, onEditSchedule, onPrint, onReminders, readOnly }) => {
  const items: { label: string; key: string; Icon: typeof Bell; onClick: () => void; hidden?: boolean }[] = [
    { label: 'Class view', key: 'C', Icon: ListChecks, onClick: onClassView },
    { label: 'Edit schedule', key: 'S', Icon: CalendarCog, onClick: onEditSchedule, hidden: readOnly },
    { label: 'Print / Export', key: `${mod()}P`, Icon: Printer, onClick: onPrint },
    { label: 'Reminders', key: 'R', Icon: Bell, onClick: onReminders },
  ];
  return (
    <nav className="binder-toolbar" aria-label="Binder toolbar">
      {items
        .filter((i) => !i.hidden)
        .map(({ label, key, Icon, onClick }) => (
          <button key={label} type="button" className="binder-toolbar-btn" onClick={onClick} aria-label={label} aria-keyshortcuts={key}>
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="binder-tip" role="tooltip">
              <span>
                <strong>{label}</strong>
                <kbd>{key}</kbd>
              </span>
            </span>
          </button>
        ))}
    </nav>
  );
};
