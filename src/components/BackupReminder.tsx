// "Your plans are only in this browser": a slim bar above the timetable (it never covers a lesson), shown when there is no sync file and no recent backup.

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

  const button = `h-7 rounded-lg font-semibold cursor-pointer whitespace-nowrap ${phone ? 'px-1.5 !text-[11px]' : 'px-2.5'}`;
  return (
    <section
      aria-label="Backup reminder"
      className={`border-b border-slate-300 bg-white text-slate-800 text-xs flex gap-2 ${
        phone ? 'flex-none flex-col px-3 py-2' : 'backup-bar items-center justify-center px-14'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0" title="Clearing the browser’s data would delete them.">
        <HardDriveDownload className="w-4 h-4 shrink-0 text-blue-800" aria-hidden />
        <strong className={`text-slate-900 ${phone ? '' : 'truncate'}`}>Your plans are only in this browser.</strong>
      </div>
      <div className={`flex gap-1.5 ${phone ? 'flex-wrap justify-between' : 'shrink-0'}`}>
        <button
          type="button"
          className={`${button} bg-blue-800 !text-white hover:bg-blue-900`}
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
