// ☰ → Back up (.json) and the sync drawer's "Download a copy": saves the whole workspace
// (every timetable, note and setting) as one .json file. Locked workspaces stay encrypted.

import { get as idbGet } from 'idb-keyval';
import { IDB_KEY, normaliseWorkspace, RECOVERY_IDB_KEY, usePlannerStore } from '../store/usePlannerStore';
import { encryptJSON, type EncryptedEnvelope } from '../store/cryptoLock';
import { asRestored, localDay } from './savedVersions';
import { noteBackup } from './backupReminder';
import type { PlannerWorkspace } from '../types/planner';

export const backupFileName = (day = localDay()) => `MVPlanner-backup-${day}.json`;

/** What a backup file holds: the workspace, encrypted when the passphrase lock is on. */
export async function backupPayload(
  workspace: PlannerWorkspace,
  passphrase: string | null,
): Promise<PlannerWorkspace | EncryptedEnvelope> {
  return passphrase ? encryptJSON(workspace, passphrase) : workspace;
}

export function downloadJson(data: unknown, fileName: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Downloads the workspace as a .json file and returns the file name. */
export async function downloadBackup(fileName = backupFileName()): Promise<string> {
  const { workspace, lockPassphrase } = usePlannerStore.getState();
  downloadJson(await backupPayload(workspace, lockPassphrase), fileName);
  noteBackup(localDay());
  return fileName;
}

/** Downloads the saved data MVPlanner couldn't read at start (kept aside, never saved over). */
export async function downloadRecoveredData(): Promise<boolean> {
  // With storage full it could not be put aside: it is still in memory (and where it was)
  const { recovery } = usePlannerStore.getState();
  const kept = recovery?.data !== undefined ? recovery : ((await idbGet(RECOVERY_IDB_KEY)) as { at: string; data: unknown } | undefined);
  if (!kept) return false;
  downloadJson(kept.data, `MVPlanner-unreadable-${kept.at.slice(0, 10)}.json`);
  return true;
}

/** The plans exactly as stored in this browser (still locked when the lock is on). False = nothing stored. */
export async function downloadStoredCopy(): Promise<boolean> {
  const stored: unknown = await idbGet(IDB_KEY);
  if (!stored) return false;
  downloadJson(stored, `MVPlanner-stored-${localDay()}.json`);
  return true;
}

/** Lock screen: the plans exactly as stored, still locked (the same kind of file as a locked full backup). */
export function downloadLockedCopy(): void {
  const { lockedEnvelope } = usePlannerStore.getState();
  if (lockedEnvelope) downloadJson(lockedEnvelope, `MVPlanner-locked-${localDay()}.json`);
}

/**
 * A .json backup ready to restore: checked (and repaired) like stored data, then stamped as the
 * newest edit so an older sync file copy can't undo the restore. Null when it isn't an MVPlanner backup.
 */
export function backupToRestore(data: unknown, now = new Date()): PlannerWorkspace | null {
  const ws = normaliseWorkspace(data);
  return ws ? asRestored(ws, now) : null;
}
