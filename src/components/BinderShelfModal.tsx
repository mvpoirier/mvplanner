// Multi-Year Binder Shelf Modal: switch, archive (read-only), clone to new year, delete,
// manage AES-GCM local passphrase lock, and import/restore JSON workspace backups.

import React, { useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  Copy,
  KeyRound,
  Lock,
  Plus,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { DEMO_BINDER_ID } from '../presets/demoBinder';
import { usePlannerStore } from '../store/usePlannerStore';
import { backupToRestore } from '../services/backup';
import { asRestored, saveVersion } from '../services/savedVersions';
import { hasStudentNames, nextYearOf, yearDatesProblem, type CloneYear } from '../engine/cloneBinder';
import { resolveSchedule } from '../engine/cycleEngine';
import { decryptJSON, isEncryptedEnvelope } from '../store/cryptoLock';
import type { PlannerWorkspace } from '../types/planner';
import { useModal } from '../hooks/useModal';

interface BinderShelfModalProps {
  open: boolean;
  onClose: () => void;
  onOpenWizard: () => void;
}

export const BinderShelfModal: React.FC<BinderShelfModalProps> = ({
  open,
  onClose,
  onOpenWizard,
}) => {
  const workspace = usePlannerStore((s) => s.workspace);
  const lockPassphrase = usePlannerStore((s) => s.lockPassphrase);
  const switchBinder = usePlannerStore((s) => s.switchBinder);
  const toggleArchiveBinder = usePlannerStore((s) => s.toggleArchiveBinder);
  const deleteBinder = usePlannerStore((s) => s.deleteBinder);
  const cloneBinderToNewYear = usePlannerStore((s) => s.cloneBinderToNewYear);
  const enableLocalLock = usePlannerStore((s) => s.enableLocalLock);
  const disableLocalLock = usePlannerStore((s) => s.disableLocalLock);
  const replaceWorkspace = usePlannerStore((s) => s.replaceWorkspace);
  const showToast = usePlannerStore((s) => s.showToast);

  const [newPass, setNewPass] = useState('');
  const [importPass, setImportPass] = useState('');
  const [pendingEncrypted, setPendingEncrypted] = useState<unknown>(null);
  const [pendingRestore, setPendingRestore] = useState<PlannerWorkspace | null>(null);
  /** The timetable being cloned, with the new year's title and dates. */
  const [cloning, setCloning] = useState<{ id: string; year: CloneYear } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const panelRef = useModal<HTMLDivElement>(open, onClose);
  if (!open) return null;

  const binders = Object.values(workspace.binders);

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (isEncryptedEnvelope(parsed)) {
        setPendingEncrypted(parsed);
        showToast('This backup is locked. Enter its passphrase below to restore it.');
        return;
      }
      const ws = backupToRestore(parsed);
      if (ws) {
        setPendingRestore(ws); // asks before replacing anything
      } else {
        showToast('That file is not an MVPlanner backup.');
      }
    } catch {
      showToast('Could not read that backup file.');
    }
  };

  const handleDecryptImport = async () => {
    if (!isEncryptedEnvelope(pendingEncrypted)) return;
    try {
      const ws = backupToRestore(await decryptJSON<PlannerWorkspace>(pendingEncrypted, importPass));
      if (!ws) {
        showToast('That file is not an MVPlanner backup.');
        return;
      }
      setPendingEncrypted(null);
      setImportPass('');
      setPendingRestore(ws); // asks before replacing anything
    } catch {
      showToast('Incorrect passphrase for encrypted backup.');
    }
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    try {
      await saveVersion(workspace, 'before-restore', lockPassphrase);
    } catch (err) {
      showToast(err instanceof Error ? `Not restored: ${err.message}` : 'Not restored: could not keep a copy first.');
      return;
    }
    replaceWorkspace(asRestored(pendingRestore, new Date(), workspace.updatedAt)); // newest edit, even if this computer's clock is behind
    setPendingRestore(null);
    showToast('Restored from the backup. What you had is in Saved versions.');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Timetables" className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Binder shelf and passphrase lock
              </h2>
              <p className="text-xs text-slate-500">
                Switch school years, archive past binders, clone settings forward, or lock your timetables in this browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {/* Binders List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-slate-800 uppercase tracking-wide text-[11px]">
                Your Binders ({binders.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWizard();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Set up a new year
              </button>
            </div>

            <div className="space-y-2">
              {binders.map((b) => {
                const isActive = b.id === workspace.activeBinderId;
                const sched = resolveSchedule(b);
                const planCount = Object.keys(b.cellPlans).length;
                return (
                  <div
                    key={b.id}
                    className={`rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2 ${
                      isActive ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{b.title}</span>
                        {isActive && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
                            Active
                          </span>
                        )}
                        {b.archived && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                            Archived (Read-Only)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {b.startDate} → {b.endDate} · {sched.summary.totalTeachingWeeks} teaching weeks ·{' '}
                        {sched.summary.totalInstructionalDays} days · {planCount} saved notes
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => {
                            switchBinder(b.id);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-md bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer"
                        >
                          Open
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setCloning(cloning?.id === b.id ? null : { id: b.id, year: { ...nextYearOf(b), keepStudents: false } })}
                        aria-expanded={cloning?.id === b.id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 font-medium cursor-pointer"
                        title="Start next year from this timetable: classes, colours and rows, without lessons or notes"
                      >
                        <Copy className="w-3 h-3" /> Clone
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleArchiveBinder(b.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        <Archive className="w-3 h-3" /> {b.archived ? 'Unarchive' : 'Archive'}
                      </button>
                      {binders.length > 1 && b.id !== DEMO_BINDER_ID && confirmDeleteId === b.id && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              setConfirmDeleteId(null);
                              // A Saved version first, so it can come back even after Undo is gone.
                              const st = usePlannerStore.getState();
                              const kept = await saveVersion(st.workspace, 'before-delete', st.lockPassphrase).then(
                                () => true,
                                () => false, // Undo still works
                              );
                              deleteBinder(b.id, kept);
                            }}
                            className="px-2 py-1 rounded-md bg-red-700 text-white font-semibold cursor-pointer hover:bg-red-800"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-md border border-slate-200 bg-white font-medium cursor-pointer hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {binders.length > 1 && b.id !== DEMO_BINDER_ID && confirmDeleteId !== b.id && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(b.id)}
                          className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
                          title="Delete binder"
                          aria-label={`Delete ${b.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {cloning?.id === b.id && (
                      <div className="basis-full rounded-lg border border-blue-200 bg-white p-3 space-y-2.5">
                        <div className="text-slate-700">
                          Makes <strong className="text-slate-900">{cloning.year.title}</strong> with the same classes, colours,
                          rows and cycle. Lessons, notes, events and holidays stay in this one.
                        </div>
                        <div className="flex flex-wrap items-end gap-2">
                          {(
                            [
                              ['startDate', 'First day'],
                              ['firstCycleDate', `First Day ${b.cycleLetters[0]}`],
                              ['endDate', 'Last day'],
                            ] as const
                          ).map(([field, label]) => (
                            <label key={field} className="flex flex-col gap-0.5">
                              <span className="font-semibold text-slate-600">{label}</span>
                              <input
                                type="date"
                                value={cloning.year[field]}
                                onChange={(e) => setCloning({ id: b.id, year: { ...cloning.year, [field]: e.target.value } })}
                                className="rounded-md border border-slate-300 bg-white px-2 py-1"
                              />
                            </label>
                          ))}
                        </div>
                        <div className={yearDatesProblem(cloning.year) ? 'font-semibold text-red-700' : 'text-slate-500'}>
                          {yearDatesProblem(cloning.year) ?? 'The same weekdays as this year. Change the dates to match the new calendar.'}
                        </div>
                        {hasStudentNames(b) && (
                          <label className="flex items-center gap-2 font-medium text-slate-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cloning.year.keepStudents}
                              onChange={(e) => setCloning({ id: b.id, year: { ...cloning.year, keepStudents: e.target.checked } })}
                              className="w-3.5 h-3.5 accent-blue-700"
                            />
                            Keep student names, seating plans and saved groups
                          </label>
                        )}
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={!!yearDatesProblem(cloning.year)}
                            onClick={() => {
                              cloneBinderToNewYear(b.id, cloning.year);
                              setCloning(null);
                            }}
                            className="px-2.5 py-1 rounded-md bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer disabled:opacity-40 disabled:cursor-default"
                          >
                            Make New Year
                          </button>
                          <button
                            type="button"
                            onClick={() => setCloning(null)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 bg-white font-medium hover:bg-slate-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Local AES-GCM Passphrase Lock */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                {lockPassphrase ? (
                  <Lock className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 text-slate-500" />
                )}
                Passphrase lock for this browser
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                  lockPassphrase
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {lockPassphrase ? 'Encrypted' : 'Unencrypted'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Locks your timetables on this browser with a passphrase (useful on shared classroom computers).
            </p>
            {lockPassphrase ? (
              <button
                type="button"
                onClick={() => disableLocalLock()}
                className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 font-semibold cursor-pointer"
              >
                Remove Passphrase Lock
              </button>
            ) : (
              <div className="flex gap-2">
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Enter a passphrase (min 6 chars)…"
                  className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  type="button"
                  disabled={newPass.trim().length < 6}
                  onClick={async () => {
                    await enableLocalLock(newPass.trim());
                    setNewPass('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-900 text-white font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" /> Enable Lock
                </button>
              </div>
            )}
          </div>

          {/* Restore Workspace JSON */}
          <div className="rounded-lg border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-800">Restore from a full backup</div>
                <div className="text-[11px] text-slate-500">
                  Opens a Full backup file (.json) saved from Print / Export, locked or not
                </div>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportJson(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Choose file…
              </button>
            </div>

            {pendingEncrypted !== null && (
              <div className="flex gap-2 pt-2 border-t border-slate-200">
                <input
                  type="password"
                  value={importPass}
                  onChange={(e) => setImportPass(e.target.value)}
                  placeholder="Enter backup passphrase…"
                  className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleDecryptImport}
                  className="px-3 py-1.5 rounded-md bg-blue-700 text-white font-semibold cursor-pointer"
                >
                  Decrypt &amp; Restore
                </button>
              </div>
            )}

            {pendingRestore && (
              <div role="alert" className="pt-2 border-t border-slate-200 space-y-2">
                <p className="font-semibold text-amber-900">
                  Replace all timetables with this backup ({Object.keys(pendingRestore.binders).length} timetable
                  {Object.keys(pendingRestore.binders).length === 1 ? '' : 's'})? What you have now is kept in Saved
                  versions first.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void confirmRestore()}
                    className="px-3 py-1.5 rounded-md bg-blue-700 text-white font-semibold cursor-pointer"
                  >
                    Replace all
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRestore(null)}
                    className="px-3 py-1.5 rounded-md border border-slate-300 bg-white font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
