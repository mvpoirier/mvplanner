import { describe, expect, it } from 'vitest';
import type { AcademicYearBinder } from '../../types/planner';
import { demoClassLists, demoSavedPlans } from '../../presets/demoBinder';
import { labelColWidths } from '../columnWidths';
import {
  addToPlan,
  boardHops,
  scaleDelays,
  SELECT_SPEEDS,
  easeOutCubic,
  sliceAtPointer,
  spinStop,
  wheelLabels,
  describeGroups,
  groupCount,
  madeDate,
  makeGroups,
  makeTables,
  parseNames,
  pickName,
  planOnToday,
  sortPlans,
  suggestPlanName,
  withClassTools,
} from '../classroomTools';

const names = (n: number) => Array.from({ length: n }, (_, i) => `Student ${i + 1}`);

describe('class lists', () => {
  it('reads one name per line, or pasted from a spreadsheet', () => {
    expect(parseNames('Ava Lind\n\n  Ben  Ok \nava lind\nChloe\tDan, Eli')).toEqual(['Ava Lind', 'Ben Ok', 'Chloe', 'Dan', 'Eli']);
  });
});

describe('random groups', () => {
  it('"N groups" makes exactly N groups that differ by at most one', () => {
    const g = makeGroups(names(20), 'count', 6);
    expect(g).toHaveLength(6);
    expect(g.map((x) => x.length)).toEqual([4, 4, 3, 3, 3, 3]);
    expect(describeGroups(g)).toBe('2 groups of 4, 4 groups of 3');
  });

  it('"groups of N" never goes over N', () => {
    expect(makeGroups(names(18), 'size', 4).map((x) => x.length)).toEqual([4, 4, 4, 3, 3]);
    expect(makeGroups(names(20), 'size', 4).map((x) => x.length)).toEqual([4, 4, 4, 4, 4]);
    expect(groupCount(0, 'size', 4)).toBe(0);
    expect(groupCount(3, 'count', 6)).toBe(3);
  });

  it('uses every student once', () => {
    const all = makeGroups(names(23), 'size', 3).flat();
    expect(new Set(all).size).toBe(23);
  });
});

describe('random picker', () => {
  it('avoids repeating the last pick when it can', () => {
    for (let i = 0; i < 20; i++) expect(pickName(['A', 'B'], 'A')).toBe('B');
    expect(pickName(['A'], 'A')).toBe('A');
    expect(pickName([], null)).toBeNull();
  });
});

describe('demo class lists', () => {
  it('has made-up names for each demo class with no repeats', () => {
    const lists = demoClassLists();
    expect(Object.keys(lists).sort()).toEqual(['CHEM11', 'PHY10', 'PHY12', 'SCI8']);
    for (const names of Object.values(lists)) expect(new Set(names).size).toBe(names.length);
    expect(lists.PHY10.length).toBeGreaterThanOrEqual(18);
  });
});

describe('period and bell columns', () => {
  it('are the same width on the left page and the right page (73% of the page)', () => {
    const left = labelColWidths(1, 3);
    const right = labelColWidths(0.73, 2).map((w) => w * 0.73);
    expect(right[0]).toBeCloseTo(left[0], 1);
    expect(right[1]).toBeCloseTo(left[1], 1);
    expect(right[2]).toBeCloseTo(left[2], 1); // days match too
  });
});

describe('seating plan', () => {
  it('keeps locked students at their table when shuffling', () => {
    const list = names(20);
    for (let i = 0; i < 10; i++) {
      const { tables } = makeTables(list, { mode: 'count', n: 5, locks: { 'Student 1': 2, 'Student 2': 2, 'Student 3': 0 } });
      expect(tables[2]).toEqual(expect.arrayContaining(['Student 1', 'Student 2']));
      expect(tables[0]).toContain('Student 3');
      expect(tables.map((t) => t.length)).toEqual([4, 4, 4, 4, 4]);
      expect(new Set(tables.flat()).size).toBe(20);
    }
  });

  it('fills own table sizes and reports who does not fit', () => {
    const { tables, unseated } = makeTables(names(12), { mode: 'count', n: 3, sizes: [6, 4] });
    expect(tables.map((t) => t.length)).toEqual([6, 4]);
    expect(unseated).toHaveLength(2);
    const few = makeTables(names(5), { mode: 'count', n: 3, sizes: [4, 4] });
    expect(few.unseated).toHaveLength(0);
    expect(few.tables.flat()).toHaveLength(5);
  });

  it('ignores locks to tables that no longer exist', () => {
    const { tables } = makeTables(names(6), { mode: 'count', n: 2, locks: { 'Student 1': 5 } });
    expect(tables).toHaveLength(2);
    expect(tables.flat()).toContain('Student 1');
  });
});

describe('saved groups and seating plans', () => {
  it('shows a saved plan on today\'s class list: leavers dropped, joiners not placed', () => {
    const saved = [['Ava', 'Ben'], ['Chloe', 'Dan']];
    const r = planOnToday(saved, ['Ava', 'Chloe', 'Dan', 'Eli']);
    expect(r.tables).toEqual([['Ava'], ['Chloe', 'Dan']]);
    expect(r.notPlaced).toEqual(['Eli']);
  });

  it('adds new students to the emptiest table without moving anyone', () => {
    const r = addToPlan([['Ava'], ['Chloe', 'Dan']], ['Eli', 'Finn']);
    expect(r.tables).toEqual([['Ava', 'Eli', 'Finn'], ['Chloe', 'Dan']]);
    expect(r.unseated).toEqual([]);
  });

  it('respects own table sizes when adding, and reports who does not fit', () => {
    const r = addToPlan([['Ava', 'Ben'], ['Chloe']], ['Eli', 'Finn'], [2, 2]);
    expect(r.tables).toEqual([['Ava', 'Ben'], ['Chloe', 'Eli']]);
    expect(r.unseated).toEqual(['Finn']);
  });

  it('suggests a dated name and numbers repeats', () => {
    const now = new Date(2026, 11, 3, 9, 0).toISOString();
    expect(suggestPlanName('seating', now, [])).toBe('Seats · 3 Dec 2026');
    expect(suggestPlanName('groups', now, ['groups · 3 Dec 2026'])).toBe('Groups · 3 Dec 2026 (2)');
    expect(madeDate('nonsense')).toBe('');
  });

  it('lists plans newest first', () => {
    const p = (id: string, createdAt: string) => ({ id, createdAt });
    expect(sortPlans([p('a', '2026-10-01T00:00:00Z'), p('b', '2026-12-01T00:00:00Z')]).map((x) => x.id)).toEqual(['b', 'a']);
  });

  it('writes one class\'s plans and settings back, removing empty entries', () => {
    const plan = { id: 'p1', kind: 'seating' as const, name: 'X', createdAt: '2026-12-03T00:00:00Z', tables: [['Ava']] };
    let b: Pick<AcademicYearBinder, 'seating' | 'savedPlans'> = {};
    b = withClassTools(b, 'PHY10', { plans: [plan], seating: { activePlanId: 'p1' } });
    expect(b.savedPlans?.PHY10).toHaveLength(1);
    expect(b.seating?.PHY10).toEqual({ activePlanId: 'p1' });
    b = withClassTools(b, 'PHY10', { plans: [], seating: { groupLocks: {} } });
    expect(b.savedPlans).toEqual({});
    expect(b.seating).toEqual({});
  });

  it('gives the demo binder made-up examples of both, with the seating plan reopening on its saved plan', () => {
    const lists = demoClassLists();
    const { savedPlans, seating } = demoSavedPlans(lists);
    const kinds = savedPlans.PHY10.map((p) => p.kind).sort();
    expect(kinds).toEqual(['groups', 'seating']);
    for (const p of savedPlans.PHY10) expect(p.tables.flat().sort()).toEqual([...lists.PHY10].sort());
    expect(seating.PHY10.activePlanId).toBe('demo-seats');
    // Same every time
    expect(demoSavedPlans(lists).savedPlans.PHY10[0].tables).toEqual(savedPlans.PHY10[0].tables);
  });
});

describe('Select: wheel and board', () => {
  it('labels the wheel with first names, adding an initial when two match', () => {
    expect(wheelLabels(['Ava Lind', 'Ben Ok', 'Ava Chen', 'Cher'])).toEqual(['Ava L.', 'Ben', 'Ava C.', 'Cher']);
  });

  it('stops the wheel with the winner under the pointer, after full turns', () => {
    for (const count of [2, 7, 22]) {
      for (let w = 0; w < count; w++) {
        const from = 1234.5;
        const stop = spinStop(from, count, w, 5, 0.3);
        expect(stop - from).toBeGreaterThanOrEqual(5 * 360);
        expect(stop - from).toBeLessThan(6 * 360);
        expect(sliceAtPointer(stop, count)).toBe(w);
      }
    }
  });

  it('eases out from 0 to 1', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });

  it('hops over open tiles, never twice in a row, and settles on the target', () => {
    const open = [0, 2, 3, 5, 8];
    const { tiles, delays } = boardHops(open, 3, 15);
    expect(tiles).toHaveLength(15);
    expect(tiles[tiles.length - 1]).toBe(3);
    for (let i = 1; i < tiles.length; i++) expect(tiles[i]).not.toBe(tiles[i - 1]);
    for (const t of tiles) expect(open).toContain(t);
    for (let i = 1; i < delays.length; i++) expect(delays[i]).toBeGreaterThanOrEqual(delays[i - 1]);
  });

  it('settles at once when only one tile is left', () => {
    expect(boardHops([4], 4).tiles).toEqual([4]);
  });
});

describe('Select: board with two tiles', () => {
  it('alternates and still ends on the target', () => {
    const { tiles } = boardHops([1, 7], 1, 6);
    expect(tiles).toEqual([7, 1, 7, 1, 7, 1]);
  });
});

describe('Select: Short / Medium / Long', () => {
  it('takes 1, 3 and 5 seconds, livelier the longer it is', () => {
    expect([SELECT_SPEEDS.short.ms, SELECT_SPEEDS.medium.ms, SELECT_SPEEDS.long.ms]).toEqual([1000, 3000, 5000]);
    expect(SELECT_SPEEDS.short.hops).toBeLessThan(SELECT_SPEEDS.long.hops);
    expect(SELECT_SPEEDS.short.turns).toBeLessThan(SELECT_SPEEDS.long.turns);
  });

  it('stretches the board hops to the chosen time, still slowing down at the end', () => {
    const { delays } = boardHops([0, 1, 2, 3, 4], 2, 14);
    const scaled = scaleDelays(delays.slice(1), 4250);
    expect(Math.abs(scaled.reduce((a, b) => a + b, 0) - 4250)).toBeLessThanOrEqual(scaled.length);
    for (let i = 1; i < scaled.length; i++) expect(scaled[i]).toBeGreaterThanOrEqual(scaled[i - 1]);
    expect(scaleDelays([], 1000)).toEqual([]);
  });
});
