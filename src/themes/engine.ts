// Theme engine: find the theme for a binder, check imported themes, and turn a theme into
// CSS variables and data attributes. Pure functions (tested in themes.test.ts).

import { BUILT_IN_THEMES, DEFAULT_THEME, SEASON_COLORS, builtInTheme, schoolColors, seasonOf } from './builtins';
import { brighten, contrast, deepen, isDark, mix, normHex, readable, readableOn, readableOnAll, vivid } from './colour';
import { fontChoice, isFontId } from './fonts';
import { DEFAULT_PERIOD_LOOK, sanitizePeriodLook, type PeriodLook } from '../periods/look';
import { periodFontIds } from '../periods/render';
import {
  DEFAULT_PRINT_LOOK,
  type ClassStrength,
  type PrintLook,
  type ThemeColors,
  type ThemeDef,
} from './types';

export const MAX_CUSTOM_THEMES = 60;

/** Built-in and your own themes, by id. */
export function findTheme(id: string | undefined, custom: ThemeDef[] | undefined): ThemeDef {
  if (!id) return DEFAULT_THEME;
  return builtInTheme(id) ?? custom?.find((t) => t.id === id) ?? DEFAULT_THEME;
}

/** True for the untouched original look: then nothing is changed at all. */
export function isPlainDefault(t: ThemeDef): boolean {
  return t.id === 'default' && !!t.builtIn;
}

/** The theme as it looks for a week (Seasons changes with the month). */
export function resolveTheme(t: ThemeDef, mondayIso?: string): ThemeDef {
  if (t.flair !== 'seasons' || !mondayIso) {
    if (t.flair === 'seasons') return { ...t, colors: { ...t.colors, ...stripTab(SEASON_COLORS.winter) } };
    return t;
  }
  const season = SEASON_COLORS[seasonOf(mondayIso)];
  return { ...t, colors: { ...t.colors, ...stripTab(season) } };
}

function stripTab(s: Partial<ThemeColors> & { tab: string }): Partial<ThemeColors> {
  const { tab: _tab, ...rest } = s;
  void _tab;
  return rest;
}

// ---------- Checking themes (imports, sync files) ----------

const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  list.includes(v as T) ? (v as T) : fallback;

const COLOR_KEYS: (keyof ThemeColors)[] = [
  'desk', 'cover', 'paper', 'text', 'headTop', 'headTopText', 'dateRow', 'dateRowText', 'dayRow', 'dayRowText',
  'label', 'labelText', 'breaks', 'breaksText', 'empty', 'grid', 'title', 'inkBlue', 'inkRed', 'today',
  'sticky', 'stickyText',
];
const OPTIONAL_COLORS = new Set<keyof ThemeColors>(['cover', 'sticky', 'stickyText']);

function cleanText(v: unknown, max: number, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
  return s || fallback;
}

/**
 * Checks a theme from a file or a sync file and keeps only what is safe: hex colours, known
 * choices and fonts. Returns null if it isn't a theme. Built-in ids are never taken over.
 */
export function sanitizeTheme(raw: unknown): ThemeDef | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const rc = (r.colors && typeof r.colors === 'object' && !Array.isArray(r.colors) ? r.colors : null) as Record<string, unknown> | null;
  // A theme needs at least one real colour (13.15)
  if (!rc || !Object.values(rc).some((v) => typeof v === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v.trim()))) return null;
  const base = DEFAULT_THEME;
  const colors = {} as ThemeColors;
  for (const k of COLOR_KEYS) {
    if (OPTIONAL_COLORS.has(k)) {
      if (rc[k] !== undefined && rc[k] !== null) {
        const v = normHex(rc[k], '');
        if (v) (colors as unknown as Record<string, string>)[k] = v;
      }
    } else {
      (colors as unknown as Record<string, string>)[k] = normHex(rc[k], base.colors[k] as string);
    }
  }
  let id = cleanText(r.id, 60, '').replace(/[^a-z0-9_-]/gi, '');
  if (!id || builtInTheme(id)) id = newThemeId();
  const tabs = (r.tabs && typeof r.tabs === 'object' ? r.tabs : {}) as Record<string, unknown>;
  const sc = Array.isArray(r.schoolColors) ? r.schoolColors : null;
  const font = (v: unknown) => (isFontId(v) ? v : 'auto');
  return {
    id,
    name: cleanText(r.name, 40, 'My theme'),
    blurb: typeof r.blurb === 'string' ? cleanText(r.blurb, 60, '') || undefined : undefined,
    basedOn: typeof r.basedOn === 'string' && builtInTheme(r.basedOn) ? r.basedOn : undefined,
    colors,
    fontHeading: font(r.fontHeading),
    fontLabels: font(r.fontLabels),
    fontNotes: font(r.fontNotes),
    classStyle: oneOf(r.classStyle, ['fill', 'bar', 'highlight', 'outline', 'wash', 'tape', 'tint'] as const, 'fill'),
    classStrength: oneOf(r.classStrength, ['soft', 'normal', 'vivid'] as const, 'normal'),
    corners: oneOf(r.corners, ['square', 'rounded'] as const, 'square'),
    gridWeight: oneOf(r.gridWeight, ['none', 'thin', 'bold'] as const, 'thin'),
    sticky: oneOf(r.sticky, ['paper', 'flat', 'pinned'] as const, 'paper'),
    rings: oneOf(r.rings, ['metal', 'matching', 'hidden'] as const, 'metal'),
    deskPattern: oneOf(r.deskPattern, ['none', 'glow', 'dots', 'snow', 'wood', 'cork', 'gradient', 'grid'] as const, 'none'),
    paperPattern: oneOf(r.paperPattern, ['none', 'graph', 'dots', 'chalk', 'blueprint', 'scanlines', 'grain'] as const, 'none'),
    tabs: {
      colours: oneOf(tabs.colours, ['rainbow', 'one', 'cover', 'season'] as const, 'rainbow'),
      color: normHex(tabs.color, base.tabs.color),
      today: normHex(tabs.today, base.tabs.today),
      shape: oneOf(tabs.shape, ['rounded', 'square', 'slim'] as const, 'rounded'),
    },
    pageCorners: oneOf(r.pageCorners, ['curl', 'arrow', 'hidden'] as const, 'curl'),
    pageTurn: oneOf(r.pageTurn, ['flip', 'slide', 'fade', 'instant'] as const, 'flip'),
    turnSpeed: oneOf(r.turnSpeed, ['slow', 'normal', 'fast'] as const, 'normal'),
    flair: oneOf(
      r.flair,
      ['none', 'seasons', 'school', 'chalk', 'terminal', 'pop', 'bujo', 'blueprint', 'cork', 'watercolour', 'sunset', 'fieldnotes'] as const,
      'none',
    ),
    schoolColors: sc && sc.length === 2 ? [normHex(sc[0], '#5c1526'), normHex(sc[1], '#f5c542')] : undefined,
    periods: sanitizePeriodLook(r.periods),
  };
}

/** Your own themes from a saved workspace, checked (bad ones are dropped, ids made unique). */
export function sanitizeThemeList(raw: unknown): ThemeDef[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ThemeDef[] = [];
  for (const item of raw.slice(0, MAX_CUSTOM_THEMES)) {
    const t = sanitizeTheme(item);
    if (!t) continue;
    if (seen.has(t.id)) t.id = newThemeId();
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

export function newThemeId(): string {
  return `my-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** A copy of a theme to edit and save as your own. */
export function copyTheme(t: ThemeDef, name?: string): ThemeDef {
  return {
    ...structuredClone(t),
    id: newThemeId(),
    name: name ?? (t.builtIn ? `My ${t.name}` : `${t.name} copy`),
    blurb: undefined,
    basedOn: t.builtIn ? t.id : t.basedOn,
    builtIn: undefined,
  };
}

/** School Colours: rebuild the palette when the two colours change. */
export function withSchoolColors(t: ThemeDef, main: string, accent: string): ThemeDef {
  return {
    ...t,
    schoolColors: [main, accent],
    colors: { ...t.colors, ...schoolColors(main, accent) },
    tabs: { ...t.tabs, color: main, today: accent },
  };
}

/** The file a theme is exported to. */
export function themeFileJson(t: ThemeDef): string {
  const { builtIn: _b, ...rest } = t;
  void _b;
  return JSON.stringify({ mvplannerTheme: 1, theme: rest }, null, 2);
}

/** Reads a theme file. Returns null if it isn't one. */
export function parseThemeFile(text: string): ThemeDef | null {
  try {
    const data = JSON.parse(text) as { mvplannerTheme?: number; theme?: unknown };
    const t = data && data.mvplannerTheme === 1 ? sanitizeTheme(data.theme) : null;
    // An imported theme is always added as a new one (never over a theme you already have).
    if (t) t.id = newThemeId();
    return t;
  } catch {
    return null;
  }
}

// ---------- CSS variables ----------

export function paperIsDark(t: ThemeDef): boolean {
  return isDark(t.colors.paper);
}

/** The cover colour: the theme's own, or the cover chosen in ☰ → Look. */
export function coverOf(t: ThemeDef, chosenCoverHex: string): string {
  return t.colors.cover ?? chosenCoverHex;
}

/** CSS variables for the page (set on <html>). */
/** Today's colour on a header row; when it doesn't show, plain black or white so it still stands out. */
function todayOn(today: string, bg: string): string {
  return contrast(today, bg) >= 4.5 ? today : readableOn(bg);
}

export function themeVars(t: ThemeDef, chosenCoverHex: string): Record<string, string> {
  const c = t.colors;
  const dark = paperIsDark(t);
  const cover = coverOf(t, chosenCoverHex);
  const head = fontChoice(t.fontHeading);
  const labels = fontChoice(t.fontLabels);
  const notes = fontChoice(t.fontNotes);
  const surface = mix(c.paper, dark ? '#ffffff' : '#000000', dark ? 0.08 : 0.03);
  const accent = dark ? brighten(c.today) : deepen(c.title === c.paper ? c.text : c.title);
  const muted = mix(c.text, c.paper, 0.4);
  const vars: Record<string, string> = {
    '--th-desk': c.desk,
    '--th-cover': cover,
    '--th-cover-2': mix(cover, '#000000', 0.28),
    '--th-paper': c.paper,
    '--th-paper-2': mix(c.paper, dark ? '#ffffff' : '#000000', 0.035),
    '--th-text': c.text,
    // Small grey text: readable on the page, on cards, and (its own shade) on break rows
    '--th-muted': readableOnAll(muted, [c.paper, surface]),
    '--th-breaks-muted': readable(muted, mix(surface, c.breaks, 0.45)),
    '--th-head-top': c.headTop,
    '--th-head-top-text': readable(c.headTopText, c.headTop),
    '--th-date': c.dateRow,
    '--th-date-text': readable(c.dateRowText, c.dateRow),
    '--th-day': c.dayRow,
    '--th-day-text': readable(c.dayRowText, c.dayRow),
    '--th-label': c.label,
    '--th-label-text': readable(c.labelText, c.label),
    '--th-label-sub': readable(mix(c.labelText, c.label, 0.35), c.label),
    '--th-breaks': c.breaks,
    '--th-breaks-text': readable(c.breaksText, c.breaks),
    '--th-empty': c.empty,
    '--th-grid': c.grid,
    '--th-grid-outer': mix(c.grid, c.text, 0.45),
    '--th-title': c.title,
    '--th-title-text': readableOn(c.title, '#1f2937', '#ffffff'),
    // The title colour used as writing on the page (the week number): some themes have a white title bar
    '--th-title-ink': readable(c.title, c.paper),
    '--th-break-ink': readable(c.inkBlue, c.breaks),
    '--th-ink': c.text,
    '--th-ink-blue': readableOnAll(c.inkBlue, [c.paper, c.empty]),
    '--th-ink-red': readableOnAll(c.inkRed, [c.paper, c.empty]),
    '--th-today': c.today,
    // Today's day name and date, readable on their own header rows (13.5)
    '--th-today-top': todayOn(c.today, c.headTop),
    '--th-today-date': todayOn(c.today, c.dateRow),
    '--th-today-line': `color-mix(in srgb, ${c.today} 60%, transparent)`,
    '--th-surface': surface,
    '--th-surface-line': mix(c.paper, c.text, dark ? 0.28 : 0.2),
    '--th-accent': accent,
    // The accent as lettering (the tab you are on, today's time)
    '--th-accent-ink': readableOnAll(accent, [c.paper, surface]),
    // Windows and menus (windows.css): the main button and blue links, readable on the paper
    '--th-btn': dark ? brighten(c.today) : deepen(c.title === c.paper ? c.text : c.title),
    '--th-btn-text': readableOn(dark ? brighten(c.today) : deepen(c.title === c.paper ? c.text : c.title)),
    '--th-link': readable(c.inkBlue, c.paper),
    '--th-curl-back': mix(c.paper, dark ? '#ffffff' : '#000000', 0.12),
    '--th-ring': t.rings === 'matching' ? mix(cover, '#000000', 0.15) : '#94a3b8',
    '--th-tab-today': t.tabs.today,
    '--th-tab-today-text': readableOn(t.tabs.today, '#7f1d1d', '#ffffff'),
  };
  if (c.sticky) {
    vars['--th-sticky'] = c.sticky;
    vars['--th-sticky-text'] = c.stickyText ?? readableOn(c.sticky);
  }
  if (head.family) vars['--th-font-head'] = head.family;
  if (labels.family) vars['--th-font-label'] = labels.family;
  if (notes.family) vars['--th-font-notes'] = notes.family;
  vars['--th-head-scale'] = String(head.scale ?? 1);
  vars['--th-label-scale'] = String(labels.scale ?? 1);
  vars['--th-notes-scale'] = String(notes.scale ?? 1);
  return vars;
}

/** Data attributes on <html> that switch the theme's shapes and patterns on. */
export function themeAttrs(t: ThemeDef): Record<string, string> {
  return {
    'data-themed': '1',
    'data-th-id': t.builtIn ? t.id : 'custom',
    'data-th-dark': paperIsDark(t) ? '1' : '0',
    'data-th-class': t.classStyle,
    'data-th-corners': t.corners,
    'data-th-grid': t.gridWeight,
    'data-th-sticky': t.sticky,
    'data-th-rings': t.rings,
    'data-th-desk': t.deskPattern,
    'data-th-paper': t.paperPattern,
    'data-th-tabs': t.tabs.shape,
    'data-th-page-corners': t.pageCorners,
    'data-th-flair': t.flair,
    'data-th-cover': t.colors.cover ? 'own' : 'chosen',
    'data-th-own-sticky': t.colors.sticky ? '1' : '0',
    'data-th-fonts': [t.fontHeading !== 'auto' ? 'h' : '', t.fontLabels !== 'auto' ? 'l' : '', t.fontNotes !== 'auto' ? 'n' : ''].join(''),
  };
}

/** A class colour at the chosen strength. */
export function classBase(color: string, strength: ClassStrength): string {
  const c = normHex(color, '#e2e4e8');
  if (strength === 'soft') return mix(c, '#ffffff', 0.45);
  if (strength === 'vivid') return vivid(c);
  return c;
}

/**
 * How a lesson's class colour is drawn in a theme: CSS variables on the cell.
 * --cls-bg fills the cell, --cls-accent is for bars, outlines and tags, --cls-text is the text.
 */
export function classVars(color: string, t: ThemeDef): Record<string, string> {
  const dark = paperIsDark(t);
  const base = classBase(color, t.classStrength);
  const paper = t.colors.paper;
  const accent = dark ? brighten(base) : deepen(base);
  let bg: string;
  switch (t.classStyle) {
    case 'fill':
      bg = dark ? mix(base, paper, 0.55) : base;
      break;
    case 'bar':
      bg = mix(base, paper, dark ? 0.68 : 0.55);
      break;
    case 'tint':
      bg = mix(base, paper, dark ? 0.72 : 0.5);
      break;
    case 'outline':
      bg = mix(base, paper, dark ? 0.9 : 0.86);
      break;
    default:
      bg = 'transparent';
  }
  // Dark themes: a pale class colour is taken a little deeper until the light writing reads on it
  if (dark && bg !== 'transparent') for (let i = 0; i < 8 && contrast(t.colors.text, bg) < 4.8; i++) bg = mix(bg, mix(paper, '#000000', 0.3), 0.12);
  const textBg = bg === 'transparent' ? paper : bg;
  const text = dark ? t.colors.text : readableOn(textBg, mix(t.colors.text, '#000000', 0.2), '#ffffff');
  // Lettering in the class colour (tint style): deepen it until it reads on its own background
  let ink = accent;
  for (let i = 1; i <= 10 && contrast(ink, textBg) < 4.5; i++) ink = mix(accent, dark ? '#ffffff' : '#000000', i * 0.1);
  return {
    '--cls-base': base,
    '--cls-bg': bg,
    '--cls-accent': accent,
    '--cls-ink': ink,
    '--cls-wash': dark ? mix(base, paper, 0.4) : base,
    '--cls-text': text,
    // Blue and red ink on this class's colour
    '--cls-ink-blue': readable(t.colors.inkBlue, textBg),
    '--cls-ink-red': readable(t.colors.inkRed, textBg),
  };
}

/** Colours for the month tabs. */
export const RAINBOW_TABS = [
  { bg: '#dbeafe', text: '#1e3a8a' },
  { bg: '#dcfce7', text: '#166534' },
  { bg: '#fef3c7', text: '#92400e' },
  { bg: '#fce7f3', text: '#9d174d' },
  { bg: '#ede9fe', text: '#5b21b6' },
  { bg: '#e0f2fe', text: '#075985' },
  { bg: '#ffedd5', text: '#9a3412' },
  { bg: '#f1f5f9', text: '#334155' },
];

export function monthTabColor(
  t: ThemeDef,
  index: number,
  firstMondayIso: string,
  chosenCoverHex: string,
): { bg: string; text: string } {
  switch (t.tabs.colours) {
    case 'one':
      return { bg: t.tabs.color, text: readableOn(t.tabs.color, '#1f2937', '#ffffff') };
    case 'cover': {
      const cover = coverOf(t, chosenCoverHex);
      return { bg: cover, text: readableOn(cover, '#1f2937', '#ffffff') };
    }
    case 'season': {
      const tab = SEASON_COLORS[seasonOf(firstMondayIso)].tab;
      return { bg: tab, text: deepen(tab) };
    }
    default: {
      const c = RAINBOW_TABS[index % RAINBOW_TABS.length];
      if (t.flair === 'pop') return { bg: vivid(c.bg), text: '#111111' };
      return c;
    }
  }
}

// ---------- Printing ----------

/** The print settings for a theme (saved ones over the defaults). */
export function printLookFor(themeId: string, saved: Record<string, PrintLook> | undefined): PrintLook {
  const s = saved?.[themeId];
  return { ...DEFAULT_PRINT_LOOK, ...(s ?? {}) };
}

/**
 * The theme as it should print. 'default' prints the original look; 'light' keeps the theme's
 * fonts and colours but puts dark themes on white paper; 'screen' prints what you see.
 */
export function printTheme(t: ThemeDef, look: PrintLook): ThemeDef | null {
  if (look.look === 'default' || isPlainDefault(t)) return null;
  let p: ThemeDef = { ...t, colors: { ...t.colors }, classStrength: look.strength };
  if (look.look === 'light' && paperIsDark(t)) p = lightVersion(p);
  if (!look.backgrounds) {
    const c = p.colors;
    // No fills: header, label and break cells take the paper colour, with text that reads on it
    // (a dark page printed "As on screen" keeps its dark paper, so the text stays light).
    const surf = paperIsDark(p) ? c.paper : '#ffffff';
    const ink = readable(paperIsDark(p) ? '#ffffff' : c.text, surf);
    p.colors = {
      ...c,
      paper: surf,
      headTop: surf, headTopText: ink, dateRow: surf, dateRowText: ink, dayRow: surf, dayRowText: ink,
      label: surf, labelText: ink, breaks: surf, breaksText: ink, empty: surf,
    };
    if (p.classStyle === 'fill' || p.classStyle === 'wash') p.classStyle = 'bar';
  }
  if (!look.fonts) p = { ...p, fontHeading: 'auto', fontLabels: 'auto', fontNotes: 'auto' };
  return p;
}

/** A dark theme on white paper: light versions of its colours, dark text. */
export function lightVersion(t: ThemeDef): ThemeDef {
  const c = t.colors;
  const lift = (hex: string) => mix(hex, '#ffffff', 0.82);
  const ink = '#111827';
  const strong = (hex: string) => deepen(hex);
  return {
    ...t,
    colors: {
      ...c,
      paper: '#ffffff',
      text: ink,
      headTop: lift(c.headTop),
      headTopText: ink,
      dateRow: lift(c.dateRow),
      dateRowText: ink,
      dayRow: lift(c.dayRow),
      dayRowText: readable(strong(c.dayRowText), lift(c.dayRow)),
      label: lift(c.label),
      labelText: ink,
      breaks: mix(c.breaks, '#ffffff', 0.75),
      breaksText: ink,
      empty: '#ffffff',
      grid: '#6b7280',
      title: strong(c.title),
      inkBlue: '#1648a8',
      inkRed: '#c02323',
      today: readable(strong(c.today), '#ffffff', 3),
      sticky: c.sticky ? lift(c.sticky) : undefined,
      stickyText: c.sticky ? ink : undefined,
    },
  };
}

/** Font ids a theme uses (to build them into a print page). */
export function themeFontIds(t: ThemeDef): string[] {
  return [...new Set([t.fontHeading, t.fontLabels, t.fontNotes, ...periodFontIds(periodLookOf(t))])].filter((id) => id !== 'auto');
}

/** The theme's period look (Quiet classic when it has none). */
export function periodLookOf(t: ThemeDef | null | undefined): PeriodLook {
  return t?.periods ?? DEFAULT_PERIOD_LOOK;
}

export { BUILT_IN_THEMES, DEFAULT_THEME };
