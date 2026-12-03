import { describe, expect, it } from 'vitest';
import { createInitialWorkspace } from '../../presets/demoBinder';
import {
  browserName,
  describeSaver,
  parseSyncFileText,
  savedByThis,
  takeSavedBy,
  pickNewerCopy,
  reconcileDecision,
  SyncFileLockedError,
} from '../../services/localFileSync';
import { encryptJSON } from '../../store/cryptoLock';
import type { PlannerWorkspace } from '../../types/planner';

const at = (iso: string | undefined): PlannerWorkspace => ({ ...createInitialWorkspace(), updatedAt: iso });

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
    expect(describeSaver({ app: 'web', browser: 'Edge', at: 'T' })).toBe('the website (Edge)');
  });

  it('names the browser from its user agent', () => {
    expect(browserName('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/131.0 Safari/537.36')).toBe('Chrome');
    expect(browserName('Mozilla/5.0 (Windows) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0')).toBe('Edge');
    expect(browserName('Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15')).toBe('Safari');
  });
});
