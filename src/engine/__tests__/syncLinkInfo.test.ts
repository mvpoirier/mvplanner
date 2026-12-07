import { describe, expect, it } from 'vitest';
import { createInitialWorkspace } from '../../presets/demoBinder';
import {
  cloudPlaceName,
  describeSaver,
  googleAccount,
  isPhoneDevice,
  readSyncFile,
  savedByThis,
  signLinkedApps,
  takeSavedBy,
  thisApp,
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
    expect(cloudPlaceName(MAC)).toBe('Google Drive (teacher@example.com)');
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
    expect(v.title).toBe('Saved to Google Drive (teacher@example.com)');
    expect(v.shortPath).toBe('MVPlanner/mvplanner-workspace.json');
    expect(v.linked).toBe(true);
    expect(v.rows.map((r) => [r.label, r.last])).toEqual([
      ['Web browser (Chrome)', true],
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

const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const ANDROID_TABLET = 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

describe('v1.19.0 phone as a third linked app', () => {
  it('tells a phone from a computer or tablet', () => {
    expect(isPhoneDevice(ANDROID_CHROME)).toBe(true);
    expect(isPhoneDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1')).toBe(true);
    expect(isPhoneDevice(ANDROID_TABLET)).toBe(false);
    expect(isPhoneDevice(MAC_CHROME)).toBe(false);
    expect(thisApp({}, ANDROID_CHROME)).toBe('phone');
    expect(thisApp({}, MAC_CHROME)).toBe('web');
    expect(thisApp({ path: MAC }, ANDROID_CHROME)).toBe('mac');
    expect(savedByThis({}, 'T', ANDROID_CHROME)).toEqual({ app: 'phone', browser: 'Chrome', at: 'T' });
    expect(describeSaver({ app: 'phone', browser: 'Chrome', at: 'T' })).toBe('the phone (Chrome)');
  });

  it('keeps all three signatures when the web browser, Mac app and phone take turns', async () => {
    const macSide = memoryFile(MAC);
    await writeSyncFile(macSide, createInitialWorkspace(), null);
    let seen = await readSyncFile(macSide, null);
    const web = signLinkedApps(seen.linkedApps, savedByThis({}, '2026-12-06T08:00:00Z', MAC_CHROME));
    const phone = signLinkedApps(web, savedByThis({}, '2026-12-06T09:00:00Z', ANDROID_CHROME));
    expect(Object.keys(phone).sort()).toEqual(['mac', 'phone', 'web']);
    expect(phone.phone).toEqual({ at: '2026-12-06T09:00:00Z', browser: 'Chrome' });

    // Written by the Mac app again: the phone and web signatures stay in the file
    const again = await writeSyncFile(macSide, seen.workspace!, null, phone);
    expect(Object.keys(again.linkedApps).sort()).toEqual(['mac', 'phone', 'web']);
    seen = await readSyncFile(macSide, null);
    expect(seen.linkedApps.phone?.browser).toBe('Chrome');
    expect(seen.linkedApps.mac?.path).toBe(MAC);
  });

  it('reads a phone "saved by" stamp off an older file without signatures', () => {
    const old = { ...createInitialWorkspace(), savedBy: { app: 'phone', browser: 'Chrome', at: 'T' } };
    const r = takeSavedBy(old as never);
    expect(r.savedBy?.app).toBe('phone');
    expect(r.linkedApps).toEqual({ phone: { at: 'T', browser: 'Chrome' } });
  });

  it('shows three badges in a fixed order, newest saver marked', () => {
    const base = { filePath: null, fileName: 'mvplanner-workspace.json', lastSavedBy: null, webPlace: null, desktopMode: false };
    const v = syncLinkView({
      ...base,
      linkedApps: {
        mac: { at: '2026-12-06T07:00:00Z', path: MAC },
        web: { at: '2026-12-06T08:00:00Z', browser: 'Chrome' },
        phone: { at: '2026-12-06T09:00:00Z', browser: 'Chrome' },
      },
    });
    expect(v.linked).toBe(true);
    expect(v.linkText).toBe('Linked: web browser + Mac app + phone');
    expect(v.missing).toEqual([]);
    expect(v.rows.map((r) => [r.label, r.last])).toEqual([
      ['Phone (Chrome)', true],
      ['Web browser (Chrome)', false],
      ['Mac app', false],
    ]);
  });

  it('two of three is linked, and names the one still missing', () => {
    const base = { filePath: MAC, fileName: null, lastSavedBy: null, webPlace: null, desktopMode: true };
    const v = syncLinkView({ ...base, linkedApps: { mac: { at: '2026-12-06T07:00:00Z', path: MAC }, phone: { at: '2026-12-06T09:00:00Z' } } });
    expect(v.linked).toBe(true);
    expect(v.linkText).toBe('Linked: Mac app + phone');
    expect(v.missing).toEqual(['web']);
    const only = syncLinkView({ ...base, linkedApps: { phone: { at: 'T' } } });
    expect(only.onlyApp).toBe('phone');
    expect(only.linkText).toBe('Only the phone uses this file');
    expect(only.missing).toEqual(['web', 'mac']);
  });
});

describe('v1.21.1 which Google account', () => {
  it('reads the Google account from a Google Drive for desktop path', () => {
    expect(googleAccount(MAC)).toBe('teacher@example.com');
    expect(googleAccount('~/Library/CloudStorage/GoogleDrive-second@school.org/My Drive/MVPlanner/x.json')).toBe('second@school.org');
    expect(googleAccount('~/Library/CloudStorage/OneDrive-School/MVPlanner/x.json')).toBeNull();
    expect(googleAccount(null)).toBeNull();
    // An older Google Drive folder without an account still says Google Drive
    expect(cloudPlaceName('~/Library/CloudStorage/GoogleDrive/My Drive/x.json')).toBe('Google Drive');
  });

  it('two Google accounts give two different places', () => {
    const a = cloudPlaceName('~/Library/CloudStorage/GoogleDrive-home@gmail.com/My Drive/MVPlanner/mvplanner-workspace.json');
    const b = cloudPlaceName('~/Library/CloudStorage/GoogleDrive-work@school.org/My Drive/MVPlanner/mvplanner-workspace.json');
    expect(a).toBe('Google Drive (home@gmail.com)');
    expect(b).toBe('Google Drive (work@school.org)');
  });
});
