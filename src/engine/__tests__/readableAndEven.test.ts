import { describe, expect, it } from 'vitest';
import { clampDate, rangeLabel, shortDate } from '../dateUtils';
import { evenRows } from '../evenRows';
import { nextCell } from '../cellMove';
import { BUILT_IN_THEMES } from '../../themes/builtins';
import { classVars, themeVars } from '../../themes/engine';
import { contrast, mix } from '../../themes/colour';
import { CYCLE_COLOURS } from '../../periods/render';

/** Class colours like the demo's: blue, pink, purple, teal, yellow and a dark green. */
const DEMO_BINDER_COLOURS = ['#a4c2f4', '#f4cccc', '#d9d2e9', '#d0e9ef', '#ffff00', '#166534'];

describe('dates are written one way', () => {
  it('day first, with a space', () => {
    expect(shortDate('2026-11-30')).toBe('30 Nov');
    expect(rangeLabel('2026-10-19', '2026-10-23')).toBe('19–23 Oct 2026');
    expect(rangeLabel('2026-11-30', '2026-12-04')).toBe('30 Nov – 4 Dec 2026');
    expect(rangeLabel('2026-12-28', '2027-01-01')).toBe('28 Dec 2026 – 1 Jan 2027');
  });
  it('a new day off starts on today, kept inside the year', () => {
    expect(clampDate('2026-12-29', '2026-08-10', '2027-06-18')).toBe('2026-12-29');
    expect(clampDate('2026-07-01', '2026-08-10', '2027-06-18')).toBe('2026-08-10');
    expect(clampDate('2027-08-01', '2026-08-10', '2027-06-18')).toBe('2027-06-18');
  });
});

describe('row heights shared by the two pages', () => {
  it('follow the weights when everything fits', () => {
    expect(evenRows(300, [10, 10, 10], [1, 1, 1])).toEqual([100, 100, 100]);
  });
  it('give a long lesson its room and share the rest', () => {
    expect(evenRows(300, [10, 160, 10], [1, 1, 1])).toEqual([70, 160, 70]);
    // Taking room for one row can make another too small: that one keeps its minimum too
    expect(evenRows(300, [10, 160, 95], [1, 1, 1])).toEqual([45, 160, 95]);
  });
  it('never go under what the words need', () => {
    expect(evenRows(100, [60, 60], [1, 1])).toEqual([60, 60]);
  });
});

describe('arrow keys from a lesson reached with Tab', () => {
  const periods = ['P1', 'B', 'P2'];
  const cells = ['2026-11-30', '2026-12-01', '2026-12-03'].flatMap((date) => ['P1', 'P2'].map((periodId) => ({ date, periodId })));
  it('go to the next lesson, over gaps', () => {
    expect(nextCell(cells, periods, { date: '2026-12-01', periodId: 'P1' }, 'ArrowRight')).toEqual({ date: '2026-12-03', periodId: 'P1' });
    expect(nextCell(cells, periods, { date: '2026-12-01', periodId: 'P1' }, 'ArrowLeft')).toEqual({ date: '2026-11-30', periodId: 'P1' });
    expect(nextCell(cells, periods, { date: '2026-12-01', periodId: 'P1' }, 'ArrowDown')).toEqual({ date: '2026-12-01', periodId: 'P2' });
  });
  it('turn the week at the edge, and stop at the top and bottom', () => {
    expect(nextCell(cells, periods, { date: '2026-12-03', periodId: 'P1' }, 'ArrowRight')).toBe('next');
    expect(nextCell(cells, periods, { date: '2026-11-30', periodId: 'P1' }, 'ArrowLeft')).toBe('prev');
    expect(nextCell(cells, periods, { date: '2026-11-30', periodId: 'P1' }, 'ArrowUp')).toBeNull();
    expect(nextCell(cells, periods, { date: '2026-11-30', periodId: 'P2' }, 'ArrowDown')).toBeNull();
  });
});

describe('colours that can be read (4.5 to 1)', () => {
  it('white letters on every cycle day colour', () => {
    for (const c of CYCLE_COLOURS) expect(contrast('#ffffff', c), c).toBeGreaterThanOrEqual(4.5);
  });
  for (const t of BUILT_IN_THEMES) {
    it(`${t.name}: small grey text, the accent and the inks`, () => {
      const v = themeVars(t, '#1d3f7a');
      for (const bg of [v['--th-paper'], v['--th-surface']]) {
        expect(contrast(v['--th-muted'], bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(v['--th-accent-ink'], bg)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(v['--th-breaks-muted'], mix(v['--th-surface'], v['--th-breaks'], 0.45))).toBeGreaterThanOrEqual(4.5);
      for (const ink of ['--th-ink-blue', '--th-ink-red']) expect(contrast(v[ink], v['--th-paper'])).toBeGreaterThanOrEqual(4.5);
      for (const colour of DEMO_BINDER_COLOURS) {
        const c = classVars(colour, t);
        const bg = c['--cls-bg'] === 'transparent' ? v['--th-paper'] : c['--cls-bg'];
        for (const ink of ['--cls-ink-blue', '--cls-ink-red']) expect(contrast(c[ink], bg), `${ink} on ${colour}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
