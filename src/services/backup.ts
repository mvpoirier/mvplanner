// ☰ → Back up (.json) and the sync drawer's "Download a copy": saves the whole workspace
// (every timetable, note and setting) as one .json file. Locked workspaces stay encrypted.

import { usePlannerStore } from '../store/usePlannerStore';
import { encryptJSON } from '../store/cryptoLock';
import { localDay } from './savedVersions';

export const backupFileName = (day = localDay()) => `MVPlanner-backup-${day}.json`;

/** Downloads the workspace as a .json file and returns the file name. */
export async function downloadBackup(fileName = backupFileName()): Promise<string> {
  const { workspace, lockPassphrase } = usePlannerStore.getState();
  const payload = lockPassphrase ? await encryptJSON(workspace, lockPassphrase) : workspace;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return fileName;
}
