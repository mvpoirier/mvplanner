// "A new version is ready": a slim bar in the backup reminder's place, shown in a tab that was left
// open while a newer version came out. Nothing changes until Update is pressed or the page is reopened.

import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { switchToNewVersion, useOfflineCopy } from '../services/offlineCopy';

/** Beside the version number, once this browser has its copy of the website. */
export const OpensOffline: React.FC = () => (useOfflineCopy((s) => s.ready) ? <> · opens without internet</> : null);

export const UpdateBar: React.FC<{
  phone: boolean;
  /** Finish saving before the page reloads. False = something isn't saved, so don't reload. */
  onSave: () => Promise<boolean>;
  onLater: () => void;
}> = ({ phone, onSave, onLater }) => {
  const [busy, setBusy] = useState(false);
  const button = `h-7 px-2.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap ${phone ? '!text-[12px]' : ''}`;
  return (
    <section
      aria-label="New version"
      role="status"
      className={`border-b border-slate-300 bg-white text-slate-800 text-xs flex items-center gap-2 ${
        phone ? 'flex-none justify-between px-3 py-2' : 'backup-bar justify-center px-14'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <RefreshCw className="w-4 h-4 shrink-0 text-blue-800" aria-hidden />
        <strong className="text-slate-900">A new version is ready.</strong>
      </div>
      <div className="flex gap-1.5 shrink-0">
        <button
          type="button"
          disabled={busy}
          className={`${button} bg-blue-800 !text-white hover:bg-blue-900 disabled:opacity-60`}
          onClick={() => {
            setBusy(true);
            void onSave()
              .catch(() => false)
              .then((saved) => (saved ? switchToNewVersion() : setBusy(false)));
          }}
        >
          {busy ? 'Updating…' : 'Update'}
        </button>
        <button type="button" className={`${button} border border-slate-300 bg-white hover:bg-slate-50`} onClick={onLater}>
          Later
        </button>
      </div>
    </section>
  );
};
