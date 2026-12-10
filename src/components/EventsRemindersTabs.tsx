// Events and Reminders share one window (v1.29.0): the same title and this tab strip sit at the
// top of both EventsList and RemindersDrawer, so switching tabs feels like one window.

import React from 'react';
import { X } from 'lucide-react';
import { useReminderPrefs } from '../store/reminderPrefs';

export type EvRemTab = 'events' | 'reminders';

/** Size and place shared by both halves, so the window doesn't jump when the tab changes. */
export const EVREM_BACKDROP = 'fixed inset-0 z-[64] bg-black/40 flex items-center justify-center sm:p-4';
export const EVREM_PANEL =
  'w-full sm:max-w-[560px] h-full sm:h-[min(88vh,640px)] bg-white sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[13px] text-slate-900';

export const EVREM_TITLE_ID = 'events-reminders-title';

export const EventsRemindersHeader: React.FC<{
  tab: EvRemTab;
  onTab?: (t: EvRemTab) => void;
  onClose: () => void;
  eventCount?: number;
}> = ({ tab, onTab, onClose, eventCount }) => {
  const prefs = useReminderPrefs();
  const summary = !prefs.enabled ? 'off' : prefs.leadMin === 0 ? 'on, at the start' : `on, ${prefs.leadMin} min before`;
  const tabs: { id: EvRemTab; label: React.ReactNode }[] = [
    {
      id: 'events',
      label: (
        <>
          📅 Events{typeof eventCount === 'number' && <span className="font-medium text-slate-500"> {eventCount}</span>}
        </>
      ),
    },
    {
      id: 'reminders',
      label: (
        <>
          🔔 Reminders <span className="font-medium text-slate-500">· {summary}</span>
        </>
      ),
    },
  ];
  return (
    <>
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <div>
          <h2 id={EVREM_TITLE_ID} className="text-[15px] font-extrabold">
            Events &amp; reminders
          </h2>
          <p className="text-[12px] text-slate-500">Events you add, and the reminders MVPlanner sends before lessons.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div role="tablist" aria-label="Events and reminders" className="flex gap-5 px-5 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => tab !== t.id && onTab?.(t.id)}
            className={`-mb-px py-2 text-[13px] font-bold border-b-2 cursor-pointer ${
              tab === t.id ? 'border-blue-800 text-blue-900' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </>
  );
};
