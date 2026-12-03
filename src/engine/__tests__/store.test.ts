import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory stand-in for IndexedDB
const db = new Map<string, unknown>();
let failWrites = false;
vi.mock('idb-keyval', () => ({
  get: async (k: string) => db.get(k),
  set: async (k: string, v: unknown) => {
    if (failWrites) throw new DOMException('full', 'QuotaExceededError');
    db.set(k, structuredClone(v));
  },
  del: async (k: string) => void db.delete(k),
}));

import {
  IDB_KEY,
  MAX_HISTORY,
  RECOVERY_IDB_KEY,
  __resetPersistForTests,
  normaliseWorkspace,
  usePlannerStore,
} from '../../store/usePlannerStore';
import { createInitialWorkspace } from '../../presets/demoBinder';
import { backupPayload, backupToRestore } from '../../services/backup';
import { decryptJSON, isEncryptedEnvelope } from '../../store/cryptoLock';
import type { PlannerWorkspace } from '../../types/planner';

const initial = usePlannerStore.getState();
const store = () => usePlannerStore.getState();
const binder = () => store().workspace.binders[store().workspace.activeBinderId];
const text = (key: string) => binder().cellPlans[key]?.text ?? '';
const KEY = '2026-12-07__P1';
const [D, P] = KEY.split('__');

beforeEach(() => {
  db.clear();
  failWrites = false;
  __resetPersistForTests();
  usePlannerStore.setState({ ...initial, workspace: createInitialWorkspace(), past: [], future: [], editGroup: null }, true);
});

describe('undo', () => {
  it('makes typing in one lesson a single undo step', () => {
    for (const t of ['P', 'Ph', 'Phy', 'Phys']) store().updateCellPlan(D, P, { text: t });
    expect(store().past).toHaveLength(1);
    store().endEditGroup();
    store().updateCellPlan(D, P, { text: 'Physics' });
    expect(store().past).toHaveLength(2);
    store().undo();
    expect(text(KEY)).toBe('Phys');
    store().undo();
    expect(text(KEY)).toBe('');
    store().redo();
    expect(text(KEY)).toBe('Phys');
  });

  it('starts a new step when another lesson is edited or the selection changes', () => {
    store().updateCellPlan(D, P, { text: 'a' });
    store().updateCellPlan(D, 'P2', { text: 'b' });
    store().setSelectedCell({ date: D, periodId: 'P2' });
    store().updateCellPlan(D, 'P2', { text: 'bc' });
    expect(store().past).toHaveLength(3);
  });

  it('keeps older edits after a long piece of typing', () => {
    store().updateActiveBinder((b) => ({ ...b, title: 'Renamed' }));
    for (let i = 1; i <= MAX_HISTORY + 10; i++) store().updateCellPlan(D, P, { text: 'x'.repeat(i) });
    store().endEditGroup();
    store().undo();
    expect(text(KEY)).toBe('');
    expect(binder().title).toBe('Renamed');
    store().undo();
    expect(binder().title).not.toBe('Renamed');
  });

  it('pins a lesson and adds its note as one step', () => {
    store().updateCellPlan(D, P, { text: 'Lab day' });
    store().endEditGroup();
    store().pinCellToWeeklyNotes('2026-12-07', D, P, '13 PHY');
    expect(binder().weeklyNotes['2026-12-07']?.at(-1)?.text).toBe('13 PHY: Lab day');
    store().undo();
    expect(binder().weeklyNotes['2026-12-07'] ?? []).toHaveLength(0);
    expect(text(KEY)).toBe('Lab day');
  });
});

describe('saving in this browser', () => {
  it('saves after an edit, and stamps updatedAt', async () => {
    usePlannerStore.setState({ workspace: { ...store().workspace, updatedAt: '2020-01-01T00:00:00.000Z' } });
    store().updateCellPlan(D, P, { text: 'Saved?' });
    expect(store().workspace.updatedAt).not.toBe('2020-01-01T00:00:00.000Z');
    await store().flushPersist();
    expect((db.get(IDB_KEY) as PlannerWorkspace).binders[binder().id].cellPlans[KEY].text).toBe('Saved?');
    expect(store().localSaveStatus).toBe('saved');
  });

  it('reports a failed save instead of hiding it, and clears it after a good save', async () => {
    failWrites = true;
    store().updateCellPlan(D, P, { text: 'x' });
    await store().flushPersist();
    expect(store().saveError).toMatch(/full/);
    failWrites = false;
    await store().flushPersist();
    expect(store().saveError).toBeNull();
  });

  it('keeps unreadable data aside instead of saving the demo over it', async () => {
    const junk = { schemaVersion: 7, something: 'else' };
    db.set(IDB_KEY, junk);
    await store().hydrate();
    expect(store().recovery).not.toBeNull();
    expect((db.get(RECOVERY_IDB_KEY) as { data: unknown }).data).toEqual(junk);
    // The demo opens without a date, so a linked sync file wins over it
    expect(store().workspace.updatedAt).toBeUndefined();
  });

  it('repairs a workspace whose open timetable is missing', async () => {
    const ws = createInitialWorkspace();
    db.set(IDB_KEY, { ...ws, activeBinderId: 'gone' });
    await store().hydrate();
    expect(store().recovery).toBeNull();
    expect(store().workspace.activeBinderId).toBe(ws.activeBinderId);
  });

  it('rejects things that are not workspaces', () => {
    expect(normaliseWorkspace(null)).toBeNull();
    expect(normaliseWorkspace({ schemaVersion: 1, binders: {} })).toBeNull();
    expect(normaliseWorkspace('text')).toBeNull();
  });
});

describe('backups', () => {
  it('backs up the plain workspace, or an encrypted one when locked', async () => {
    const ws = createInitialWorkspace();
    expect(await backupPayload(ws, null)).toBe(ws);
    const env = await backupPayload(ws, 'pass');
    expect(isEncryptedEnvelope(env)).toBe(true);
    expect((await decryptJSON<PlannerWorkspace>(env as never, 'pass')).activeBinderId).toBe(ws.activeBinderId);
  });
});

describe('demo binder', () => {
  it('can never be deleted', () => {
    const demoId = store().workspace.activeBinderId;
    store().deleteBinder(demoId);
    expect(store().workspace.binders[demoId]).toBeDefined();
  });
});

describe('passphrase lock and the sync file', () => {
  it('counts turning the lock on or off as a change, so a linked sync file is rewritten', async () => {
    const before = store().dirtyRevision;
    const stamp = store().workspace.updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    await store().enableLocalLock('pass-1234');
    expect(store().dirtyRevision).toBe(before + 1);
    expect(store().workspace.updatedAt).not.toBe(stamp);
    await store().disableLocalLock();
    expect(store().dirtyRevision).toBe(before + 2);
    expect(store().lockPassphrase).toBeNull();
  });
});

describe('restoring a .json backup', () => {
  it('stamps the backup as the newest copy, so the sync file cannot undo it', () => {
    const old = { ...createInitialWorkspace(), updatedAt: '2026-01-01T00:00:00.000Z' };
    const now = new Date('2026-12-03T10:00:00.000Z');
    expect(backupToRestore(JSON.parse(JSON.stringify(old)), now)?.updatedAt).toBe(now.toISOString());
  });

  it('repairs a missing open timetable and rejects files that are not backups', () => {
    const ws = createInitialWorkspace();
    expect(backupToRestore({ ...ws, activeBinderId: 'gone' })?.activeBinderId).toBe(Object.keys(ws.binders)[0]);
    expect(backupToRestore({ schemaVersion: 1, binders: {} })).toBeNull();
    expect(backupToRestore({ hello: 'world' })).toBeNull();
  });
});
