// Student names the Tools keep in this browser only (who is absent today, who has been picked).
// Absent names are for one day, so older days go; both go when their timetable is deleted.
const ABSENT = 'mvplanner.absent.';
const PICKED = 'mvplanner.picked.';

function keysWithPrefix(prefix: string): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) keys.push(k);
    }
  } catch {
    /* storage unavailable */
  }
  return keys;
}

function removeAll(keys: string[]): void {
  try {
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage unavailable */
  }
}

/** Forget absent names saved for any day before `today` (ISO date, the last part of the key). */
export function pruneOldAbsent(today: string): void {
  removeAll(keysWithPrefix(ABSENT).filter((k) => k.slice(k.lastIndexOf('.') + 1) < today));
}

/** Forget the absent and picked names of a deleted timetable. */
export function forgetTimetableNames(binderIds: string[]): void {
  removeAll(binderIds.flatMap((id) => [...keysWithPrefix(`${ABSENT}${id}.`), ...keysWithPrefix(`${PICKED}${id}.`)]));
}
