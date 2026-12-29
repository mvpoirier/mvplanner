import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory stand-in for IndexedDB
const db = new Map<string, unknown>();
let failWrites: boolean | string = false; // true: every key; a string: only that one
vi.mock('idb-keyval', () => ({
  get: async (k: string) => db.get(k),
  set: async (k: string, v: unknown) => {
    if (failWrites === true || failWrites === k) throw new DOMException('full', 'QuotaExceededError');
    db.set(k, structuredClone(v));
  },
  update: async (k: string, change: (old: unknown) => unknown) => {
    if (failWrites === true || failWrites === k) throw new DOMException('full', 'QuotaExceededError');
    db.set(k, structuredClone(change(db.get(k))));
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
import { createInitialWorkspace, isUntouchedDemo } from '../../presets/demoBinder';
import { editStamp } from '../editStamp';
import { listValidCourseSlots } from '../smartBumpEngine';
import { asRestored, ensureDailyVersion, listVersions, readVersion, saveVersion, type SavedVersion } from '../../services/savedVersions';
import { pickNewerCopy } from '../../services/localFileSync';
import { backupPayload, backupToRestore } from '../../services/backup';
import { decryptJSON, encryptJSON, forgetKeys, isEncryptedEnvelope, type EncryptedEnvelope } from '../../store/cryptoLock';
import type { AcademicYearBinder, PlannerWorkspace } from '../../types/planner';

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
  forgetKeys();
  // Start from an empty demo: it fills the week it opens on, which can be KEY's week.
  const workspace = createInitialWorkspace();
  const demo = workspace.binders[workspace.activeBinderId];
  workspace.binders[demo.id] = { ...demo, cellPlans: {}, weeklyNotes: {} };
  usePlannerStore.setState({ ...initial, hydrated: true, workspace, past: [], future: [], editGroup: null }, true);
});

describe('emptying a lesson while typing in it (report 36)', () => {
  it('keeps its ink when new words follow, but not after you leave it', () => {
    store().updateCellPlan(D, P, { text: 'Test', ink: 'red' });
    store().endEditGroup();
    store().updateCellPlan(D, P, { text: '' });
    expect(binder().cellPlans[KEY]).toBeUndefined();
    store().updateCellPlan(D, P, { text: 'Q' });
    expect(binder().cellPlans[KEY].ink).toBe('red');
    store().updateCellPlan(D, P, { text: '' });
    store().endEditGroup();
    store().updateCellPlan(D, P, { text: 'New' });
    expect(binder().cellPlans[KEY].ink).toBe('pencil');
  });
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

describe('v1.37.1 plan loss (review 32)', () => {
  type Tab = typeof import('../../store/usePlannerStore');
  /** A second MVPlanner tab: its own copy of the store, on the same browser storage. */
  const openTab = async (passphrase?: string): Promise<Tab> => {
    vi.resetModules();
    const tab: Tab = await import('../../store/usePlannerStore');
    await tab.usePlannerStore.getState().hydrate();
    if (passphrase) expect(await tab.usePlannerStore.getState().unlockWithPassphrase(passphrase)).toBe(true);
    return tab;
  };
  const on = (tab: Tab) => tab.usePlannerStore.getState();
  const words = (ws: PlannerWorkspace, key = KEY) => ws.binders[ws.activeBinderId].cellPlans[key]?.text;
  const versions = async (passphrase: string | null = null) =>
    Promise.all((await listVersions()).map(async (v) => words(await readVersion(v, passphrase))));

  /** Two tabs open on the same saved plans. */
  const twoTabs = async (passphrase?: string) => {
    store().updateCellPlan(D, P, { text: 'Start' });
    await store().flushPersist();
    if (passphrase) await store().enableLocalLock(passphrase);
    return [await openTab(passphrase), await openTab(passphrase)] as const;
  };

  it('32.1: keeps the other tab’s copy even when its message never arrived', async () => {
    const [one, two] = await twoTabs();
    on(one).updateCellPlan(D, P, { text: 'From tab 1' });
    on(two).updateCellPlan(D, P, { text: 'From tab 2' });
    await on(one).flushPersist();
    await on(two).flushPersist(); // checkOtherTabs never ran
    expect(words(db.get(IDB_KEY) as PlannerWorkspace)).toBe('From tab 2');
    expect(await versions()).toEqual(['From tab 1']);
  });

  it('32.1 and 32.3: never saves over a lock turned on in another tab, and keeps this tab’s edits until it is unlocked', async () => {
    const [one, two] = await twoTabs();
    on(two).updateCellPlan(D, P, { text: 'Unsaved in tab 2' });
    await on(one).enableLocalLock('secret1');
    await on(two).flushPersist();
    expect(isEncryptedEnvelope(db.get(IDB_KEY))).toBe(true);
    expect(on(two).locked).toBe(true);
    expect(on(two).hasUnsavedEdits()).toBe(true); // so the browser asks before this tab closes
    expect(JSON.stringify(on(two).workspace)).not.toContain('Unsaved in tab 2');
    expect(await on(two).unlockWithPassphrase('secret1')).toBe(true);
    expect(words(on(two).workspace)).toBe('Start');
    expect(await versions('secret1')).toEqual(['Unsaved in tab 2']);
    expect(on(two).toastMessage).toContain('Saved versions');
    expect(on(two).hasUnsavedEdits()).toBe(false);
  });

  it('32.4: follows a lock removed in another tab instead of locking everything again', async () => {
    const [one, two] = await twoTabs('secret1');
    on(two).updateCellPlan(D, P, { text: 'Unsaved in tab 2' });
    await on(one).disableLocalLock();
    await on(two).flushPersist();
    expect(words(db.get(IDB_KEY) as PlannerWorkspace)).toBe('Unsaved in tab 2');
    expect(on(two).lockPassphrase).toBeNull();
    expect(await versions()).toEqual(['Start']); // opens without a passphrase
  });

  it('32.4: removing the lock just after another tab saved keeps that tab’s copy, and doesn’t lock this one', async () => {
    const [one, two] = await twoTabs('secret1');
    on(two).updateCellPlan(D, P, { text: 'Saved in tab 2' });
    await on(two).flushPersist();
    await on(one).disableLocalLock();
    expect(on(one).locked).toBe(false);
    expect(isEncryptedEnvelope(db.get(IDB_KEY))).toBe(false);
    expect(await versions()).toEqual(['Saved in tab 2']);
  });

  const without = (patch: object) => (ws: PlannerWorkspace) => ({
    ...ws,
    binders: { [ws.activeBinderId]: { ...ws.binders[ws.activeBinderId], ...patch } },
  });
  const damages: [string, (ws: PlannerWorkspace) => unknown][] = [
    ['a timetable is empty', (ws) => ({ ...ws, binders: { ...ws.binders, x: null } })],
    ['there is no start date', without({ startDate: undefined })],
    ['the start date is not a date', without({ startDate: 'soon' })],
    ['there are no periods', without({ periods: undefined })],
    ['there are no lessons', without({ cellPlans: undefined })],
    ['the notes are not a list', without({ tasks: {} })],
  ];
  it.each(damages)('32.5: opens and keeps the data aside when %s', async (_name, damage) => {
    const damaged = damage(structuredClone(store().workspace));
    db.set(IDB_KEY, damaged);
    usePlannerStore.setState({ hydrated: false });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await store().hydrate();
    expect(store().hydrated).toBe(true);
    expect(store().recovery).not.toBeNull();
    expect((db.get(RECOVERY_IDB_KEY) as { data: unknown }).data).toEqual(damaged);
    store().updateCellPlan(D, P, { text: 'Saving still works' });
    await store().flushPersist();
    expect(words(db.get(IDB_KEY) as PlannerWorkspace)).toBe('Saving still works');
  });

  it('32.6: only says the lock is on or off when that was saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    store().updateCellPlan(D, P, { text: 'Mine' });
    await store().flushPersist();
    failWrites = true;
    await store().enableLocalLock('secret1');
    expect(store().lockPassphrase).toBeNull();
    expect(store().toastMessage).toContain('lock is not on');
    failWrites = false;
    await store().enableLocalLock('secret1');
    expect(store().toastMessage).toContain('turned on');
    failWrites = true;
    await store().disableLocalLock();
    expect(store().lockPassphrase).toBe('secret1');
    expect(store().toastMessage).toContain('lock is still on');
    expect(isEncryptedEnvelope(db.get(IDB_KEY))).toBe(true);
  });
});

describe('v1.37.2 lock, restore and closing (review 32)', () => {
  const words = (ws: PlannerWorkspace, key = KEY) => ws.binders[ws.activeBinderId].cellPlans[key]?.text;
  const VERSIONS = 'mvplanner-saved-versions';
  const raw = () => db.get(VERSIONS) as SavedVersion[];
  const write = async (text: string) => {
    store().updateCellPlan(D, P, { text });
    await store().flushPersist();
  };

  it('32.8: a restore is newer than the copy it replaces, even when this computer’s clock is behind', () => {
    const slow = new Date('2026-12-26T08:00:00.000Z');
    expect(asRestored(store().workspace, slow, '2026-12-26T08:05:00.000Z').updatedAt).toBe('2026-12-26T08:05:00.001Z');
    expect(asRestored(store().workspace, slow, '2026-12-26T07:00:00.000Z').updatedAt).toBe(slow.toISOString());
  });

  it('32.9: unreadable plans that can’t be put aside stay where they are and can still be downloaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const damaged = { schemaVersion: 1, binders: {} };
    db.set(IDB_KEY, damaged);
    usePlannerStore.setState({ hydrated: false });
    failWrites = true;
    await store().hydrate();
    failWrites = false;
    expect(store().recovery?.data).toEqual(damaged);
    await write('Not saved over them');
    expect(db.get(IDB_KEY)).toEqual(damaged);
  });

  it('32.9: the right passphrase opens MVPlanner even when the locked plans are damaged, and keeps them aside', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const env = await encryptJSON({ schemaVersion: 1, binders: {} }, 'secret1');
    db.set(IDB_KEY, env);
    usePlannerStore.setState({ hydrated: false });
    await store().hydrate();
    expect(await store().unlockWithPassphrase('wrong-one')).toBe(false);
    expect(store().locked).toBe(true);
    expect(await store().unlockWithPassphrase('secret1')).toBe(true);
    expect(store().locked).toBe(false);
    expect((db.get(RECOVERY_IDB_KEY) as { data: unknown }).data).toEqual(env);
    await write('Still locked when saved');
    expect(isEncryptedEnvelope(db.get(IDB_KEY))).toBe(true);
  });

  it('32.10: only the first locked save makes the key, and every save is locked differently', async () => {
    await write('One');
    await store().enableLocalLock('secret1');
    const first = db.get(IDB_KEY) as EncryptedEnvelope;
    const slowStep = vi.spyOn(crypto.subtle, 'deriveKey');
    await write('Two');
    const second = db.get(IDB_KEY) as EncryptedEnvelope;
    expect(slowStep).not.toHaveBeenCalled();
    expect(second.iv).not.toBe(first.iv);
    slowStep.mockRestore();
    expect(words(await decryptJSON<PlannerWorkspace>(second, 'secret1'))).toBe('Two');
  });

  it('32.10: knows when an edit is not saved yet', async () => {
    await write('Saved');
    expect(store().hasUnsavedEdits()).toBe(false);
    store().updateCellPlan(D, P, { text: 'Just typed' });
    expect(store().hasUnsavedEdits()).toBe(true);
    await store().flushPersist(true);
    expect(store().hasUnsavedEdits()).toBe(false);
  });

  it('32.10: deleting a timetable only mentions Saved versions when a copy was kept', () => {
    const id = store().cloneBinderToNewYear(store().workspace.activeBinderId, {
      title: 'Next',
      startDate: '2027-08-16',
      endDate: '2028-06-10',
      firstCycleDate: '2027-08-16',
      keepStudents: false,
    });
    store().deleteBinder(id, false);
    expect(store().toastMessage).toContain('No copy could be saved');
    store().undo();
    store().deleteBinder(id);
    expect(store().toastMessage).toContain('A copy is in Saved versions');
  });

  it('32.11: older Saved versions are locked and unlocked with the plans', async () => {
    await write('Before the lock');
    await saveVersion(store().workspace, 'manual', null);
    const other = await encryptJSON(store().workspace, 'an older one');
    db.set(VERSIONS, [...raw(), { ...raw()[0], id: 'other', data: other }]);
    await store().enableLocalLock('secret1');
    expect(raw().every((v) => isEncryptedEnvelope(v.data))).toBe(true);
    expect(JSON.stringify(raw())).not.toContain('Before the lock');
    expect(words(await readVersion(raw()[0], 'secret1'))).toBe('Before the lock');
    expect(raw()[1].data).toEqual(other); // a different passphrase: left as it is
    await store().disableLocalLock();
    expect(words(await readVersion(raw()[0], null))).toBe('Before the lock');
    expect(raw()[1].data).toEqual(other);
  });

  it('32.11: copies left unlocked by an earlier version are locked at the next unlock', async () => {
    await write('Mine');
    await store().enableLocalLock('secret1');
    await saveVersion(store().workspace, 'manual', null);
    usePlannerStore.setState({ hydrated: false });
    await store().hydrate();
    await store().unlockWithPassphrase('secret1');
    await vi.waitFor(() => expect(isEncryptedEnvelope(raw()[0].data)).toBe(true));
  });

  it('32.11: says so when older Saved versions could not be locked', async () => {
    await write('Mine');
    await saveVersion(store().workspace, 'manual', null);
    failWrites = VERSIONS;
    await store().enableLocalLock('secret1');
    expect(store().lockPassphrase).toBe('secret1');
    expect(store().toastMessage).toContain('couldn’t be locked');
  });

  it('32.1: two copies kept at the same moment both stay', async () => {
    await Promise.all([saveVersion(store().workspace, 'manual', null), saveVersion(store().workspace, 'before-clear', null)]);
    expect(raw()).toHaveLength(2);
  });
});

describe('Report 34: last year’s mark', () => {
  it('goes as soon as the words change, and stays for other changes', () => {
    const [date, period] = KEY.split('__');
    store().updateCellPlan(date, period, { text: 'Old words' });
    store().updateActiveBinder((b) => ({ ...b, cellPlans: { ...b.cellPlans, [KEY]: { ...b.cellPlans[KEY], lastYear: 'x' } } }));
    store().updateCellPlan(date, period, { ink: 'red' });
    expect(binder().cellPlans[KEY].lastYear).toBe('x');
    store().updateCellPlan(date, period, { text: 'Old words!' });
    expect(binder().cellPlans[KEY].lastYear).toBeUndefined();
  });
});

describe('Report 34: damaged plans', () => {
  const workspace = () => structuredClone(createInitialWorkspace());
  const parts = (ws: PlannerWorkspace) => ws.binders[ws.activeBinderId];

  it('repairs single damaged lessons and keeps the good ones as they are', () => {
    const ws = workspace();
    const plans = parts(ws).cellPlans as Record<string, unknown>;
    const [good, a, b] = Object.keys(plans);
    const goodPlan = structuredClone(plans[good]);
    plans[a] = null;
    plans[b] = { ink: 'blue', star: true };
    const out = parts(normaliseWorkspace(ws)!).cellPlans;
    expect(out[good]).toEqual(goodPlan);
    expect(out[a]).toBeUndefined();
    expect(out[b]).toEqual({ ink: 'blue', star: true, text: '' });
  });

  it('repairs Not placed and missing look settings', () => {
    const ws = workspace();
    const ok = { id: 'u1', courseId: 'x', plan: { text: 'Kept', ink: 'pencil' }, wasKey: '2026-12-01__P1' };
    (parts(ws) as unknown as { unplaced: unknown }).unplaced = { 0: ok, 1: null };
    delete (ws as Partial<PlannerWorkspace>).uiPreferences;
    const out = normaliseWorkspace(ws)!;
    expect(parts(out).unplaced).toEqual([ok]);
    expect(out.uiPreferences.coverTheme).toBeTruthy();
  });

  it('keeps a damaged Not placed lesson that still has words or a unit (report 36)', () => {
    const ws = workspace();
    const cls = Object.values(parts(ws).courses).find((c) => c.category === 'class')!.id;
    (parts(ws) as unknown as { unplaced: unknown }).unplaced = [
      { id: 'a', courseId: cls, plan: { text: 'Good lesson', ink: 'blue' } },
      { id: 'b', courseId: cls, plan: { unit: { id: 'u', lesson: 2 }, ink: 'pencil' }, wasKey: '2026-12-01__P1' },
      { plan: { text: 'No class' } },
      { id: 'c', courseId: cls, plan: { text: ' ' } },
    ];
    const out = parts(normaliseWorkspace(ws)!).unplaced!;
    expect(out.map((u) => [u.plan.text, u.plan.ink, u.wasKey])).toEqual([['Good lesson', 'blue', ''], ['', 'pencil', '2026-12-01__P1'], ['No class', 'pencil', '']]);
    expect(out[1].plan.unit?.lesson).toBe(2);
    expect(out.every((u) => u.id && parts(ws).courses[u.courseId])).toBe(true);
  });

  it('leaves an undamaged timetable untouched, and treats missing classes as unreadable', () => {
    const ws = workspace();
    const before = structuredClone(ws);
    expect(parts(normaliseWorkspace(ws)!).cellPlans).toEqual(parts(before).cellPlans);
    delete (parts(ws) as Partial<AcademicYearBinder>).courses;
    expect(normaliseWorkspace(ws)).toBeNull();
  });
});

describe('a page that closes before its save finishes (Safari’s engine)', () => {
  const kept = new Map<string, string>();
  beforeEach(() => {
    kept.clear();
    vi.stubGlobal('localStorage', {
      get length() {
        return kept.size;
      },
      key: (i: number) => [...kept.keys()][i] ?? null,
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    });
    return () => vi.unstubAllGlobals();
  });
  /** Types and closes: the ordinary save never lands, as when Safari's engine drops it. */
  const typeAndClose = async (words: string) => {
    store().updateCellPlan(D, P, { text: words });
    failWrites = IDB_KEY;
    await store().flushPersist(true);
    failWrites = false;
  };
  const reopen = async () => {
    __resetPersistForTests();
    usePlannerStore.setState({ ...initial, hydrated: false, workspace: createInitialWorkspace() }, true);
    await store().hydrate();
  };

  it('opens with the last words, saves them and clears the closing copy', async () => {
    store().updateCellPlan(D, P, { text: 'Saved' });
    await store().flushPersist();
    await typeAndClose('Saved, then the last words');
    expect(kept.size).toBe(1);
    await reopen();
    expect(text(KEY)).toBe('Saved, then the last words');
    expect((db.get(IDB_KEY) as PlannerWorkspace).updatedAt).toBe(store().workspace.updatedAt);
    expect(store().hasUnsavedEdits()).toBe(false);
    expect(kept.size).toBe(0);
  });

  it('works for the very first edit in a new browser', async () => {
    await typeAndClose('First words');
    await reopen();
    expect(text(KEY)).toBe('First words');
    expect(db.has(IDB_KEY)).toBe(true);
  });

  it('leaves no copy behind when the closing save does finish', async () => {
    store().updateCellPlan(D, P, { text: 'Fine' });
    await store().flushPersist(true);
    expect(kept.size).toBe(0);
    expect(db.has(IDB_KEY)).toBe(true);
  });

  it('keeps the words in Saved versions when another tab has saved since', async () => {
    store().updateCellPlan(D, P, { text: 'Start' });
    await store().flushPersist();
    await typeAndClose('Closing tab');
    const other = structuredClone(db.get(IDB_KEY)) as PlannerWorkspace;
    other.binders[other.activeBinderId].cellPlans[KEY].text = 'Other tab';
    other.updatedAt = editStamp(store().workspace.updatedAt);
    db.set(IDB_KEY, other);
    await reopen();
    expect(text(KEY)).toBe('Other tab');
    const [v] = await listVersions();
    const back = (await readVersion(v, null)) as PlannerWorkspace;
    expect(back.binders[back.activeBinderId].cellPlans[KEY].text).toBe('Closing tab');
    expect(kept.size).toBe(0);
  });

  it('never leaves plans unlocked while the passphrase lock is on', async () => {
    await store().enableLocalLock('secret1');
    await typeAndClose('Private');
    expect(kept.size).toBe(0);
  });

  it('holds the words for unlocking when another tab turned the lock on', async () => {
    store().updateCellPlan(D, P, { text: 'Start' });
    await store().flushPersist();
    const locked = await encryptJSON(db.get(IDB_KEY), 'secret1');
    await typeAndClose('Before the lock');
    db.set(IDB_KEY, locked);
    await reopen();
    expect(store().locked).toBe(true);
    expect(store().heldUnsaved).toBe(true);
    expect(kept.size).toBe(0);
    expect(await store().unlockWithPassphrase('secret1')).toBe(true);
    const all = await Promise.all((await listVersions()).map((v) => readVersion(v, 'secret1')));
    expect(JSON.stringify(all)).toContain('Before the lock');
  });

  it('saves at least every second while someone types without a pause', async () => {
    vi.useFakeTimers();
    try {
      for (let i = 0; i < 12; i++) {
        store().updateCellPlan(D, P, { text: `Typing ${i}` });
        await vi.advanceTimersByTimeAsync(100);
      }
      const saved = db.get(IDB_KEY) as PlannerWorkspace;
      expect(saved.binders[saved.activeBinderId].cellPlans[KEY].text).toMatch(/^Typing/);
    } finally {
      vi.useRealTimers();
    }
  });
});
