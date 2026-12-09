// ☰ → Your data: Return to Demo mode, or Delete all timetables.
// Both unlink the sync file first and never change what's inside it, so other computers that
// use the file keep their timetables. The Demo Timetable always stays (it can't be deleted).

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { usePlannerStore } from '../store/usePlannerStore';
import { DEMO_BINDER_ID } from '../presets/demoBinder';
import { downloadBackup } from '../services/backup';
import { saveVersion } from '../services/savedVersions';
import type { FileSyncControls } from '../hooks/useLocalFileSync';
import { useModal } from '../hooks/useModal';
import { modKey } from '../platform/keys';

export type DataAction = 'demo' | 'delete';

export const YourDataModal: React.FC<{
  action: DataAction | null;
  onClose: () => void;
  sync: FileSyncControls;
}> = ({ action, onClose, sync }) => {
  const binders = usePlannerStore((s) => s.workspace.binders);
  const showToast = usePlannerStore((s) => s.showToast);
  const [backupFirst, setBackupFirst] = useState(true);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  const panelRef = useModal<HTMLDivElement>(!!action, onClose);
  if (!action) return null;
  const linked = sync.status !== 'unlinked' && sync.status !== 'unsupported';
  const fileName = sync.fileName ?? 'your sync file';
  const own = Object.values(binders).filter((b) => b.id !== DEMO_BINDER_ID);
  const undoKey = `${modKey()}Z`;

  const close = () => {
    setTyped('');
    setBackupFirst(true);
    onClose();
  };

  const run = async () => {
    setBusy(true);
    try {
      const st = usePlannerStore.getState();
      if (action === 'delete') {
        if (backupFirst) await downloadBackup();
        try {
          await saveVersion(st.workspace, 'before-delete', st.lockPassphrase);
        } catch {
          /* Undo still works */
        }
      }
      // Unlink first, so nothing from here on is written to the file
      if (linked) await sync.unlink();
      if (action === 'demo') {
        usePlannerStore.getState().openFreshDemo();
        showToast(linked ? `Demo mode. ${fileName} is unlinked and unchanged.` : 'Demo mode: the Demo Timetable is open on this week.');
      } else {
        const n = usePlannerStore.getState().deleteAllBinders();
        showToast(`Deleted ${n} timetable${n === 1 ? '' : 's'}. Press ${undoKey} to undo.`);
      }
      close();
    } finally {
      setBusy(false);
    }
  };

  const canDelete = typed.trim().toUpperCase() === 'DELETE' && !busy && own.length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={close}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="data-title"
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 flex flex-col gap-3.5 text-[13px] text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="data-title" className={`text-base font-bold ${action === 'delete' ? 'text-red-700' : 'text-slate-900'}`}>
            {action === 'demo' ? 'Return to Demo mode?' : 'Delete all timetables?'}
          </h2>
          <button type="button" onClick={close} aria-label="Close" className="p-1 rounded hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {action === 'demo' ? (
          <ul className="list-disc pl-5 space-y-1 leading-relaxed">
            {linked && (
              <li>
                <strong>{fileName}</strong> is unlinked. Nothing inside it changes.
              </li>
            )}
            <li>
              The Demo Timetable opens on <strong>this week</strong> with its help notes, and MVPlanner opens on it from now on.
            </li>
            <li>Your timetables stay on the shelf.{linked ? ' Link the file again any time from the Sync file panel (the sync pill, or ⚙ Settings → Sync & backup).' : ''}</li>
          </ul>
        ) : (
          <>
            <p className="leading-relaxed">
              {own.length === 0 ? (
                'There are no timetables to delete apart from the Demo Timetable, which always stays.'
              ) : (
                <>
                  This removes <strong>{own.length} timetable{own.length === 1 ? '' : 's'}</strong> from this device:{' '}
                  {own.map((b) => b.title).join(', ')}. The Demo Timetable stays and opens on this week.
                </>
              )}
            </p>
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={backupFirst} onChange={(e) => setBackupFirst(e.target.checked)} className="mt-0.5" />
              <span>
                Download a backup (.json) first <span className="text-slate-500">(recommended)</span>
              </span>
            </label>
            <div className="text-[12px] leading-relaxed text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              {linked ? (
                <>
                  <strong>{fileName}</strong> is unlinked but left exactly as it is, so other computers that use it keep their
                  timetables.{' '}
                </>
              ) : null}
              A copy is kept in Saved versions, and {undoKey} undoes it.
            </div>
            <label htmlFor="confirm-delete" className="font-semibold text-[12.5px]">
              Type DELETE to confirm
            </label>
            <input
              id="confirm-delete"
              type="text"
              value={typed}
              autoComplete="off"
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && canDelete && void run()}
              placeholder="DELETE"
              className="h-9 border border-slate-300 rounded-lg px-2.5 text-sm"
            />
          </>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={close} className="h-9 px-4 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer">
            Cancel
          </button>
          {action === 'demo' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run()}
              className="h-9 px-4 rounded-lg bg-[#1d3f7a] hover:bg-[#15376f] text-white font-bold cursor-pointer disabled:opacity-40"
            >
              Open the demo
            </button>
          ) : (
            <button
              type="button"
              disabled={!canDelete || own.length === 0}
              onClick={() => void run()}
              className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer disabled:opacity-40 disabled:cursor-default"
            >
              Delete all
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
