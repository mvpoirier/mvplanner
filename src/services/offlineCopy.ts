// The offline copy of the website: after one visit the page opens without internet.
//
// Online, the page always comes from the site, so a new version is never held back. The copy is
// only used when the site can't be reached. A tab that was left open on an older version gets an
// Update button. The worker itself is scripts/offline-worker.js; vite.config.ts builds it.
// Only the website has it (not the Mac app or the Claude artifact, and not `npm run dev`).

import { create } from 'zustand';

interface OfflineCopyState {
  /** The page can open without internet in this browser. */
  ready: boolean;
  /** A newer version is saved and this tab is still on the old one. */
  updateReady: boolean;
}

export const useOfflineCopy = create<OfflineCopyState>(() => ({ ready: false, updateReady: false }));

const CHECK_EVERY = 60 * 60 * 1000;

let waiting: ServiceWorker | null = null;

/** This page's own build, written into index.html by the website build only. */
const pageBuild = () => document.querySelector<HTMLMetaElement>('meta[name="mvplanner-build"]')?.content ?? null;

/** Which build a worker holds. Null when it doesn't answer. */
function buildOf(worker: ServiceWorker): Promise<string | null> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    const t = setTimeout(() => resolve(null), 3000);
    port1.onmessage = (e) => {
      clearTimeout(t);
      resolve(typeof e.data === 'string' ? e.data : null);
    };
    worker.postMessage({ type: 'build' }, [port2]);
  });
}

export async function startOfflineCopy(): Promise<void> {
  const mine = pageBuild();
  if (!mine || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;

  /** A finished copy: use it at once when this page is already that version, otherwise offer it. */
  const onSaved = async (worker: ServiceWorker) => {
    const build = await buildOf(worker);
    if (build === mine) worker.postMessage({ type: 'use' });
    else if (build) {
      waiting = worker;
      useOfflineCopy.setState({ updateReady: true });
    }
  };

  // Another tab pressed Update: this one is now the old version
  sw.addEventListener('controllerchange', () => {
    const now = sw.controller;
    if (!now) return;
    void buildOf(now).then((b) => {
      if (b && b !== mine) useOfflineCopy.setState({ updateReady: true });
    });
  });

  try {
    const reg = await sw.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' });
    void sw.ready.then(() => useOfflineCopy.setState({ ready: true }));
    if (reg.waiting) void onSaved(reg.waiting);
    const watch = (worker: ServiceWorker | null) =>
      worker?.addEventListener('statechange', () => {
        // `reg.active` = this replaces an older copy (the very first one starts on its own)
        if (worker.state === 'installed' && reg.active) void onSaved(worker);
      });
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));

    // A tab left open for days looks for a new version now and then, when you come back to it
    let last = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - last < CHECK_EVERY) return;
      last = Date.now();
      reg.update().catch(() => undefined);
    });
  } catch {
    /* private windows and some school browsers block it: the page works as before */
  }
}

/** The Update button: switch to the new version and reload. Save first. */
export function switchToNewVersion(): void {
  const reload = () => window.location.reload();
  if (!waiting || waiting.state !== 'installed') return reload();
  navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
  waiting.postMessage({ type: 'use' });
  setTimeout(reload, 3000); // in case the switch never reports back
}
