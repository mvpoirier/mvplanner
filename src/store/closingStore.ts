// The save made while the page is closing. A normal IndexedDB write only finishes once the page has
// answered a success event, which a closing page never does, so the last words could be dropped.
// Here the write is finished at once (transaction.commit), and the browser completes it on its own.

import type { UseStore } from 'idb-keyval';

let db: IDBDatabase | null = null;

/** Opens the connection ahead of time: there is no time for it while closing. Call after the first read. */
export function openClosingStore(): void {
  if (db || typeof indexedDB === 'undefined') return;
  try {
    const req = indexedDB.open('keyval-store');
    // Only ever joins the store idb-keyval made; it never creates one
    req.onupgradeneeded = () => req.transaction?.abort();
    req.onsuccess = () => {
      const opened = req.result;
      const drop = () => {
        if (db === opened) db = null;
      };
      opened.onversionchange = () => {
        drop();
        opened.close();
      };
      opened.onclose = drop;
      if (opened.objectStoreNames.contains('keyval')) db = opened;
      else opened.close();
    };
    req.onerror = (e) => e.preventDefault();
  } catch {
    /* storage blocked: the normal save is used */
  }
}

/** For idb-keyval's `set`; undefined (= the normal way) when the connection isn't open. */
export function closingStore(): UseStore | undefined {
  if (!db) return undefined;
  let tx: IDBTransaction;
  try {
    tx = db.transaction('keyval', 'readwrite');
  } catch {
    db = null; // the browser closed it
    return undefined;
  }
  return async (_mode, callback) => {
    const result = callback(tx.objectStore('keyval'));
    tx.commit?.();
    return result;
  };
}

// ---- A copy that needs no waiting -----------------------------------------------------------------
// Safari's engine drops a write that a closing page has only just started, even one finished at once
// as above. localStorage saves before the next line runs, so the plans go there as well, and the next
// start picks them up. The copy goes again as soon as a normal save succeeds. Never used while the
// passphrase lock is on: the plans would sit there unlocked.

const COPY_KEY = 'mvplanner-closing.';
/** One copy per tab, so two tabs closing together keep both. */
const tabId = Math.random().toString(36).slice(2, 10);
let keptHere = false;

export interface ClosingCopy {
  key: string;
  /** The saved copy these edits were made on (see storedToken in usePlannerStore). */
  base: string | null;
  workspace: unknown;
}

export function keepClosingCopy(base: string | null, workspace: unknown): void {
  try {
    localStorage.setItem(COPY_KEY + tabId, JSON.stringify({ base, workspace }));
    keptHere = true;
  } catch {
    /* no room, or storage blocked: the normal closing save still runs */
  }
}

/** This tab's edits are saved the normal way now (or must not stay here unlocked). */
export function dropClosingCopy(): void {
  if (keptHere) removeClosingCopy(COPY_KEY + tabId);
  keptHere = false;
}

export function removeClosingCopy(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage blocked */
  }
}

/** Copies left by pages that closed before their save finished. */
export function readClosingCopies(): ClosingCopy[] {
  const out: ClosingCopy[] = [];
  try {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((k): k is string => !!k?.startsWith(COPY_KEY));
    for (const key of keys) {
      try {
        const { base, workspace } = JSON.parse(localStorage.getItem(key) ?? '') as ClosingCopy;
        out.push({ key, base, workspace });
      } catch {
        removeClosingCopy(key); // cut short: nothing to read
      }
    }
  } catch {
    /* storage blocked */
  }
  return out;
}
