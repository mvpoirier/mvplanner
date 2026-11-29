import { describe, expect, it } from 'vitest';
import { nextCellPlan } from '../clearLessons';
import { asRestored } from '../../services/savedVersions';
import { pickNewerCopy } from '../../services/localFileSync';
import { createInitialWorkspace } from '../../presets/demoBinder';
import type { CellPlan } from '../../types/planner';

describe('Clearing one lesson', () => {
  it('keeps the unit tag when the text is cleared', () => {
    const plan: CellPlan = { text: '', ink: 'pencil', unit: { id: 'u1', lesson: 3 } };
    expect(nextCellPlan(plan)).toEqual(plan);
  });

  it('drops the sequence marker with the text it marked', () => {
    const plan: CellPlan = { text: '', ink: 'pencil', unit: { id: 'u1', lesson: 3 }, seqFrom: '2026-12-01__p1' };
    expect(nextCellPlan(plan)).toEqual({ text: '', ink: 'pencil', unit: { id: 'u1', lesson: 3 } });
  });

  it('removes a cell with nothing left in it', () => {
    expect(nextCellPlan({ text: '  ', ink: 'pencil' })).toBeNull();
    expect(nextCellPlan({ text: '', ink: 'pencil', seqFrom: '2026-12-01__p1' })).toBeNull();
  });

  it('keeps a cell that still has text', () => {
    const plan: CellPlan = { text: 'Lab', ink: 'pencil', seqFrom: '2026-12-01__p1' };
    expect(nextCellPlan(plan)).toBe(plan);
  });
});

describe('Restoring a saved version', () => {
  it('counts as the newest copy for the sync file', () => {
    const old = { ...createInitialWorkspace(), updatedAt: '2026-11-01T08:00:00.000Z' };
    const fileBeforeRestore = { ...old, updatedAt: '2026-11-28T08:00:00.000Z' };
    const restored = asRestored(old, new Date('2026-11-29T08:00:00.000Z'));
    expect(restored.updatedAt).toBe('2026-11-29T08:00:00.000Z');
    expect(restored.binders).toBe(old.binders);
    expect(pickNewerCopy(restored, fileBeforeRestore)).toBe('local');
    // without the fresh stamp, the older file would have won
    expect(pickNewerCopy(old, fileBeforeRestore)).toBe('file');
  });
});
