// Saved versions: one copy of the workspace a day for the last 30 days, plus the last 10 copies
// made before a clear, restore, schedule change or delete (or by hand), kept in this device's
// app storage (IndexedDB). Encrypted with the passphrase when the local lock is on.

import { get as idbGet, set as idbSet } from 'idb-keyval';
import { parseCellKey, type AcademicYearBinder, type PlannerWorkspace } from '../types/planner';
import { allEvents } from '../engine/events';
import { decryptJSON, encryptJSON, isEncryptedEnvelope, type EncryptedEnvelope } from '../store/cryptoLock';

const KEY = 'mvplanner-saved-versions';
/** Daily copies kept (one per day). */
export const MAX_VERSIONS = 30;
/** Other copies kept (before a clear, restore, schedule change, delete, or saved by hand). */
export const MAX_OTHER_VERSIONS = 10;

export interface VersionSummary {
  lessons: number;
  notes: number;
  units: number;
  /** Tasks and events in the copy (missing in copies saved before v1.30.2). */
  tasks?: number;
  events?: number;
  /** Timetables in the copy (missing in copies saved before v1.11). */
  timetables?: number;
}
export interface SavedVersion {
  id: string;
  at: string; // ISO time
  day: string; // YYYY-MM-DD, local
  reason: 'daily' | 'manual' | 'before-clear' | 'before-restore' | 'before-schedule' | 'before-delete';
  summary: VersionSummary;
  data: PlannerWorkspace | EncryptedEnvelope;
}

export function localDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const isLessonRow = (b: AcademicYearBinder, key: string) => {
  const row = b.periods.find((p) => p.id === parseCellKey(key).periodId);
  return !row || (row.acceptsCourses && row.kind !== 'divider');
};

/** Counts across every timetable, since restoring a version replaces them all. */
export function summarise(ws: PlannerWorkspace): VersionSummary {
  const binders = Object.values(ws.binders ?? {});
  return {
    lessons: binders.reduce((n, b) => n + Object.entries(b.cellPlans).filter(([k, p]) => p.text.trim() && isLessonRow(b, k)).length, 0),
    notes: binders.reduce(
      (n, b) =>
        n +
        // Break and lunch notes live with the plans but are notes, not lessons
        Object.entries(b.cellPlans).filter(([k, p]) => p.text.trim() && !isLessonRow(b, k)).length +
        (b.notesMerged
          ? (b.tasks ?? []).filter((t) => t.note).length
          : Object.values(b.weeklyNotes ?? {}).reduce((m, list) => m + list.length, 0) + (b.pinnedNotes ?? []).length),
      0,
    ),
    units: binders.reduce((n, b) => n + Object.keys(b.units ?? {}).length, 0),
    tasks: binders.reduce((n, b) => n + (b.tasks ?? []).filter((t) => !t.note && !t.doneAt).length, 0),
    events: binders.reduce((n, b) => n + allEvents(b).length, 0),
    timetables: binders.length,
  };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "12 lessons planned · 1 note · 0 units", plus the timetable count when known. */
export function formatSummary(s: VersionSummary): string {
  return [
    s.timetables !== undefined ? plural(s.timetables, 'timetable') : '',
    `${plural(s.lessons, 'lesson')} planned`,
    plural(s.notes, 'note'),
    plural(s.units, 'unit'),
    ...(s.tasks !== undefined ? [plural(s.tasks, 'task')] : []),
    ...(s.events !== undefined ? [plural(s.events, 'event')] : []),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Keeps the newest daily copy of each of the last MAX_VERSIONS days, and the newest MAX_OTHER_VERSIONS others. */
export function prune(list: SavedVersion[]): SavedVersion[] {
  const sorted = [...list].sort((a, b) => b.at.localeCompare(a.at));
  const out: SavedVersion[] = [];
  const dailySeen = new Set<string>();
  let others = 0;
  for (const v of sorted) {
    if (v.reason === 'daily') {
      if (dailySeen.has(v.day) || dailySeen.size >= MAX_VERSIONS) continue;
      dailySeen.add(v.day);
    } else {
      if (others >= MAX_OTHER_VERSIONS) continue;
      others++;
    }
    out.push(v);
  }
  return out;
}

export async function listVersions(): Promise<SavedVersion[]> {
  try {
    return ((await idbGet(KEY)) as SavedVersion[] | undefined) ?? [];
  } catch {
    return [];
  }
}

export async function saveVersion(
  ws: PlannerWorkspace,
  reason: SavedVersion['reason'],
  passphrase: string | null,
): Promise<void> {
  const now = new Date();
  const copy = structuredClone(ws);
  const v: SavedVersion = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    at: now.toISOString(),
    day: localDay(now),
    reason,
    summary: summarise(copy),
    data: passphrase ? await encryptJSON(copy, passphrase) : copy,
  };
  await idbSet(KEY, prune([v, ...(await listVersions())]));
}

/** Saves today's daily copy if there isn't one yet. */
export async function ensureDailyVersion(ws: PlannerWorkspace, passphrase: string | null): Promise<boolean> {
  const today = localDay();
  const list = await listVersions();
  if (list.some((v) => v.reason === 'daily' && v.day === today)) return false;
  await saveVersion(ws, 'daily', passphrase);
  return true;
}

export async function readVersion(v: SavedVersion, passphrase: string | null): Promise<PlannerWorkspace> {
  if (isEncryptedEnvelope(v.data)) {
    if (!passphrase) {
      throw new Error(
        'This copy was saved while the passphrase lock was on. Turn the lock on again with the same passphrase to open it.',
      );
    }
    try {
      return await decryptJSON<PlannerWorkspace>(v.data, passphrase);
    } catch {
      throw new Error('This copy was saved with a different passphrase, so it can’t be opened with the current one.');
    }
  }
  return structuredClone(v.data);
}

/**
 * A saved copy ready to restore: stamped with the current time so the sync file and other
 * computers treat the restore as the newest edit instead of an old copy.
 */
export function asRestored(ws: PlannerWorkspace, now = new Date()): PlannerWorkspace {
  return { ...ws, updatedAt: now.toISOString() };
}
