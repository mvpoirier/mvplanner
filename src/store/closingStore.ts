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
