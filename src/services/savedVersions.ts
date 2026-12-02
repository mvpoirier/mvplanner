// Saved versions: one copy of the workspace a day for the last 30 days, kept in this device's
// app storage (IndexedDB). Encrypted with the passphrase when the local lock is on.

import { get as idbGet, set as idbSet } from 'idb-keyval';
import type { PlannerWorkspace } from '../types/planner';
import { decryptJSON, encryptJSON, isEncryptedEnvelope, type EncryptedEnvelope } from '../store/cryptoLock';

const KEY = 'mvplanner-saved-versions';
export const MAX_VERSIONS = 30;

export interface VersionSummary {
  lessons: number;
  notes: number;
  units: number;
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

export function summarise(ws: PlannerWorkspace): VersionSummary {
  const b = ws.binders[ws.activeBinderId];
  if (!b) return { lessons: 0, notes: 0, units: 0 };
  return {
    lessons: Object.values(b.cellPlans).filter((p) => p.text.trim()).length,
    notes: Object.values(b.weeklyNotes).reduce((n, list) => n + list.length, 0),
    units: Object.keys(b.units ?? {}).length,
  };
}

/** Keeps the newest version of each day, then the newest MAX_VERSIONS overall. */
export function prune(list: SavedVersion[]): SavedVersion[] {
  const sorted = [...list].sort((a, b) => b.at.localeCompare(a.at));
  const out: SavedVersion[] = [];
  const dailySeen = new Set<string>();
  for (const v of sorted) {
    if (v.reason === 'daily') {
      if (dailySeen.has(v.day)) continue;
      dailySeen.add(v.day);
    }
    out.push(v);
  }
  return out.slice(0, MAX_VERSIONS);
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
  if (list.some((v) => v.day === today)) return false;
  await saveVersion(ws, 'daily', passphrase);
  return true;
}

export async function readVersion(v: SavedVersion, passphrase: string | null): Promise<PlannerWorkspace> {
  if (isEncryptedEnvelope(v.data)) {
    if (!passphrase) throw new Error('This version is locked. Unlock MVPlanner first.');
    return decryptJSON<PlannerWorkspace>(v.data, passphrase);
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
