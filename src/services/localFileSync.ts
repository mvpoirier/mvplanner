// Linked sync file: saves the workspace to a .json file the teacher picks on their own computer
// (File System Access API). If that file lives in a folder synced by OneDrive / Dropbox / iCloud /
// Google Drive for desktop, the cloud copy happens with no sign-in from MVPlanner at all.
// Supported in Chromium browsers (Chrome, Edge, Brave, Arc…), including Chrome on Android 132+,
// where the file can sit in the Google Drive, OneDrive or Dropbox app. Other browsers get manual buttons.

import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';
import type { PlannerWorkspace } from '../types/planner';
import { decryptJSON, encryptJSON, isEncryptedEnvelope } from '../store/cryptoLock';
import { errCode, getDesktopApp, type DesktopApi } from '../platform/desktop';

const HANDLE_IDB_KEY = 'mvplanner-linked-file-handle';
/** The workspace's updatedAt stamp when this device and the sync file last matched. */
const SYNC_BASE_IDB_KEY = 'mvplanner-sync-base';
export const SYNC_FILE_SUGGESTED_NAME = 'mvplanner-workspace.json';

// Minimal typings for the parts of the File System Access API that TypeScript's DOM lib lacks.
type PermissionMode = { mode: 'read' | 'readwrite' };
interface BrowserFileHandle extends FileSystemFileHandle {
  queryPermission(desc: PermissionMode): Promise<PermissionState>;
  requestPermission(desc: PermissionMode): Promise<PermissionState>;
  createWritable(): Promise<FileSystemWritableFileStream>;
}

/**
 * Where the sync file lives: a file the person picked in the browser (File System Access API),
 * or a path on disk when MVPlanner runs as the installed Mac app.
 */
export interface SyncFileHandle {
  kind: 'handle' | 'path';
  name: string;
  /** Path on disk (Mac app only). */
  path?: string;
  queryPermission(): Promise<PermissionState>;
  /** Must be called from a click: browsers and the Mac app both require a user gesture. */
  requestPermission(): Promise<PermissionState>;
  lastModified(): Promise<number>;
  readText(): Promise<string>;
  writeText(text: string): Promise<void>;
  /** What to keep in IndexedDB to find this file again next time. */
  persisted(): unknown;
}

export function wrapBrowserHandle(h: BrowserFileHandle): SyncFileHandle {
  return {
    kind: 'handle',
    name: h.name,
    queryPermission: () => h.queryPermission({ mode: 'readwrite' }),
    requestPermission: async () =>
      (await h.queryPermission({ mode: 'readwrite' })) === 'granted'
        ? 'granted'
        : h.requestPermission({ mode: 'readwrite' }),
    lastModified: async () => (await h.getFile()).lastModified,
    readText: async () => (await h.getFile()).text(),
    writeText: async (text) => {
      const w = await h.createWritable();
      await w.write(text);
      await w.close();
    },
    persisted: () => h,
  };
}

/** Mac app: a plain path, read and written directly — no picker, no re-prompt after restarts. */
export function pathTarget(d: DesktopApi, path: string): SyncFileHandle {
  const fs = d.fs!;
  const toPerm = (st: string): PermissionState =>
    st === 'granted' ? 'granted' : st === 'prompt' ? 'prompt' : 'denied';
  return {
    kind: 'path',
    name: path.split('/').pop() || path,
    path,
    queryPermission: async () => toPerm((await d.permissions?.state('full-access')) ?? 'denied'),
    requestPermission: async () => toPerm((await d.permissions?.request(['full-access']))?.['full-access'] ?? 'denied'),
    lastModified: async () => {
      try {
        return (await fs.stat(path)).mtimeMs;
      } catch (err) {
        if (errCode(err) === 'ENOENT') return 0;
        throw err;
      }
    },
    readText: async () => {
      try {
        return await fs.readFile(path, 'utf8');
      } catch (err) {
        if (errCode(err) === 'ENOENT') return '';
        throw err;
      }
    },
    writeText: async (text) => {
      await fs.mkdir(path.slice(0, path.lastIndexOf('/')), { recursive: true });
      // Write beside, then swap in, so a cloud app never syncs a half-written file.
      const tmp = `${path}.saving`;
      await fs.writeFile(tmp, text, 'utf8');
      await fs.rename(tmp, path);
    },
    persisted: () => ({ kind: 'path', path }),
  };
}
interface PickerOptions {
  suggestedName?: string;
  id?: string;
  types?: { description: string; accept: Record<string, string[]> }[];
  excludeAcceptAllOption?: boolean;
}
type FsWindow = Window & {
  showSaveFilePicker?: (opts?: PickerOptions) => Promise<BrowserFileHandle>;
  showOpenFilePicker?: (opts?: PickerOptions & { multiple?: boolean }) => Promise<BrowserFileHandle[]>;
};

const PICKER_TYPES: PickerOptions['types'] = [
  { description: 'MVPlanner workspace', accept: { 'application/json': ['.json'] } },
];

export function isFileSyncSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as FsWindow;
  return typeof w.showSaveFilePicker === 'function' && typeof w.showOpenFilePicker === 'function';
}

/** True when the user closed the picker without choosing — not an error worth showing. */
export function isPickerCancel(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export async function pickNewSyncFile(): Promise<SyncFileHandle> {
  const w = window as FsWindow;
  return wrapBrowserHandle(
    await w.showSaveFilePicker!({
      suggestedName: SYNC_FILE_SUGGESTED_NAME,
      id: 'mvplanner-sync',
      types: PICKER_TYPES,
    }),
  );
}

export async function pickExistingSyncFile(): Promise<SyncFileHandle> {
  const w = window as FsWindow;
  const [handle] = await w.showOpenFilePicker!({
    id: 'mvplanner-sync',
    types: PICKER_TYPES,
    multiple: false,
  });
  return wrapBrowserHandle(handle);
}

export async function rememberHandle(handle: SyncFileHandle): Promise<void> {
  await idbSet(HANDLE_IDB_KEY, handle.persisted());
}

export async function loadRememberedHandle(): Promise<SyncFileHandle | null> {
  try {
    const saved = (await idbGet(HANDLE_IDB_KEY)) as unknown;
    if (!saved) return null;
    // Browser file handle (also how files linked before the Mac app existed were saved)
    if (typeof (saved as BrowserFileHandle).getFile === 'function') {
      return wrapBrowserHandle(saved as BrowserFileHandle);
    }
    const rec = saved as { kind?: string; path?: string };
    if (rec.kind === 'path' && rec.path) {
      const d = await getDesktopApp();
      return d ? pathTarget(d, rec.path) : null; // a path only means something inside the Mac app
    }
    return null;
  } catch {
    return null;
  }
}

/** Website only: where the person told us they saved the file ("Google Drive"…), as browsers hide it. */
const PLACE_IDB_KEY = 'mvplanner-sync-place';
export const SYNC_PLACE_CHOICES = ['Google Drive', 'OneDrive', 'iCloud Drive', 'Dropbox', 'this computer only'] as const;

export async function rememberSyncPlace(place: string | null): Promise<void> {
  await (place ? idbSet(PLACE_IDB_KEY, place) : idbDel(PLACE_IDB_KEY)).catch(() => undefined);
}

export async function loadSyncPlace(): Promise<string | null> {
  try {
    const v = (await idbGet(PLACE_IDB_KEY)) as string | undefined;
    return typeof v === 'string' && v ? v : null;
  } catch {
    return null;
  }
}

export async function forgetHandle(): Promise<void> {
  await idbDel(HANDLE_IDB_KEY);
  await idbDel(PLACE_IDB_KEY).catch(() => undefined);
  await idbDel(SYNC_BASE_IDB_KEY).catch(() => undefined);
}

/** Remember that this device and the file now hold the copy stamped `stamp`. */
export async function rememberSyncBase(stamp: string | undefined): Promise<void> {
  await idbSet(SYNC_BASE_IDB_KEY, stamp ?? '').catch(() => undefined);
}

export async function loadSyncBase(): Promise<string | null> {
  try {
    const v = (await idbGet(SYNC_BASE_IDB_KEY)) as string | undefined;
    return typeof v === 'string' ? v : null;
  } catch {
    return null;
  }
}

/** 'granted' | 'prompt' | 'denied'. Never shows a prompt. */
export async function checkPermission(handle: SyncFileHandle): Promise<PermissionState> {
  return handle.queryPermission();
}

/** Must be called from a click handler (browsers require a user gesture). */
export async function askPermission(handle: SyncFileHandle): Promise<boolean> {
  return (await handle.requestPermission()) === 'granted';
}

/** The three kinds of MVPlanner that can share a sync file. */
export type SyncApp = 'mac' | 'web' | 'phone';
/** Always listed in this order: web browser, Mac app, phone. */
export const SYNC_APPS: readonly SyncApp[] = ['web', 'mac', 'phone'];

/** Who wrote the sync file last: the Mac app, the website on a computer, or the website on a phone. */
export interface SyncSavedBy {
  app: SyncApp;
  /** 'Chrome', 'Edge'… (website and phone only) */
  browser?: string;
  at: string; // ISO time
}

/** The browser's everyday name, from its user agent. */
export function browserName(ua: string = globalThis.navigator?.userAgent ?? ''): string | undefined {
  // iPhone browsers all say "Safari"; their own name comes first
  if (/EdgiOS\//.test(ua)) return 'Edge';
  if (/CriOS\//.test(ua)) return 'Chrome';
  if (/FxiOS\//.test(ua)) return 'Firefox';
  if (/Edg[A]?\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/SamsungBrowser\//.test(ua)) return 'Samsung Internet';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return undefined;
}

/** True on an Android phone or iPhone (tablets and computers count as the web browser). */
export function isPhoneDevice(ua: string = globalThis.navigator?.userAgent ?? ''): boolean {
  if (/iPhone|iPod/.test(ua)) return true;
  // Android phones say "Mobile"; Android tablets leave it out.
  return /Android/.test(ua) && /Mobile/.test(ua);
}

/** Which kind of MVPlanner this copy is, for a given sync file target (a path = the Mac app). */
export function thisApp(handle: Pick<SyncFileHandle, 'path'>, ua?: string): SyncApp {
  if (handle.path) return 'mac';
  return isPhoneDevice(ua) ? 'phone' : 'web';
}

/** The stamp this copy of MVPlanner puts in the file it writes. */
export function savedByThis(
  handle: Pick<SyncFileHandle, 'path'>,
  at: string = new Date().toISOString(),
  ua?: string,
): SyncSavedBy {
  const app = thisApp(handle, ua);
  if (app === 'mac') return { app, at };
  const browser = browserName(ua);
  return browser ? { app, browser, at } : { app, at };
}

/** "the Mac app" / "the web browser (Chrome)" / "the phone (Chrome)" */
export function describeSaver(by: SyncSavedBy): string {
  if (by.app === 'mac') return 'the Mac app';
  const who = by.app === 'phone' ? 'the phone' : 'the web browser';
  return by.browser ? `${who} (${by.browser})` : who;
}

/**
 * Every app that has saved this file, kept in the file itself (v1.15.2+; phone v1.19.0+), so each
 * app can show which of the web browser, Mac app and phone share it. The Mac app's entry carries
 * its full path, which the website can't learn any other way (browsers hide where a picked file lives).
 */
export interface SyncLinkedApps {
  mac?: { at: string; path?: string };
  web?: { at: string; browser?: string };
  phone?: { at: string; browser?: string };
}

const isApp = (v: unknown): v is SyncApp => v === 'mac' || v === 'web' || v === 'phone';

/** Reads the "saved by" stamp and app signatures off a file's workspace (older files have none). */
export function takeSavedBy(ws: PlannerWorkspace | null): {
  workspace: PlannerWorkspace | null;
  savedBy: SyncSavedBy | null;
  linkedApps: SyncLinkedApps;
} {
  if (!ws) return { workspace: null, savedBy: null, linkedApps: {} };
  const { savedBy, linkedApps, ...rest } = ws as PlannerWorkspace & { savedBy?: SyncSavedBy; linkedApps?: SyncLinkedApps };
  const ok = !!savedBy && isApp(savedBy.app) && typeof savedBy.at === 'string';
  const links: SyncLinkedApps = {};
  if (linkedApps?.mac && typeof linkedApps.mac.at === 'string') {
    links.mac = { at: linkedApps.mac.at, ...(typeof linkedApps.mac.path === 'string' ? { path: linkedApps.mac.path } : {}) };
  }
  for (const app of ['web', 'phone'] as const) {
    const e = linkedApps?.[app];
    if (e && typeof e.at === 'string') links[app] = { at: e.at, ...(typeof e.browser === 'string' ? { browser: e.browser } : {}) };
  }
  // Files saved before v1.15.2 still say who saved last: count that app as linked.
  if (ok && !links[savedBy.app]) {
    links[savedBy.app] = savedBy.app === 'mac' ? { at: savedBy.at } : { at: savedBy.at, ...(savedBy.browser ? { browser: savedBy.browser } : {}) };
  }
  return { workspace: rest as PlannerWorkspace, savedBy: ok ? savedBy : null, linkedApps: links };
}

/** The Mac user name stays out of the sync file: /Users/<name>/... travels as ~/... (the cloud place still reads the same). */
export function shortSyncPath(path: string): string {
  return path.replace(/^\/Users\/[^/]+\//, '~/');
}

/** Adds (or refreshes) this app's signature. */
export function signLinkedApps(prior: SyncLinkedApps, by: SyncSavedBy, path?: string): SyncLinkedApps {
  return by.app === 'mac'
    ? { ...prior, mac: { at: by.at, ...(path ? { path: shortSyncPath(path) } : {}) } }
    : { ...prior, [by.app]: { at: by.at, ...(by.browser ? { browser: by.browser } : {}) } };
}

/**
 * The Google account a Mac path is in: Google Drive for desktop makes one folder per account,
 * `~/Library/CloudStorage/GoogleDrive-you@school.org/…`. Null for other places.
 */
export function googleAccount(path: string | null | undefined): string | null {
  const m = path?.match(/CloudStorage\/GoogleDrive-([^/]+)/);
  return m ? m[1] : null;
}

/**
 * Website and phone: the Mac path last seen signed into a linked sync file, kept (even after
 * Unlink) so a newly opened file that the Mac app has never saved can be flagged as possibly
 * the wrong file or Google account.
 */
const MAC_SEEN_IDB_KEY = 'mvplanner-sync-mac-seen';

export async function rememberMacSeen(path: string | null): Promise<void> {
  await (path ? idbSet(MAC_SEEN_IDB_KEY, path) : idbDel(MAC_SEEN_IDB_KEY)).catch(() => undefined);
}

export async function loadMacSeen(): Promise<string | null> {
  try {
    const v = (await idbGet(MAC_SEEN_IDB_KEY)) as string | undefined;
    return typeof v === 'string' && v ? v : null;
  } catch {
    return null;
  }
}

/** Everyday name of the cloud service a path on a Mac is in, or null. */
export function cloudPlaceName(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.includes('com~apple~CloudDocs')) return 'iCloud Drive';
  const cs = path.match(/CloudStorage\/([^/]+)/)?.[1];
  if (cs) {
    if (cs.startsWith('GoogleDrive')) {
      const account = googleAccount(path);
      return account ? `Google Drive (${account})` : 'Google Drive';
    }
    if (cs.startsWith('OneDrive')) return cs.replace(/^OneDrive-?/, 'OneDrive ').replace(/-/g, ' ').trim();
    if (cs.startsWith('Dropbox')) return 'Dropbox';
    if (cs.startsWith('Box')) return 'Box';
    return cs.replace(/-/g, ' ');
  }
  if (/\/Dropbox\//.test(path)) return 'Dropbox';
  if (/\/OneDrive\//.test(path)) return 'OneDrive';
  return 'this Mac';
}

export interface SyncFileSnapshot {
  /** null when the file is empty (freshly created) */
  workspace: PlannerWorkspace | null;
  lastModified: number;
  /** Which app wrote it last (null for files written before v1.12). */
  savedBy: SyncSavedBy | null;
  linkedApps: SyncLinkedApps;
  /** The file is passphrase-locked (encrypted). */
  encrypted?: boolean;
}

export class SyncFileLockedError extends Error {
  constructor() {
    super(
      'This sync file is passphrase-locked. Turn on the same passphrase lock here to open it: ⚙ Settings → Current timetable → Passphrase lock.',
    );
  }
}

export function isValidWorkspace(data: unknown): data is PlannerWorkspace {
  const ws = data as PlannerWorkspace | null;
  return !!ws && ws.schemaVersion === 1 && !!ws.binders && !!ws.binders[ws.activeBinderId];
}

/** Parse file text into a workspace (decrypting when the file is passphrase-locked). */
export async function parseSyncFileText(
  text: string,
  passphrase: string | null,
): Promise<PlannerWorkspace | null> {
  if (text.trim() === '') return null;
  let data: unknown = JSON.parse(text);
  if (isEncryptedEnvelope(data)) {
    if (!passphrase) throw new SyncFileLockedError();
    data = await decryptJSON<PlannerWorkspace>(data, passphrase);
  }
  if (!isValidWorkspace(data)) {
    throw new Error("That file isn't an MVPlanner workspace.");
  }
  return data;
}

export async function readSyncFile(
  handle: SyncFileHandle,
  passphrase: string | null,
): Promise<SyncFileSnapshot> {
  const lastModified = await handle.lastModified();
  const text = await handle.readText();
  const { workspace, savedBy, linkedApps } = takeSavedBy(await parseSyncFileText(text, passphrase));
  return { workspace, lastModified, savedBy, linkedApps, encrypted: isEncryptedText(text) };
}

function isEncryptedText(text: string): boolean {
  try {
    return text.trim() !== '' && isEncryptedEnvelope(JSON.parse(text));
  } catch {
    return false;
  }
}

/**
 * Mac app: a linked file that has gone (moved, renamed or deleted) reads as missing rather than
 * empty, so it is never quietly made again at the old place. The website's file handles already
 * throw NotFoundError themselves.
 */
export async function assertSyncFileExists(handle: SyncFileHandle): Promise<void> {
  if (handle.kind === 'path' && (await handle.lastModified()) === 0) {
    throw new DOMException('The sync file was moved or deleted.', 'NotFoundError');
  }
}

export async function getSyncFileLastModified(handle: SyncFileHandle): Promise<number> {
  return handle.lastModified();
}

/**
 * A sync file saved by hand (browsers that can't keep a file linked): signed like an automatic
 * save, with the apps from the copy last opened, so the other apps don't think it's a new file.
 */
export async function manualSyncPayload(
  workspace: PlannerWorkspace,
  passphrase: string | null,
  priorLinks: SyncLinkedApps = {},
  ua?: string,
): Promise<unknown> {
  const savedBy = savedByThis({ path: undefined }, new Date().toISOString(), ua);
  const linkedApps = signLinkedApps(priorLinks, savedBy);
  const { workspace: clean } = takeSavedBy(workspace);
  const stamped = { ...clean, savedBy, linkedApps };
  return passphrase ? encryptJSON(stamped, passphrase) : stamped;
}

/** Serialise the workspace (encrypted when a passphrase lock is on), sign it and write it. */
export async function writeSyncFile(
  handle: SyncFileHandle,
  workspace: PlannerWorkspace,
  passphrase: string | null,
  priorLinks: SyncLinkedApps = {},
): Promise<{ lastModified: number; savedBy: SyncSavedBy; linkedApps: SyncLinkedApps }> {
  const savedBy = savedByThis(handle);
  const linkedApps = signLinkedApps(priorLinks, savedBy, handle.path);
  // Never store last time's stamps inside the workspace itself.
  const { workspace: clean } = takeSavedBy(workspace);
  const stamped = { ...clean, savedBy, linkedApps };
  const payload = passphrase ? await encryptJSON(stamped, passphrase) : stamped;
  await handle.writeText(JSON.stringify(payload, null, 2));
  return { lastModified: await handle.lastModified(), savedBy, linkedApps };
}

/**
 * On open or reconnect: which copy to use. When both this device and the file changed since they
 * last matched (`base`), neither silently wins: the person is asked. Without a base (files linked
 * before v1.11), the newest copy wins as before.
 */
export function reconcileDecision(
  local: PlannerWorkspace,
  file: PlannerWorkspace | null,
  base: string | null,
): 'file' | 'local' | 'same' | 'conflict' {
  const newer = pickNewerCopy(local, file);
  if (!file || newer === 'same' || base === null) return newer;
  // Only the Demo has no save stamp (the saved plans were missing or unreadable): it never replaces the file.
  if (!local.updatedAt) return 'file';
  const localChanged = (local.updatedAt ?? '') !== base;
  const fileChanged = (file.updatedAt ?? '') !== base;
  if (localChanged && fileChanged) return 'conflict';
  // Only the file changed, but to an OLDER copy than this device's (e.g. a cloud app put back an
  // old version): never load it silently, ask which copy to keep.
  if (fileChanged) return newer === 'local' ? 'conflict' : 'file';
  if (localChanged) return newer === 'file' ? 'conflict' : 'local';
  return newer;
}

/**
 * The file's "last changed" time moved, but is its content still the copy this device last saved
 * or loaded? Cloud apps (Google Drive on Android especially) can touch a file's time after an
 * upload without changing it, so the save stamp inside the file decides, not the time.
 */
export function fileUnchangedSince(file: PlannerWorkspace | null, syncedStamp: string | null): boolean {
  return !!file && syncedStamp !== null && (file.updatedAt ?? '') === syncedStamp;
}

/**
 * The file already holds this device's own copy, locked or unlocked like here (another tab of this
 * browser saved it): nothing to load, save or ask about.
 */
export function fileIsThisCopy(
  file: Pick<SyncFileSnapshot, 'workspace' | 'encrypted'>,
  stamp: string | undefined,
  lockedHere: boolean,
): boolean {
  return fileUnchangedSince(file.workspace, stamp ?? null) && !!file.encrypted === lockedHere;
}

/**
 * A conflict can wait for hours while the other device goes on saving: the file's copy as it is now,
 * or the one first seen (`seen`) when the file is empty or damaged by now.
 */
export async function fileCopyNow(
  handle: SyncFileHandle | null,
  passphrase: string | null,
  seen: PlannerWorkspace | null,
): Promise<{ workspace: PlannerWorkspace | null; modified: number | null }> {
  if (!handle) return { workspace: seen, modified: null };
  try {
    const snap = await readSyncFile(handle, passphrase);
    return { workspace: snap.workspace ?? seen, modified: snap.lastModified };
  } catch (err) {
    if (err instanceof SyntaxError) return { workspace: seen, modified: null };
    throw err;
  }
}

const ts = (iso?: string) => (iso ? Date.parse(iso) || 0 : 0);

/**
 * Which copy should win when the app opens or a file is linked?
 * Whichever workspace was edited most recently (by its updatedAt stamp).
 */
export function pickNewerCopy(
  local: PlannerWorkspace,
  file: PlannerWorkspace | null,
): 'file' | 'local' | 'same' {
  if (!file) return 'local';
  const a = ts(local.updatedAt);
  const b = ts(file.updatedAt);
  if (a === b) return 'same';
  return b > a ? 'file' : 'local';
}

/** A sync file found on this Mac that the Mac app can link (e.g. one the website made). */
export interface SyncFileCandidate {
  path: string;
  name: string;
  /** Folder it is in, relative to the folder that was searched ('' = that folder itself). */
  where: string;
  lastModified: number;
  savedBy: SyncSavedBy | null;
  /** Passphrase-locked: contents can't be read without the passphrase. */
  locked: boolean;
}

/** Most folders and files looked at in one search, so a huge cloud folder can't stall the app. */
const MAX_SCAN_DIRS = 60;
const MAX_SCAN_FILES = 40;

/**
 * Mac app: MVPlanner sync files in `folder` and in the folders directly inside it (which covers
 * the Mac app's own MVPlanner/ folder and a file the website saved anywhere near the top).
 * Newest first. Files that aren't MVPlanner workspaces are left out.
 */
export async function findSyncFiles(d: DesktopApi, folder: string): Promise<SyncFileCandidate[]> {
  const fs = d.fs!;
  const root = folder.replace(/\/+$/, '');
  const dirs: { path: string; where: string }[] = [{ path: root, where: '' }];
  const jsonFiles: { path: string; name: string; where: string }[] = [];
  for (let i = 0; i < dirs.length && i < MAX_SCAN_DIRS; i++) {
    const dir = dirs[i];
    let entries: { name: string; isDirectory: boolean }[];
    try {
      entries = await fs.readdir(dir.path);
    } catch {
      continue;
    }
    for (const e of entries) {
      if (e.name.startsWith('.')) continue;
      if (e.isDirectory) {
        // The MVPlanner folder is looked in first, so other folders can't crowd it out.
        if (dir.where === '') {
          const sub = { path: `${dir.path}/${e.name}`, where: e.name };
          if (/^mvplanner$/i.test(e.name)) dirs.splice(1, 0, sub);
          else dirs.push(sub);
        }
      } else if (/\.json$/i.test(e.name)) {
        jsonFiles.push({ path: `${dir.path}/${e.name}`, name: e.name, where: dir.where });
      }
    }
  }
  const out: SyncFileCandidate[] = [];
  // Likely sync files first (in an MVPlanner folder, or named mvplanner…), then the rest.
  const rank = (f: { name: string; where: string }) => (/^mvplanner$/i.test(f.where) ? 0 : /^mvplanner/i.test(f.name) ? 1 : 2);
  const ordered = jsonFiles.map((f, i) => ({ f, i })).sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i).map((x) => x.f);
  for (const f of ordered.slice(0, MAX_SCAN_FILES)) {
    try {
      const data: unknown = JSON.parse(await fs.readFile(f.path, 'utf8'));
      const locked = isEncryptedEnvelope(data);
      if (!locked && !isValidWorkspace(data)) continue;
      const savedBy = locked ? null : takeSavedBy(data as PlannerWorkspace).savedBy;
      const lastModified = (await fs.stat(f.path)).mtimeMs;
      out.push({ ...f, lastModified, savedBy, locked });
    } catch {
      /* unreadable or not JSON: not a sync file */
    }
  }
  return out.sort((a, b) => b.lastModified - a.lastModified);
}
