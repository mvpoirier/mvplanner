// How periods, bell times, breaks and the Now marker look. Part of a theme (ThemeDef.periods),
// so built-in themes and your own themes can each have their own. A missing look = Quiet classic.

export type PeriodLabelStyle = 'classic' | 'range' | 'badge' | 'timeline' | 'digital' | 'board' | 'clock' | 'ink';
/** P1 as typed · "Period 1" · "1". */
export type PeriodNames = 'typed' | 'long' | 'number';
/** Digital clock and Departure board: light paper, pale watch screen (digital only) or dark. */
export type ScreenLook = 'paper' | 'watch' | 'dark';
export type PeriodColours = 'off' | 'theme' | 'rainbow' | 'cover' | 'custom';
export type BreakStyle = 'band' | 'striped' | 'dashed' | 'line';
export type NowOutline = 'off' | 'solid' | 'dashed' | 'glow' | 'pulse';
export type NowLabel = 'off' | 'left' | 'ends' | 'countdown';
export type NowShape = 'chip' | 'ribbon' | 'digital' | 'note';
export type NowProgress = 'off' | 'bar' | 'ring' | 'sweep' | 'line';
export type NowColour = 'theme' | 'red' | 'class' | 'custom';
/** Clock format: a binder setting (Edit schedule), not part of a theme. */
export type ClockFormat = '24' | '12' | '12ap';

export interface NowLook {
  on: boolean;
  outline: NowOutline;
  label: NowLabel;
  /** Where the time label sits: on the lesson, or in the period label. */
  labelPlace: 'lesson' | 'period';
  shape: NowShape;
  progress: NowProgress;
  highlightLabel: boolean;
  /** The period label fills up like a thermometer. */
  fillLabel: boolean;
  colour: NowColour;
  customColour: string;
  /** Last 5 minutes turn amber. */
  amber: boolean;
  /** "Next · in 35 min" on the next lesson. */
  nextUp: boolean;
}

export interface BreakLook {
  style: BreakStyle;
  times: boolean;
  icons: boolean;
  /** "Lunch · 12 min left" during breaks. */
  countdown: boolean;
}

export interface PeriodLook {
  /** The quick pick it started from (for the editor; changes don't clear it). */
  preset?: string;
  style: PeriodLabelStyle;
  screen: ScreenLook;
  names: PeriodNames;
  showStart: boolean;
  showEnd: boolean;
  showLate: boolean;
  showLength: boolean;
  leadingZero: boolean;
  colours: PeriodColours;
  /** Period id → colour, for colours = custom. */
  customColours: Record<string, string>;
  rowHeights: 'fixed' | 'length';
  /** Slim: one narrow column with the times in its corners. Wide: name and times side by side. */
  column: 'slim' | 'wide';
  breaks: BreakLook;
  now: NowLook;
}

const NOW_BASE: NowLook = {
  on: true,
  outline: 'solid',
  label: 'left',
  labelPlace: 'lesson',
  shape: 'chip',
  progress: 'bar',
  highlightLabel: true,
  fillLabel: false,
  colour: 'red',
  customColour: '#dc2626',
  amber: true,
  nextUp: false,
};

const BASE: PeriodLook = {
  style: 'classic',
  screen: 'paper',
  names: 'typed',
  showStart: true,
  showEnd: true,
  showLate: true,
  showLength: false,
  leadingZero: false,
  colours: 'off',
  customColours: {},
  rowHeights: 'fixed',
  column: 'slim',
  breaks: { style: 'striped', times: true, icons: false, countdown: true },
  now: NOW_BASE,
};

type LookPatch = Omit<Partial<PeriodLook>, 'breaks' | 'now'> & { breaks?: Partial<BreakLook>; now?: Partial<NowLook> };

function preset(id: string, p: LookPatch): PeriodLook {
  return {
    ...BASE,
    ...p,
    preset: id,
    customColours: {},
    breaks: { ...BASE.breaks, ...p.breaks },
    now: { ...NOW_BASE, ...p.now },
  };
}

export interface PeriodPreset {
  id: string;
  name: string;
  blurb: string;
  look: PeriodLook;
}

/** The quick picks (A–H). The first is the default for every theme that doesn't set its own. */
export const PERIOD_PRESETS: PeriodPreset[] = [
  {
    id: 'quiet',
    name: 'Quiet classic',
    blurb: 'Today’s columns; the period label fills up',
    look: preset('quiet', {
      now: { outline: 'off', progress: 'off', labelPlace: 'period', fillLabel: true, highlightLabel: true },
    }),
  },
  {
    id: 'friendly',
    name: 'Clear & friendly',
    blurb: 'Period 1 with times; outline, chip and bar',
    look: preset('friendly', { style: 'range', names: 'long', now: { nextUp: true } }),
  },
  {
    id: 'badges',
    name: 'Bold badges',
    blurb: 'Rainbow number badges; countdown ring',
    look: preset('badges', {
      style: 'badge',
      names: 'number',
      colours: 'rainbow',
      breaks: { style: 'dashed', icons: true },
      now: { label: 'off', progress: 'ring', colour: 'theme' },
    }),
  },
  {
    id: 'digital',
    name: 'Digital',
    blurb: 'Clock digits on paper; 34:59 countdown',
    look: preset('digital', {
      style: 'digital',
      leadingZero: true,
      breaks: { style: 'band' },
      now: { label: 'countdown', shape: 'digital', progress: 'off', colour: 'theme' },
    }),
  },
  {
    id: 'timeline',
    name: 'Timeline',
    blurb: 'Times on the lines; a line at the time now',
    look: preset('timeline', {
      style: 'timeline',
      leadingZero: true,
      now: { outline: 'off', label: 'off', progress: 'line' },
    }),
  },
  {
    id: 'board',
    name: 'Departure board',
    blurb: 'Flip-board digits; “bell in 35 min”',
    look: preset('board', {
      style: 'board',
      leadingZero: true,
      breaks: { style: 'band' },
      now: { shape: 'digital', progress: 'off', colour: 'theme' },
    }),
  },
  {
    id: 'clockwork',
    name: 'Clockwork',
    blurb: 'Clock faces; countdown ring',
    look: preset('clockwork', {
      style: 'clock',
      breaks: { style: 'line' },
      now: { label: 'off', progress: 'ring', colour: 'theme' },
    }),
  },
  {
    id: 'ink',
    name: 'Planner ink',
    blurb: 'Handwritten times; highlighter and a note',
    look: preset('ink', {
      style: 'ink',
      breaks: { style: 'dashed' },
      now: { outline: 'dashed', shape: 'note', progress: 'off' },
    }),
  },
];

export const DEFAULT_PERIOD_LOOK: PeriodLook = PERIOD_PRESETS[0].look;

export function periodPreset(id: string): PeriodPreset | undefined {
  return PERIOD_PRESETS.find((p) => p.id === id);
}

// ---------- Checking (theme files and sync files) ----------

const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  list.includes(v as T) ? (v as T) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const hex = (v: unknown, fallback: string) =>
  typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback;

/** Keeps only known choices and hex colours. Missing or broken = the default look. */
export function sanitizePeriodLook(raw: unknown): PeriodLook | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const base = (typeof r.preset === 'string' && periodPreset(r.preset)?.look) || DEFAULT_PERIOD_LOOK;
  const b = (r.breaks && typeof r.breaks === 'object' ? r.breaks : {}) as Record<string, unknown>;
  const n = (r.now && typeof r.now === 'object' ? r.now : {}) as Record<string, unknown>;
  const custom: Record<string, string> = {};
  if (r.customColours && typeof r.customColours === 'object' && !Array.isArray(r.customColours)) {
    for (const [k, v] of Object.entries(r.customColours as Record<string, unknown>).slice(0, 40)) {
      const key = k.replace(/[^\w-]/g, '').slice(0, 30);
      const c = hex(v, '');
      if (key && c) custom[key] = c;
    }
  }
  return {
    preset: typeof r.preset === 'string' && periodPreset(r.preset) ? r.preset : undefined,
    style: oneOf(r.style, ['classic', 'range', 'badge', 'timeline', 'digital', 'board', 'clock', 'ink'] as const, base.style),
    screen: oneOf(r.screen, ['paper', 'watch', 'dark'] as const, base.screen),
    names: oneOf(r.names, ['typed', 'long', 'number'] as const, base.names),
    showStart: bool(r.showStart, base.showStart),
    showEnd: bool(r.showEnd, base.showEnd),
    showLate: bool(r.showLate, base.showLate),
    showLength: bool(r.showLength, base.showLength),
    leadingZero: bool(r.leadingZero, base.leadingZero),
    colours: oneOf(r.colours, ['off', 'theme', 'rainbow', 'cover', 'custom'] as const, base.colours),
    customColours: custom,
    rowHeights: oneOf(r.rowHeights, ['fixed', 'length'] as const, base.rowHeights),
    column: oneOf(r.column, ['slim', 'wide'] as const, base.column),
    breaks: {
      style: oneOf(b.style, ['band', 'striped', 'dashed', 'line'] as const, base.breaks.style),
      times: bool(b.times, base.breaks.times),
      icons: bool(b.icons, base.breaks.icons),
      countdown: bool(b.countdown, base.breaks.countdown),
    },
    now: {
      on: bool(n.on, base.now.on),
      outline: oneOf(n.outline, ['off', 'solid', 'dashed', 'glow', 'pulse'] as const, base.now.outline),
      label: oneOf(n.label, ['off', 'left', 'ends', 'countdown'] as const, base.now.label),
      labelPlace: oneOf(n.labelPlace, ['lesson', 'period'] as const, base.now.labelPlace),
      shape: oneOf(n.shape, ['chip', 'ribbon', 'digital', 'note'] as const, base.now.shape),
      progress: oneOf(n.progress, ['off', 'bar', 'ring', 'sweep', 'line'] as const, base.now.progress),
      highlightLabel: bool(n.highlightLabel, base.now.highlightLabel),
      fillLabel: bool(n.fillLabel, base.now.fillLabel),
      colour: oneOf(n.colour, ['theme', 'red', 'class', 'custom'] as const, base.now.colour),
      customColour: hex(n.customColour, base.now.customColour),
      amber: bool(n.amber, base.now.amber),
      nextUp: bool(n.nextUp, base.now.nextUp),
    },
  };
}

export function isClockFormat(v: unknown): v is ClockFormat {
  return v === '24' || v === '12' || v === '12ap';
}
