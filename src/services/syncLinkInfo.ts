// What the Synced pill and the Sync File panel say about the linked file: where it is saved and
// which of the web browser, Mac app and phone use it.

import { cloudPlaceName, SYNC_APPS, type SyncApp, type SyncLinkedApps, type SyncSavedBy } from './localFileSync';

export interface SyncLinkRow {
  app: SyncApp;
  label: string; // "Web browser (Chrome)" / "Mac app" / "Phone (Chrome)"
  at: string;
  /** This app saved the file most recently. */
  last: boolean;
}

export interface SyncLinkView {
  /** "Saved to Google Drive", "Saved on this Mac", "Saved to your sync file"… */
  title: string;
  /** "MVPlanner/mvplanner-workspace.json" (or just the file name on the website). */
  shortPath: string | null;
  /** Two or more of the web browser, Mac app and phone have saved this file. */
  linked: boolean;
  /** The one app that uses it, when only one does. */
  onlyApp: SyncApp | null;
  /** Apps that haven't saved this file yet (shown as "not linked yet"), in badge order. */
  missing: SyncApp[];
  /** "Linked: web browser + Mac app + phone" / "Only the phone uses this file" / null. */
  linkText: string | null;
  /** Apps that have saved the file, most recent first. */
  rows: SyncLinkRow[];
  /** Website: no way to tell where the file is yet, so ask the person once. */
  askPlace: boolean;
  /** Full path on the Mac, when known (the Mac app's own, or the one it signed into the file). */
  macPath: string | null;
  /** The place shown is what the person told the website (not read from the Mac app). */
  placeFromPerson: boolean;
}

export interface SyncLinkInput {
  desktopMode: boolean;
  filePath: string | null;
  fileName: string | null;
  linkedApps: SyncLinkedApps;
  lastSavedBy: SyncSavedBy | null;
  webPlace: string | null;
}

/** Stored when the person chose not to say where the website's file is (so we don't ask again). */
export const SKIPPED_PLACE = 'skipped';

const lastTwo = (path: string) => path.split('/').slice(-2).join('/');

/** Short lower-case names for the "Linked: …" line. */
export const APP_SHORT: Record<SyncApp, string> = { web: 'web browser', mac: 'Mac app', phone: 'phone' };

export function appLabel(app: SyncApp, browser?: string): string {
  if (app === 'mac') return 'Mac app';
  const name = app === 'phone' ? 'Phone' : 'Web browser';
  return browser ? `${name} (${browser})` : name;
}

export function syncLinkView(i: SyncLinkInput): SyncLinkView {
  const macPath = i.desktopMode ? i.filePath : (i.linkedApps.mac?.path ?? null);
  const told = i.webPlace === SKIPPED_PLACE ? null : i.webPlace;
  const place = macPath ? cloudPlaceName(macPath) : i.desktopMode ? null : told;
  const title = !place
    ? 'Saved to your sync file'
    : place === 'this Mac'
      ? 'Saved on this Mac'
      : place === 'this computer only'
        ? 'Saved on this computer'
        : `Saved to ${place}`;
  // The website's own name for the file wins if it differs (it is the file it actually linked).
  const shortPath = macPath && (i.desktopMode || !i.fileName || macPath.endsWith(`/${i.fileName}`)) ? lastTwo(macPath) : i.fileName;

  const rows: SyncLinkRow[] = [];
  for (const app of SYNC_APPS) {
    const e = i.linkedApps[app];
    if (e) rows.push({ app, label: appLabel(app, 'browser' in e ? e.browser : undefined), at: e.at, last: false });
  }
  const used = SYNC_APPS.filter((a) => i.linkedApps[a]);
  const missing = SYNC_APPS.filter((a) => !i.linkedApps[a]);
  rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const lastApp = i.lastSavedBy?.app ?? rows[0]?.app;
  for (const r of rows) r.last = rows.length > 1 && r.app === lastApp;

  return {
    title,
    shortPath,
    linked: used.length >= 2,
    onlyApp: used.length === 1 ? used[0] : null,
    missing,
    linkText:
      used.length >= 2
        ? `Linked: ${used.map((a) => APP_SHORT[a]).join(' + ')}`
        : used.length === 1
          ? `Only the ${APP_SHORT[used[0]]} uses this file`
          : null,
    rows,
    askPlace: !i.desktopMode && !!i.fileName && !macPath && !i.webPlace,
    macPath,
    placeFromPerson: !macPath && !!told,
  };
}

/** "7:29 PM" today, otherwise "2 Dec, 7:29 PM". */
export function whenSaved(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const t = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === now.toDateString() ? t : `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${t}`;
}
