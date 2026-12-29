// Period labels, bell times and break rows as HTML, shared by the screen (TimetableTable), the
// phone and the print pages, so all three look the same. User text is always escaped.

import { escHtml } from '../engine/html';
import type { PeriodRow } from '../types/planner';
import { clockText, lengthMin, periodName } from './format';
import type { ClockFormat, PeriodLook } from './look';

const esc = escHtml;

/** Soft label backgrounds and strong text for Rainbow period colours. */
export const RAINBOW = [
  { bg: '#fef3c7', fg: '#92400e' },
  { bg: '#dbeafe', fg: '#1e40af' },
  { bg: '#dcfce7', fg: '#166534' },
  { bg: '#fce7f3', fg: '#9d174d' },
  { bg: '#ede9fe', fg: '#5b21b6' },
  { bg: '#ffedd5', fg: '#9a3412' },
  { bg: '#cffafe', fg: '#155e75' },
  { bg: '#f3e8ff', fg: '#6b21a8' },
];

export interface RowTimes {
  start?: string;
  end?: string;
  alt?: string;
}

/** A period's own colour (strong, for badges and bars) and tint, or null for the theme's. */
export function periodColour(look: PeriodLook, period: PeriodRow, index: number): { fg: string; bg: string } | null {
  switch (look.colours) {
    case 'rainbow':
      return RAINBOW[index % RAINBOW.length];
    case 'cover':
      return { fg: 'var(--th-cover, #1d3f7a)', bg: 'color-mix(in srgb, var(--th-cover, #1d3f7a) 14%, #ffffff)' };
    case 'custom': {
      const c = look.customColours[period.id];
      return c ? { fg: c, bg: `color-mix(in srgb, ${c} 16%, #ffffff)` } : null;
    }
    case 'theme':
      return { fg: 'var(--th-title, #1d3f7a)', bg: 'color-mix(in srgb, var(--th-title, #1d3f7a) 10%, var(--th-label, #eceef0))' };
    default:
      return null;
  }
}

/** Times shown in the look's own way (Planner ink writes 8.50). */
function t(time: string | undefined, look: PeriodLook, clock: ClockFormat): string {
  const s = clockText(time, clock, look.leadingZero);
  return look.style === 'ink' ? s.replace(':', '.') : s;
}

/** A small clock face showing the start time, with the lesson as an arc. */
export function clockFaceSvg(start: string | undefined, end: string | undefined, colour: string, size = 40): string {
  const toMin = (x?: string) => {
    const m = /(\d{1,2})[:.](\d{2})/.exec(x ?? '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const s = toMin(start);
  const e = toMin(end);
  const ticks = Array.from({ length: 12 }, (_, k) => {
    const a = (k * 30 * Math.PI) / 180;
    const r1 = k % 3 ? 16.5 : 15;
    return `<line x1="${(22 + r1 * Math.sin(a)).toFixed(2)}" y1="${(22 - r1 * Math.cos(a)).toFixed(2)}" x2="${(22 + 18.5 * Math.sin(a)).toFixed(2)}" y2="${(22 - 18.5 * Math.cos(a)).toFixed(2)}" stroke="currentColor" stroke-opacity=".55" stroke-width="${k % 3 ? 1 : 1.8}"/>`;
  }).join('');
  let hands = '';
  let arc = '';
  if (s !== null) {
    const ha = (((s / 60) % 12) * 30 * Math.PI) / 180;
    const ma = ((s % 60) * 6 * Math.PI) / 180;
    hands =
      `<line x1="22" y1="22" x2="${(22 + 10 * Math.sin(ha)).toFixed(2)}" y2="${(22 - 10 * Math.cos(ha)).toFixed(2)}" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>` +
      `<line x1="22" y1="22" x2="${(22 + 15 * Math.sin(ma)).toFixed(2)}" y2="${(22 - 15 * Math.cos(ma)).toFixed(2)}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`;
    if (e !== null && e > s) {
      const a0 = (((s % 720) / 720) * 360 - 90) * (Math.PI / 180);
      const a1 = (((e % 720) / 720) * 360 - 90) * (Math.PI / 180);
      const big = (e - s) % 720 > 360 ? 1 : 0;
      arc = `<path d="M${(22 + 20 * Math.cos(a0)).toFixed(2)} ${(22 + 20 * Math.sin(a0)).toFixed(2)} A20 20 0 ${big} 1 ${(22 + 20 * Math.cos(a1)).toFixed(2)} ${(22 + 20 * Math.sin(a1)).toFixed(2)}" stroke="${colour}" stroke-width="3.5" fill="none" stroke-opacity=".8"/>`;
    }
  }
  return `<svg class="pt-face" width="${size}" height="${size}" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="var(--pt-face, #ffffff)" stroke="currentColor" stroke-opacity=".7" stroke-width="1.6"/>${arc}${ticks}${hands}<circle cx="22" cy="22" r="1.8" fill="currentColor"/></svg>`;
}

/** Split-flap tiles for the Departure board. */
function flaps(text: string, cls: string): string {
  return `<span class="pt-flaps ${cls}">${[...text]
    .map((ch) => (ch === ' ' ? '<i class="sp"></i>' : `<b>${esc(ch)}</b>`))
    .join('')}</span>`;
}

export interface LabelCells {
  /** One cell spanning both label columns (true) or the classic label + times pair. */
  merged: boolean;
  /** Class names for the first cell (added to tt-time-col / time-col). */
  cls: string;
  /** Inline style for the first cell (period colours). */
  style: string;
  html: string;
  /** Second cell (times), when not merged. */
  subHtml?: string;
}

/** Width of the period column, as a share (%) of page 1's table. */
export function labelColPct(look: PeriodLook): number {
  if (look.column === 'wide') return 19;
  switch (look.style) {
    case 'digital':
    case 'board':
    case 'clock':
      return 13.5;
    case 'classic':
    case 'timeline':
      return 9.5;
    default:
      return 10.5;
  }
}

/** A colour for each cycle day letter (A, B, C…), for the Day pills in the header. */
/** White letters go on these, so each is dark enough to read them on (4.5 to 1 or more). */
export const CYCLE_COLOURS = ['#2563eb', '#15803d', '#b45309', '#9333ea', '#be185d', '#0e7490', '#4d7c0f', '#dc2626', '#4f46e5', '#0f766e'];
export function cycleColour(letter: string | undefined): string {
  if (!letter) return '#64748b';
  const i = letter.toUpperCase().charCodeAt(0) - 65;
  return i >= 0 && i < 26 ? CYCLE_COLOURS[i % CYCLE_COLOURS.length] : '#64748b';
}

/** The label (and times) cells for a period row. */
export function labelCells(period: PeriodRow, times: RowTimes, look: PeriodLook, clock: ClockFormat, index: number): LabelCells {
  const name = esc(periodName(period.label, look.names));
  const pc = periodColour(look, period, index);
  const style = pc ? `--pt-c:${pc.fg};--pt-cbg:${pc.bg}` : '';
  const s = look.showStart ? t(times.start, look, clock) : '';
  const e = look.showEnd ? t(times.end, look, clock) : '';
  const alt = look.showLate && times.alt ? t(times.alt, look, clock) : '';
  const len = look.showLength ? lengthMin(times.start, times.end) : null;
  const lenHtml = len ? `<span class="pt-len">${len} min</span>` : '';
  const range = s && e ? `${esc(s)} – ${esc(e)}` : esc(s || e);
  const base = `pt-cell pt-${look.style}${pc ? ' pt-coloured' : ''}`;

  if (look.column === 'slim' && (look.style === 'classic' || look.style === 'timeline')) {
    // One narrow column: the name in the middle, start top right, end (and late end) bottom right
    const endHtml = [e ? esc(e) : '', alt ? `(${esc(alt)})` : ''].filter(Boolean).join('<br/>');
    return {
      merged: true,
      cls: `${base} pt-slim`,
      style,
      html: `${s ? `<span class="pt-cn-s">${esc(s)}</span>` : ''}<span class="pt-name">${name}</span>${lenHtml ? `<span class="pt-cn-len">${lenHtml}</span>` : ''}${endHtml ? `<span class="pt-cn-e">${endHtml}</span>` : ''}`,
    };
  }

  switch (look.style) {
    case 'classic':
    case 'timeline': {
      const sub =
        look.style === 'timeline'
          ? `<div class="tt-time-sub time-sub pt-rail">${s ? `<span class="pt-rail-start">${esc(s)}</span>` : '<span></span>'}<span class="pt-rail-end">${esc(e)}${alt ? ` <em>(${esc(alt)})</em>` : ''}</span><i class="pt-rail-dot"></i></div>`
          : `<div class="tt-time-sub time-sub"><span>${esc(s)}</span>${lenHtml ? `<span class="pt-len-mid">${lenHtml}</span>` : ''}<span>${esc(e)}${alt ? `<br/>(${esc(alt)})` : ''}</span></div>`;
      return {
        merged: false,
        cls: base,
        style,
        html: look.style === 'timeline' ? `<span class="pt-vert">${name}</span>` : `<span class="pt-name">${name}</span>`,
        subHtml: sub,
      };
    }
    case 'range':
      return {
        merged: true,
        cls: base,
        style,
        html: `<div class="pt-stack"><span class="pt-name">${name}</span>${range ? `<span class="pt-range">${range}</span>` : ''}${alt ? `<span class="pt-alt">(${esc(alt)})</span>` : ''}${lenHtml}</div>`,
      };
    case 'badge': {
      const short = name.length <= 3;
      return {
        merged: true,
        cls: base,
        style,
        html: `<div class="pt-stack"><span class="pt-badge${short ? '' : ' wide'}">${name}</span>${s ? `<span class="pt-start">${esc(s)}</span>` : ''}${e ? `<span class="pt-end">to ${esc(e)}${alt ? ` (${esc(alt)})` : ''}</span>` : ''}${lenHtml}</div>`,
      };
    }
    case 'digital':
      return {
        merged: true,
        cls: `${base} pt-scr-${look.screen}`,
        style,
        html: `<div class="pt-stack"><span class="pt-name">${name}</span>${s ? `<span class="pt-digits"><span class="pt-ghost">${s.replace(/\d/g, '8').replace(/[a-z ]/g, '')}</span>${esc(s.replace(/ (am|pm)$/, ''))}<small>${/ (am|pm)$/.exec(s)?.[1] ?? ''}</small></span>` : ''}${e ? `<span class="pt-end">→ ${esc(e)}${alt ? ` (${esc(alt)})` : ''}</span>` : ''}${lenHtml}</div>`,
      };
    case 'board':
      return {
        merged: true,
        cls: `${base} pt-scr-${look.screen === 'dark' ? 'dark' : 'paper'}`,
        style,
        html: `<div class="pt-stack">${flaps(periodName(period.label, look.names).slice(0, 8), 'nm')}${s ? flaps(s.replace(/ (am|pm)$/, '').slice(0, 6), 'st') : ''}${e ? flaps(e.replace(/ (am|pm)$/, '').slice(0, 6), 'en') : ''}${lenHtml}</div>`,
      };
    case 'clock':
      return {
        merged: true,
        cls: base,
        style,
        html: `<div class="pt-row">${clockFaceSvg(times.start, times.end, pc?.fg ?? 'var(--th-title, #1d3f7a)')}<div class="pt-stack left"><span class="pt-name">${name}</span>${range ? `<span class="pt-range">${range}</span>` : ''}${alt ? `<span class="pt-alt">(${esc(alt)})</span>` : ''}${lenHtml}</div></div>`,
      };
    case 'ink':
      return {
        merged: true,
        cls: base,
        style,
        html: `<div class="pt-stack"><span class="pt-name">${name}</span>${range ? `<span class="pt-range">${range}</span>` : ''}${alt ? `<span class="pt-alt">(${esc(alt)})</span>` : ''}${lenHtml}</div>`,
      };
  }
}

/** The time column on the phone's Day view (same look, sized for a narrow column). */
export function phoneTimeHtml(period: PeriodRow, times: RowTimes, look: PeriodLook, clock: ClockFormat, index: number): { cls: string; style: string; html: string } {
  const pc = periodColour(look, period, index);
  const style = pc ? `--pt-c:${pc.fg};--pt-cbg:${pc.bg}` : '';
  const s = look.showStart ? t(times.start, look, clock) : '';
  const e = look.showEnd ? t(times.end, look, clock) : '';
  const name = esc(periodName(period.label, look.names));
  const cls = `pt-ph pt-ph-${look.style}${pc ? ' pt-coloured' : ''}${look.style === 'digital' || look.style === 'board' ? ` pt-scr-${look.screen}` : ''}`;
  const start = esc(s.replace(/ (am|pm)$/, ''));
  const ap = / (am|pm)$/.exec(s)?.[1];
  const sm = ap ? `<small> ${ap}</small>` : '';
  const end = e ? `<span class="pt-ph-end">${esc(e)}</span>` : '';
  switch (look.style) {
    case 'badge':
      return { cls, style, html: `<span class="pt-badge${name.length <= 3 ? '' : ' wide'}">${name}</span><b class="pt-ph-start">${start}${sm}</b>${end}` };
    case 'digital':
      return { cls, style, html: `<span class="pt-ph-name">${name}</span><b class="pt-ph-start">${start}</b>${end}` };
    case 'board':
      return { cls, style, html: `${s ? flaps(s.replace(/ (am|pm)$/, '').slice(0, 6), 'st') : ''}${e ? flaps(e.replace(/ (am|pm)$/, '').slice(0, 6), 'en') : ''}` };
    case 'clock':
      return { cls, style, html: `${clockFaceSvg(times.start, times.end, pc?.fg ?? 'var(--th-title, #1d3f7a)', 30)}<b class="pt-ph-start">${start}${sm}</b>` };
    default:
      return { cls, style, html: `<b class="pt-ph-start">${start}${sm}</b>${end}` };
  }
}

/** The text in a break or lunch row's label cell. */
export function breakLabelHtml(period: PeriodRow, times: RowTimes, look: PeriodLook, clock: ClockFormat): string {
  const label = period.label;
  const isLunch = /lunch|recess/i.test(label);
  const icon = look.breaks.icons ? `<span class="pt-icon" aria-hidden="true">${isLunch ? '🍎' : '☕'}</span> ` : '';
  const name = look.style === 'board' || look.style === 'digital' ? label.toUpperCase().replace('BREAK', 'BRK') : label;
  const tt = look.breaks.times && times.start && times.end ? `<span class="pt-btimes">${esc(t(times.start, look, clock))}–${esc(t(times.end, look, clock))}</span>` : '';
  return `${icon}<span class="pt-bname">${esc(name)}</span>${tt ? ` ${tt}` : ''}`;
}

/** Fonts a look needs (font ids from themes/fonts.ts). */
export function periodFontIds(look: PeriodLook): string[] {
  if (look.style === 'digital') return ['orbitron'];
  if (look.style === 'board') return ['share-tech-mono'];
  if (look.style === 'ink') return ['caveat'];
  return [];
}

/** Attributes for the table: the break style and label style switches. */
export function tableAttrs(look: PeriodLook): Record<string, string> {
  return {
    'data-pt': look.style,
    'data-pt-breaks': look.breaks.style,
    'data-pt-scr': look.screen,
    'data-pt-col': look.column,
  };
}

/**
 * Styles for period labels and breaks. Used on screen and in print. Colours come from the theme's
 * variables, with the original look's colours as fallbacks (plain Default sets no variables).
 */
export const PERIODS_CSS = `
.pt-cell { vertical-align: middle !important; text-align: center; }
.pt-cell.pt-coloured { background: var(--pt-cbg) !important; color: var(--pt-c) !important; box-shadow: inset 3px 0 0 var(--pt-c); }
.pt-cell .pt-stack { display: flex; flex-direction: column; align-items: center; gap: 2px; line-height: 1.15; }
.pt-cell .pt-stack.left { align-items: flex-start; text-align: left; }
.pt-cell .pt-row { display: flex; align-items: center; justify-content: center; gap: 6px; }
.pt-cell .pt-name { font-weight: 800; }
.pt-cell .pt-len { font-size: 0.8em; font-weight: 500; opacity: 0.6; }
.pt-len-mid { text-align: center; }
.pt-range, .pt-alt, .pt-end { font-size: 0.85em; font-weight: 600; opacity: 0.8; white-space: nowrap; font-variant-numeric: tabular-nums; }
.pt-range { font-size: 0.9em; }
.pt-alt { opacity: 0.65; }
.pt-range + .pt-alt { margin-top: -1px; }
.pt-cell.pt-range .pt-name { font-size: 1.25em; letter-spacing: -0.01em; }

/* Badge */
.pt-badge { min-width: 2.3em; height: 2.3em; padding: 0 0.35em; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; background: var(--pt-c, var(--th-title, #1d3f7a)); color: #fff; font-weight: 800; font-size: 1.15em; }
.pt-badge.wide { font-size: 0.85em; }
.pt-cell.pt-badge.pt-coloured { box-shadow: none; }
.pt-cell.pt-badge .pt-start { font-weight: 800; color: var(--pt-c, var(--th-title, #1d3f7a)); font-variant-numeric: tabular-nums; }
.pt-cell.pt-badge .pt-end { font-weight: 500; opacity: 0.7; }

/* Timeline: times sit on the grid line at the top of each row */
.pt-cell .pt-vert { writing-mode: vertical-rl; transform: rotate(180deg); font-weight: 800; letter-spacing: 0.06em; }
.pt-rail { position: relative; border-left: 2px solid var(--pt-c, var(--th-grid, #94a3b8)); align-items: flex-end; }
.pt-rail-start { background: var(--pt-c, var(--th-text, #1e293b)); color: var(--th-paper, #fff); border-radius: 3px; padding: 0 3px; font-weight: 700; margin-top: -1px; }
.pt-rail-end { opacity: 0.7; }
.pt-rail-end em { font-style: normal; opacity: 0.8; }
.pt-rail-dot { position: absolute; left: -5px; top: -1px; width: 8px; height: 8px; border-radius: 8px; background: var(--pt-c, var(--th-text, #1e293b)); }

/* Digital clock */
.pt-cell.pt-digital { font-family: "MVP Orbitron", ui-monospace, monospace; }
.pt-cell.pt-digital .pt-name { font-size: 0.95em; letter-spacing: 0.08em; opacity: 0.8; }
.pt-digits { position: relative; font-size: 1.6em; font-weight: 800; letter-spacing: 0.05em; font-variant-numeric: tabular-nums; line-height: 1.1; }
.pt-digits small { font-size: 0.45em; margin-left: 2px; }
.pt-ghost { position: absolute; left: 0; top: 0; opacity: 0.07; pointer-events: none; }
.pt-cell.pt-digital .pt-end { font-size: 0.85em; letter-spacing: 0.05em; }
.pt-cell.pt-digital.pt-scr-paper { color: var(--pt-c, var(--th-title, #1d3f7a)) !important; }
.pt-cell.pt-digital.pt-scr-watch { background: linear-gradient(#dfe7d2, #cfd9c0) !important; color: #1f2d1f !important; box-shadow: inset 0 0 0 3px #b9c4aa; }
.pt-cell.pt-digital.pt-scr-dark { background: #0b0f14 !important; color: #4ade80 !important; }
.pt-cell.pt-digital.pt-scr-dark .pt-digits { text-shadow: 0 0 6px rgba(34, 197, 94, 0.55); }

/* Departure board */
.pt-flaps { display: inline-flex; gap: 1px; white-space: nowrap; font-family: "MVP Share Tech Mono", ui-monospace, monospace; font-weight: 700; }
.pt-flaps b { position: relative; display: inline-block; min-width: 0.78em; line-height: 1.35; text-align: center; border-radius: 2px; background: #fff; border: 1px solid #cbd5e1; box-shadow: 0 1px 0 #94a3b8; color: var(--pt-c, #1e3a8a); }
.pt-flaps b::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: rgba(100, 116, 139, 0.35); }
.pt-flaps .sp { display: inline-block; width: 0.3em; }
.pt-flaps.st { font-size: 1.25em; }
.pt-flaps.st b { background: #fef9c3; color: #111827; }
.pt-flaps.en { font-size: 0.9em; opacity: 0.85; }
.pt-flaps.en b { color: #475569; }
.pt-cell.pt-board.pt-scr-dark { background: #15171a !important; }
.pt-cell.pt-board.pt-scr-dark .pt-flaps b { background: #26292e; border-color: #000; box-shadow: inset 0 -1px 0 #000; color: #f8fafc; }
.pt-cell.pt-board.pt-scr-dark .pt-flaps.st b { color: #facc15; }
.pt-cell.pt-board.pt-scr-dark .pt-flaps.en b { color: #fde68a; }

/* Clock face */
.pt-cell.pt-clock .pt-face { flex: none; color: var(--th-label-text, #1f242b); }
.pt-cell.pt-clock .pt-name { color: var(--pt-c, inherit); font-size: 1.2em; }

/* Planner ink */
.pt-cell.pt-ink { font-family: "MVP Caveat", cursive; }
.pt-cell.pt-ink .pt-name { font-size: 2.1em; font-weight: 700; color: var(--pt-c, var(--th-ink-blue, #1648a8)); line-height: 1; }
.pt-cell.pt-ink .pt-range { font-size: 1.55em; font-weight: 500; opacity: 0.85; }
.pt-cell.pt-ink .pt-alt { font-size: 1.3em; }

/* Breaks and lunch */
.pt-btimes { font-weight: 500; opacity: 0.75; letter-spacing: 0; }
.pt-icon { font-size: 1.05em; }
table[data-pt-breaks] .tt-divider-row td:first-child, table[data-pt-breaks] .div-cell.pt-bcell { text-transform: none; }
table[data-pt-breaks="striped"] .tt-divider-row td:not([data-cls]):not([style*="background"]),
table[data-pt-breaks="striped"] .div-cell:not([data-cls]):not([style*="background"]) {
  background-image: repeating-linear-gradient(135deg, transparent 0 6px, rgba(0, 0, 0, 0.07) 6px 12px);
}
table[data-pt-breaks="striped"] .tt-divider-row td:first-child, table[data-pt-breaks="striped"] .div-cell.pt-bcell { background-image: none; }
table[data-pt-breaks="dashed"] .tt-divider-row td, table[data-pt-breaks="dashed"] tr.pt-brow .div-cell {
  border-top-style: dashed !important; border-bottom-style: dashed !important;
}
table[data-pt-breaks="dashed"] .tt-divider-row td:not([data-cls]):not([style*="background"]),
table[data-pt-breaks="dashed"] tr.pt-brow .div-cell:not([data-cls]):not([style*="background"]) {
  background-color: color-mix(in srgb, var(--th-breaks, #c8ccd1) 45%, var(--th-paper, #ffffff));
}
table[data-pt-breaks="line"] .tt-divider-row td:not([data-cls]):not([style*="background"]),
table[data-pt-breaks="line"] tr.pt-brow .div-cell:not([data-cls]):not([style*="background"]) {
  background-color: var(--th-paper, #fbfbf8);
}
table[data-pt-breaks="line"] .tt-divider-row td:first-child, table[data-pt-breaks="line"] .div-cell.pt-bcell { font-style: italic; font-weight: 600; color: var(--th-muted, #64748b); }
table[data-pt="digital"] .tt-divider-row td:first-child, table[data-pt="digital"] .div-cell.pt-bcell { font-family: "MVP Orbitron", ui-monospace, monospace; letter-spacing: 0.04em; font-size: 0.85em; }
table[data-pt="board"] .tt-divider-row td:first-child, table[data-pt="board"] .div-cell.pt-bcell { font-family: "MVP Share Tech Mono", ui-monospace, monospace; letter-spacing: 0.1em; }
table[data-pt="ink"] .tt-divider-row td:first-child, table[data-pt="ink"] .div-cell.pt-bcell { font-family: "MVP Caveat", cursive; font-size: 1.35em; font-weight: 600; }
table[data-pt="digital"][data-pt-scr="dark"] .tt-divider-row td:first-child { background: #0b0f14 !important; color: #4ade80 !important; }
table[data-pt="digital"][data-pt-scr="watch"] .tt-divider-row td:first-child { background: #cfd9c0 !important; color: #1f2d1f !important; }
table[data-pt="board"][data-pt-scr="dark"] .tt-divider-row td:first-child { background: #15171a !important; color: #facc15 !important; }


/* Phone: Day view time column */
.ph-time.pt-ph { display: flex; flex-direction: column; align-items: flex-end; gap: 1px; }
.pt-ph .pt-ph-start { font-weight: 700; color: var(--pt-c, inherit); }
.pt-ph .pt-ph-start small { font-weight: 500; opacity: 0.7; }
.ph-time.pt-ph.pt-coloured { border-right: 3px solid var(--pt-c); padding-right: 5px; }
.ph-time.pt-ph-badge, .ph-time.pt-ph-clock, .ph-time.pt-ph-digital, .ph-time.pt-ph-board { width: 56px; align-items: center; text-align: center; }
.ph-time.pt-ph-badge .pt-badge { font-size: 12px; }
.ph-time.pt-ph-badge.pt-coloured { border-right: 0; padding-right: 0; }
.ph-time.pt-ph-timeline { border-right: 2px solid var(--pt-c, var(--ph-line, #cbd5e1)); padding-right: 6px; }
.ph-time.pt-ph-timeline .pt-ph-start { background: var(--pt-c, var(--th-text, #1e293b)); color: var(--th-paper, #fff); border-radius: 3px; padding: 0 3px; }
.ph-time.pt-ph-digital { font-family: "MVP Orbitron", ui-monospace, monospace; border-radius: 10px; padding: 6px 2px; color: var(--pt-c, var(--th-title, #1d3f7a)); background: color-mix(in srgb, var(--th-title, #1d3f7a) 7%, transparent); }
.ph-time.pt-ph-digital .pt-ph-name { font-size: 9.5px; font-weight: 800; letter-spacing: 0.08em; opacity: 0.8; }
.ph-time.pt-ph-digital .pt-ph-start { font-size: 14px; letter-spacing: 0.04em; }
.ph-time.pt-ph-digital .pt-ph-end { font-size: 9.5px; }
.ph-time.pt-ph-digital.pt-scr-watch { background: linear-gradient(#dfe7d2, #cfd9c0); color: #1f2d1f; box-shadow: inset 0 0 0 2px #b9c4aa; }
.ph-time.pt-ph-digital.pt-scr-dark { background: #0b0f14; color: #4ade80; }
.ph-time.pt-ph-board { gap: 3px; font-size: 11px; }
.ph-time.pt-ph-board.pt-scr-dark { background: #15171a; border-radius: 8px; padding: 6px 2px; }
.ph-time.pt-ph-board.pt-scr-dark .pt-flaps b { background: #26292e; border-color: #000; color: #facc15; }
.ph-time.pt-ph-clock { gap: 2px; color: var(--ph-text, #1f242b); }
.ph-time.pt-ph-ink { font-family: "MVP Caveat", cursive; font-size: 16px; line-height: 1.05; }
.ph-time.pt-ph-ink .pt-ph-start { color: var(--pt-c, var(--th-ink-blue, #1648a8)); }
.ph-break-now { display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 12.5px; font-weight: 700; color: var(--ph-muted); padding: 4px 0; }
.ph-break-now .pt-break-chip { font-size: 11px; padding: 1px 8px; }

/* Slim period column: name in the middle, times in the corners */
.pt-cell.pt-slim { position: relative; }
.pt-slim .pt-cn-s, .pt-slim .pt-cn-e { position: absolute; right: 3px; font-size: 8.5px; font-weight: 500; line-height: 1.15; text-align: right; color: var(--th-label-sub, #2f3540); font-variant-numeric: tabular-nums; white-space: nowrap; }
.pt-slim .pt-cn-s { top: 2px; }
.pt-slim .pt-cn-e { bottom: 2px; }
.pt-slim .pt-cn-len { display: block; font-size: 8px; font-weight: 500; opacity: 0.75; }
.pt-slim.pt-timeline { box-shadow: inset 3px 0 0 var(--pt-c, var(--th-title, #1d3f7a)); }
.pt-slim.pt-timeline .pt-cn-s { font-weight: 800; color: var(--pt-c, inherit); }
.pt-cell.pt-slim.pt-coloured .pt-name { color: var(--pt-c); }
/* Day pills in the header */
.tt-daypill { display: inline-block; margin-top: 1px; padding: 0 7px; border-radius: 999px; background: var(--pill); color: #fff; font-size: 9.5px; font-weight: 800; letter-spacing: 0.02em; line-height: 1.5; }
.tt-daypill.none { background: transparent; color: inherit; opacity: 0.6; font-weight: 600; }
/* Slim column: a break's name with its times small underneath */
table[data-pt-col="slim"] .tt-divider-row > td:first-child { white-space: normal; line-height: 1.05; text-align: center; padding: 1px 2px !important; overflow: hidden; }
table[data-pt-col="slim"] .tt-divider-row > td:first-child .pt-bname { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
table[data-pt-col="slim"] .tt-divider-row > td:first-child .pt-btimes { display: block; font-size: 7.5px; white-space: nowrap; }
/* Wide column in a narrow window: stack break names and times the same way, so neither is cut */
@media (max-width: 900px) {
  table[data-pt-col="wide"] .tt-divider-row > td:first-child { white-space: normal; line-height: 1.05; padding: 1px 2px !important; overflow: hidden; }
  table[data-pt-col="wide"] .tt-divider-row > td:first-child .pt-bname,
  table[data-pt-col="wide"] .tt-divider-row > td:first-child .pt-btimes { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
}
`;
