// Linked sync file drawer: no-sign-in sync via a .json file in a folder the teacher's own cloud app
// (OneDrive, Dropbox, iCloud, Google Drive for desktop) already syncs. On an Android phone, Chrome
// picks the same file from the Google Drive, OneDrive or Dropbox app. Falls back to manual
// open / save buttons in browsers without the File System Access API (Safari, Firefox).

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FilePlus2,
  FolderOpen,
  FolderSync,
  KeyRound,
  Link2,
  Link2Off,
  Upload,
  X,
} from 'lucide-react';
import type { FileSyncControls } from '../hooks/useLocalFileSync';
import { usePlannerStore } from '../store/usePlannerStore';
import {
  cloudPlaceName,
  describeSaver,
  googleAccount,
  isPhoneDevice,
  parseSyncFileText,
  SYNC_FILE_SUGGESTED_NAME,
} from '../services/localFileSync';
import { AppIcon } from './SyncStatusChip';
import { downloadJson } from '../services/backup';
import { asRestored, saveVersion } from '../services/savedVersions';
import { noteBackup } from '../services/backupReminder';
import { todayISO } from '../engine/dateUtils';
import type { PlannerWorkspace } from '../types/planner';
import { appLabel, SKIPPED_PLACE, syncLinkView, whenSaved } from '../services/syncLinkInfo';
import { manualSyncPayload, SYNC_PLACE_CHOICES, takeSavedBy, type SyncLinkedApps } from '../services/localFileSync';

/** The apps listed in the sync file last opened by hand on this device (signed into the next save). */
const MANUAL_LINKS_KEY = 'mvplanner-manual-sync-links';
import { useModal } from '../hooks/useModal';

interface FileSyncDrawerProps {
  open: boolean;
  onClose: () => void;
  sync: FileSyncControls;
}

const fmtTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const btn =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer transition';
const primary = `${btn} bg-blue-700 text-white hover:bg-blue-800`;
const secondary = `${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;

export const FileSyncDrawer: React.FC<FileSyncDrawerProps> = ({ open, onClose, sync }) => {
  const replaceWorkspace = usePlannerStore((s) => s.replaceWorkspace);
  const showToast = usePlannerStore((s) => s.showToast);
  const workspaceUpdatedAt = usePlannerStore((s) => s.workspace.updatedAt);
  const fileInput = useRef<HTMLInputElement>(null);
  const [customFolder, setCustomFolder] = useState('');
  const [pendingCopy, setPendingCopy] = useState<{ ws: PlannerWorkspace; name: string } | null>(null);

  const panelRef = useModal<HTMLDivElement>(open, onClose);
  if (!open) return null;

  // ---- Fallback for browsers without the File System Access API ----
  // Saved by hand: signed with this app and the apps in the copy last opened here
  const downloadCopy = async () => {
    const st = usePlannerStore.getState();
    let prior: SyncLinkedApps = {};
    try {
      prior = JSON.parse(localStorage.getItem(MANUAL_LINKS_KEY) ?? '{}') as SyncLinkedApps;
    } catch {
      /* none yet */
    }
    downloadJson(await manualSyncPayload(st.workspace, st.lockPassphrase, prior), SYNC_FILE_SUGGESTED_NAME);
    noteBackup(todayISO());
  };

  const openCopy = async (file: File) => {
    try {
      const ws = await parseSyncFileText(await file.text(), usePlannerStore.getState().lockPassphrase);
      if (!ws) throw new Error('That file is empty.');
      try {
        localStorage.setItem(MANUAL_LINKS_KEY, JSON.stringify(takeSavedBy(ws).linkedApps));
      } catch {
        /* private window */
      }
      setPendingCopy({ ws, name: file.name }); // asks before replacing anything
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open that file.');
    }
  };

  const confirmCopy = async () => {
    if (!pendingCopy) return;
    const st = usePlannerStore.getState();
    try {
      await saveVersion(st.workspace, 'before-restore', st.lockPassphrase);
    } catch (err) {
      showToast(err instanceof Error ? `Not opened: ${err.message}` : 'Not opened: could not keep a copy first.');
      return;
    }
    replaceWorkspace(asRestored(pendingCopy.ws, new Date(), st.workspace.updatedAt)); // newest edit, so an older copy can't undo it
    showToast(`Loaded ${pendingCopy.name}. What you had is in Saved versions.`);
    setPendingCopy(null);
  };

  const { status } = sync;
  const view = syncLinkView(sync);
  const phone = !sync.desktopMode && isPhoneDevice();
  const here = sync.desktopMode ? 'Mac' : phone ? 'phone' : 'browser';
  const iPhone = phone && /iPhone|iPod/.test(globalThis.navigator?.userAgent ?? '');
  // Conflict: say which copy is newer (the file can simply be an older copy a cloud app put back)
  const myAt = Date.parse(workspaceUpdatedAt ?? '') || 0;
  const fileAt = Date.parse(sync.conflictFileWorkspace?.updatedAt ?? '') || 0;
  const newer: 'file' | 'mine' | null = myAt && fileAt && myAt !== fileAt ? (fileAt > myAt ? 'file' : 'mine') : null;
  const when = (t: number) => new Date(t).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const conflictText =
    newer === 'mine'
      ? `The sync file holds an older copy (last changed ${when(fileAt)}) than this ${here} (${when(myAt)}). A cloud app may have put back an old version.`
      : newer === 'file'
        ? `The sync file is newer (last changed ${when(fileAt)}), but this ${here} also has changes the file doesn't (${when(myAt)}).`
        : `This ${here} and the sync file both have changes the other doesn't.`;
  // Website/phone: the Google account (or place) the Mac app keeps the file in, when seen before.
  const macAccount = googleAccount(sync.macSeen);
  const macPlace = cloudPlaceName(sync.macSeen);
  const macWhere = sync.macSeen ? sync.macSeen.split('/').slice(-2).join('/') : null;
  const accountTip = macAccount ? (
    <>
      Signed in to more than one Google account? Pick <b>{macAccount}</b>: that&apos;s where your Mac app keeps it.
    </>
  ) : (
    <>
      Signed in to more than one Google account? Pick the one the Mac app names in its Sync file panel (for example
      &ldquo;Saved to Google Drive (you@school.org)&rdquo;).
    </>
  );
  const linked = status === 'idle' || status === 'saving' || status === 'conflict' || status === 'error';

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Sync file" className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <FolderSync className="w-4 h-4 text-blue-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Sync file</h2>
              <p className="text-[11px] text-slate-500">
                {iPhone
                  ? 'No sign-in · Open and save by hand from iCloud Drive, Google Drive, OneDrive or Dropbox'
                  : phone
                  ? 'No sign-in · Uses the Google Drive, OneDrive or Dropbox app on this phone'
                  : 'No sign-in · Uses OneDrive, Dropbox, iCloud or Google Drive for desktop'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 text-xs space-y-4">
          {status === 'unsupported' && (
            <>
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-amber-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-4 h-4" />{' '}
                  {iPhone ? 'Automatic file sync isn’t possible on an iPhone' : phone ? 'Automatic file sync needs Chrome on this phone' : 'Automatic file sync needs Chrome or Edge'}
                </div>
                {iPhone ? (
                  <p>
                    No iPhone browser (Safari, Chrome or others) can keep a file linked. Here you can open and save your
                    sync file by hand, from iCloud Drive, Google Drive, OneDrive or Dropbox. Your planner still saves
                    automatically on this phone. Automatic sync works on Android phones (Chrome) and on computers.
                  </p>
                ) : phone ? (
                  <p>
                    This browser can&apos;t keep a file linked. Open MVPlanner in Chrome (and update Chrome if it&apos;s
                    old) to sync automatically. Here you can open and save your sync file by hand. Your planner still
                    saves automatically on this phone.
                  </p>
                ) : (
                  <p>
                    This browser can&apos;t keep a file linked, so saving and loading are manual here. Your
                    planner still saves automatically inside this browser.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {phone ? (
                  <>
                    <button type="button" className={primary} onClick={() => fileInput.current?.click()}>
                      <Upload className="w-3.5 h-3.5" /> Open sync file
                    </button>
                    <button type="button" className={secondary} onClick={() => void downloadCopy()}>
                      <Download className="w-3.5 h-3.5" /> Save to sync file
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className={primary} onClick={() => void downloadCopy()}>
                      <Download className="w-3.5 h-3.5" /> Download a copy
                    </button>
                    <button type="button" className={secondary} onClick={() => fileInput.current?.click()}>
                      <Upload className="w-3.5 h-3.5" /> Open a copy
                    </button>
                  </>
                )}
              </div>
              {phone && (
                <p className="text-slate-500">
                  <b>Open sync file</b>: pick <span className="font-mono">{SYNC_FILE_SUGGESTED_NAME}</span> from {iPhone ? 'the cloud drive that holds it (iCloud Drive, Google Drive, OneDrive or Dropbox)' : 'Google Drive'}. <b>Save to sync file</b> downloads a fresh copy: put it in that drive&apos;s MVPlanner folder in
                  place of the old one, or your computer won&apos;t see this phone&apos;s changes.
                </p>
              )}
              {pendingCopy ? (
                <div role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-3.5 space-y-2.5 text-amber-900">
                  <p className="font-bold">Replace all timetables with {pendingCopy.name}?</p>
                  <p>What&apos;s on this {here} now is kept in Saved versions first, so you can switch back.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={secondary} onClick={() => setPendingCopy(null)}>
                      Cancel
                    </button>
                    <button type="button" className={primary} onClick={() => void confirmCopy()}>
                      Replace all
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-slate-500">
                  Opening a copy replaces what&apos;s on this {here} with the file&apos;s contents. You&apos;re asked first.
                </p>
              )}
              <input
                ref={fileInput}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void openCopy(f);
                  e.target.value = '';
                }}
              />
            </>
          )}

          {status === 'unlinked' && sync.desktopMode && (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-slate-700">
                <p className="font-bold text-slate-900">Choose where to keep your sync file</p>
                <p>
                  Pick a folder your cloud app syncs. MVPlanner looks there for a sync file you already use (for
                  example one the web browser made) so both share it. If there isn&apos;t one, it creates{' '}
                  <span className="font-mono">MVPlanner/mvplanner-workspace.json</span> and saves every change
                  there automatically.
                </p>
              </div>
              {sync.folderChoice ? (
                <div className="space-y-1.5">
                  <p className="font-bold text-slate-900">Sync files found in {sync.folderChoice.folder}</p>
                  <p className="text-slate-500">
                    Choose the one the web browser or your other computers use. Its contents replace what&apos;s on
                    this Mac (if this Mac has newer changes, you&apos;ll be asked first).
                  </p>
                  {sync.folderChoice.files.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => void sync.linkFile(f.path)}
                      className="w-full text-left rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50 px-3 py-2 cursor-pointer"
                    >
                      <div className="font-semibold text-slate-900 break-all">
                        {f.where ? `${f.where}/` : ''}
                        {f.name}
                      </div>
                      <div className="text-[10.5px] text-slate-500">
                        {f.savedBy
                          ? `Last saved ${fmtTime(f.savedBy.at)} by ${describeSaver(f.savedBy)}`
                          : `Last changed ${fmtTime(new Date(f.lastModified).toISOString())}${f.locked ? ' · passphrase-locked' : ''}`}
                      </div>
                    </button>
                  ))}
                  <div className="flex gap-2 pt-1">
                    {!sync.folderChoice.files.some((f) => f.path === sync.folderChoice?.newPath) && (
                      <button
                        type="button"
                        className={secondary}
                        onClick={() => sync.folderChoice && void sync.linkFile(sync.folderChoice.newPath)}
                      >
                        <FilePlus2 className="w-3.5 h-3.5" /> Start a new one instead
                      </button>
                    )}
                    <button type="button" className={secondary} onClick={sync.cancelFolderChoice}>
                      Back
                    </button>
                  </div>
                </div>
              ) : sync.cloudFolders === null ? (
                <button type="button" className={`${primary} w-full`} onClick={() => void sync.findCloudFolders()}>
                  <FolderOpen className="w-3.5 h-3.5" /> Find my cloud folders
                </button>
              ) : (
                <div className="space-y-1.5">
                  {sync.cloudFolders.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => void sync.linkFolder(f.path)}
                      className="w-full text-left rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50 px-3 py-2 cursor-pointer"
                    >
                      <div className="font-semibold text-slate-900">{f.label}</div>
                      <div className="text-[10.5px] text-slate-500 font-mono break-all">{f.path}</div>
                    </button>
                  ))}
                </div>
              )}
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (customFolder.trim()) void sync.linkFolder(customFolder.trim());
                }}
              >
                <input
                  value={customFolder}
                  onChange={(e) => setCustomFolder(e.target.value)}
                  placeholder="Or type a folder or a .json file, e.g. ~/School"
                  aria-label="Folder or file for the sync file"
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-[11px]"
                />
                <button type="submit" className={secondary}>
                  Use
                </button>
              </form>
            </>
          )}

          {status === 'unlinked' && phone && (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-slate-700">
                <p className="font-bold text-slate-900">Use the same sync file as your computer</p>
                <ol className="list-decimal pl-4 space-y-1">
                  <li>
                    Your sync file needs to be in Google Drive, OneDrive or Dropbox, with that app on this phone
                    (iCloud Drive doesn&apos;t work on Android).
                  </li>
                  <li>
                    Tap <b>Open existing sync file</b>. In the file picker, tap ☰ (top left), choose <b>Drive</b>, then
                    open your <span className="font-mono">MVPlanner</span> folder and pick{' '}
                    <span className="font-mono">{SYNC_FILE_SUGGESTED_NAME}</span>.
                  </li>
                  <li>
                    The picker lists <b>one Drive for each Google account</b>, with the account under its name. {accountTip}
                  </li>
                  <li>Allow MVPlanner to edit the file when asked. Changes save there automatically.</li>
                  <li>Switch back to MVPlanner to load changes made on your computer or Mac.</li>
                </ol>
              </div>
              <div className="space-y-2">
                <button type="button" className={`${primary} w-full`} onClick={() => void sync.openExistingFile()}>
                  <FolderOpen className="w-3.5 h-3.5" /> Open existing sync file
                </button>
                <button type="button" className={`${secondary} w-full`} onClick={() => void sync.createFile()}>
                  <FilePlus2 className="w-3.5 h-3.5" /> Create a new sync file
                </button>
                <p className="text-slate-500">
                  Opening your sync file loads its contents and replaces what&apos;s on this phone. What you had is kept
                  in Saved versions first.
                </p>
              </div>
            </>
          )}

          {status === 'unlinked' && !sync.desktopMode && !phone && (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-slate-700">
                <p className="font-bold text-slate-900">How it works</p>
                <ol className="list-decimal pl-4 space-y-1">
                  <li>
                    Save your sync file inside a folder your cloud app already syncs (e.g.{' '}
                    <span className="font-mono">OneDrive</span>, <span className="font-mono">Dropbox</span> or{' '}
                    <span className="font-mono">iCloud Drive</span>). Using the Mac app too? Make a folder called{' '}
                    <span className="font-mono">MVPlanner</span> there and keep the name{' '}
                    <span className="font-mono">{SYNC_FILE_SUGGESTED_NAME}</span>, so the Mac app finds it.
                  </li>
                  <li>MVPlanner saves every change to that file automatically.</li>
                  <li>On another computer, choose &ldquo;Open existing sync file&rdquo; and pick the same file.</li>
                  <li>{accountTip}</li>
                </ol>
              </div>
              <div className="space-y-2">
                <button type="button" className={`${primary} w-full`} onClick={() => void sync.createFile()}>
                  <FilePlus2 className="w-3.5 h-3.5" /> Create a new sync file
                </button>
                <button
                  type="button"
                  className={`${secondary} w-full`}
                  onClick={() => void sync.openExistingFile()}
                >
                  <FolderOpen className="w-3.5 h-3.5" /> Open existing sync file
                </button>
                <p className="text-slate-500">
                  Opening an existing file loads its contents and replaces what&apos;s in this browser —
                  use it when setting up a second computer.
                </p>
              </div>
            </>
          )}

          {status === 'needs-permission' && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 space-y-2.5 text-blue-900">
              <div className="flex items-center gap-1.5 font-bold">
                <KeyRound className="w-4 h-4" /> Allow access to {sync.fileName ?? 'your sync file'}
              </div>
              {sync.desktopMode ? (
                <p>MVPlanner needs permission to read and write files on this Mac. You&apos;ll only be asked once.</p>
              ) : (
                <p>
                  Your browser asks again after it restarts. Choose <strong>&ldquo;Allow on every visit&rdquo;</strong>{' '}
                  if it&apos;s offered and you won&apos;t be asked next time.
                </p>
              )}
              <button type="button" className={`${primary} w-full`} onClick={() => void sync.reconnect()}>
                Reconnect
              </button>
            </div>
          )}

          {linked && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <div className="flex items-start gap-2">
                {status === 'error' ? (
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                ) : status === 'conflict' ? (
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
                )}
                <div className="min-w-0 space-y-1">
                  <div className="font-bold text-slate-900">{status === 'conflict' ? 'Waiting: choose which copy to keep' : view.title}</div>
                  <div className="font-mono text-[10.5px] text-slate-600 break-all select-text" title={view.macPath ?? undefined}>
                    {view.macPath ?? sync.fileName}
                  </div>
                  {!sync.desktopMode && view.macPath && (
                    <div className="text-[10.5px] text-slate-500">Where it is on your Mac (from the Mac app).</div>
                  )}
                  {view.placeFromPerson && (
                    <div className="text-[10.5px] text-slate-500">
                      Where you said you saved it.{' '}
                      <button type="button" className="underline cursor-pointer" onClick={() => sync.setWebPlace(null)}>
                        Change
                      </button>
                    </div>
                  )}
                  {status === 'saving' && <div className="text-[11px] text-slate-500">Saving…</div>}
                  {view.rows.length === 0 && status !== 'saving' && (
                    <div className="text-[11px] text-slate-500">Last saved {fmtTime(sync.lastSavedAt)}</div>
                  )}
                </div>
              </div>
              {view.linkText && (
                <div className="space-y-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                      view.linked ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {view.linked && <Link2 className="w-3 h-3" />}
                    {view.linkText}
                  </span>
                  {view.rows.map((r) => (
                    <div key={r.app} className="flex items-center gap-1.5 text-slate-700">
                      <AppIcon app={r.app} className="w-3.5 h-3.5" />
                      <span>
                        <b>{r.label}</b> · saved {whenSaved(r.at)}
                        {r.last ? ' (last)' : ''}
                      </span>
                    </div>
                  ))}
                  {view.missing.map((a) => (
                    <div key={a} className="flex items-center gap-1.5 text-slate-400">
                      <AppIcon app={a} className="w-3.5 h-3.5" />
                      <span>{appLabel(a)} · not linked yet</span>
                    </div>
                  ))}
                  {view.missing.includes('web') && (
                    <div className="text-[10.5px] text-slate-500">
                      To add a computer: open MVPlanner in Chrome or Edge there, then Sync file → Open existing sync file, and
                      pick this file.
                    </div>
                  )}
                </div>
              )}
              {sync.maybeWrongFile && !sync.desktopMode && status !== 'conflict' && (
                <div role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-3 space-y-2 text-amber-900">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" /> Is this the right file?
                  </p>
                  <p>
                    Your Mac app keeps its sync file in <b>{macPlace ?? 'another place'}</b>
                    {macWhere && (
                      <>
                        {' '}
                        (<span className="font-mono break-all">{macWhere}</span>)
                      </>
                    )}
                    , but the Mac app has never saved this one. It may be a different file, or the same name in another
                    Google account, so your devices wouldn&apos;t see each other&apos;s changes.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={secondary} onClick={() => void sync.unlink()}>
                      <Link2Off className="w-3.5 h-3.5" /> Unlink and pick again
                    </button>
                    <button type="button" className={secondary} onClick={sync.dismissWrongFile}>
                      It&apos;s the right file
                    </button>
                  </div>
                </div>
              )}
              {view.askPlace && !sync.maybeWrongFile && status !== 'conflict' && (
                <div className="rounded-lg border border-blue-200 bg-white p-3 space-y-2">
                  <p className="font-bold text-slate-900">Where did you save {sync.fileName}?</p>
                  <p className="text-slate-500">
                    Browsers don&apos;t tell websites where a file is, so MVPlanner shows your answer. Once the Mac app
                    saves this file, its exact place shows here instead.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SYNC_PLACE_CHOICES.map((p) => (
                      <button key={p} type="button" className={secondary} onClick={() => sync.setWebPlace(p)}>
                        {p === 'this computer only' ? 'This computer only' : p}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="text-slate-500 underline cursor-pointer"
                    onClick={() => sync.setWebPlace(SKIPPED_PLACE)}
                  >
                    Skip
                  </button>
                </div>
              )}
              <p className="text-slate-600">
                Changes save automatically. When you come back to MVPlanner, newer changes from your other
                devices are loaded.
              </p>
              {view.missing.includes('web') && !phone && sync.desktopMode && (
                <p className="text-slate-500">
                  To share it with the web browser (Chrome or Edge): open Sync file there, choose “Open existing sync file” and pick this file.
                </p>
              )}
              {view.missing.includes('mac') && !sync.desktopMode && (
                <p className="text-slate-500">
                  To share it with the Mac app: open Sync file there and pick the cloud folder this file is in. The Mac app lists it so you can choose it.
                </p>
              )}
              {view.missing.includes('phone') && !phone && (
                <p className="text-slate-500">
                  To use it on your phone: open MVPlanner in Chrome on the phone, tap the cloud at the top (or More → Sync file) → “Open existing sync file” and pick this file from Google Drive (or OneDrive or Dropbox).
                </p>
              )}
              <div className="flex gap-2">
                {status !== 'conflict' && status !== 'error' && (
                  <button type="button" className={secondary} onClick={() => void sync.saveNowAlways()}>
                    Save now
                  </button>
                )}
                {sync.filePath && (
                  <button type="button" className={secondary} onClick={() => void sync.revealFile()}>
                    Show in Finder
                  </button>
                )}
                <button type="button" className={secondary} onClick={() => void sync.unlink()}>
                  <Link2Off className="w-3.5 h-3.5" /> Unlink
                </button>
              </div>
            </div>
          )}

          {status === 'conflict' && (
            <div className="rounded-xl border border-amber-400 bg-amber-50 p-3.5 space-y-2.5 text-amber-900">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-4 h-4" /> This {here} and the sync file differ
              </div>
              <p>
                {conflictText}
                {' '}Choose which copy to keep. The other is replaced, after a copy goes in Saved versions.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className={secondary} onClick={() => void sync.resolveConflict('file')}>
                  Use the file&apos;s copy{newer === 'file' ? ' (newer)' : ''}
                </button>
                <button type="button" className={primary} onClick={() => void sync.resolveConflict('mine')}>
                  Keep this {here}&apos;s{newer === 'mine' ? ' (newer)' : ''}
                </button>
              </div>
            </div>
          )}

          {sync.error && status !== 'conflict' && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-red-800 space-y-2">
              <div>{sync.error}</div>
              {status === 'error' && (
                <button type="button" className={secondary} onClick={() => void sync.unlink()}>
                  Unlink and choose the file again
                </button>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed">
            If you&apos;ve turned on the passphrase lock, the sync file is encrypted with the same
            passphrase.
          </p>
        </div>
      </div>
    </div>
  );
};
