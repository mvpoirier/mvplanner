import { describe, expect, it } from 'vitest';
import { demoClassLists } from '../../presets/demoBinder';
import { labelColWidths } from '../columnWidths';
import { describeGroups, groupCount, makeGroups, parseNames, pickName } from '../classroomTools';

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
