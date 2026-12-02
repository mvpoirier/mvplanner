// The toolbar in the strip above Notes on the right page: Tools, Class list, Reminders and
// Print / Export. Each button's tooltip gives its name and shortcut.

import React from 'react';
import { Bell, ListChecks, Printer, Wrench } from 'lucide-react';

const mod = () => (typeof navigator !== 'undefined' && navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+');

export const BinderToolbar: React.FC<{
  onTools: () => void;
  onClassView: () => void;
  onPrint: () => void;
  onReminders: () => void;
}> = ({ onTools, onClassView, onPrint, onReminders }) => {
  const items: { label: string; key: string; Icon: typeof Bell; onClick: () => void; hidden?: boolean }[] = [
    { label: 'Tools', key: 'G', Icon: Wrench, onClick: onTools },
    { label: 'Class list', key: 'C', Icon: ListChecks, onClick: onClassView },
    { label: 'Reminders', key: 'R', Icon: Bell, onClick: onReminders },
    { label: 'Print / Export', key: `${mod()}P`, Icon: Printer, onClick: onPrint },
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
