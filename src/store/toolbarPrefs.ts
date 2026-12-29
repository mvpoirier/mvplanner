// The binder toolbar's buttons and their order (v1.29.0). You choose them in "Customise toolbar".
// Kept on this device only (localStorage), never synced: a toolbar is about the screen you are on.
// Settings is always shown, last, and is not in this list.

import { useSyncExternalStore } from 'react';

export const TOOLBAR_IDS = [
  'privacy',
  'tools',
  'class',
  'toplan',
  'events',
  'reminders',
  'print',
  'schedule',
  'themes',
  'timer',
  'random',
  'seating',
  'groups',
  'classes',
  'today',
  'idcard',
  'undo',
  'redo',
  'sync',
  'holidays',
  'versions',
  'copyweek',
  'backup',
  'newyear',
] as const;
export type ToolbarId = (typeof TOOLBAR_IDS)[number];

/** Eight buttons fit the row above Notes: seven you choose, plus Settings. */
export const TOOLBAR_MAX = 8;
export const TOOLBAR_MAX_CHOSEN = TOOLBAR_MAX - 1;

export const DEFAULT_TOOLBAR: ToolbarId[] = ['privacy', 'tools', 'class', 'events', 'reminders', 'print', 'schedule'];

/** Keeps known buttons, once each, up to the most that fit. Anything else falls back to the starting set. */
export function parseToolbar(raw: string | null): ToolbarId[] {
  try {
    const saved: unknown = JSON.parse(raw ?? 'null');
    if (!Array.isArray(saved)) return DEFAULT_TOOLBAR;
    const out: ToolbarId[] = [];
    for (const id of saved) {
      if ((TOOLBAR_IDS as readonly unknown[]).includes(id) && !out.includes(id as ToolbarId)) out.push(id as ToolbarId);
    }
    return out.slice(0, TOOLBAR_MAX_CHOSEN);
  } catch {
    return DEFAULT_TOOLBAR;
  }
}

/** Tick a button on (added at the end, if there is room) or off. */
export function toggleToolbarButton(list: ToolbarId[], id: ToolbarId): ToolbarId[] {
  if (list.includes(id)) return list.filter((x) => x !== id);
  return list.length >= TOOLBAR_MAX_CHOSEN ? list : [...list, id];
}

/** Move a shown button to sit where another one is. */
export function moveToolbarButton(list: ToolbarId[], id: ToolbarId, toIndex: number): ToolbarId[] {
  const from = list.indexOf(id);
  if (from < 0) return list;
  const to = Math.max(0, Math.min(list.length - 1, toIndex));
  if (to === from) return list;
  const out = list.filter((x) => x !== id);
  out.splice(to, 0, id);
  return out;
}

const KEY = 'mvplanner-toolbar';
const listeners = new Set<() => void>();
let current: ToolbarId[] = typeof localStorage === 'undefined' ? DEFAULT_TOOLBAR : parseToolbar(localStorage.getItem(KEY));

export function setToolbar(list: ToolbarId[]): void {
  current = parseToolbar(JSON.stringify(list));
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage unavailable: keep in memory */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useToolbar(): ToolbarId[] {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => DEFAULT_TOOLBAR,
  );
}
