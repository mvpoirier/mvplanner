// A gentle reminder to back up, for plans that live only in this browser (no sync file).
// Remembered per device, not in the workspace: each browser holds its own copy.

import { DEMO_BINDER_ID } from '../presets/demoBinder';
import type { PlannerWorkspace } from '../types/planner';
import { addDays } from '../engine/dateUtils';

const KEY = 'mvplanner-backup-reminder';
/** A backup this recent (in days) is recent enough. */
const RECENT_DAYS = 14;
const LATER_DAYS = 7;
/** Below this many lessons and notes there isn't much to lose yet. */
const WORTH_KEEPING = 10;

export interface BackupReminderState {
  off?: boolean;
  /** Day of the last backup downloaded on this device. */
  lastBackup?: string;
  /** "Later" was pressed: quiet until this day. */
  quietUntil?: string;
}

export function readBackupReminder(): BackupReminderState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

function save(patch: BackupReminderState) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readBackupReminder(), ...patch }));
  } catch {
    /* storage is off: the reminder just comes back next time */
  }
}

export const noteBackup = (today: string) => save({ lastBackup: today });
export const remindLater = (today: string) => save({ quietUntil: addDays(today, LATER_DAYS) });
export const setBackupReminder = (on: boolean) => save({ off: !on, ...(on ? { quietUntil: undefined } : {}) });

/** Whether to show the reminder: enough written in your own timetables, no sync file and no recent backup. */
export function backupReminderDue(ws: PlannerWorkspace, hasSyncFile: boolean, state: BackupReminderState, today: string): boolean {
  if (hasSyncFile || state.off) return false;
  if (state.quietUntil && today < state.quietUntil) return false;
  if (state.lastBackup && today < addDays(state.lastBackup, RECENT_DAYS)) return false;
  const written = Object.values(ws.binders)
    .filter((b) => b.id !== DEMO_BINDER_ID)
    .reduce((n, b) => n + Object.values(b.cellPlans).filter((p) => p.text.trim()).length + (b.tasks?.length ?? 0), 0);
  return written >= WORTH_KEEPING;
}
