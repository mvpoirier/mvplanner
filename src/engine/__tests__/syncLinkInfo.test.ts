import { describe, expect, it } from 'vitest';
import { createInitialWorkspace } from '../../presets/demoBinder';
import {
  cloudPlaceName,
  readSyncFile,
  takeSavedBy,
  writeSyncFile,
  type SyncFileHandle,
} from '../../services/localFileSync';
import { SKIPPED_PLACE, syncLinkView } from '../../services/syncLinkInfo';

const memoryFile = (path?: string): SyncFileHandle & { text: string } => {
  const f = {
    kind: (path ? 'path' : 'handle') as 'path' | 'handle',
    name: 'mvplanner-workspace.json',
    path,
    text: '',
    queryPermission: async () => 'granted' as PermissionState,
    requestPermission: async () => 'granted' as PermissionState,
    lastModified: async () => 1,
    readText: async () => f.text,
    writeText: async (t: string) => {
      f.text = t;
    },
    persisted: () => null,
  };
  return f;
};
const MAC = '~/Library/CloudStorage/GoogleDrive-teacher@example.com/My Drive/MVPlanner/mvplanner-workspace.json';

describe('apps signing the sync file', () => {
  it('keeps both signatures when the Mac app and the website take turns saving', async () => {
    const macSide = memoryFile(MAC);
    const first = await writeSyncFile(macSide, createInitialWorkspace(), null);
    expect(first.linkedApps.mac?.path).toBe(MAC);

    const webSide = memoryFile();
    webSide.text = macSide.text;
    const seen = await readSyncFile(webSide, null);
    const second = await writeSyncFile(webSide, seen.workspace!, null, seen.linkedApps);
    expect(second.linkedApps.mac?.path).toBe(MAC);
    expect(second.linkedApps.web).toBeTruthy();

    const back = await readSyncFile(webSide, null);
    expect(back.savedBy?.app).toBe('web');
    expect(Object.keys(back.linkedApps).sort()).toEqual(['mac', 'web']);
    // The signatures never leak into the timetable data itself
    expect(back.workspace).not.toHaveProperty('linkedApps');
    expect(back.workspace).not.toHaveProperty('savedBy');
  });

  it('counts the last saver of an older file as linked', () => {
    const old = { ...createInitialWorkspace(), savedBy: { app: 'mac', at: '2026-12-01T10:00:00Z' } };
    expect(takeSavedBy(old as never).linkedApps).toEqual({ mac: { at: '2026-12-01T10:00:00Z' } });
  });
});

describe('where the file is and whether it is linked', () => {
  const base = { filePath: null, fileName: 'mvplanner-workspace.json', lastSavedBy: null, webPlace: null };

  it('names the cloud service from a Mac path', () => {
    expect(cloudPlaceName(MAC)).toBe('Google Drive');
    expect(cloudPlaceName('~/Library/Mobile Documents/com~apple~CloudDocs/MVPlanner/x.json')).toBe('iCloud Drive');
    expect(cloudPlaceName('~/Library/CloudStorage/OneDrive-School/MVPlanner/x.json')).toBe('OneDrive School');
    expect(cloudPlaceName('~/Documents/MVPlanner/x.json')).toBe('this Mac');
  });

  it('website learns the place from the Mac app and shows both apps', () => {
    const v = syncLinkView({
      ...base,
      desktopMode: false,
      linkedApps: { mac: { at: '2026-12-03T12:29:00Z', path: MAC }, web: { at: '2026-12-03T12:31:00Z', browser: 'Chrome' } },
    });
    expect(v.title).toBe('Saved to Google Drive');
    expect(v.shortPath).toBe('MVPlanner/mvplanner-workspace.json');
    expect(v.linked).toBe(true);
    expect(v.rows.map((r) => [r.label, r.last])).toEqual([
      ['Website (Chrome)', true],
      ['Mac app', false],
    ]);
    expect(v.askPlace).toBe(false);
  });

  it('website asks once when it cannot tell, then shows the answer', () => {
    const only = { ...base, desktopMode: false, linkedApps: { web: { at: '2026-12-03T12:31:00Z' } } };
    expect(syncLinkView(only).askPlace).toBe(true);
    expect(syncLinkView(only).onlyApp).toBe('web');
    const told = syncLinkView({ ...only, webPlace: 'OneDrive' });
    expect(told.askPlace).toBe(false);
    expect(told.title).toBe('Saved to OneDrive');
    expect(told.placeFromPerson).toBe(true);
    const skipped = syncLinkView({ ...only, webPlace: SKIPPED_PLACE });
    expect(skipped.askPlace).toBe(false);
    expect(skipped.title).toBe('Saved to your sync file');
  });

  it('Mac app on its own says the website is not linked yet', () => {
    const v = syncLinkView({ ...base, desktopMode: true, filePath: MAC, linkedApps: { mac: { at: '2026-12-03T12:29:00Z', path: MAC } } });
    expect(v.onlyApp).toBe('mac');
    expect(v.linked).toBe(false);
    expect(v.askPlace).toBe(false);
  });
});
