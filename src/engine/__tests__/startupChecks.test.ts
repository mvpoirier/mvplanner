import { describe, expect, it } from 'vitest';
import {
  buildStartupChecks,
  prettySyncPath,
  summariseChecks,
  type StartupInputs,
} from '../startupChecks';

const now = new Date(2026, 11, 3, 8, 0);
const base = (over: Partial<StartupInputs> = {}): StartupInputs => ({
  notifications: 'granted',
  fileAccess: 'granted',
  menuBar: 'granted',
  sync: {
    status: 'idle',
    path: '~/Library/Mobile Documents/com~apple~CloudDocs/MVPlanner/mvplanner-workspace.json',
    error: null,
    lastSavedBy: { who: 'the web browser (Chrome)', at: new Date(2026, 11, 3, 7, 30).toISOString() },
  },
  storage: { ok: true, error: null, lastBackupAt: new Date(2026, 11, 3, 7, 2).toISOString() },
  binder: { title: 'School 2026–27', startDate: '2026-08-03', endDate: '2027-06-18', archived: false, isDemo: false },
  today: { iso: '2026-12-03', isSchoolDay: true, dayLabel: 'Day A (A16)', weekLabel: 'Week 16 of 44' },
  reminders: { enabled: true, leadMin: 5, menuBar: true, pausedToday: false },
  hasDemo: true,
  now,
  ...over,
});
const row = (i: StartupInputs, id: string) => buildStartupChecks(i).find((r) => r.id === id)!;

describe('startup check', () => {
  it('passes all 8 checks when everything works', () => {
    const rows = buildStartupChecks(base());
    expect(rows.map((r) => r.id)).toEqual([
      'notifications',
      'fileAccess',
      'menuBar',
      'sync',
      'storage',
      'schoolYear',
      'reminders',
      'demo',
    ]);
    const s = summariseChecks(rows);
    expect(s.allOk).toBe(true);
    expect(s.passed).toBe(8);
  });

  it('says which app saved the sync file last, and where it is', () => {
    const r = row(base(), 'sync');
    expect(r.state).toBe('ok');
    expect(r.detail).toContain('iCloud Drive › MVPlanner');
    expect(r.detail).toContain('last saved by the web browser (Chrome), today');
  });

  it('offers Allow for permissions asked again after an app update', () => {
    const i = base({ notifications: 'prompt', fileAccess: 'prompt', sync: { ...base().sync, status: 'needs-permission' } });
    const rows = buildStartupChecks(i);
    expect(row(i, 'notifications')).toMatchObject({ state: 'bad', fix: 'allow-notifications', fixLabel: 'Allow' });
    expect(row(i, 'fileAccess')).toMatchObject({ state: 'bad', fix: 'allow-files' });
    expect(row(i, 'sync')).toMatchObject({ state: 'warn', fix: 'reconnect-sync' });
    const s = summariseChecks(rows);
    expect(s.allOk).toBe(false);
    expect(s.allowable.map((r) => r.id)).toEqual(['notifications', 'fileAccess', 'sync']);
    expect(s.allowCount).toBe(2); // the sync file reconnects with file access (review 8.5)
  });

  it('sends a turned-off permission to the Permissions window', () => {
    expect(row(base({ notifications: 'denied' }), 'notifications')).toMatchObject({ fix: 'open-permissions' });
  });

  it('keeps rows as "checking" until their answer arrives', () => {
    const i = base({ notifications: 'checking', sync: { ...base().sync, status: 'checking' } });
    const s = summariseChecks(buildStartupChecks(i));
    expect(s.done).toBe(false);
    expect(s.checking).toBe(2);
    expect(s.allOk).toBe(false);
  });

  it('flags an unlinked sync file, a sync conflict and a storage problem', () => {
    expect(row(base({ sync: { ...base().sync, status: 'unlinked', path: null } }), 'sync')).toMatchObject({ state: 'warn', fix: 'open-sync' });
    expect(row(base({ sync: { ...base().sync, status: 'conflict' } }), 'sync')).toMatchObject({ state: 'bad', fixLabel: 'Choose' });
    expect(row(base({ storage: { ok: false, error: 'Disk full', lastBackupAt: null } }), 'storage')).toMatchObject({
      state: 'bad',
      detail: 'Disk full',
    });
  });

  it('warns when today is outside the open timetable', () => {
    const r = row(base({ today: { iso: '2027-08-20', isSchoolDay: false, dayLabel: null, weekLabel: null } }), 'schoolYear');
    expect(r).toMatchObject({ state: 'warn', fix: 'open-shelf' });
  });

  it('shows today on the timetable', () => {
    expect(row(base(), 'schoolYear').detail).toBe('School 2026–27 · today is Day A (A16) · Week 16 of 44');
  });

  it('reports reminders that are off or paused', () => {
    expect(row(base({ reminders: { ...base().reminders, enabled: false } }), 'reminders')).toMatchObject({ state: 'warn' });
    expect(row(base({ reminders: { ...base().reminders, pausedToday: true } }), 'reminders')).toMatchObject({
      fix: 'resume-reminders',
    });
  });

  it('offers to put the demo binder back if it is missing', () => {
    expect(row(base({ hasDemo: false }), 'demo')).toMatchObject({ state: 'warn', fix: 'restore-demo' });
  });

  it('a menu bar turned off in Reminders is fine', () => {
    expect(row(base({ menuBar: 'prompt', reminders: { ...base().reminders, menuBar: false } }), 'menuBar').state).toBe('ok');
  });

  it('shortens sync file paths to the cloud folder', () => {
    expect(prettySyncPath('~/Library/CloudStorage/OneDrive-School/MVPlanner/mvplanner-workspace.json')).toBe('OneDrive › MVPlanner');
    expect(prettySyncPath('/Users/mike/Library/CloudStorage/GoogleDrive-a@b.c/My Drive/MVPlanner/mvplanner-workspace.json')).toBe(
      'Google Drive (a@b.c) › MVPlanner',
    );
    expect(prettySyncPath(null)).toBe('your sync file');
  });
});
