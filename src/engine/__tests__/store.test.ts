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
  editStamp,
  usePlannerStore,
} from '../../store/usePlannerStore';
import { createInitialWorkspace, isUntouchedDemo } from '../../presets/demoBinder';
import { listValidCourseSlots } from '../smartBumpEngine';
import { ensureDailyVersion, listVersions, saveVersion } from '../../services/savedVersions';
import { pickNewerCopy } from '../../services/localFileSync';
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
  // Start from an empty demo: it fills the week it opens on, which can be KEY's week.
  const workspace = createInitialWorkspace();
  const demo = workspace.binders[workspace.activeBinderId];
  workspace.binders[demo.id] = { ...demo, cellPlans: {}, weeklyNotes: {} };
  usePlannerStore.setState({ ...initial, hydrated: true, workspace, past: [], future: [], editGroup: null }, true);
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
    expect(binder().tasks?.at(-1)).toMatchObject({ text: '13 PHY: Lab day', note: true, sourceCellKey: KEY });
    store().undo();
    expect((binder().tasks ?? []).filter((t) => t.sourceCellKey)).toHaveLength(0);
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
    // Not a new edit stamp: another computer's newer copy must still win (report 05, finding 6)
    expect(store().workspace.updatedAt).toBe(stamp);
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

describe('v1.16.1 data safety', () => {
  it('an untouched demo never counts as newer than a real sync file', () => {
    const fresh = createInitialWorkspace();
    expect(fresh.updatedAt).toBeUndefined();
    const real = { ...createInitialWorkspace(), updatedAt: '2026-01-01T00:00:00.000Z' };
    expect(pickNewerCopy(fresh, real)).toBe('file');
  });

  it('makes the daily saved version even when a "before clear" copy exists today', async () => {
    await saveVersion(store().workspace, 'before-clear', null);
    expect(await ensureDailyVersion(store().workspace, null)).toBe(true);
    expect(await ensureDailyVersion(store().workspace, null)).toBe(false);
    expect((await listVersions()).map((v) => v.reason).sort()).toEqual(['before-clear', 'daily']);
  });

  it('keeps the last lesson of the year in "Not placed" when a bump pushes it off the end', () => {
    const b = binder();
    const courseId = Object.keys(b.courses)[0];
    const slots = listValidCourseSlots(b, courseId);
    const first = slots[slots.length - 2];
    const last = slots[slots.length - 1];
    store().updateActiveBinder((x) => ({
      ...x,
      cellPlans: { [first.key]: { text: 'second last', ink: 'pencil' }, [last.key]: { text: 'last lesson', ink: 'pencil' } },
    }));
    const [date, periodId] = first.key.split('__');
    expect(store().bumpCourseForward(courseId, date, periodId, 'term')).toBeGreaterThan(0);
    expect(text(last.key)).toBe('second last');
    expect(binder().unplaced?.map((u) => [u.courseId, u.plan.text, u.wasKey])).toEqual([[courseId, 'last lesson', last.key]]);
    store().undo();
    expect(text(last.key)).toBe('last lesson');
    expect(binder().unplaced ?? []).toHaveLength(0);
  });
});

describe('v1.24.1 edit stamps and the untouched Demo (review 11)', () => {
  it('11.2: a new edit is never stamped older than the copy it was made on', () => {
    expect(editStamp('2026-12-08T10:00:05.000Z', '2026-12-08T10:00:00.000Z')).toBe('2026-12-08T10:00:05.001Z'); // clock behind
    expect(editStamp('2026-12-08T10:00:00.000Z', '2026-12-08T10:00:09.000Z')).toBe('2026-12-08T10:00:09.000Z');
    expect(editStamp(undefined, '2026-12-08T10:00:00.000Z')).toBe('2026-12-08T10:00:00.000Z');
  });

  it('11.5: only an unedited Demo on its own counts as untouched', () => {
    const demo = createInitialWorkspace();
    expect(isUntouchedDemo(demo)).toBe(true);
    expect(isUntouchedDemo({ ...demo, updatedAt: '2026-12-08T10:00:00Z' })).toBe(false);
    expect(isUntouchedDemo({ ...demo, binders: { ...demo.binders, other: demo.binders[demo.activeBinderId] } })).toBe(false);
  });
});

describe('v1.24.2 tasks safety (review 14 and 12.6)', () => {
  it('v1.31.0: an old file with to-dos comes in as plain notes (due date in the words), once', () => {
    const old = structuredClone(store().workspace);
    const id = old.activeBinderId;
    old.binders[id].tasks = [
      { id: 't', text: 'Goggles', cat: 'PHY10', order: 0, due: '2026-12-17', dueKey: '2026-12-17__P1', createdAt: '2026-12-08T00:00:00Z' },
    ];
    const nb = normaliseWorkspace(old)!.binders[id];
    expect(nb.tasks![0]).toMatchObject({ note: true, text: 'Goggles (due Thu 17 Dec)', cat: 'PHY10' });
    expect(nb.tasks![0].dueKey).toBeUndefined();
  });
  it('12.6: deleting a timetable says so, with an Undo', () => {
    const id = store().cloneBinderToNewYear(binder().id, { title: 'Spare', startDate: '2027-08-20', endDate: '2028-06-20', firstCycleDate: '2027-08-20' });
    store().deleteBinder(id);
    expect(store().workspace.binders[id]).toBeUndefined();
    expect(store().toastMessage).toMatch(/^Deleted “Spare”\. A copy is in Saved versions\. .*Z to undo\.$/);
    store().undo();
    expect(store().workspace.binders[id]).toBeDefined();
  });

  it('15.0: an old file (weekly + pinned notes, no notesMerged) is converted once on the way in, and a clone is born converted', () => {
    const old = structuredClone(store().workspace);
    const id = old.activeBinderId;
    const b = old.binders[id];
    delete b.notesMerged;
    b.tasks = [];
    b.weeklyNotes = { '2020-01-06': [{ id: 'w1', text: 'Ancient', ink: 'blue' }] };
    b.pinnedNotes = [{ id: 'p1', text: 'Always', ink: 'red', since: '2020-01-06' }];
    const ws = normaliseWorkspace(old)!;
    const nb = ws.binders[id];
    expect(nb.notesMerged).toBe(true);
    expect(nb.tasks!.map((t) => [t.text, !!t.doneAt])).toEqual([
      ['Always', false],
      ['Ancient', true],
    ]);
    expect(nb.weeklyNotes).toEqual(b.weeklyNotes); // old data kept
    expect(normaliseWorkspace(ws)!.binders[id].tasks).toHaveLength(2); // never twice
    const cloneId = store().cloneBinderToNewYear(id, { title: 'Next', startDate: '2027-08-20', endDate: '2028-06-20', firstCycleDate: '2027-08-20' });
    expect(store().workspace.binders[cloneId].notesMerged).toBe(true);
  });
});

describe('never saves over plans it has not loaded', () => {
  const saved = (words: string, at: string) => {
    const ws = structuredClone(store().workspace);
    const b = ws.binders[ws.activeBinderId];
    ws.binders[b.id] = { ...b, cellPlans: { [KEY]: { text: words, ink: 'pencil' } } };
    return { ...ws, updatedAt: at };
  };
  const savedText = () => {
    const ws = db.get(IDB_KEY) as PlannerWorkspace;
    return ws.binders[ws.activeBinderId].cellPlans[KEY]?.text;
  };

  it('leaves locked plans alone while the lock screen shows', async () => {
    const { encryptJSON } = await import('../../store/cryptoLock');
    db.set(IDB_KEY, await encryptJSON(saved('Secret', '2026-12-01T00:00:00.000Z'), 'pw'));
    usePlannerStore.setState({ hydrated: false });
    await store().hydrate();
    expect(store().locked).toBe(true);
    await store().flushPersist();
    expect(isEncryptedEnvelope(db.get(IDB_KEY))).toBe(true);
    expect(await store().unlockWithPassphrase('pw')).toBe(true);
    expect(text(KEY)).toBe('Secret');
    store().updateCellPlan(D, P, { text: 'Secret 2' });
    await store().flushPersist();
    expect(isEncryptedEnvelope(db.get(IDB_KEY))).toBe(true);
  });

  it('writes nothing before the saved plans have loaded', async () => {
    db.set(IDB_KEY, saved('Mine', '2026-12-01T00:00:00.000Z'));
    usePlannerStore.setState({ hydrated: false });
    await store().flushPersist();
    expect(savedText()).toBe('Mine');
  });

  it('a tab with no edits never saves its older copy, and picks up the other tab’s', async () => {
    db.set(IDB_KEY, saved('Old', '2026-12-01T00:00:00.000Z'));
    await store().hydrate();
    db.set(IDB_KEY, saved('New from tab 2', '2026-12-02T00:00:00.000Z'));
    await store().flushPersist();
    expect(savedText()).toBe('New from tab 2');
    await store().checkOtherTabs();
    expect(text(KEY)).toBe('New from tab 2');
    store().updateCellPlan(D, P, { text: 'Edited here' });
    await store().flushPersist();
    expect(savedText()).toBe('Edited here');
    expect(await listVersions()).toHaveLength(0);
  });

  it('keeps the other tab’s copy when both have edits', async () => {
    db.set(IDB_KEY, saved('Old', '2026-12-01T00:00:00.000Z'));
    await store().hydrate();
    store().updateCellPlan(D, P, { text: 'Mine' });
    db.set(IDB_KEY, saved('Theirs', '2026-12-02T00:00:00.000Z'));
    await store().checkOtherTabs();
    await store().flushPersist();
    expect(savedText()).toBe('Mine');
    const [v] = await listVersions();
    const kept = v.data as PlannerWorkspace;
    expect(kept.binders[kept.activeBinderId].cellPlans[KEY].text).toBe('Theirs');
  });

  it('locks this tab when the lock was turned on in another', async () => {
    const { encryptJSON } = await import('../../store/cryptoLock');
    db.set(IDB_KEY, saved('Open', '2026-12-01T00:00:00.000Z'));
    await store().hydrate();
    db.set(IDB_KEY, await encryptJSON(saved('Now locked', '2026-12-02T00:00:00.000Z'), 'pw'));
    await store().checkOtherTabs();
    expect(store().locked).toBe(true);
    await store().flushPersist();
    expect(isEncryptedEnvelope(db.get(IDB_KEY))).toBe(true);
    expect(await store().unlockWithPassphrase('pw')).toBe(true);
    expect(text(KEY)).toBe('Now locked');
  });
});
