// Settings → Look → Text size (v1.40.0). Kept on this device only (localStorage), never synced:
// how big the words need to be depends on the screen you are on.

import { useSyncExternalStore } from 'react';

export type TextSize = 'normal' | 'large';
const KEY = 'mvplanner-text-size';
const listeners = new Set<() => void>();

function read(): TextSize {
  try {
    return localStorage.getItem(KEY) === 'large' ? 'large' : 'normal';
  } catch {
    return 'normal';
  }
}
let size: TextSize = typeof localStorage === 'undefined' ? 'normal' : read();

/** The sizes themselves are in index.css, under "Text size". */
function apply(): void {
  if (typeof document !== 'undefined') document.documentElement.dataset.text = size;
}
apply();

export function setTextSize(next: TextSize): void {
  size = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage unavailable: it still changes until the page closes */
  }
  apply();
  listeners.forEach((fn) => fn());
}

export function useTextSize(): TextSize {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => size,
    () => 'normal' as const,
  );
}
