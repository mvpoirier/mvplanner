// "Your plans are only in this browser": a small card, shown when there is no sync file and no recent backup.

import React, { useState } from 'react';
import { HardDriveDownload } from 'lucide-react';
import { usePlannerStore } from '../store/usePlannerStore';
import { downloadBackup } from '../services/backup';
import { backupReminderDue, readBackupReminder, remindLater, setBackupReminder } from '../services/backupReminder';
import { todayISO } from '../engine/dateUtils';
import type { FileSyncStatus } from '../hooks/useLocalFileSync';

interface Props {
  phone: boolean;
  syncReady: boolean;
  syncStatus: FileSyncStatus;
  onOpenSync: () => void;
}

export const BackupReminder: React.FC<Props> = ({ phone, syncReady, syncStatus, onOpenSync }) => {
  const workspace = usePlannerStore((s) => s.workspace);
  const ready = usePlannerStore((s) => s.hydrated && !s.locked);
  const showToast = usePlannerStore((s) => s.showToast);
  const [closed, setClosed] = useState(false);

  const hasSyncFile = syncStatus !== 'unlinked' && syncStatus !== 'unsupported';
  if (closed || !ready || !syncReady || !backupReminderDue(workspace, hasSyncFile, readBackupReminder(), todayISO())) return null;

  const button = 'h-8 px-2.5 rounded-lg font-semibold cursor-pointer';
  return (
    <section
      aria-label="Backup reminder"
      className={`fixed z-[45] rounded-xl border border-slate-300 bg-white text-slate-800 text-xs px-3.5 py-3 shadow-xl flex flex-col gap-2 ${
        phone ? 'bottom-[76px] left-3 right-3' : 'bottom-5 left-5 w-[340px]'
      }`}
    >
      <div className="flex gap-2.5">
        <HardDriveDownload className="w-4.5 h-4.5 shrink-0 text-blue-800 mt-0.5" aria-hidden />
        <div className="leading-relaxed">
          <strong className="text-slate-900">Your plans are only in this browser.</strong> Clearing its data would delete them.
          {syncStatus === 'unlinked' ? ' Link a sync file, or download a backup now and then.' : ' Download a backup now and then.'}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className={`${button} bg-blue-800 text-white hover:bg-blue-900`}
          onClick={() => {
            void downloadBackup().then(
              (name) => {
                setClosed(true);
                showToast(`Backup saved as ${name} in your Downloads.`);
              },
              () => showToast('The backup could not be saved.'),
            );
          }}
        >
          Download Backup
        </button>
        {syncStatus === 'unlinked' && (
          <button type="button" className={`${button} border border-slate-300 bg-white hover:bg-slate-50`} onClick={onOpenSync}>
            Link Sync File
          </button>
        )}
        <button
          type="button"
          className={`${button} border border-slate-300 bg-white hover:bg-slate-50`}
          onClick={() => {
            remindLater(todayISO());
            setClosed(true);
          }}
        >
          Later
        </button>
        <button
          type="button"
          className={`${button} text-slate-600 hover:bg-slate-100`}
          onClick={() => {
            setBackupReminder(false);
            setClosed(true);
            showToast('Backup reminder off. Turn it back on in ⚙ Settings → Sync & backup.');
          }}
        >
          Don’t Remind Me
        </button>
      </div>
    </section>
  );
};
