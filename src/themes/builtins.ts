// The built-in themes. "default" is the original MVPlanner look and is never changed by a theme.

import type { ThemeColors, ThemeDef } from './types';
import { periodPreset } from '../periods/look';

const look = (id: string) => structuredClone(periodPreset(id)!.look);

const DEFAULT_COLORS: ThemeColors = {
  desk: '#eef2f7',
  paper: '#fbfbf8',
  text: '#181a1f',
  headTop: '#e8eaed',
  headTopText: '#181a1f',
  dateRow: '#c9d5c5',
  dateRowText: '#181a1f',
  dayRow: '#e6d8b9',
  dayRowText: '#181a1f',
  label: '#eceef0',
  labelText: '#1f242b',
  breaks: '#c8ccd1',
  breaksText: '#252a30',
  empty: '#e2e4e8',
  grid: '#484e57',
  title: '#1d3f7a',
  inkBlue: '#1648a8',
  inkRed: '#c02323',
  today: '#c2410c',
};

export const DEFAULT_THEME: ThemeDef = {
  id: 'default',
  name: 'Default',
  blurb: 'The classic blue binder',
  builtIn: true,
  colors: DEFAULT_COLORS,
  fontHeading: 'auto',
  fontLabels: 'auto',
  fontNotes: 'auto',
  classStyle: 'fill',
  classStrength: 'normal',
  corners: 'square',
  gridWeight: 'thin',
  sticky: 'paper',
  rings: 'metal',
  deskPattern: 'glow',
  paperPattern: 'none',
  tabs: { colours: 'rainbow', color: '#dbeafe', today: '#fde2dc', shape: 'rounded' },
  pageCorners: 'curl',
  pageTurn: 'flip',
  turnSpeed: 'normal',
  flair: 'none',
};

type Partial2 = Omit<Partial<ThemeDef>, 'colors' | 'tabs'> & {
  colors?: Partial<ThemeColors>;
  tabs?: Partial<ThemeDef['tabs']>;
};

function make(id: string, name: string, blurb: string, p: Partial2): ThemeDef {
  return {
    ...DEFAULT_THEME,
    ...p,
    id,
    name,
    blurb,
    builtIn: true,
    colors: { ...DEFAULT_COLORS, ...p.colors },
    tabs: { ...DEFAULT_THEME.tabs, ...p.tabs },
  } as ThemeDef;
}

/** Builds the School Colours palette from two colours (main + accent). */
export function schoolColors(main: string, accent: string): Partial<ThemeColors> {
  return {
    desk: '#efe7da',
    cover: main,
    paper: '#fffdf8',
    text: '#2a1a14',
    headTop: main,
    headTopText: accent,
    dateRow: accent,
    dateRowText: '#2a1a14',
    dayRow: '#fbf1d8',
    dayRowText: main,
    label: main,
    labelText: accent,
    breaks: '#ece0c8',
    breaksText: main,
    empty: '#faf6ee',
    grid: '#b9a58a',
    title: main,
    today: main,
  };
}

export const BUILT_IN_THEMES: ThemeDef[] = [
  DEFAULT_THEME,
  make('clean', 'Clean', 'Minimal white, colour accent bars', {
    colors: {
      desk: '#f4f4f5', cover: '#fafafa', paper: '#ffffff', text: '#27272a',
      headTop: '#ffffff', headTopText: '#18181b', dateRow: '#ffffff', dateRowText: '#71717a',
      dayRow: '#fafafa', dayRowText: '#a1a1aa', label: '#ffffff', labelText: '#18181b',
      breaks: '#fafafa', breaksText: '#a1a1aa', empty: '#ffffff', grid: '#ececef', title: '#18181b',
      today: '#ea580c', sticky: '#fffbeb', stickyText: '#713f12',
    },
    fontHeading: 'inter', fontLabels: 'inter', fontNotes: 'inter',
    classStyle: 'bar', corners: 'rounded', sticky: 'flat', rings: 'matching', deskPattern: 'none',
    tabs: { colours: 'one', color: '#ffffff', today: '#18181b', shape: 'rounded' },
    pageTurn: 'slide',
  }),
  make('midnight', 'Midnight', 'Dark mode, easy on the eyes', {
    colors: {
      desk: '#070b14', cover: '#161c2c', paper: '#121827', text: '#e5e7eb',
      headTop: '#1a2236', headTopText: '#e2e8f0', dateRow: '#162032', dateRowText: '#94a3b8',
      dayRow: '#141b2b', dayRowText: '#818cf8', label: '#161d2e', labelText: '#e2e8f0',
      breaks: '#0e1320', breaksText: '#64748b', empty: '#1a2133', grid: '#26304a', title: '#5b4ff0',
      inkBlue: '#93c5fd', inkRed: '#fda4af', today: '#fb923c', sticky: '#2b2a1a', stickyText: '#fde68a',
    },
    fontHeading: 'inter', fontLabels: 'inter', fontNotes: 'inter',
    classStyle: 'bar', sticky: 'flat', deskPattern: 'glow',
    tabs: { colours: 'one', color: '#1e2537', today: '#4f46e5', shape: 'rounded' },
    pageTurn: 'slide',
  }),
  make('fieldnotes', 'Field Notes', 'Graph paper, typewriter, highlighter', {
    colors: {
      desk: '#d8cfc0', cover: '#a87d50', paper: '#fbf8f0', text: '#2b2620',
      headTop: '#fbf8f0', headTopText: '#2b2620', dateRow: '#fbf8f0', dateRowText: '#6b5f4f',
      dayRow: '#efe9dd', dayRowText: '#2b2620', label: '#fbf8f0', labelText: '#2b2620',
      breaks: '#f1ece2', breaksText: '#6b5f4f', empty: '#fbf8f0', grid: '#8c8070', title: '#f4ecd8',
      today: '#dc2626',
    },
    fontHeading: 'special-elite', fontLabels: 'plex-mono', fontNotes: 'kalam',
    classStyle: 'highlight', paperPattern: 'graph', deskPattern: 'none', flair: 'fieldnotes',
  }),
  make('chalkboard', 'Chalkboard', 'Chalk on a green board', {
    colors: {
      desk: '#7d5f46', cover: '#8e6a47', paper: '#2e4a3c', text: '#f1f5f9',
      headTop: '#2e4a3c', headTopText: '#ffffff', dateRow: '#36513f', dateRowText: '#e2e8f0',
      dayRow: '#2e4a3c', dayRowText: '#fde68a', label: '#2e4a3c', labelText: '#ffffff',
      breaks: '#3a5646', breaksText: '#d6dfd9', empty: '#2e4a3c', grid: '#8aa294', title: '#2e4a3c',
      inkBlue: '#bae6fd', inkRed: '#fca5a5', today: '#fde047', stickyText: '#3f3a1c',
    },
    fontHeading: 'caveat', fontLabels: 'patrick-hand', fontNotes: 'patrick-hand',
    classStyle: 'tint', deskPattern: 'wood', paperPattern: 'chalk', flair: 'chalk',
  }),
  make('pop', 'Pop', 'Bold, bright, thick lines', {
    colors: {
      desk: '#ffd84d', cover: '#ff6b4a', paper: '#fffdf7', text: '#111111',
      headTop: '#111111', headTopText: '#ffffff', dateRow: '#ffffff', dateRowText: '#111111',
      dayRow: '#ffe14d', dayRowText: '#111111', label: '#ffffff', labelText: '#111111',
      breaks: '#111111', breaksText: '#ffffff', empty: '#ffffff', grid: '#111111', title: '#ffffff',
      today: '#111111', sticky: '#ffe14d', stickyText: '#111111',
    },
    fontHeading: 'space-grotesk', fontLabels: 'space-grotesk', fontNotes: 'space-grotesk',
    classStrength: 'vivid', gridWeight: 'bold', sticky: 'flat', rings: 'matching', deskPattern: 'dots',
    tabs: { colours: 'rainbow', color: '#ffffff', today: '#111111', shape: 'square' },
    pageTurn: 'slide', turnSpeed: 'fast', flair: 'pop',
  }),
  make('seasons', 'Seasons', 'Changes with the month', {
    fontHeading: 'fraunces', fontLabels: 'inter', fontNotes: 'inter',
    classStyle: 'bar', deskPattern: 'snow', sticky: 'flat',
    tabs: { colours: 'season', color: '#dbeafe', today: '#2d5d8f', shape: 'rounded' },
    flair: 'seasons',
  }),
  make('school', 'School Colours', 'Built from your two colours', {
    colors: schoolColors('#5c1526', '#f5c542'),
    schoolColors: ['#5c1526', '#f5c542'],
    fontHeading: 'oswald', fontLabels: 'source-sans', fontNotes: 'source-sans',
    deskPattern: 'none',
    tabs: { colours: 'cover', color: '#5c1526', today: '#f5c542', shape: 'rounded' },
    flair: 'school',
  }),
  make('contrast', 'High Contrast', 'Big text, strong lines', {
    colors: {
      desk: '#ffffff', cover: '#000000', paper: '#ffffff', text: '#000000',
      headTop: '#000000', headTopText: '#ffffff', dateRow: '#ffffff', dateRowText: '#000000',
      dayRow: '#ffffff', dayRowText: '#000000', label: '#ffffff', labelText: '#000000',
      breaks: '#000000', breaksText: '#ffffff', empty: '#ffffff', grid: '#000000', title: '#000000',
      inkBlue: '#0033cc', inkRed: '#b00000', today: '#000000', sticky: '#fff59d', stickyText: '#000000',
    },
    fontHeading: 'atkinson', fontLabels: 'atkinson', fontNotes: 'atkinson',
    classStrength: 'vivid', gridWeight: 'bold', sticky: 'flat', deskPattern: 'none',
    tabs: { colours: 'one', color: '#ffffff', today: '#ffe600', shape: 'square' },
    pageTurn: 'fade', flair: 'none',
  }),
  make('sunset', 'Sunset', 'Warm gradients', {
    colors: {
      desk: '#ff9a8b', cover: '#4b1d55', paper: '#fffaf6', text: '#3b1a2a',
      headTop: '#ff6f6f', headTopText: '#ffffff', dateRow: '#fff1e8', dateRowText: '#b4475e',
      dayRow: '#fff7f1', dayRowText: '#7b3a6a', label: '#fff4ec', labelText: '#7b3a6a',
      breaks: '#fff1e8', breaksText: '#c0707a', empty: '#fffaf6', grid: '#f3cfc0', title: '#ff6f6f',
      today: '#e11d48', sticky: '#ffe8e6', stickyText: '#5b2160',
    },
    fontHeading: 'fraunces', fontLabels: 'dm-sans', fontNotes: 'dm-sans',
    classStyle: 'tint', corners: 'rounded', sticky: 'flat', deskPattern: 'gradient',
    tabs: { colours: 'rainbow', color: '#ffe1c7', today: '#ff5e7e', shape: 'rounded' },
    pageTurn: 'fade', flair: 'sunset',
  }),
  make('blueprint', 'Blueprint', 'White lines on blue', {
    colors: {
      desk: '#c9d3de', cover: '#243247', paper: '#1e4f8c', text: '#e8f1ff',
      headTop: '#1e4f8c', headTopText: '#ffffff', dateRow: '#255796', dateRowText: '#bfdbfe',
      dayRow: '#1e4f8c', dayRowText: '#fde047', label: '#1e4f8c', labelText: '#ffffff',
      breaks: '#2a5a96', breaksText: '#bfdbfe', empty: '#1e4f8c', grid: '#7d9cc4', title: '#1e4f8c',
      inkBlue: '#7dd3fc', inkRed: '#fca5a5', today: '#fde047', sticky: '#3a69a3', stickyText: '#ffffff',
    },
    fontHeading: 'plex-mono', fontLabels: 'plex-mono', fontNotes: 'architects-daughter',
    classStyle: 'tint', sticky: 'flat', deskPattern: 'none', paperPattern: 'blueprint',
    tabs: { colours: 'one', color: '#2a4a75', today: '#fde047', shape: 'square' },
    flair: 'blueprint',
  }),
  make('bujo', 'Bullet Journal', 'Dot grid and washi tape', {
    colors: {
      desk: '#e9e4dc', cover: '#3f4f3e', paper: '#fdfcf8', text: '#2d2a26',
      headTop: '#fdfcf8', headTopText: '#2d2a26', dateRow: '#fdfcf8', dateRowText: '#6b645a',
      dayRow: '#fdfcf8', dayRowText: '#2d2a26', label: '#fdfcf8', labelText: '#2d2a26',
      breaks: '#fdfcf8', breaksText: '#8a8275', empty: '#fdfcf8', grid: '#a8a196', title: '#fdba74',
      today: '#ea580c',
    },
    fontHeading: 'caveat', fontLabels: 'kalam', fontNotes: 'kalam',
    classStyle: 'tape', deskPattern: 'none', paperPattern: 'dots', flair: 'bujo',
    tabs: { colours: 'rainbow', color: '#fdba74', today: '#fdba74', shape: 'rounded' },
  }),
  make('watercolour', 'Watercolour', 'Soft painted washes', {
    colors: {
      desk: '#ece7df', cover: '#b9a7d8', paper: '#fffdf9', text: '#2c2a3a',
      headTop: '#fffdf9', headTopText: '#2c2a3a', dateRow: '#fffdf9', dateRowText: '#7a7488',
      dayRow: '#fffdf9', dayRowText: '#8d6fd0', label: '#fffdf9', labelText: '#2c2a3a',
      breaks: '#fffdf9', breaksText: '#a39d8f', empty: '#fffdf9', grid: '#e0d9cd', title: '#cdbdf0',
      today: '#d96a74', sticky: '#fbe7a1', stickyText: '#4a3f1a',
    },
    fontHeading: 'cormorant', fontLabels: 'nunito', fontNotes: 'nunito',
    classStyle: 'wash', sticky: 'flat', deskPattern: 'none', paperPattern: 'grain', flair: 'watercolour',
    pageTurn: 'fade', turnSpeed: 'slow',
  }),
  make('terminal', 'Retro Terminal', 'Green on black', {
    colors: {
      desk: '#050805', cover: '#121812', paper: '#070b07', text: '#b6ffb0',
      headTop: '#0f1f0f', headTopText: '#39ff14', dateRow: '#070b07', dateRowText: '#7dff6a',
      dayRow: '#070b07', dayRowText: '#ffd600', label: '#070b07', labelText: '#39ff14',
      breaks: '#0c150c', breaksText: '#4caf50', empty: '#070b07', grid: '#1f6b1f', title: '#000000',
      inkBlue: '#00e5ff', inkRed: '#ff5555', today: '#39ff14', sticky: '#0c150c', stickyText: '#b6ffb0',
    },
    fontHeading: 'vt323', fontLabels: 'plex-mono', fontNotes: 'plex-mono',
    classStyle: 'tint', sticky: 'flat', rings: 'matching', deskPattern: 'none', paperPattern: 'scanlines',
    tabs: { colours: 'one', color: '#0c150c', today: '#39ff14', shape: 'square' },
    pageCorners: 'arrow', pageTurn: 'instant', flair: 'terminal',
  }),
  make('cork', 'Corkboard', 'Kraft binder and pinned notes', {
    colors: {
      desk: '#c48f56', cover: '#5a3b22', paper: '#fbf6ec', text: '#3a2e22',
      headTop: '#efe3cf', headTopText: '#3a2e22', dateRow: '#f7efe1', dateRowText: '#6b5843',
      dayRow: '#e9dcc6', dayRowText: '#3a2e22', label: '#f4ecdd', labelText: '#3a2e22',
      breaks: '#e9dcc6', breaksText: '#6b5843', empty: '#fbf6ec', grid: '#b9a48a', title: '#f8f1e3',
      today: '#c62828',
    },
    fontHeading: 'courier-prime', fontLabels: 'courier-prime', fontNotes: 'patrick-hand',
    classStrength: 'soft', sticky: 'pinned', deskPattern: 'cork', flair: 'cork',
  }),
  make('digitalclock', 'Digital Clock', 'Clock digits and a 34:59 countdown', {
    colors: {
      desk: '#e8eef5', cover: '#1e3a8a', paper: '#fbfcfe', text: '#1e293b',
      headTop: '#e6ecf5', headTopText: '#1e3a8a', dateRow: '#f1f5fb', dateRowText: '#334155',
      dayRow: '#eef2f8', dayRowText: '#1e3a8a', label: '#f4f6fa', labelText: '#1e3a8a',
      breaks: '#e2e8f0', breaksText: '#1e3a8a', empty: '#f8fafc', grid: '#cbd5e1', title: '#1e3a8a',
      today: '#2563eb',
    },
    fontHeading: 'orbitron', fontLabels: 'inter',
    classStyle: 'bar', corners: 'rounded', deskPattern: 'grid',
    tabs: { colours: 'one', color: '#dbeafe', today: '#2563eb', shape: 'slim' },
    periods: look('digital'),
  }),
  make('departures', 'Departure Board', 'Flip-board times, bell in 35 min', {
    colors: {
      desk: '#d9dde3', cover: '#1f2937', paper: '#f8f9fb', text: '#111827',
      headTop: '#1f2937', headTopText: '#facc15', dateRow: '#eef0f3', dateRowText: '#1f2937',
      dayRow: '#fef9c3', dayRowText: '#1f2937', label: '#eef1f5', labelText: '#1e3a8a',
      breaks: '#e2e8f0', breaksText: '#1e3a8a', empty: '#f3f4f6', grid: '#9ca3af', title: '#1f2937',
      today: '#ca8a04',
    },
    fontHeading: 'share-tech-mono', fontLabels: 'share-tech-mono',
    classStyle: 'bar', deskPattern: 'none',
    tabs: { colours: 'one', color: '#fef9c3', today: '#facc15', shape: 'square' },
    periods: look('board'),
  }),
  make('clockwork', 'Clockwork', 'Clock faces and brass', {
    colors: {
      desk: '#e9dfcc', cover: '#6b4f2a', paper: '#fdfaf3', text: '#2f2416',
      headTop: '#efe4cc', headTopText: '#4a3518', dateRow: '#f7f0e0', dateRowText: '#6b4f2a',
      dayRow: '#f3e9d2', dayRowText: '#4a3518', label: '#fbf6ea', labelText: '#2f2416',
      breaks: '#efe6d3', breaksText: '#6b4f2a', empty: '#fdfaf3', grid: '#c8b48e', title: '#8a6a2f',
      today: '#b45309',
    },
    fontHeading: 'fraunces', fontLabels: 'source-sans',
    classStrength: 'soft', corners: 'rounded', deskPattern: 'wood',
    tabs: { colours: 'one', color: '#f3e9d2', today: '#b45309', shape: 'rounded' },
    periods: look('clockwork'),
  }),
];

/** Seasons: colours by month (the week you are looking at). */
export const SEASON_COLORS: Record<'winter' | 'spring' | 'summer' | 'autumn', Partial<ThemeColors> & { tab: string }> = {
  winter: {
    desk: '#c4dbf0', cover: '#2d5d8f', paper: '#ffffff', text: '#0c2340',
    headTop: '#dbe9f7', headTopText: '#0c2340', dateRow: '#eef5fc', dateRowText: '#3b6a99',
    dayRow: '#f6fafe', dayRowText: '#0c2340', label: '#eef5fc', labelText: '#0c2340',
    breaks: '#e4eef8', breaksText: '#4b739b', empty: '#f8fbff', grid: '#c9dbee', title: '#2d5d8f',
    today: '#2563eb', sticky: '#eaf4ff', stickyText: '#0c2340', tab: '#dbeafe',
  },
  spring: {
    desk: '#e3f1d9', cover: '#5b8c51', paper: '#fffffb', text: '#1f3320',
    headTop: '#e7f4dc', headTopText: '#1f3320', dateRow: '#f6fbef', dateRowText: '#5b8c51',
    dayRow: '#fdf2f6', dayRowText: '#9d3a64', label: '#f3f9ec', labelText: '#1f3320',
    breaks: '#eaf3e1', breaksText: '#5f7d58', empty: '#fbfdf7', grid: '#cfe2c4', title: '#e48bab',
    today: '#db2777', sticky: '#fde7ef', stickyText: '#4a1d33', tab: '#fce7f3',
  },
  summer: {
    desk: '#fde9b6', cover: '#0e7490', paper: '#fffdf6', text: '#1c2a33',
    headTop: '#cff4fb', headTopText: '#0c3a4a', dateRow: '#fff6d6', dateRowText: '#8a6100',
    dayRow: '#fffbea', dayRowText: '#0e7490', label: '#f1fbfd', labelText: '#0c3a4a',
    breaks: '#fdf0c4', breaksText: '#8a6100', empty: '#fffef9', grid: '#d6e7ea', title: '#0891b2',
    today: '#ea580c', sticky: '#fff3c4', stickyText: '#4a3500', tab: '#fef3c7',
  },
  autumn: {
    desk: '#ecd7c0', cover: '#8a4b1e', paper: '#fffaf3', text: '#3a2414',
    headTop: '#f7dcc0', headTopText: '#3a2414', dateRow: '#fdf0e1', dateRowText: '#9a4a17',
    dayRow: '#fbf3e7', dayRowText: '#7c2d12', label: '#fbf1e5', labelText: '#3a2414',
    breaks: '#f1e1cd', breaksText: '#8a5a33', empty: '#fffcf7', grid: '#e1c9ad', title: '#b4531f',
    today: '#b91c1c', sticky: '#fde4c7', stickyText: '#4a2a10', tab: '#ffedd5',
  },
};

export function seasonOf(iso: string): keyof typeof SEASON_COLORS {
  const m = Number(iso.slice(5, 7));
  if (m === 12 || m <= 2) return 'winter';
  if (m <= 5) return 'spring';
  if (m <= 8) return 'summer';
  return 'autumn';
}

export const SEASON_ICON: Record<keyof typeof SEASON_COLORS, string> = {
  winter: '❄',
  spring: '❀',
  summer: '☀',
  autumn: '❦',
};

export function builtInTheme(id: string): ThemeDef | undefined {
  return BUILT_IN_THEMES.find((t) => t.id === id);
}
