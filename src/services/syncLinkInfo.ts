// What the Synced pill and the Sync File panel say about the linked file: where it is saved and
// whether the Mac app and the website both use it.

import { cloudPlaceName, type SyncLinkedApps, type SyncSavedBy } from './localFileSync';

export interface SyncLinkRow {
  app: 'mac' | 'web';
  label: string; // "Mac app" / "Website (Chrome)"
  at: string;
  /** This app saved the file most recently. */
  last: boolean;
}

export interface SyncLinkView {
  /** "Saved to Google Drive", "Saved on this Mac", "Saved to your sync file"… */
  title: string;
  /** "MVPlanner/mvplanner-workspace.json" (or just the file name on the website). */
  shortPath: string | null;
  /** Both the Mac app and the website have saved this file. */
  linked: boolean;
  /** The one app that uses it, when only one does. */
  onlyApp: 'mac' | 'web' | null;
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

export function appLabel(app: 'mac' | 'web', browser?: string): string {
  return app === 'mac' ? 'Mac app' : browser ? `Website (${browser})` : 'Website';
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
  const { mac, web } = i.linkedApps;
  if (mac) rows.push({ app: 'mac', label: appLabel('mac'), at: mac.at, last: false });
  if (web) rows.push({ app: 'web', label: appLabel('web', web.browser), at: web.at, last: false });
  rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const lastApp = i.lastSavedBy?.app ?? rows[0]?.app;
  for (const r of rows) r.last = rows.length > 1 && r.app === lastApp;

  return {
    title,
    shortPath,
    linked: !!mac && !!web,
    onlyApp: rows.length === 1 ? rows[0].app : null,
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
