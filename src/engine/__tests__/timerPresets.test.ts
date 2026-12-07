import { beforeEach, describe, expect, it, vi } from 'vitest';

// The store saves to IndexedDB; a small in-memory stand-in is enough here.
vi.mock('idb-keyval', () => {
  const db = new Map<string, unknown>();
  return {
    get: async (k: string) => db.get(k),
    set: async (k: string, v: unknown) => void db.set(k, v),
    del: async (k: string) => void db.delete(k),
    keys: async () => [...db.keys()],
    createStore: () => ({}),
  };
});

import { mergeTimerPresets, sanitizeTimerPresets, type TimerConfig } from '../testTimer';
import { normaliseWorkspace, usePlannerStore } from '../../store/usePlannerStore';
import { createInitialWorkspace } from '../../presets/demoBinder';

const store = () => usePlannerStore.getState();
const t = (name: string, minutes = 10): TimerConfig => ({ name, stages: [{ label: 'Work', minutes }], warnings: [5], alarm: true });

describe('Saved timers sync with the workspace', () => {
  beforeEach(() => {
    usePlannerStore.setState({ workspace: createInitialWorkspace(), past: [], future: [] });
  });

  it('save adds or replaces by name, delete removes, and both mark the workspace changed', () => {
    const before = store().dirtyRevision;
    store().saveTimerPreset(t('Quiz', 20));
    store().saveTimerPreset(t('Exam', 90));
    store().saveTimerPreset(t('Quiz', 25));
    expect(store().workspace.timerPresets!.map((p) => `${p.name} ${p.stages[0].minutes}`)).toEqual(['Exam 90', 'Quiz 25']);
    expect(store().dirtyRevision).toBeGreaterThan(before);
    store().deleteTimerPreset('Exam');
    expect(store().workspace.timerPresets!.map((p) => p.name)).toEqual(['Quiz']);
  });

  it('saving a timer is not an undo step', () => {
    store().saveTimerPreset(t('Quiz'));
    expect(store().past).toHaveLength(0);
  });

  it('timers saved on a device before v1.21.0 join the list; synced ones win on a name clash', () => {
    store().saveTimerPreset(t('Quiz', 25));
    store().addTimerPresets([t('Quiz', 5), t('Reading', 15)]);
    expect(store().workspace.timerPresets!.map((p) => `${p.name} ${p.stages[0].minutes}`)).toEqual(['Quiz 25', 'Reading 15']);
  });

  it('a workspace from a file keeps only well-formed timers', () => {
    const ws = { ...createInitialWorkspace(), timerPresets: [t('Ok'), { name: '', stages: [] }, { name: 'Bad' }, 'x', t('Ok')] };
    const out = normaliseWorkspace(ws)!;
    expect(out.timerPresets!.map((p) => p.name)).toEqual(['Ok']);
    store().replaceWorkspace({ ...createInitialWorkspace(), timerPresets: [{ name: 'Huge', stages: [{ label: 'x', minutes: 99999 }], warnings: [-1, 5] }] as never });
    expect(store().workspace.timerPresets![0].stages[0].minutes).toBe(600);
    expect(store().workspace.timerPresets![0].warnings).toEqual([5]);
  });

  it('older workspaces without timers load unchanged', () => {
    const out = normaliseWorkspace(createInitialWorkspace())!;
    expect('timerPresets' in out).toBe(false);
  });

  it('merge and sanitise sort by name and drop duplicates', () => {
    expect(sanitizeTimerPresets([t('b'), t('a'), t('b')]).map((p) => p.name)).toEqual(['a', 'b']);
    expect(mergeTimerPresets([t('a')], [t('a', 99), t('c')]).map((p) => `${p.name} ${p.stages[0].minutes}`)).toEqual(['a 10', 'c 10']);
  });
});
