// ☰ → Saved versions: one copy a day for the last 30 days (plus copies made before clearing
// or restoring). Restore saves the current state as a version first, so it can be undone too.

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePlannerStore } from '../store/usePlannerStore';
import { asRestored, formatSummary, listVersions, readVersion, saveVersion, summarise, type SavedVersion } from '../services/savedVersions';
import { useModal } from '../hooks/useModal';

const REASON: Record<SavedVersion['reason'], string> = {
  daily: '',
  manual: 'Saved by you',
  'before-clear': 'Before Clear lessons',
  'before-restore': 'Before a restore',
  'before-schedule': 'Before a schedule change',
  'before-delete': 'Before a delete',
};

function when(v: SavedVersion): string {
  const d = new Date(v.at);
  const today = new Date();
  const y = new Date(today.getTime() - 86400000);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `Today, ${time}`;
  if (d.toDateString() === y.toDateString()) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
}

export const SavedVersionsModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const workspace = usePlannerStore((s) => s.workspace);
  const lockPassphrase = usePlannerStore((s) => s.lockPassphrase);
  const replaceWorkspace = usePlannerStore((s) => s.replaceWorkspace);
  const showToast = usePlannerStore((s) => s.showToast);
  const [list, setList] = useState<SavedVersion[] | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => void listVersions().then(setList);
  useEffect(() => {
    if (open) {
      setConfirmId(null);
      refresh();
    }
  }, [open]);

  const panelRef = useModal<HTMLDivElement>(open, onClose);
  if (!open) return null;
  const current = summarise(workspace);
  const fmtSum = formatSummary;

  const restore = async (v: SavedVersion) => {
    setBusy(true);
    try {
      const ws = await readVersion(v, lockPassphrase);
      await saveVersion(workspace, 'before-restore', lockPassphrase);
      replaceWorkspace(asRestored(ws, new Date(), workspace.updatedAt));
      showToast(`Restored the version from ${when(v)}.`);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not restore that version.');
    } finally {
      setBusy(false);
    }
  };
  const download = async (v: SavedVersion) => {
    let ws;
    try {
      ws = await readVersion(v, lockPassphrase);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open that version.');
      return;
    }
    const blob = new Blob([JSON.stringify(ws, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mvplanner-${v.day}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="versions-title"
        className="w-full max-w-xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-700"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-4 pb-3 border-b border-slate-200 flex items-start gap-3">
          <div className="flex-1">
            <h2 id="versions-title" className="text-base font-bold text-slate-900">Saved versions</h2>
            <p className="mt-1 leading-relaxed text-slate-600">
              MVPlanner keeps one copy a day for the last 30 days on this device, plus the last 10 copies made before you
              clear lessons, change the schedule, delete or restore. Restoring a copy replaces all your timetables.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="flex items-center gap-3 px-5 py-2.5 border-b border-slate-100 bg-green-50">
            <div className="flex-1">
              <div className="font-bold text-slate-900 text-[13px]">Now <span className="ml-1.5 text-[10px] font-bold text-green-700">CURRENT</span></div>
              <div className="text-slate-500">{fmtSum(current)}</div>
            </div>
          </div>
          {list === null && <p className="px-5 py-4 text-slate-500">Loading…</p>}
          {list?.length === 0 && <p className="px-5 py-4 text-slate-500">No saved versions yet. Today's copy is made automatically.</p>}
          {list?.map((v) => {
            const diff = v.summary.lessons - current.lessons;
            return (
              <div key={v.id} className="flex items-center gap-2 px-5 py-2.5 border-b border-slate-100">
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-900 text-[13px]">
                    {when(v)}
                    {REASON[v.reason] && <span className="ml-2 text-[10.5px] font-semibold text-slate-500">{REASON[v.reason]}</span>}
                  </div>
                  <div className="text-slate-500">
                    {fmtSum(v.summary)}
                    {diff !== 0 && (
                      <span className={diff > 0 ? 'text-red-600' : 'text-green-700'}>
                        {' '}({Math.abs(diff)} {diff > 0 ? 'more' : 'fewer'} than now)
                      </span>
                    )}
                  </div>
                </div>
                <button type="button" onClick={() => void download(v)} title="Download this version as a .json file" aria-label="Download" className="h-8 w-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center cursor-pointer hover:bg-slate-50">
                  <Download className="w-3.5 h-3.5" />
                </button>
                {confirmId === v.id ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => void restore(v)} title="Replaces every timetable with this copy" className="h-8 px-3 rounded-lg bg-[#1d3f7a] text-white font-bold cursor-pointer">Replace all</button>
                    <button type="button" onClick={() => setConfirmId(null)} className="h-8 px-3 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer">Cancel</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmId(v.id)} className="h-8 px-3 rounded-lg border border-[#1d3f7a] text-[#1d3f7a] bg-white font-bold cursor-pointer hover:bg-blue-50">Restore…</button>
                )}
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center gap-3">
          <p className="flex-1 leading-relaxed text-slate-500">Restore saves the current state as a version first, so you can switch back.</p>
          <button
            type="button"
            onClick={async () => {
              try {
                await saveVersion(workspace, 'manual', lockPassphrase);
                refresh();
                showToast('Version saved.');
              } catch {
                showToast('Couldn’t save a version: this browser’s storage refused it. Download a backup instead.');
              }
            }}
            className="h-8 px-3 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer hover:bg-slate-100"
          >
            Save a version now
          </button>
        </div>
      </div>
    </div>
  );
};
