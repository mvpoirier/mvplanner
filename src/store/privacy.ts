// Privacy mode: hides lesson plans, notes, tasks and events on screen (for example while Tools
// are on the projector). Class names, colours and times stay. Printing is not affected.
// The on/off state and its settings are kept on this device only (localStorage), never synced.

import { useSyncExternalStore } from 'react';

export const AUTO_HIDE_CHOICES = [0, 1, 2, 5, 10] as const; // minutes, 0 = off
export type AutoHideMin = (typeof AUTO_HIDE_CHOICES)[number];

export interface PrivacyPrefs {
  /** Plans are hidden right now. */
  hidden: boolean;
  /** Hide by itself after this many minutes with no mouse, keyboard or touch use (0 = off). */
  autoMin: AutoHideMin;
  /** Hide as soon as Tools opens. */
  onTools: boolean;
  /** Start hidden every time MVPlanner opens. */
  startHidden: boolean;
}

export const DEFAULT_PRIVACY_PREFS: PrivacyPrefs = { hidden: false, autoMin: 2, onTools: true, startHidden: false };

const KEY = 'mvplanner-privacy';
const listeners = new Set<() => void>();

/** Reads saved settings, keeping only known values. */
export function parsePrivacyPrefs(raw: string | null): PrivacyPrefs {
  try {
    const saved = JSON.parse(raw ?? 'null') as Partial<PrivacyPrefs> | null;
    if (!saved || typeof saved !== 'object') return DEFAULT_PRIVACY_PREFS;
    const autoMin = AUTO_HIDE_CHOICES.includes(saved.autoMin as AutoHideMin) ? (saved.autoMin as AutoHideMin) : DEFAULT_PRIVACY_PREFS.autoMin;
    const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
    const startHidden = bool(saved.startHidden, DEFAULT_PRIVACY_PREFS.startHidden);
    return {
      // A reload keeps plans hidden if they were hidden, so a refresh on the projector shows nothing.
      hidden: startHidden || bool(saved.hidden, false),
      autoMin,
      onTools: bool(saved.onTools, DEFAULT_PRIVACY_PREFS.onTools),
      startHidden,
    };
  } catch {
    return DEFAULT_PRIVACY_PREFS;
  }
}

let current: PrivacyPrefs = typeof localStorage === 'undefined' ? DEFAULT_PRIVACY_PREFS : parsePrivacyPrefs(localStorage.getItem(KEY));

export function getPrivacy(): PrivacyPrefs {
  return current;
}

export function isPrivate(): boolean {
  return current.hidden;
}

export function updatePrivacy(patch: Partial<PrivacyPrefs>): void {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage unavailable: keep in memory */
  }
  listeners.forEach((l) => l());
}

export function setPrivate(hidden: boolean): void {
  if (current.hidden !== hidden) updatePrivacy({ hidden });
}

export function togglePrivate(): boolean {
  setPrivate(!current.hidden);
  return current.hidden;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function usePrivacy(): PrivacyPrefs {
  return useSyncExternalStore(subscribe, getPrivacy, getPrivacy);
}

/** The hint shown when something is blocked while plans are hidden. */
export const PRIVATE_HINT = 'Plans are hidden. Press H or the eye button to show them.';
