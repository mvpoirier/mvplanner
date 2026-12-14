import { beforeEach, describe, expect, it } from 'vitest';
import { forgetTimetableNames, pruneOldAbsent } from '../../services/deviceNames';

function installStorage() {
  const m = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
}

describe('names kept in this browser', () => {
  beforeEach(installStorage);

  it('forgets absent names from earlier days only', () => {
    localStorage.setItem('mvplanner.absent.b1.C1.2026-12-10', '["Old"]');
    localStorage.setItem('mvplanner.absent.b1.C1.2026-12-14', '["Today"]');
    localStorage.setItem('mvplanner.toolsPrefs', '{}');
    pruneOldAbsent('2026-12-14');
    expect(localStorage.getItem('mvplanner.absent.b1.C1.2026-12-10')).toBeNull();
    expect(localStorage.getItem('mvplanner.absent.b1.C1.2026-12-14')).not.toBeNull();
    expect(localStorage.getItem('mvplanner.toolsPrefs')).not.toBeNull();
  });

  it('forgets absent and picked names of a deleted timetable', () => {
    localStorage.setItem('mvplanner.absent.b1.C1.2026-12-14', '["A"]');
    localStorage.setItem('mvplanner.picked.b1.C1', '["A"]');
    localStorage.setItem('mvplanner.picked.b2.C1', '["B"]');
    forgetTimetableNames(['b1']);
    expect(localStorage.getItem('mvplanner.absent.b1.C1.2026-12-14')).toBeNull();
    expect(localStorage.getItem('mvplanner.picked.b1.C1')).toBeNull();
    expect(localStorage.getItem('mvplanner.picked.b2.C1')).not.toBeNull();
  });
});
