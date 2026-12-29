import { describe, expect, it } from 'vitest';
import { createInitialWorkspace } from '../../presets/demoBinder';
import {
  browserName,
  manualSyncPayload,
  describeSaver,
  shortSyncPath,
  cloudPlaceName,
  parseSyncFileText,
  savedByThis,
  takeSavedBy,
  pickNewerCopy,
  reconcileDecision,
  SyncFileLockedError,
  findSyncFiles,
  assertSyncFileExists,
  readSyncFile,
  writeSyncFile,
  fileIsThisCopy,
  fileUnchangedSince,
  fileCopyNow,
  type SyncFileHandle,
} from '../../services/localFileSync';
import type { DesktopApi } from '../../platform/desktop';
import { encryptJSON } from '../../store/cryptoLock';
import type { PlannerWorkspace } from '../../types/planner';

const at = (iso: string | undefined): PlannerWorkspace => ({ ...createInitialWorkspace(), updatedAt: iso });

describe('sync file path', () => {
  it('keeps the Mac user name out of the file but the cloud place readable', () => {
    const p = shortSyncPath('/Users/mike/Library/CloudStorage/GoogleDrive-a@b.com/My Drive/MVPlanner/w.json');
    expect(p.startsWith('~/Library/CloudStorage/')).toBe(true);
    expect(p).not.toContain('/Users/');
    expect(cloudPlaceName(p)).toContain('Google Drive');
  });
});

describe('linked sync file', () => {
  it('picks whichever copy was edited most recently', () => {
    expect(pickNewerCopy(at('2026-11-01T10:00:00Z'), at('2026-11-02T10:00:00Z'))).toBe('file');
    expect(pickNewerCopy(at('2026-11-03T10:00:00Z'), at('2026-11-02T10:00:00Z'))).toBe('local');
    expect(pickNewerCopy(at('2026-11-02T10:00:00Z'), at('2026-11-02T10:00:00Z'))).toBe('same');
  });

  it('asks when both this device and the file changed since they last matched', () => {
    const base = '2026-11-01T10:00:00Z';
    expect(reconcileDecision(at('2026-11-02T10:00:00Z'), at('2026-11-03T10:00:00Z'), base)).toBe('conflict');
    // Only the file changed: use it, even if this device's stamp is newer
    expect(reconcileDecision(at(base), at('2026-11-03T10:00:00Z'), base)).toBe('file');
    // Only this device changed (e.g. edits while the file was out of reach): keep it
    expect(reconcileDecision(at('2026-11-04T10:00:00Z'), at(base), base)).toBe('local');
    expect(reconcileDecision(at(base), at(base), base)).toBe('same');
  });

  it('falls back to newest-wins for files linked before the base was recorded', () => {
    expect(reconcileDecision(at('2026-11-02T10:00:00Z'), at('2026-11-03T10:00:00Z'), null)).toBe('file');
    expect(reconcileDecision(at('2026-11-02T10:00:00Z'), null, '2026-11-01T10:00:00Z')).toBe('local');
  });

  it('32.2: the Demo (no save stamp) never replaces the sync file, and an older copy asks', () => {
    const base = '2026-11-01T10:00:00Z';
    const demo = createInitialWorkspace();
    expect(demo.updatedAt).toBeUndefined();
    expect(reconcileDecision(demo, at(base), base)).toBe('file');
    expect(reconcileDecision(demo, at('2026-11-03T10:00:00Z'), base)).toBe('file');
    expect(reconcileDecision(at('2026-10-30T10:00:00Z'), at(base), base)).toBe('conflict');
  });

  it('keeps the local copy when the file is empty', () => {
    expect(pickNewerCopy(at('2026-11-01T10:00:00Z'), null)).toBe('local');
  });

  it('treats a missing timestamp as oldest', () => {
    expect(pickNewerCopy(at(undefined), at('2026-11-02T10:00:00Z'))).toBe('file');
  });

  it('parses a plain workspace file and an empty file', async () => {
    const ws = at('2026-11-02T10:00:00Z');
    expect((await parseSyncFileText(JSON.stringify(ws), null))?.activeBinderId).toBe(ws.activeBinderId);
    expect(await parseSyncFileText('   ', null)).toBeNull();
  });

  it('decrypts a passphrase-locked file, and refuses without the passphrase', async () => {
    const ws = at('2026-11-02T10:00:00Z');
    const text = JSON.stringify(await encryptJSON(ws, 'hunter2'));
    expect((await parseSyncFileText(text, 'hunter2'))?.updatedAt).toBe(ws.updatedAt);
    await expect(parseSyncFileText(text, null)).rejects.toBeInstanceOf(SyncFileLockedError);
  });

  it('rejects JSON that is not an MVPlanner workspace', async () => {
    await expect(parseSyncFileText('{"hello":"world"}', null)).rejects.toThrow(/MVPlanner workspace/);
  });

  it('stamps which app saved the file, and reads the stamp back off', () => {
    expect(savedByThis({ path: '~/x.json' }, 'T')).toEqual({ app: 'mac', at: 'T' });
    expect(savedByThis({}, 'T').app).toBe('web');
    const ws = createInitialWorkspace();
    const { workspace, savedBy } = takeSavedBy({ ...ws, savedBy: { app: 'web', browser: 'Chrome', at: 'T' } } as PlannerWorkspace);
    expect(savedBy).toEqual({ app: 'web', browser: 'Chrome', at: 'T' });
    expect(workspace).not.toHaveProperty('savedBy');
    expect(takeSavedBy(ws).savedBy).toBeNull(); // files written before v1.12
    expect(describeSaver({ app: 'mac', at: 'T' })).toBe('the Mac app');
    expect(describeSaver({ app: 'web', browser: 'Edge', at: 'T' })).toBe('the web browser (Edge)');
  });

  it('names the browser from its user agent', () => {
    expect(browserName('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/131.0 Safari/537.36')).toBe('Chrome');
    expect(browserName('Mozilla/5.0 (Windows) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0')).toBe('Edge');
    expect(browserName('Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15')).toBe('Safari');
  });
});

describe('finding sync files on the Mac', () => {
  const fakeMac = (files: Record<string, string>, mtimes: Record<string, number> = {}) => {
    const dirs = new Set<string>();
    for (const p of Object.keys(files)) {
      const parts = p.split('/');
      for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/'));
    }
    return {
      fs: {
        readdir: async (dir: string) => {
          const names = new Map<string, boolean>();
          for (const p of [...Object.keys(files), ...dirs]) {
            if (p.startsWith(`${dir}/`) && !p.slice(dir.length + 1).includes('/')) {
              names.set(p.slice(dir.length + 1), dirs.has(p));
            }
          }
          if (names.size === 0 && !dirs.has(dir)) throw new Error('ENOENT: no such folder');
          return [...names].map(([name, isDirectory]) => ({ name, isDirectory }));
        },
        readFile: async (p: string) => files[p],
        stat: async (p: string) => ({ mtimeMs: mtimes[p] ?? 1, isFile: true, isDirectory: false }),
      },
    } as unknown as DesktopApi;
  };
  const ws = (savedBy?: unknown) => JSON.stringify({ ...createInitialWorkspace(), ...(savedBy ? { savedBy } : {}) });

  it("finds the website's file and the Mac app's own file, newest first, and skips other JSON", async () => {
    const mac = fakeMac(
      {
        '~/OneDrive/mvplanner-workspace.json': ws({ app: 'web', browser: 'Chrome', at: '2026-12-02T10:00:00Z' }),
        '~/OneDrive/MVPlanner/mvplanner-workspace.json': ws({ app: 'mac', at: '2026-12-01T10:00:00Z' }),
        '~/OneDrive/Marks/grades.json': '{"not":"a planner"}',
        '~/OneDrive/Marks/broken.json': '{oops',
        '~/OneDrive/notes.txt': 'hello',
        '~/OneDrive/Deep/Deeper/mvplanner-workspace.json': ws(),
      },
      { '~/OneDrive/mvplanner-workspace.json': 20, '~/OneDrive/MVPlanner/mvplanner-workspace.json': 10 },
    );
    const found = await findSyncFiles(mac, '~/OneDrive/');
    expect(found.map((f) => f.path)).toEqual([
      '~/OneDrive/mvplanner-workspace.json',
      '~/OneDrive/MVPlanner/mvplanner-workspace.json',
    ]);
    expect(found[0].savedBy?.app).toBe('web');
    expect(found[1].where).toBe('MVPlanner');
  });

  it('8.8: lots of other .json files never crowd out the MVPlanner folder', async () => {
    const files: Record<string, string> = {};
    for (let i = 0; i < 60; i++) files[`~/Drive/a-data-${String(i).padStart(2, '0')}.json`] = '{"x":1}';
    files['~/Drive/MVPlanner/mvplanner-workspace.json'] = ws({ app: 'mac', at: '2026-12-01T10:00:00Z' });
    const found = await findSyncFiles(fakeMac(files), '~/Drive');
    expect(found.map((f) => f.path)).toEqual(['~/Drive/MVPlanner/mvplanner-workspace.json']);
  });

  it('lists passphrase-locked files too', async () => {
    const locked = JSON.stringify(await encryptJSON(createInitialWorkspace(), 'pass'));
    const found = await findSyncFiles(fakeMac({ '~/Dropbox/MVPlanner/mvplanner-workspace.json': locked }), '~/Dropbox');
    expect(found).toHaveLength(1);
    expect(found[0].locked).toBe(true);
  });

  it('finds nothing in an empty or missing folder', async () => {
    expect(await findSyncFiles(fakeMac({}), '~/Nowhere')).toEqual([]);
  });
});

describe('v1.16.1 sync file safety', () => {
  const fake = (text: string, modified: number, kind: 'path' | 'handle' = 'path'): SyncFileHandle =>
    ({
      kind,
      name: 'mvplanner-workspace.json',
      path: kind === 'path' ? '/x/mvplanner-workspace.json' : undefined,
      lastModified: async () => modified,
      readText: async () => text,
    }) as unknown as SyncFileHandle;

  it('says a linked Mac file has gone instead of treating it as empty', async () => {
    await expect(assertSyncFileExists(fake('', 0))).rejects.toMatchObject({ name: 'NotFoundError' });
    await expect(assertSyncFileExists(fake('{}', 123))).resolves.toBeUndefined();
    await expect(assertSyncFileExists(fake('', 0, 'handle'))).resolves.toBeUndefined();
  });

  it('notes whether the file is passphrase-locked', async () => {
    const ws = createInitialWorkspace();
    expect((await readSyncFile(fake(JSON.stringify(ws), 5), 'pass')).encrypted).toBe(false);
    const locked = JSON.stringify(await encryptJSON(ws, 'pass'));
    expect((await readSyncFile(fake(locked, 5), 'pass')).encrypted).toBe(true);
  });
});

describe('v1.22.1 file time moved but nobody else saved', () => {
  // A file whose "last changed" time a cloud app can bump on its own, like Google Drive on Android.
  const driveFile = () => {
    const f = {
      kind: 'handle' as const,
      name: 'mvplanner-workspace.json',
      text: '',
      mtime: 1000,
      queryPermission: async () => 'granted' as PermissionState,
      requestPermission: async () => 'granted' as PermissionState,
      lastModified: async () => f.mtime,
      readText: async () => f.text,
      writeText: async (t: string) => {
        f.text = t;
        f.mtime += 1;
      },
      persisted: () => null,
    };
    return f;
  };

  it('treats the same copy with a new time as unchanged, so the phone just saves', async () => {
    const file = driveFile();
    const mine = at('2026-12-08T03:19:00Z');
    const written = await writeSyncFile(file, mine, null);
    file.mtime += 5000; // Drive uploads the file and touches its time
    expect(await file.lastModified()).not.toBe(written.lastModified);
    const snap = await readSyncFile(file, null);
    expect(fileUnchangedSince(snap.workspace, mine.updatedAt!)).toBe(true);
  });

  it('still spots a real change from another device', async () => {
    const file = driveFile();
    const mine = at('2026-12-08T03:19:00Z');
    await writeSyncFile(file, mine, null);
    await writeSyncFile(file, at('2026-12-08T03:25:00Z'), null); // the Mac app saves its own edit
    const snap = await readSyncFile(file, null);
    expect(fileUnchangedSince(snap.workspace, mine.updatedAt!)).toBe(false);
  });

  it('never calls an empty file or an unknown last copy unchanged', () => {
    expect(fileUnchangedSince(null, '2026-12-08T03:19:00Z')).toBe(false);
    expect(fileUnchangedSince(at('2026-12-08T03:19:00Z'), null)).toBe(false);
  });

  it('works for a passphrase-locked file too', async () => {
    const file = driveFile();
    const mine = at('2026-12-08T03:19:00Z');
    await writeSyncFile(file, mine, 'hunter2');
    file.mtime += 5000;
    const snap = await readSyncFile(file, 'hunter2');
    expect(fileUnchangedSince(snap.workspace, mine.updatedAt!)).toBe(true);
  });

  it('32.7: sees that the file already holds this tab’s copy, locked or unlocked like here', async () => {
    const file = driveFile();
    const mine = at('2026-12-26T03:19:00Z');
    await writeSyncFile(file, mine, null);
    const plain = await readSyncFile(file, null);
    expect(fileIsThisCopy(plain, mine.updatedAt, false)).toBe(true);
    expect(fileIsThisCopy(plain, mine.updatedAt, true)).toBe(false); // the lock was just turned on: it still has to be written
    expect(fileIsThisCopy(plain, '2026-12-26T03:18:00Z', false)).toBe(false);
    expect(fileIsThisCopy(plain, undefined, false)).toBe(false);
    await writeSyncFile(file, mine, 'hunter2');
    expect(fileIsThisCopy(await readSyncFile(file, 'hunter2'), mine.updatedAt, true)).toBe(true);
  });
});

describe('v1.24.1 sync safety (review 11)', () => {
  it('11.1: an older file never loads silently on reopen, even if only the file changed', () => {
    const base = '2026-12-08T10:00:00Z';
    const local = at(base); // untouched here since the last sync
    expect(reconcileDecision(local, at('2026-12-08T09:00:00Z'), base)).toBe('conflict'); // cloud put back an old copy
    expect(reconcileDecision(local, at('2026-12-08T11:00:00Z'), base)).toBe('file'); // a real newer save elsewhere
    expect(reconcileDecision(at('2026-12-08T11:00:00Z'), at(base), base)).toBe('local');
  });
});

describe('v1.26.1 sync wording and phone sync (reviews 12 and 15)', () => {
  it('15.5: names Chrome, Firefox and Edge on an iPhone', () => {
    const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
    expect(browserName(`${ios} CriOS/131.0 Mobile/15E148 Safari/604.1`)).toBe('Chrome');
    expect(browserName(`${ios} FxiOS/133.0 Mobile/15E148 Safari/605.1.15`)).toBe('Firefox');
    expect(browserName(`${ios} EdgiOS/131.0 Mobile/15E148 Safari/605.1.15`)).toBe('Edge');
    expect(browserName(`${ios} Version/17.6 Mobile/15E148 Safari/604.1`)).toBe('Safari');
  });

  it('15.3: a sync file saved by hand is signed and keeps the apps from the copy opened', async () => {
    const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
    const prior = { mac: { at: '2026-12-01T10:00:00Z', path: '/Users/x/Drive/MVPlanner/mvplanner-workspace.json' } };
    const out = (await manualSyncPayload(createInitialWorkspace(), null, prior, android)) as { savedBy: { app: string }; linkedApps: Record<string, unknown> };
    expect(out.savedBy.app).toBe('phone');
    expect(Object.keys(out.linkedApps).sort()).toEqual(['mac', 'phone']);
  });
});

describe('answering a conflict after the file has changed again', () => {
  const file = (text: string, modified = 9): SyncFileHandle =>
    ({ kind: 'handle', name: 'w.json', lastModified: async () => modified, readText: async () => text }) as unknown as SyncFileHandle;
  const seen = at('2026-12-29T01:00:00.000Z');

  it('uses the file as it is now, not as it was when the question came up', async () => {
    const later = at('2026-12-29T03:00:00.000Z');
    const got = await fileCopyNow(file(JSON.stringify(later)), null, seen);
    expect(got.workspace?.updatedAt).toBe(later.updatedAt);
    expect(got.modified).toBe(9);
  });

  it('falls back to the copy first seen when the file is empty or half written', async () => {
    expect((await fileCopyNow(file(''), null, seen)).workspace).toBe(seen);
    expect((await fileCopyNow(file('{"schemaVersion":1,'), null, seen)).workspace).toBe(seen);
  });

  it('stops rather than write over a file locked with another passphrase', async () => {
    const locked = JSON.stringify(await encryptJSON(seen, 'other1'));
    await expect(fileCopyNow(file(locked), null, seen)).rejects.toBeInstanceOf(SyncFileLockedError);
    await expect(fileCopyNow(file(locked), 'mine12', seen)).rejects.toMatchObject({ name: 'OperationError' });
  });
});
