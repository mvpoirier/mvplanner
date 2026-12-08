// Mac app: "Getting MVPlanner ready". Runs when the app opens (and from ☰ → App → Startup check)
// and confirms notifications, file access, the menu bar, the sync file, saving on this Mac, today's
// timetable, reminders and the demo binder. Anything that needs a click gets its own button, and
// "Allow all" asks for every missing permission at once. When everything passes it closes itself.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Loader2, RotateCw } from 'lucide-react';
import type { AcademicYearBinder } from '../types/planner';
import type { ResolvedSchedule } from '../engine/cycleEngine';
import { formatWeekHeading } from '../engine/cycleEngine';
import { todayISO } from '../engine/dateUtils';
import {
  buildStartupChecks,
  summariseChecks,
  PERMISSION_FIXES,
  type CheckFix,
  type CheckState,
  type PermState,
  type StartupCheck,
} from '../engine/startupChecks';
import { getDesktopApp, type DesktopPermission } from '../platform/desktop';
import type { DesktopAppControls } from '../hooks/useDesktopApp';
import type { FileSyncControls } from '../hooks/useLocalFileSync';
import { describeSaver } from '../services/localFileSync';
import { listVersions } from '../services/savedVersions';
import { updateReminderPrefs, useReminderPrefs } from '../store/reminderPrefs';
import { usePlannerStore } from '../store/usePlannerStore';
import { createDemoBinder, DEMO_BINDER_ID } from '../presets/demoBinder';
import { useModal } from '../hooks/useModal';
import { drawAppIcon } from '../platform/appIcon';

const PREF_KEY = 'mvplanner-startup-check';
const AUTO_CLOSE_S = 3;

/** "Check at every launch" (on unless turned off). */
export function startupCheckEnabled(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}
function setStartupCheckEnabled(on: boolean) {
  try {
    localStorage.setItem(PREF_KEY, on ? 'on' : 'off');
  } catch {
    /* storage unavailable */
  }
}

const PERM_OF: Partial<Record<CheckFix, DesktopPermission>> = {
  'allow-notifications': 'notifications',
  'allow-files': 'full-access',
  'allow-menu-bar': 'menu-bar',
};

interface Perms {
  notifications: PermState;
  fileAccess: PermState;
  menuBar: PermState;
}
const CHECKING: Perms = { notifications: 'checking', fileAccess: 'checking', menuBar: 'checking' };

const ICON: Record<CheckState, { box: string; node: React.ReactNode }> = {
  ok: { box: 'bg-emerald-100 text-emerald-700', node: <Check className="w-3.5 h-3.5" strokeWidth={3} /> },
  warn: { box: 'bg-amber-100 text-amber-700', node: <RotateCw className="w-3.5 h-3.5" strokeWidth={2.5} /> },
  bad: { box: 'bg-red-100 text-red-700', node: <AlertTriangle className="w-3.5 h-3.5" strokeWidth={2.5} /> },
  checking: { box: 'bg-blue-50 text-blue-700', node: <Loader2 className="w-3.5 h-3.5 animate-spin" /> },
};

interface Props {
  open: boolean;
  /** Opened by itself at launch: closes by itself when everything passes. From the menu it stays open. */
  autoClose?: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  desktopApp: DesktopAppControls;
  sync: FileSyncControls;
  onOpenSync: () => void;
  onOpenReminders: () => void;
  onOpenShelf: () => void;
}

export const StartupCheckModal: React.FC<Props> = ({
  open,
  autoClose = false,
  onClose,
  binder,
  schedule,
  desktopApp,
  sync,
  onOpenSync,
  onOpenReminders,
  onOpenShelf,
}) => {
  const prefs = useReminderPrefs();
  const saveError = usePlannerStore((s) => s.saveError);
  const hasDemo = usePlannerStore((s) => !!s.workspace.binders[DEMO_BINDER_ID]);
  const [perms, setPerms] = useState<Perms>(CHECKING);
  const [lastBackupAt, setLastBackupAt] = useState<string | null | undefined>(undefined);
  const [revealed, setRevealed] = useState(0);
  const [everyLaunch, setEveryLaunch] = useState(startupCheckEnabled);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const touched = useRef(false);
  const appIcon = useMemo(() => drawAppIcon(96), []);

  const loadPerms = useCallback(async () => {
    const d = await getDesktopApp();
    const p = d?.permissions;
    if (!p) {
      setPerms({ notifications: 'unavailable', fileAccess: 'unavailable', menuBar: 'unavailable' });
      return;
    }
    const get = (n: DesktopPermission) => p.state(n).catch(() => 'unavailable' as const);
    const [notifications, fileAccess, menuBar] = await Promise.all([get('notifications'), get('full-access'), get('menu-bar')]);
    setPerms({ notifications, fileAccess, menuBar });
  }, []);

  const loadBackup = useCallback(async () => {
    const list = await listVersions();
    const newest = list.reduce<string | null>((a, v) => (!a || v.at > a ? v.at : a), null);
    setLastBackupAt(newest);
  }, []);

  // Each time the window opens: start over, read everything, and read again when the app is
  // focused (e.g. after changing a permission in the app's Permissions window).
  useEffect(() => {
    if (!open) return;
    touched.current = false;
    setPerms(CHECKING);
    setLastBackupAt(undefined);
    setRevealed(0);
    setCountdown(null);
    setNote(null);
    void loadPerms();
    void loadBackup();
    const again = window.setTimeout(() => void loadBackup(), 2000); // today's copy is made at launch
    const onFocus = () => void loadPerms();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearTimeout(again);
      window.removeEventListener('focus', onFocus);
    };
  }, [open, loadPerms, loadBackup]);

  const rows = useMemo<StartupCheck[]>(() => {
    const iso = todayISO();
    const day = schedule.daysByIso[iso];
    const week = schedule.weeks.find((w) => w.days.some((d) => d.iso === iso));
    return buildStartupChecks({
      ...perms,
      sync: {
        status: sync.startupDone ? sync.status : 'checking',
        path: sync.filePath ?? sync.fileName,
        error: sync.error,
        lastSavedBy: sync.lastSavedBy ? { who: describeSaver(sync.lastSavedBy), at: sync.lastSavedBy.at } : null,
      },
      storage: { ok: !saveError, error: saveError, lastBackupAt },
      binder: {
        title: binder.title,
        startDate: binder.startDate,
        endDate: binder.endDate,
        archived: binder.archived,
        isDemo: binder.id === DEMO_BINDER_ID,
      },
      today: {
        iso,
        isSchoolDay: !!day?.isInstructional,
        dayLabel: day?.cycleLetter ? `Day ${day.cycleLetter}${day.occurrenceTag ? ` (${day.occurrenceTag})` : ''}` : null,
        weekLabel: week ? formatWeekHeading(week) : null,
      },
      reminders: {
        enabled: prefs.enabled,
        leadMin: prefs.leadMin,
        menuBar: prefs.menuBar,
        pausedToday: prefs.pausedOn === iso,
      },
      hasDemo,
      now: new Date(),
    });
  }, [perms, sync, saveError, lastBackupAt, binder, schedule, prefs, hasDemo]);

  // Rows tick in one after another, so it reads as a check rather than a wall of text.
  useEffect(() => {
    if (!open || revealed >= rows.length) return;
    const t = window.setTimeout(() => setRevealed((n) => n + 1), 140);
    return () => window.clearTimeout(t);
  }, [open, revealed, rows.length]);

  const shown = rows.map((r, i) => (i < revealed ? r : { ...r, state: 'checking' as const, detail: 'Waiting', fix: undefined }));
  const sum = summariseChecks(shown);

  // Everything passed: close by itself after a few seconds (unless a button was used meanwhile).
  useEffect(() => {
    if (!open || !autoClose || !sum.allOk || touched.current) {
      setCountdown(null);
      return;
    }
    setCountdown(AUTO_CLOSE_S);
    const t = window.setInterval(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [open, autoClose, sum.allOk]);
  useEffect(() => {
    if (countdown !== null && countdown <= 0) onClose();
  }, [countdown, onClose]);

  const panelRef = useModal<HTMLDivElement>(open, onClose);
  if (!open) return null;

  const afterPermissions = async () => {
    await loadPerms();
    await desktopApp.refreshAccess();
  };

  const runFix = async (fix: CheckFix) => {
    touched.current = true;
    setNote(null);
    const d = await getDesktopApp();
    switch (fix) {
      case 'allow-notifications':
      case 'allow-files':
      case 'allow-menu-bar': {
        const res = await d?.permissions?.request([PERM_OF[fix]!]).catch(() => null);
        if (res && res[PERM_OF[fix]!] === 'denied') setNote('That one is turned off. Use “Open Permissions” to turn it back on.');
        await afterPermissions();
        if (fix === 'allow-files' && sync.status === 'needs-permission') await sync.reconnect();
        return;
      }
      case 'open-permissions':
        await d?.permissions?.manage().catch(() => undefined);
        return;
      case 'reconnect-sync':
        await sync.reconnect();
        await loadPerms();
        return;
      case 'open-sync':
        onClose();
        onOpenSync();
        return;
      case 'open-reminders':
        onClose();
        onOpenReminders();
        return;
      case 'resume-reminders':
        updateReminderPrefs({ pausedOn: null });
        return;
      case 'open-shelf':
        onClose();
        onOpenShelf();
        return;
      case 'restore-demo':
        usePlannerStore.getState().addBinder(createDemoBinder(), false);
        return;
    }
  };

  const fixOne = async (fix: CheckFix) => {
    setBusy(true);
    try {
      await runFix(fix);
    } finally {
      setBusy(false);
    }
  };

  /** One click: ask for every missing permission together, then reconnect the sync file. */
  const allowAll = async () => {
    touched.current = true;
    setBusy(true);
    setNote(null);
    try {
      const names = sum.allowable
        .map((r) => (r.fix ? PERM_OF[r.fix] : undefined))
        .filter((n): n is DesktopPermission => !!n);
      const d = await getDesktopApp();
      if (names.length) {
        const res = await d?.permissions?.request(names).catch(() => null);
        if (res && names.some((n) => res[n] === 'denied')) {
          setNote('Something is turned off. Use “Open Permissions” to turn it back on.');
        }
        await afterPermissions();
      }
      if (sync.status === 'needs-permission') await sync.reconnect();
    } finally {
      setBusy(false);
    }
  };

  const progress = Math.round((Math.min(revealed, rows.length) / rows.length) * 100);
  const title = !sum.done ? 'Getting MVPlanner ready' : sum.allOk ? 'All set' : 'Getting MVPlanner ready';
  const subtitle = !sum.done
    ? 'Checking your Mac settings before you start'
    : sum.allOk
      ? countdown !== null
        ? `Everything is working. Closing in ${Math.max(countdown, 0)} s…`
        : 'Everything is working.'
      : 'A few settings need a look before you start';
  const needClick = sum.problems.length;

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="startup-title"
        className="w-full max-w-[640px] max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-800"
        onMouseDown={() => {
          if (sum.allOk) {
            touched.current = true; // looking closely: don't close underneath them
            setCountdown(null);
          }
        }}
      >
        <div className="flex items-center gap-3.5 px-6 pt-5 pb-3.5 border-b border-slate-200">
          <img src={appIcon} alt="" width={48} height={48} className="w-12 h-12 shrink-0" />
          <div className="min-w-0">
            <h2 id="startup-title" className="text-[19px] font-bold text-slate-900 leading-tight">
              {title}
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5" aria-live="polite">
              {subtitle}
            </p>
          </div>
          <div className="ml-auto text-right text-[12px] text-slate-500 shrink-0">
            <b className="block text-slate-900">v{__APP_VERSION__}</b>
            Mac app
          </div>
        </div>
        <div className="h-[5px] bg-slate-200">
          <div className="h-full bg-blue-700 transition-[width] duration-150" style={{ width: `${progress}%` }} />
        </div>

        <div className="overflow-y-auto">
          {sum.done && (
            <div
              className={`mx-6 mt-3 px-3.5 py-2.5 rounded-xl text-[13px] border ${
                sum.allOk ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {sum.allOk ? (
                <>
                  <b>
                    {sum.total} of {sum.total} checks passed.
                  </b>{' '}
                  Your binder is ready.
                </>
              ) : (
                <>
                  <b>
                    {needClick === 1 ? '1 thing needs' : `${needClick} things need`} a look.
                  </b>{' '}
                  The Mac app asks for permissions again after each app update. Nothing in your binder is lost.
                </>
              )}
            </div>
          )}
          {note && <div className="mx-6 mt-2 text-[12.5px] text-red-700">{note}</div>}

          <ul className="px-4 py-2">
            {shown.map((r) => {
              const icon = ICON[r.state];
              const tone =
                r.state === 'bad' ? 'text-red-700' : r.state === 'warn' ? 'text-amber-800' : 'text-slate-500';
              const primary = r.state === 'bad' || r.state === 'warn';
              return (
                <li key={r.id} className="flex items-center gap-3 px-2 py-2.5 border-b border-slate-100 last:border-0">
                  <span className={`w-[26px] h-[26px] rounded-full grid place-items-center shrink-0 ${icon.box}`}>{icon.node}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[14.5px] font-bold text-slate-900">{r.title}</div>
                    <div className={`text-[12.5px] ${tone}`}>{r.detail}</div>
                  </div>
                  {r.fix &&
                    (primary ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void fixOne(r.fix!)}
                        className="shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                      >
                        {r.fixLabel}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void fixOne(r.fix!)}
                        className="shrink-0 text-[12.5px] font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        {r.fixLabel}
                      </button>
                    ))}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex items-center gap-3 px-6 py-3.5 border-t border-slate-200 bg-slate-50">
          <label className="flex items-center gap-1.5 text-[12.5px] text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={everyLaunch}
              onChange={(e) => {
                setEveryLaunch(e.target.checked);
                setStartupCheckEnabled(e.target.checked);
              }}
            />
            Check at every launch
          </label>
          <div className="flex-1" />
          {!sum.done ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-[13px] font-semibold border border-slate-300 bg-white text-blue-700 hover:bg-slate-50 cursor-pointer"
            >
              Skip
            </button>
          ) : sum.allOk ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-[13px] font-semibold bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
            >
              Start planning
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 text-[13px] font-semibold border border-slate-300 bg-white text-blue-700 hover:bg-slate-50 cursor-pointer"
              >
                Continue anyway
              </button>
              {sum.allowable.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void allowAll()}
                  className="rounded-lg px-3 py-1.5 text-[13px] font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  Allow all ({sum.allowCount})
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
