// Privacy mode: hides lesson plans, notes, tasks and events on screen (for example while Tools
// are on the projector). Class names, colours and times stay. Printing is not affected.
// The on/off state and its settings are kept on this device only (localStorage), never synced.

import { useSyncExternalStore } from 'react';

export const AUTO_HIDE_CHOICES = [0, 1, 2, 5, 10] as const; // minutes, 0 = off
export type AutoHideMin = (typeof AUTO_HIDE_CHOICES)[number];

export interface PrivacyPrefs {
  /** Plans are hidden right now (forced on by H or the eye button; the view below also counts menus). */
  hidden: boolean;
  /** Hide by itself after this many minutes with no mouse, keyboard or touch use (0 = off). */
  autoMin: AutoHideMin;
  /** Hide by itself while Tools or the App menu is open, and show again when it closes. */
  onTools: boolean;
  /** Start hidden every time MVPlanner opens. */
  startHidden: boolean;
}

export const DEFAULT_PRIVACY_PREFS: PrivacyPrefs = { hidden: false, autoMin: 0, onTools: true, startHidden: false };

// New key in v1.33.0: earlier saved choices (a 2 minute timer, plans left hidden by Tools) are not carried over.
const KEY = 'mvplanner-privacy-v2';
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

/** What the screen uses: `hidden` is true when forced or when a menu is open; `forced` is the manual switch. */
export interface PrivacyView extends PrivacyPrefs {
  forced: boolean;
}

let menuOpen = false; // not saved: Tools or the App menu is open right now
let view: PrivacyView = makeView();

function makeView(): PrivacyView {
  return { ...current, forced: current.hidden, hidden: current.hidden || (menuOpen && current.onTools) };
}

function publish(): void {
  view = makeView();
  listeners.forEach((l) => l());
}

export function getPrivacy(): PrivacyView {
  return view;
}

/** True while plans are hidden, by hand or because a menu is open. */
export function isPrivate(): boolean {
  return view.hidden;
}

/** Called by the app when Tools or the App menu opens or closes. */
export function setMenuOpen(open: boolean): void {
  if (menuOpen === open) return;
  menuOpen = open;
  publish();
}

export function updatePrivacy(patch: Partial<PrivacyPrefs>): void {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage unavailable: keep in memory */
  }
  publish();
}

/** Forces privacy on or off by hand (H, the eye button). Menus never change this. */
export function setPrivate(hidden: boolean): void {
  if (current.hidden !== hidden) updatePrivacy({ hidden });
}

/** H / eye button. While a menu is hiding plans by itself, it pins privacy on; otherwise it flips it. */
export function togglePrivate(): boolean {
  if (view.hidden && !current.hidden) setPrivate(true);
  else setPrivate(!current.hidden);
  return view.hidden;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function usePrivacy(): PrivacyView {
  return useSyncExternalStore(subscribe, getPrivacy, getPrivacy);
}

/** The hint shown when something is blocked while plans are hidden. */
export const PRIVATE_HINT = 'Plans are hidden. Press H or the eye button to show them.';
