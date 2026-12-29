// Today's date, kept right in a tab or phone app that stays open overnight.

import { useEffect, useState } from 'react';
import { todayISO } from '../engine/dateUtils';

const CHECK_EVERY = 30_000;
/** This long without a click, key or tap counts as away. */
const AWAY_MS = 10 * 60_000;

let lastInput = Date.now();

/** Nobody has used this tab for a while (so moving it to another page can't interrupt anyone). */
export const isAway = (): boolean => Date.now() - lastInput >= AWAY_MS;

/**
 * Today (YYYY-MM-DD). Looks again every 30 seconds and when you come back to the tab.
 * `onNewDay` runs with the old and the new day, just before the page is drawn with the new one.
 */
export function useToday(onNewDay: (was: string, now: string) => void): string {
  const [today, setToday] = useState(todayISO);

  useEffect(() => {
    const check = () => {
      const now = todayISO();
      if (now === today) return;
      onNewDay(today, now);
      setToday(now);
    };
    const onInput = () => {
      lastInput = Date.now();
    };
    const inputs = ['pointerdown', 'keydown', 'wheel'] as const;
    for (const type of inputs) window.addEventListener(type, onInput, { capture: true, passive: true });
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    const t = window.setInterval(check, CHECK_EVERY);
    return () => {
      for (const type of inputs) window.removeEventListener(type, onInput, { capture: true });
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
      window.clearInterval(t);
    };
  }, [today, onNewDay]);

  return today;
}
