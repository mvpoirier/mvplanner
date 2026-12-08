import { describe, expect, it } from 'vitest';
import type { PeriodRow } from '../../types/planner';
import {
  clockText,
  countdownText,
  lengthMin,
  nowIn,
  nowLabelText,
  parseClock,
  periodName,
  rowTimes,
  rowWeights,
} from '../../periods/format';
import { DEFAULT_PERIOD_LOOK, PERIOD_PRESETS, periodPreset, sanitizePeriodLook } from '../../periods/look';
import { breakLabelHtml, labelCells, phoneTimeHtml } from '../../periods/render';
import { createDemoBinder } from '../../presets/demoBinder';
import { buildPrintSpreadHTML } from '../../services/exporters/printSpread';

const P = (id: string, label: string, start?: string, end?: string, kind: PeriodRow['kind'] = 'period'): PeriodRow =>
  ({ id, label, start, end, kind }) as PeriodRow;
const periods: PeriodRow[] = [
  P('P1', 'P1', '8:00', '8:50'),
  P('B', 'Break', undefined, undefined, 'divider'),
  P('P2', 'P2', '9:10', '10:30'),
];

describe('bell times', () => {
  it('reads times and shows them in each clock format', () => {
    expect(parseClock('8:05')).toBe(485);
    expect(parseClock('25:00')).toBeNull();
    expect(clockText('13:45', '24')).toBe('13:45');
    expect(clockText('13:45', '12')).toBe('1:45');
    expect(clockText('13:45', '12ap')).toBe('1:45 pm');
    expect(clockText('0:15', '12ap')).toBe('12:15 am');
    expect(clockText('8:05', '24', true)).toBe('08:05');
    expect(clockText('after school', '12')).toBe('after school');
  });

  it('names periods', () => {
    expect(periodName('P3', 'long')).toBe('Period 3');
    expect(periodName('Period 4', 'number')).toBe('4');
    expect(periodName('Lunch', 'long')).toBe('Lunch');
    expect(periodName('P3', 'typed')).toBe('P3');
  });

  it('lets breaks borrow the neighbours’ times and sizes rows by length', () => {
    expect(rowTimes(periods, 1)).toEqual({ start: '8:50', end: '9:10' });
    expect(lengthMin('8:00', '8:50')).toBe(50);
    expect(rowWeights(periods, { rowHeights: 'fixed' }, () => 1)).toEqual([1, 1, 1]);
    const w = rowWeights(periods, { rowHeights: 'length' }, () => 1);
    expect(w[2]).toBeGreaterThan(w[0]);
    expect(w[0]).toBeGreaterThan(w[1]);
  });

  it('knows what is on now', () => {
    expect(nowIn('8:00', '8:50', 7 * 60 + 59)).toBeNull();
    const n = nowIn('8:00', '8:50', 8 * 60 + 15)!;
    expect(n.leftMin).toBe(35);
    expect(n.progress).toBeCloseTo(0.3);
    expect(nowIn('8:00', '8:50', 8 * 60 + 50)).toBeNull();
    expect(countdownText(35 * 60 - 1)).toBe('34:59');
    expect(nowLabelText(n, 'left', '8:50', '24')).toBe('35 min left');
    expect(nowLabelText(n, 'ends', '13:50', '12ap')).toBe('ends 1:50 pm');
    expect(nowLabelText(n, 'off', '8:50', '24')).toBe('');
  });
});

describe('period looks', () => {
  it('ships eight quick picks with Quiet classic as the default', () => {
    expect(PERIOD_PRESETS.map((p) => p.id)).toEqual(['quiet', 'friendly', 'badges', 'digital', 'timeline', 'board', 'clockwork', 'ink']);
    expect(DEFAULT_PERIOD_LOOK).toBe(periodPreset('quiet')!.look);
  });

  it('every preset survives sanitising unchanged', () => {
    for (const p of PERIOD_PRESETS) expect(sanitizePeriodLook({ ...p.look, preset: p.id })).toEqual({ ...p.look, preset: p.id });
  });

  it('cleans bad values from an imported theme', () => {
    const l = sanitizePeriodLook({ style: 'nope', now: { outline: 'x', customColour: 'red;}' }, customColours: { 'P1<': '#123456', P2: 'bad' } })!;
    expect(l.style).toBe(DEFAULT_PERIOD_LOOK.style);
    expect(l.now.outline).toBe(DEFAULT_PERIOD_LOOK.now.outline);
    expect(l.now.customColour).toBe(DEFAULT_PERIOD_LOOK.now.customColour);
    expect(l.customColours).toEqual({ P1: '#123456' });
    expect(sanitizePeriodLook('x')).toBeUndefined();
  });

  it('escapes typed labels in every style', () => {
    const evil = P('X', '<img src=x>', '8:00', '9:00');
    for (const p of PERIOD_PRESETS) {
      const c = labelCells(evil, rowTimes([evil], 0), p.look, '24', 0);
      expect(c.html + (c.subHtml ?? '')).not.toContain('<img');
      expect(phoneTimeHtml(evil, rowTimes([evil], 0), p.look, '24', 0).html).not.toContain('<img');
      expect(breakLabelHtml({ ...evil, kind: 'divider' } as PeriodRow, {}, p.look, '24')).not.toContain('<img');
    }
  });
});

describe('print uses the clock format', () => {
  it('prints 1:45 pm style times when the binder asks for it', () => {
    const b = createDemoBinder();
    b.clockFormat = '12ap';
    const html = buildPrintSpreadHTML(b, 11, 11, { paperSize: 'A4', noteFont: 'sans', blankMode: false });
    expect(html).toMatch(/\d{1,2}:\d{2} (am|pm)/);
    expect(html).toContain('data-pt=');
  });
});

describe('v1.24.0 binder layout', () => {
  it('slim column puts times in the corners and is narrower than wide', async () => {
    const { labelColPct, cycleColour } = await import('../../periods/render');
    const slim = { ...DEFAULT_PERIOD_LOOK, column: 'slim' as const };
    const wide = { ...DEFAULT_PERIOD_LOOK, column: 'wide' as const };
    expect(labelColPct(slim)).toBeLessThan(labelColPct(wide));
    const c = labelCells(P('P1', 'P1', '8:50', '10:05'), { start: '8:50', end: '10:05', alt: '10:10' }, slim, '24', 0);
    expect(c.merged).toBe(true);
    expect(c.html).toContain('pt-cn-s">8:50');
    expect(c.html).toContain('10:05<br/>(10:10)');
    expect(labelCells(P('P1', 'P1', '8:50', '10:05'), { start: '8:50', end: '10:05' }, wide, '24', 0).merged).toBe(false);
    expect(cycleColour('A')).not.toBe(cycleColour('B'));
  });

  it('prints one header row with Day pills, and page 2 without the period column', () => {
    const html = buildPrintSpreadHTML(createDemoBinder(), 11, 11, { paperSize: 'A4', noteFont: 'sans', blankMode: false });
    expect(html).toContain('class="tt-daypill"');
    expect(html).not.toContain('>DATE<');
    expect(html).toContain('class="hdr-corner"');
    const tables = html.split('<table').slice(1);
    expect(tables.length).toBeGreaterThanOrEqual(2);
    expect(tables[0]).toContain('time-col');
    expect(tables[1]).not.toContain('time-col');
  });
});
