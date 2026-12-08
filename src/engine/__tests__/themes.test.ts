import { beforeEach, describe, expect, it, vi } from 'vitest';

// The store saves to IndexedDB; a small in-memory stand-in is enough here.
vi.mock('idb-keyval', () => {
  const db = new Map<string, unknown>();
  return {
    get: async (k: string) => db.get(k),
    set: async (k: string, v: unknown) => void db.set(k, v),
    del: async (k: string) => void db.delete(k),
    keys: async () => [...db.keys()],
    createStore: () => ({}),
  };
});

import { BUILT_IN_THEMES, DEFAULT_THEME } from '../../themes/builtins';
import {
  classVars,
  copyTheme,
  findTheme,
  isPlainDefault,
  lightVersion,
  monthTabColor,
  paperIsDark,
  parseThemeFile,
  printLookFor,
  printTheme,
  resolveTheme,
  sanitizeTheme,
  sanitizeThemeList,
  themeAttrs,
  themeFileJson,
  themeVars,
  withSchoolColors,
} from '../../themes/engine';
import { DEFAULT_PRINT_LOOK } from '../../themes/types';
import { buildPrintSpreadHTML } from '../../services/exporters/printSpread';
import { buildIdCardHTML, defaultIdCard } from '../../services/exporters/idCard';
import { createDemoBinder, createInitialWorkspace } from '../../presets/demoBinder';
import { normaliseWorkspace, usePlannerStore } from '../../store/usePlannerStore';

const byId = (id: string) => BUILT_IN_THEMES.find((t) => t.id === id)!;

describe('built-in themes', () => {
  it('has the 18 agreed themes, Default first', () => {
    expect(BUILT_IN_THEMES.map((t) => t.id)).toEqual([
      'default', 'clean', 'midnight', 'fieldnotes', 'chalkboard', 'pop', 'seasons', 'school',
      'contrast', 'sunset', 'blueprint', 'bujo', 'watercolour', 'terminal', 'cork',
      'digitalclock', 'departures', 'clockwork',
    ]);
    expect(new Set(BUILT_IN_THEMES.map((t) => t.name)).size).toBe(18);
  });

  it('every built-in theme passes its own safety check unchanged (apart from its id)', () => {
    for (const t of BUILT_IN_THEMES) {
      const s = sanitizeTheme(t)!;
      const { id: _a, builtIn: _b, blurb: _c, basedOn: _d, ...rest } = t;
      const { id: _e, blurb: _f, basedOn: _g, ...srest } = s;
      void [_a, _b, _c, _d, _e, _f, _g];
      expect(srest).toEqual(rest);
    }
  });

  it('only the plain Default draws nothing new', () => {
    expect(isPlainDefault(DEFAULT_THEME)).toBe(true);
    expect(isPlainDefault(copyTheme(DEFAULT_THEME))).toBe(false); // "My Default" is a theme of its own
    expect(findTheme(undefined, []).id).toBe('default');
    expect(findTheme('gone', []).id).toBe('default');
  });

  it('Midnight and Retro Terminal are dark, Default is not', () => {
    expect(paperIsDark(byId('midnight'))).toBe(true);
    expect(paperIsDark(byId('terminal'))).toBe(true);
    expect(paperIsDark(DEFAULT_THEME)).toBe(false);
  });
});

describe('seasons and school colours', () => {
  it('Seasons changes colours with the month', () => {
    const s = byId('seasons');
    const jan = resolveTheme(s, '2027-01-11');
    const jul = resolveTheme(s, '2027-07-12');
    const oct = resolveTheme(s, '2026-10-12');
    expect(jan.colors.title).not.toBe(jul.colors.title);
    expect(jul.colors.title).not.toBe(oct.colors.title);
    expect(resolveTheme(DEFAULT_THEME, '2027-01-11')).toBe(DEFAULT_THEME);
  });

  it('School Colours rebuilds the palette from two colours', () => {
    const t = withSchoolColors(byId('school'), '#123456', '#ffcc00');
    expect(t.schoolColors).toEqual(['#123456', '#ffcc00']);
    expect(t.tabs.color).toBe('#123456');
    expect(t.tabs.today).toBe('#ffcc00');
  });
});

describe('your own themes', () => {
  it('copying a built-in makes "My …" with a new id, remembering where it came from', () => {
    const c = copyTheme(DEFAULT_THEME);
    expect(c.name).toBe('My Default');
    expect(c.id).not.toBe('default');
    expect(c.basedOn).toBe('default');
    expect(c.builtIn).toBeUndefined();
  });

  it('export then import gives the same look as a new theme', () => {
    const mine = { ...copyTheme(byId('midnight')), corners: 'rounded' as const };
    const back = parseThemeFile(themeFileJson(mine))!;
    expect(back.id).not.toBe(mine.id);
    expect(back.corners).toBe('rounded');
    expect(back.colors).toEqual(mine.colors);
    expect(back.name).toBe(mine.name);
  });

  it('rejects files that are not themes and cleans unsafe values', () => {
    expect(parseThemeFile('not json')).toBeNull();
    expect(parseThemeFile('{"hello":1}')).toBeNull();
    const t = sanitizeTheme({
      id: 'midnight', // a built-in id can't be taken over
      name: 'x'.repeat(200),
      colors: { paper: 'url(javascript:alert(1))', text: '#abc', cover: 'red;}' },
      fontHeading: '"; } body { display:none',
      classStyle: 'evil',
      tabs: { colours: 'one', color: 'expression(1)' },
    })!;
    expect(t.id).not.toBe('midnight');
    expect(t.name.length).toBeLessThanOrEqual(40);
    expect(t.colors.paper).toBe(DEFAULT_THEME.colors.paper);
    expect(t.colors.text).toBe('#aabbcc');
    expect(t.colors.cover).toBeUndefined();
    expect(t.fontHeading).toBe('auto');
    expect(t.classStyle).toBe('fill');
    expect(t.tabs.color).toMatch(/^#[0-9a-f]{6}$/);
    for (const v of Object.values(themeVars(t, '#1d3f7a'))) expect(v).not.toMatch(/[;{}<>]/);
  });

  it('a synced list drops bad entries and keeps ids unique', () => {
    const a = copyTheme(DEFAULT_THEME);
    const list = sanitizeThemeList([a, { ...a }, null, 'x', { name: 'no colours' }]);
    expect(list).toHaveLength(2);
    expect(list[0].id).not.toBe(list[1].id);
  });
});

describe('drawing class colours', () => {
  it('keeps the class colour, changing only how it is drawn', () => {
    const fill = classVars('#a3c4f3', DEFAULT_THEME);
    expect(fill['--cls-bg']).toBe('#a3c4f3');
    const bar = classVars('#a3c4f3', { ...DEFAULT_THEME, classStyle: 'bar' });
    expect(bar['--cls-bg']).not.toBe('#a3c4f3');
    expect(bar['--cls-base']).toBe('#a3c4f3');
    const wash = classVars('#a3c4f3', { ...DEFAULT_THEME, classStyle: 'wash' });
    expect(wash['--cls-bg']).toBe('transparent');
  });

  it('month tabs follow the theme', () => {
    const one = { ...DEFAULT_THEME, tabs: { ...DEFAULT_THEME.tabs, colours: 'one' as const, color: '#112233' } };
    expect(monthTabColor(one, 3, '2026-10-05', '#1d3f7a').bg).toBe('#112233');
    const cover = { ...DEFAULT_THEME, tabs: { ...DEFAULT_THEME.tabs, colours: 'cover' as const } };
    expect(monthTabColor(cover, 0, '2026-10-05', '#7a1d1d').bg).toBe('#7a1d1d');
  });

  it('sets switches for the page only from known values', () => {
    const a = themeAttrs(byId('fieldnotes'));
    expect(a['data-themed']).toBe('1');
    expect(a['data-th-id']).toBe('fieldnotes');
    expect(themeAttrs(copyTheme(byId('fieldnotes')))['data-th-id']).toBe('custom');
  });
});

describe('printing a theme', () => {
  const midnight = byId('midnight');

  it('defaults to Light print, remembered per theme', () => {
    expect(printLookFor('midnight', undefined)).toEqual(DEFAULT_PRINT_LOOK);
    expect(printLookFor('midnight', { midnight: { ...DEFAULT_PRINT_LOOK, look: 'screen' } }).look).toBe('screen');
  });

  it('Light print puts dark themes on white paper; As on screen keeps them dark', () => {
    const light = printTheme(midnight, DEFAULT_PRINT_LOOK)!;
    expect(paperIsDark(light)).toBe(false);
    expect(light.colors.paper).toBe('#ffffff');
    expect(paperIsDark(printTheme(midnight, { ...DEFAULT_PRINT_LOOK, look: 'screen' })!)).toBe(true);
    expect(paperIsDark(lightVersion(midnight))).toBe(false);
  });

  it('Default look prints the original, and tweaks apply', () => {
    expect(printTheme(midnight, { ...DEFAULT_PRINT_LOOK, look: 'default' })).toBeNull();
    expect(printTheme(DEFAULT_THEME, DEFAULT_PRINT_LOOK)).toBeNull();
    const plain = printTheme(byId('fieldnotes'), { ...DEFAULT_PRINT_LOOK, backgrounds: false, fonts: false })!;
    expect(plain.colors.headTop).toBe('#ffffff');
    expect(plain.fontHeading).toBe('auto');
    expect(printTheme(byId('pop'), { ...DEFAULT_PRINT_LOOK, strength: 'soft' })!.classStrength).toBe('soft');
  });

  it('the binder print uses the theme only when one is chosen', () => {
    const binder = createDemoBinder();
    const opts = { paperSize: 'A4' as const, noteFont: 'sans' as const, blankMode: false };
    const plain = buildPrintSpreadHTML(binder, 11, 11, opts);
    expect(plain).not.toContain('data-themed');
    const themed = buildPrintSpreadHTML(binder, 11, 11, { ...opts, theme: midnight, look: DEFAULT_PRINT_LOOK, coverHex: '#1d3f7a' });
    expect(themed).toContain('data-themed="1"');
    expect(themed).toContain('data-cls');
    expect(themed).toContain('--th-paper:#ffffff');
    const asDefault = buildPrintSpreadHTML(binder, 11, 11, { ...opts, theme: midnight, look: { ...DEFAULT_PRINT_LOOK, look: 'default' } });
    expect(asDefault).not.toContain('data-themed="1"');
  });

  it('the ID card takes the theme colours', () => {
    const binder = createDemoBinder();
    const light = buildIdCardHTML(binder, defaultIdCard(binder), binder.startDate);
    const themed = buildIdCardHTML(binder, defaultIdCard(binder), binder.startDate, printTheme(byId('pop'), DEFAULT_PRINT_LOOK));
    expect(themed).not.toBe(light);
  });
});

describe('the store', () => {
  const store = () => usePlannerStore.getState();
  const active = () => store().workspace.binders[store().workspace.activeBinderId];

  beforeEach(() => {
    usePlannerStore.setState({ workspace: createInitialWorkspace(), past: [], future: [], themePreview: null });
  });

  it('a theme is saved with each timetable; Default leaves no trace', () => {
    store().setBinderTheme('midnight');
    expect(active().themeId).toBe('midnight');
    store().setBinderTheme('default');
    expect('themeId' in active()).toBe(false);
  });

  it('saving your own theme updates it in place, deleting puts timetables back on Default', () => {
    const mine = copyTheme(DEFAULT_THEME);
    store().saveCustomTheme(mine);
    store().saveCustomTheme({ ...mine, corners: 'rounded' });
    expect(store().workspace.customThemes).toHaveLength(1);
    expect(store().workspace.customThemes![0].corners).toBe('rounded');
    store().setBinderTheme(mine.id);
    store().deleteCustomTheme(mine.id);
    expect(store().workspace.customThemes).toHaveLength(0);
    expect(active().themeId).toBeUndefined();
  });

  it('undo brings lessons back without changing the theme', () => {
    const d = active();
    store().updateCellPlan(d.startDate, d.periods.find((p) => p.kind === 'period')!.id, { text: 'Lab' });
    store().endEditGroup();
    store().setBinderTheme('pop');
    store().undo();
    expect(active().themeId).toBe('pop');
  });

  it('print looks are remembered per theme', () => {
    store().setPrintLook('midnight', { look: 'screen' });
    store().setPrintLook('midnight', { fonts: false });
    expect(store().workspace.uiPreferences.printLooks?.midnight).toEqual({ ...DEFAULT_PRINT_LOOK, look: 'screen', fonts: false });
  });

  it('themes from a sync file are checked', () => {
    const ws = createInitialWorkspace();
    const raw = { ...ws, customThemes: [copyTheme(DEFAULT_THEME), { bad: true }] };
    expect(normaliseWorkspace(raw)!.customThemes).toHaveLength(1);
  });
});

describe('v1.22.2 theme fixes (report 13)', () => {
  it('nudges text that is too faint until it reads (4.5:1)', async () => {
    const { readable, contrast } = await import('../../themes/colour');
    expect(readable('#111827', '#ffffff')).toBe('#111827');
    const fixed = readable('#a1a1aa', '#fafafa');
    expect(contrast(fixed, '#fafafa')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(readable('#5c1526', '#5c1526'), '#5c1526')).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps every built-in header, label and break readable on screen and in print', async () => {
    const { contrast } = await import('../../themes/colour');
    const { BUILT_IN_THEMES, themeVars, printTheme } = await import('../../themes/engine');
    const looks = [
      { look: 'light', backgrounds: true, strength: 'normal', fonts: true },
      { look: 'screen', backgrounds: false, strength: 'normal', fonts: true },
    ] as const;
    for (const t of BUILT_IN_THEMES) {
      for (const th of [t, ...looks.map((l) => printTheme(t, { ...l }))]) {
        if (!th) continue;
        const v = themeVars(th, '#1d3f7a');
        const pairs: [string, string][] = [
          ['--th-head-top-text', '--th-head-top'],
          ['--th-date-text', '--th-date'],
          ['--th-day-text', '--th-day'],
          ['--th-label-text', '--th-label'],
          ['--th-breaks-text', '--th-breaks'],
          ['--th-today-top', '--th-head-top'],
          ['--th-today-date', '--th-date'],
        ];
        for (const [fg, bg] of pairs) expect(contrast(v[fg], v[bg]), `${th.id} ${fg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('refuses a theme file with no real colours', async () => {
    const { sanitizeTheme } = await import('../../themes/engine');
    expect(sanitizeTheme({ name: 'Broken', colors: [] })).toBeNull();
    expect(sanitizeTheme({ name: 'Broken', colors: {} })).toBeNull();
    expect(sanitizeTheme({ name: 'Fine', colors: { paper: '#ffffff' } })).not.toBeNull();
  });
});
