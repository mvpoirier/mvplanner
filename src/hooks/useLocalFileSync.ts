// Keeps the in-browser workspace and the linked sync file in step:
//  • on open: loads the file if it is newer, or writes ours if we are newer
//  • on every edit: saves to the file (debounced), plus immediately when a cell edit finishes
//  • when the tab regains focus: picks up changes another device synced into the file
//  • if both sides changed: pauses and asks which copy to keep

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePlannerStore } from '../store/usePlannerStore';
import type { PlannerWorkspace } from '../types/planner';
import {
  askPermission,
  assertSyncFileExists,
  checkPermission,
  forgetHandle,
  getSyncFileLastModified,
  isFileSyncSupported,
  isPickerCancel,
  loadRememberedHandle,
  pickExistingSyncFile,
  pickNewSyncFile,
  loadSyncBase,
  pickNewerCopy,
  readSyncFile,
  reconcileDecision,
  rememberSyncBase,
  fileIsThisCopy,
  fileUnchangedSince,
  fileCopyNow,
  rememberHandle,
  SyncFileLockedError,
  writeSyncFile,
  pathTarget,
  findSyncFiles,
  loadSyncPlace,
  rememberSyncPlace,
  thisApp,
  isPhoneDevice,
  loadMacSeen,
  rememberMacSeen,
  shortSyncPath,
  type SyncFileCandidate,
  type SyncFileSnapshot,
  type SyncLinkedApps,
  type SyncFileHandle,
  type SyncSavedBy,
} from '../services/localFileSync';
import { saveVersion } from '../services/savedVersions';
import { isUntouchedDemo } from '../presets/demoBinder';
import { findCloudFolders, getDesktopApp, syncPathIn, type CloudFolder, type DesktopApi } from '../platform/desktop';

export type FileSyncStatus =
  | 'unsupported' // browser has no File System Access API
  | 'unlinked' // no file chosen yet
  | 'needs-permission' // file remembered, but browser wants a click to allow access again
  | 'idle' // linked and up to date
  | 'saving'
  | 'conflict'
  | 'error';

export interface FileSyncState {
  status: FileSyncStatus;
  fileName: string | null;
  lastSavedAt: string | null;
  error: string | null;
  conflictFileWorkspace: PlannerWorkspace | null;
  /** Running as the installed Mac app: sync by folder path, no file picker. */
  desktopMode: boolean;
  /** Path of the linked file (Mac app only). */
  filePath: string | null;
  cloudFolders: CloudFolder[] | null;
  /** Mac app: sync files found in the folder just picked, waiting for the person to choose one. */
  folderChoice: { folder: string; files: SyncFileCandidate[]; newPath: string } | null;
  /** Which app wrote the sync file last, as far as this device has seen. */
  lastSavedBy: SyncSavedBy | null;
  /** Every app that has saved the linked file (web browser, Mac app and/or phone). */
  linkedApps: SyncLinkedApps;
  /** Website: where the person said the file is saved (browsers hide the real folder). */
  webPlace: string | null;
  /** The remembered file (if any) has been looked for at startup. */
  startupDone: boolean;
  /** Website/phone: the Mac app's path last seen in a linked file (shows its Google account). */
  macSeen: string | null;
  /** Website/phone: the linked file has never been saved by the Mac app, though an earlier one was. */
  maybeWrongFile: boolean;
}

export interface FileSyncControls extends FileSyncState {
  /** Mac app: list iCloud / OneDrive / Dropbox / Google Drive folders (asks for file access once). */
  findCloudFolders: () => Promise<void>;
  /**
   * Mac app: look for sync files in this folder (e.g. one the website made) and offer them; with
   * none there, create MVPlanner/mvplanner-workspace.json. A path ending in .json links that file.
   */
  linkFolder: (folder: string) => Promise<void>;
  /** Mac app: link this exact sync file (created if missing). */
  linkFile: (path: string) => Promise<void>;
  cancelFolderChoice: () => void;
  /** "It's the right file": stop warning that the linked file may be in another Google account. */
  dismissWrongFile: () => void;
  /** Website: remember where the file is saved ("Google Drive"…), or null to ask again. */
  setWebPlace: (place: string | null) => void;
  revealFile: () => Promise<void>;
  createFile: () => Promise<void>;
  openExistingFile: () => Promise<void>;
  reconnect: () => Promise<void>;
  unlink: () => Promise<void>;
  saveNow: () => Promise<void>;
  /** "Save now" button: writes even when nothing changed (also re-signs the file). */
  saveNowAlways: () => Promise<void>;
  resolveConflict: (keep: 'mine' | 'file') => Promise<void>;
}

const SAVE_DEBOUNCE_MS = 800;

/** Where to go to choose a copy: the phone has a sync icon at the top; computers the sync pill. */
const chooseHint = () =>
  isPhoneDevice() ? 'Tap the sync icon at the top to choose which copy to keep.' : 'Click “Conflict” on the sync pill (top of the right page) to choose which copy to keep.';
/** "This phone" / "This computer" */
const thisDevice = () => (isPhoneDevice() ? 'This phone' : 'This computer');

function describeError(err: unknown): string {
  if (err instanceof SyncFileLockedError) return err.message;
  if (err instanceof DOMException) {
    if (err.name === 'NotFoundError') return 'The sync file was moved or deleted. Link it again.';
    if (err.name === 'NotAllowedError') return 'The browser blocked access to the sync file.';
    // Web Crypto's "wrong key" error has no message of its own
    if (err.name === 'OperationError') return "That passphrase doesn't open this sync file. Use the passphrase it was locked with.";
  }
  if (err instanceof SyntaxError) return "That file isn't a readable MVPlanner sync file. It may be damaged.";
  return (err instanceof Error && err.message) || 'The sync file could not be read or saved.';
}

export function useLocalFileSync(): FileSyncControls {
  const hydrated = usePlannerStore((s) => s.hydrated);
  const locked = usePlannerStore((s) => s.locked);
  const dirtyRevision = usePlannerStore((s) => s.dirtyRevision);

  const lockPassphrase = usePlannerStore((s) => s.lockPassphrase);

  const [state, setState] = useState<FileSyncState>(() => ({
    status: isFileSyncSupported() ? 'unlinked' : 'unsupported',
    fileName: null,
    lastSavedAt: null,
    error: null,
    conflictFileWorkspace: null,
    desktopMode: false,
    filePath: null,
    cloudFolders: null,
    folderChoice: null,
    lastSavedBy: null,
    linkedApps: {},
    webPlace: null,
    startupDone: false,
    macSeen: null,
    maybeWrongFile: false,
  }));
  const desktopRef = useRef<DesktopApi | null>(null);
  const patch = useCallback((p: Partial<FileSyncState>) => setState((s) => ({ ...s, ...p })), []);

  const handleRef = useRef<SyncFileHandle | null>(null);
  const linksRef = useRef<SyncLinkedApps>({}); // app signatures last seen in the file
  const knownModifiedRef = useRef<number | null>(null); // file lastModified after our last read/write
  const syncedRevRef = useRef<number>(-1); // store dirtyRevision that the file matches
  const busyRef = useRef(false);
  const pendingRef = useRef(false);
  const activeRef = useRef(false); // linked + permission granted + not in conflict
  const unlockWarnedRef = useRef(false);
  const macSeenRef = useRef<string | null>(null);
  const lockedOpenRef = useRef<SyncFileHandle | null>(null); // a locked file picked before the lock was on
  /** The save stamp (workspace.updatedAt) of the copy this device and the file last both held. */
  const syncedStampRef = useRef<string | null>(null);
  const noteSynced = (stamp: string | undefined) => {
    syncedStampRef.current = stamp ?? '';
    void rememberSyncBase(stamp);
  };
  const wrongWarnedRef = useRef(false); // the "never saved by the Mac app" toast was shown for this file
  const statusRef = useRef<FileSyncStatus>(state.status);
  statusRef.current = state.status;

  const passphrase = () => usePlannerStore.getState().lockPassphrase;
  const hasUnsavedChanges = () => usePlannerStore.getState().dirtyRevision !== syncedRevRef.current;

  /** Note who saved the file and which apps use it, from a fresh read. */
  const noteSnap = useCallback(
    (snap: SyncFileSnapshot) => {
      linksRef.current = snap.linkedApps;
      patch({ linkedApps: snap.linkedApps, ...(snap.savedBy ? { lastSavedBy: snap.savedBy } : {}) });
      // Website/phone: remember where the Mac app keeps the file, and flag a file it has never saved.
      if (!desktopRef.current) {
        const macPath = snap.linkedApps.mac?.path ?? null;
        if (macPath) {
          if (macPath !== macSeenRef.current) void rememberMacSeen(macPath);
          macSeenRef.current = macPath;
          wrongWarnedRef.current = false;
          patch({ macSeen: macPath, maybeWrongFile: false });
        } else {
          const wrong = !!macSeenRef.current;
          if (wrong && !wrongWarnedRef.current) {
            usePlannerStore
              .getState()
              .showToast('Your Mac app has never saved this sync file. It may be in another Google account: open Sync file to check.');
          }
          wrongWarnedRef.current = wrong;
          patch({ maybeWrongFile: wrong });
        }
      }
      // Unlocked on another computer while this one still has the lock: say so, don't re-lock silently.
      if (snap.workspace && snap.encrypted === false && usePlannerStore.getState().lockPassphrase && !unlockWarnedRef.current) {
        unlockWarnedRef.current = true;
        usePlannerStore
          .getState()
          .showToast(
            'Your sync file was unlocked on another computer, but this one still has the passphrase lock on, so it will lock the file again when it saves. To keep it unlocked, remove the lock here too (⚙ Settings → Current timetable → Passphrase lock).',
          );
      }
    },
    [patch],
  );

  const applyFileWorkspace = useCallback((ws: PlannerWorkspace) => {
    usePlannerStore.getState().replaceWorkspace(ws);
    syncedRevRef.current = usePlannerStore.getState().dirtyRevision;
    noteSynced(ws.updatedAt);
  }, []);

  /** Before an explicit open or link replaces this device's timetables: keep them in Saved versions. */
  const keepCopyFirst = async () => {
    const st = usePlannerStore.getState();
    if (isUntouchedDemo(st.workspace)) return; // the Demo is always there anyway: don't use up a slot
    await saveVersion(st.workspace, 'before-restore', st.lockPassphrase);
  };

  const fail = useCallback(
    (err: unknown) => {
      activeRef.current = false;
      const notAllowed = err instanceof DOMException && err.name === 'NotAllowedError';
      patch({ status: notAllowed ? 'needs-permission' : 'error', error: describeError(err) });
    },
    [patch],
  );

  const enterConflict = useCallback(
    (fileWs: PlannerWorkspace | null, modified: number) => {
      activeRef.current = false;
      knownModifiedRef.current = modified;
      patch({ status: 'conflict', conflictFileWorkspace: fileWs, error: null });
    },
    [patch],
  );

  /** Write the current workspace to the file. */
  const writeNow = useCallback(async () => {
    const handle = handleRef.current;
    if (!handle) return;
    const { workspace, dirtyRevision: rev } = usePlannerStore.getState();
    patch({ status: 'saving' });
    const res = await writeSyncFile(handle, workspace, passphrase(), linksRef.current);
    knownModifiedRef.current = res.lastModified;
    linksRef.current = res.linkedApps;
    syncedRevRef.current = rev;
    noteSynced(workspace.updatedAt);
    activeRef.current = true;
    patch({
      status: 'idle',
      lastSavedAt: res.savedBy.at,
      lastSavedBy: res.savedBy,
      linkedApps: res.linkedApps,
      error: null,
      conflictFileWorkspace: null,
    });
  }, [patch]);

  /**
   * After opening or linking: if this app hasn't signed the file yet, sign it now (the planner
   * itself is written back unchanged), so "Linked: web browser + Mac app + phone" shows without an edit.
   */
  const signIfNeeded = useCallback(async () => {
    const handle = handleRef.current;
    if (!handle || !activeRef.current) return;
    const mine = linksRef.current[thisApp(handle)];
    const stale = !mine || (handle.path ? linksRef.current.mac?.path !== shortSyncPath(handle.path) : false);
    if (!stale) return;
    // Only sign the copy just read: if another device saved meanwhile, the next check picks that up.
    if ((await getSyncFileLastModified(handle)) !== knownModifiedRef.current) return;
    await writeNow();
  }, [writeNow]);

  /** Auto-save path: refuses to overwrite changes another device synced into the file. */
  const saveNow = useCallback(async (always = false) => {
    if (!activeRef.current || !handleRef.current || (!always && !hasUnsavedChanges())) return;
    if (usePlannerStore.getState().locked) return; // locked from another tab: only the demo is in memory
    if (busyRef.current) {
      pendingRef.current = true;
      return;
    }
    busyRef.current = true;
    try {
      const handle = handleRef.current;
      await assertSyncFileExists(handle);
      const current = await getSyncFileLastModified(handle);
      if (knownModifiedRef.current !== null && current !== knownModifiedRef.current) {
        const snap = await readSyncFile(handle, passphrase());
        noteSnap(snap);
        const { workspace: mine, dirtyRevision: rev } = usePlannerStore.getState();
        if (!always && fileIsThisCopy(snap, mine.updatedAt, !!passphrase())) {
          // Another tab already saved this same copy to the file
          knownModifiedRef.current = snap.lastModified;
          syncedRevRef.current = rev;
          noteSynced(mine.updatedAt);
          return;
        }
        if (!fileUnchangedSince(snap.workspace, syncedStampRef.current) && !fileUnchangedSince(snap.workspace, mine.updatedAt ?? null)) {
          enterConflict(snap.workspace, snap.lastModified);
          return;
        }
        // Only the file's time moved (e.g. Google Drive after an upload): nobody else saved, so save.
        knownModifiedRef.current = snap.lastModified;
      }
      await writeNow();
    } catch (err) {
      fail(err);
    } finally {
      busyRef.current = false;
      if (pendingRef.current) {
        pendingRef.current = false;
        void saveNow();
      }
    }
  }, [enterConflict, fail, noteSnap, writeNow]);

  /** A check or load of the file is over: save edits made meanwhile, which found the file busy or not ready yet. */
  const doneWithFile = useCallback(() => {
    busyRef.current = false;
    pendingRef.current = false;
    void saveNow(); // does nothing when there is nothing new
  }, [saveNow]);

  /** Bring file and browser in step, newest copy wins. Used on app open and after reconnecting. */
  const reconcile = useCallback(async () => {
    const handle = handleRef.current;
    if (!handle) return;
    busyRef.current = true;
    try {
      await assertSyncFileExists(handle);
      const snap = await readSyncFile(handle, passphrase());
      noteSnap(snap);
      knownModifiedRef.current = snap.lastModified;
      const base = await loadSyncBase();
      const local = usePlannerStore.getState().workspace; // read last: nothing typed while waiting is missed
      const winner = reconcileDecision(local, snap.workspace, base);
      if (winner === 'conflict') {
        // Both changed since they last matched (e.g. edits made while the file was out of reach),
        // or only the file changed but to an older copy (a cloud app put back an old version).
        enterConflict(snap.workspace, snap.lastModified);
        usePlannerStore
          .getState()
          .showToast(
            snap.workspace && pickNewerCopy(local, snap.workspace) === 'local' && (local.updatedAt ?? '') === base
              ? `Your sync file now holds an older copy than ${thisDevice().toLowerCase()}. ${chooseHint()}`
              : `${thisDevice()} and your sync file both have changes. ${chooseHint()}`,
          );
        return;
      }
      activeRef.current = true;
      if (winner === 'file' && snap.workspace) {
        applyFileWorkspace(snap.workspace);
        usePlannerStore.getState().showToast('Loaded the latest version from your sync file.');
        patch({ status: 'idle', error: null });
        await signIfNeeded();
      } else if (winner === 'local') {
        await writeNow();
      } else {
        syncedRevRef.current = usePlannerStore.getState().dirtyRevision;
        noteSynced(local.updatedAt);
        patch({ status: 'idle', error: null });
        await signIfNeeded();
      }
    } catch (err) {
      fail(err);
    } finally {
      doneWithFile();
    }
  }, [applyFileWorkspace, doneWithFile, enterConflict, fail, noteSnap, patch, signIfNeeded, writeNow]);

  const adoptHandle = useCallback(
    async (handle: SyncFileHandle) => {
      handleRef.current = handle;
      await rememberHandle(handle);
      patch({ fileName: handle.name, filePath: handle.path ?? null });
    },
    [patch],
  );

  // On startup (after IndexedDB hydrate & passphrase unlock): reconnect to the remembered file.
  useEffect(() => {
    if (!hydrated || locked) return;
    let cancelled = false;
    void (async () => {
      const desktop = await getDesktopApp();
      if (cancelled) return;
      if (desktop) {
        desktopRef.current = desktop;
        patch({ desktopMode: true });
        setState((st) => (st.status === 'unsupported' ? { ...st, status: 'unlinked' } : st));
      }
      const [handle, place, macSeen] = await Promise.all([loadRememberedHandle(), loadSyncPlace(), loadMacSeen()]);
      if (cancelled) return;
      if (place) patch({ webPlace: place });
      if (macSeen && !desktop) {
        macSeenRef.current = macSeen;
        patch({ macSeen });
      }
      if (!handle) {
        patch({ startupDone: true });
        return;
      }
      handleRef.current = handle;
      patch({ fileName: handle.name, filePath: handle.path ?? null });
      try {
        const perm = await checkPermission(handle);
        if (cancelled) return;
        if (perm === 'granted') await reconcile();
        else patch({ status: 'needs-permission', error: null });
      } catch (err) {
        fail(err);
      }
      if (!cancelled) patch({ startupDone: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, locked, patch, reconcile, fail]);

  // Debounced auto-save after every edit.
  useEffect(() => {
    if (!activeRef.current || dirtyRevision === syncedRevRef.current) return;
    const t = setTimeout(() => void saveNow(), SAVE_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [dirtyRevision, saveNow]);

  // When returning to the tab, pick up anything another device synced into the file.
  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const handle = handleRef.current;
      if (!activeRef.current || !handle || busyRef.current || usePlannerStore.getState().locked) return;
      busyRef.current = true;
      try {
        await assertSyncFileExists(handle);
        const current = await getSyncFileLastModified(handle);
        if (current === knownModifiedRef.current) return;
        const snap = await readSyncFile(handle, passphrase());
        noteSnap(snap);
        if (fileUnchangedSince(snap.workspace, syncedStampRef.current)) {
          // Same copy as last time, only its time moved: nothing to load, and any edits here just save.
          knownModifiedRef.current = snap.lastModified;
          return;
        }
        const { workspace: mine, dirtyRevision: rev } = usePlannerStore.getState();
        if (fileIsThisCopy(snap, mine.updatedAt, !!passphrase())) {
          // Another tab already saved this same copy to the file
          knownModifiedRef.current = snap.lastModified;
          syncedRevRef.current = rev;
          noteSynced(mine.updatedAt);
          return;
        }
        if (hasUnsavedChanges()) {
          enterConflict(snap.workspace, snap.lastModified);
        } else {
          const newer = snap.workspace ? pickNewerCopy(usePlannerStore.getState().workspace, snap.workspace) : 'same';
          if (newer === 'file' && snap.workspace) {
            knownModifiedRef.current = snap.lastModified;
            applyFileWorkspace(snap.workspace);
            usePlannerStore.getState().showToast('Loaded newer changes from your sync file.');
          } else if (newer === 'local') {
            // The file now holds an OLDER copy (e.g. a cloud app put back an old version): ask, never roll back.
            enterConflict(snap.workspace, snap.lastModified);
            usePlannerStore
              .getState()
              .showToast(`Your sync file now holds an older copy. ${chooseHint()}`);
          } else {
            knownModifiedRef.current = snap.lastModified;
          }
        }
      } catch (err) {
        fail(err);
      } finally {
        doneWithFile();
      }
    };
    const onVis = () => void check();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
    };
  }, [applyFileWorkspace, doneWithFile, enterConflict, fail, noteSnap]);

  // Turning the passphrase lock on or off: re-read the file at once (e.g. a file locked on another
  // computer opens as soon as the same lock is on here), instead of waiting for a click on Reconnect.
  const lockRef = useRef(lockPassphrase);
  useEffect(() => {
    if (lockRef.current === lockPassphrase) return;
    lockRef.current = lockPassphrase;
    unlockWarnedRef.current = false;
    if (lockedOpenRef.current) return; // a newly picked locked file opens instead (below)
    if (statusRef.current === 'error' && handleRef.current && !busyRef.current) void reconcile();
  }, [lockPassphrase, reconcile]);

  // Best-effort save when the tab is hidden or closed.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void saveNow();
    };
    const onPageHide = () => void saveNow();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [saveNow]);

  // ---- User actions (each called from a click, which the browser requires) ----

  const createFile = useCallback(async () => {
    try {
      const handle = await pickNewSyncFile();
      await adoptHandle(handle);
      linksRef.current = {}; // a fresh file: no app has signed it yet
      knownModifiedRef.current = null;
      await writeNow();
      usePlannerStore.getState().showToast(`Linked ${handle.name} — changes now save there automatically.`);
    } catch (err) {
      if (!isPickerCancel(err)) fail(err);
    }
  }, [adoptHandle, fail, writeNow]);

  /** Website/phone: use a file just picked (or a locked one, once the passphrase lock is on). */
  const openHandle = useCallback(
    async (handle: SyncFileHandle) => {
      const snap = await readSyncFile(handle, passphrase());
      noteSnap(snap);
      const localNewer = !!snap.workspace && pickNewerCopy(usePlannerStore.getState().workspace, snap.workspace) === 'local';
      // Opening a file means "use what's in it" (e.g. setting up a second computer): keep a copy of this browser's first.
      if (snap.workspace && !localNewer) await keepCopyFirst();
      await adoptHandle(handle);
      knownModifiedRef.current = snap.lastModified;
      activeRef.current = true;
      if (snap.workspace) {
        if (localNewer) {
          // This browser has newer edits than the file: don't drop them without asking.
          enterConflict(snap.workspace, snap.lastModified);
          usePlannerStore
            .getState()
            .showToast(`${isPhoneDevice() ? 'This phone' : 'This browser'} has newer changes than that file. Choose which copy to keep.`);
          return;
        }
        applyFileWorkspace(snap.workspace);
        patch({ status: 'idle', error: null, conflictFileWorkspace: null });
        usePlannerStore.getState().showToast(`Opened ${handle.name} — changes now save there automatically.`);
        await signIfNeeded();
      } else {
        await writeNow();
      }
    },
    [adoptHandle, applyFileWorkspace, enterConflict, noteSnap, patch, signIfNeeded, writeNow],
  );

  const openExistingFile = useCallback(async () => {
    try {
      const handle = await pickExistingSyncFile();
      if (!(await askPermission(handle))) {
        patch({ status: 'needs-permission', fileName: handle.name });
        return;
      }
      lockedOpenRef.current = null;
      try {
        await openHandle(handle);
      } catch (err) {
        // A passphrase-locked file: remember it, so turning on the same lock opens it straight away.
        if (err instanceof SyncFileLockedError) {
          lockedOpenRef.current = handle;
          patch({ fileName: handle.name });
        }
        throw err;
      }
    } catch (err) {
      if (!isPickerCancel(err)) fail(err);
    }
  }, [fail, openHandle, patch]);

  // The passphrase lock was turned on after picking a locked file: open that file now.
  useEffect(() => {
    const handle = lockedOpenRef.current;
    if (!lockPassphrase || !handle || busyRef.current) return;
    lockedOpenRef.current = null;
    void openHandle(handle).catch((err: unknown) => fail(err));
  }, [lockPassphrase, openHandle, fail]);

  const reconnect = useCallback(async () => {
    const handle = handleRef.current;
    if (!handle) return;
    try {
      if (await askPermission(handle)) await reconcile();
      else patch({ status: 'needs-permission' });
    } catch (err) {
      fail(err);
    }
  }, [fail, patch, reconcile]);

  const findFolders = useCallback(async () => {
    const d = desktopRef.current;
    if (!d) return;
    try {
      const perm = (await d.permissions?.request(['full-access']))?.['full-access'];
      if (perm !== 'granted') {
        patch({ error: 'MVPlanner needs file access to find your cloud folders. Allow it when asked.' });
        return;
      }
      patch({ cloudFolders: await findCloudFolders(d), error: null });
    } catch (err) {
      fail(err);
    }
  }, [fail, patch]);

  const linkFile = useCallback(
    async (path: string) => {
      const d = desktopRef.current;
      if (!d) return;
      try {
        const target = pathTarget(d, path);
        if (!(await askPermission(target))) {
          patch({ status: 'needs-permission', error: 'File access was not allowed.' });
          return;
        }
        const snap = await readSyncFile(target, passphrase());
        noteSnap(snap);
        await adoptHandle(target);
        patch({ folderChoice: null });
        knownModifiedRef.current = snap.lastModified;
        if (snap.workspace) {
          if (pickNewerCopy(usePlannerStore.getState().workspace, snap.workspace) === 'local') {
            // This Mac has newer edits than the file: don't drop them without asking.
            enterConflict(snap.workspace, snap.lastModified);
            usePlannerStore
              .getState()
              .showToast('This Mac has newer changes than that file. Choose which copy to keep.');
            return;
          }
          // A file is already there (e.g. saved by the website): use what's in it, after keeping a copy.
          await keepCopyFirst();
          activeRef.current = true;
          applyFileWorkspace(snap.workspace);
          patch({ status: 'idle', error: null, conflictFileWorkspace: null });
          usePlannerStore.getState().showToast(`Linked ${target.name} and loaded it.`);
          await signIfNeeded();
        } else {
          activeRef.current = true;
          await writeNow();
          usePlannerStore.getState().showToast('Sync file created — changes now save there automatically.');
        }
      } catch (err) {
        fail(err);
      }
    },
    [adoptHandle, applyFileWorkspace, enterConflict, fail, noteSnap, patch, signIfNeeded, writeNow],
  );

  const linkFolder = useCallback(
    async (input: string) => {
      const d = desktopRef.current;
      if (!d) return;
      const folder = input.trim().replace(/\/+$/, '');
      if (/\.json$/i.test(folder)) return linkFile(folder);
      try {
        if ((await d.permissions?.request(['full-access']))?.['full-access'] !== 'granted') {
          patch({ status: 'needs-permission', error: 'File access was not allowed.' });
          return;
        }
        const newPath = syncPathIn(folder);
        const files = await findSyncFiles(d, folder);
        if (files.length === 0) return linkFile(newPath);
        patch({ folderChoice: { folder, files, newPath }, error: null });
      } catch (err) {
        fail(err);
      }
    },
    [fail, linkFile, patch],
  );

  const cancelFolderChoice = useCallback(() => patch({ folderChoice: null }), [patch]);

  const dismissWrongFile = useCallback(() => {
    macSeenRef.current = null;
    void rememberMacSeen(null);
    patch({ macSeen: null, maybeWrongFile: false });
  }, [patch]);

  const setWebPlace = useCallback(
    (place: string | null) => {
      patch({ webPlace: place });
      void rememberSyncPlace(place);
    },
    [patch],
  );

  // Opens the sync file's folder in Finder. Opening the folder (the way Print opens its pages)
  // works in the Mac app; "reveal this file" was ignored there, so it is only a fallback.
  const revealFile = useCallback(async () => {
    const path = handleRef.current?.path;
    const shell = desktopRef.current?.shell;
    if (!path) return;
    const folder = path.replace(/\/[^/]+$/, '');
    try {
      if (!shell?.openPath) throw new Error('no openPath');
      await shell.openPath(folder);
      return;
    } catch {
      /* try the next way */
    }
    try {
      if (!shell?.showItemInFolder) throw new Error('no showItemInFolder');
      await shell.showItemInFolder(path);
    } catch {
      usePlannerStore.getState().showToast(`Couldn’t open Finder. Your sync file is in ${folder}`);
    }
  }, []);

  const unlink = useCallback(async () => {
    activeRef.current = false;
    lockedOpenRef.current = null;
    handleRef.current = null;
    knownModifiedRef.current = null;
    linksRef.current = {};
    await forgetHandle();
    patch({
      status: desktopRef.current || isFileSyncSupported() ? 'unlinked' : 'unsupported',
      fileName: null,
      filePath: null,
      error: null,
      conflictFileWorkspace: null,
      lastSavedAt: null,
      lastSavedBy: null,
      linkedApps: {},
      webPlace: null,
      folderChoice: null,
      maybeWrongFile: false,
    });
  }, [patch]);

  const resolveConflict = useCallback(
    async (keep: 'mine' | 'file') => {
      try {
        // Another device may have saved again since the question came up: use the file as it is now.
        const theirs = await fileCopyNow(handleRef.current, passphrase(), state.conflictFileWorkspace);
        if (theirs.modified !== null) knownModifiedRef.current = theirs.modified;
        if (keep === 'file') {
          // The file is empty or gone: never write this copy when the file's copy was chosen.
          if (!theirs.workspace) throw new DOMException('The sync file is empty or missing.', 'NotFoundError');
          await keepCopyFirst();
          applyFileWorkspace(theirs.workspace);
          activeRef.current = true;
          patch({ status: 'idle', conflictFileWorkspace: null, error: null });
          await signIfNeeded();
        } else {
          // The file's copy is about to be overwritten: keep it in Saved versions so neither choice loses work.
          if (theirs.workspace && !isUntouchedDemo(theirs.workspace)) await saveVersion(theirs.workspace, 'before-restore', passphrase());
          await writeNow(); // overwrite the file with this browser's copy
        }
      } catch (err) {
        fail(err);
      }
    },
    [applyFileWorkspace, fail, patch, signIfNeeded, state.conflictFileWorkspace, writeNow],
  );

  return {
    ...state,
    createFile,
    openExistingFile,
    reconnect,
    unlink,
    saveNow,
    saveNowAlways: () => saveNow(true),
    resolveConflict,
    findCloudFolders: findFolders,
    linkFolder,
    linkFile,
    cancelFolderChoice,
    dismissWrongFile,
    setWebPlace,
    revealFile,
  };
}
