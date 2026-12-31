// Themes on paper: the variables and rules a print page needs to draw a theme. The print pages
// are separate documents, so everything (colours, fonts) is written into them.

import { classVars, paperIsDark, printTheme, resolveTheme, themeAttrs, themeVars } from './engine';
import { escHtml } from '../engine/html';
import type { PrintLook, ThemeDef } from './types';

/** `style` text for a set of CSS variables (values come from sanitized hex colours and font names). */
export function varsStyle(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
}

/** The theme as printed for one week (Seasons changes with the month), or null for the original look. */
export function weekTheme(t: ThemeDef | null | undefined, look: PrintLook | undefined, mondayIso: string): ThemeDef | null {
  return t && look ? printTheme(resolveTheme(t, mondayIso), look) : null;
}

/** Attributes for a printed page: the theme's variables and switches. */
export function pageAttrs(t: ThemeDef, coverHex: string): string {
  const a = themeAttrs(t);
  return ` data-themed="1" data-th-class="${a['data-th-class']}" data-th-grid="${a['data-th-grid']}" data-th-fonts="${a['data-th-fonts']}" data-th-dark="${a['data-th-dark']}" style="${escHtml(varsStyle(themeVars(t, coverHex)))}"`;
}

/** Attributes for a class-coloured cell. */
export function clsAttrs(color: string, t: ThemeDef, extra = ''): string {
  return ` data-cls style="${escHtml(varsStyle(classVars(color, t)) + (extra ? `;${extra}` : ''))}"`;
}

/** A banner/exception colour, toned down on dark paper. */
export function softBg(hex: string, t: ThemeDef): string {
  return paperIsDark(t) ? `color-mix(in srgb, ${hex} 38%, var(--th-paper))` : hex;
}

/** The print rules for themed pages (scoped to [data-themed] so the original look is untouched). */
export const PRINT_THEME_CSS = `
  [data-themed].print-page, [data-themed].card { background: var(--th-paper); color: var(--th-text); }
  [data-themed] .meta-bar, [data-themed] .meta-sub { color: var(--th-muted); }
  [data-themed] .meta-week { color: var(--th-text); }
  [data-themed] .tt-table { border-color: var(--th-grid-outer); }
  [data-themed] .tt-table th, [data-themed] .tt-table td { border-color: var(--th-grid); }
  [data-themed][data-th-grid="bold"] .tt-table th, [data-themed][data-th-grid="bold"] .tt-table td { border-width: 1.4px; }
  [data-themed][data-th-grid="none"] .tt-table th, [data-themed][data-th-grid="none"] .tt-table td { border-color: color-mix(in srgb, var(--th-grid) 30%, var(--th-paper)); }
  [data-themed] .hdr-top, [data-themed] .notes-hdr { background: var(--th-head-top); color: var(--th-head-top-text); }
  [data-themed] .hdr-corner .wk-n { color: var(--th-title-ink); }
  [data-themed] .hdr-corner .wk-k, [data-themed] .hdr-corner .wk-of { color: var(--th-muted); }
  [data-themed] .hdr-date { background: var(--th-date); color: var(--th-date-text); }
  [data-themed] .hdr-day { background: var(--th-day); color: var(--th-day-text); }
  [data-themed] .time-col { background: var(--th-label); color: var(--th-label-text); }
  [data-themed] .time-sub { background: var(--th-label); color: var(--th-label-sub); }
  [data-themed] .div-cell:not([data-cls]) { background: var(--th-breaks); color: var(--th-breaks-text); }
  [data-themed] .notes-panel { background: var(--th-paper); border-color: var(--th-grid-outer); }
  [data-themed] .ink-pencil { color: var(--th-ink); }
  [data-themed] .ink-blue { color: var(--th-ink-blue); }
  [data-themed] .ink-red { color: var(--th-ink-red); }
  [data-themed] .callout { border-left-color: var(--th-ink-red); }
  [data-themed][data-th-fonts*="l"] .hdr-date, [data-themed][data-th-fonts*="l"] .hdr-day,
  [data-themed][data-th-fonts*="l"] .time-sub, [data-themed][data-th-fonts*="l"] .div-cell { font-family: var(--th-font-label); }
  [data-themed][data-th-fonts*="h"] .meta-week, [data-themed][data-th-fonts*="h"] .card-title,
  [data-themed][data-th-fonts*="h"] .hdr-top, [data-themed][data-th-fonts*="h"] .time-col,
  [data-themed][data-th-fonts*="h"] .course-tag, [data-themed][data-th-fonts*="h"] .notes-hdr { font-family: var(--th-font-head); }
  [data-themed][data-th-fonts*="n"] .note-line, [data-themed][data-th-fonts*="n"] .callout { font-family: var(--th-font-notes); }
  [data-themed] [data-cls] { background: var(--cls-bg); color: var(--cls-text); }
  [data-themed] [data-cls] .ink-pencil { color: var(--cls-text); }
  [data-themed] [data-cls] .ink-blue { color: var(--cls-ink-blue); }
  [data-themed] [data-cls] .ink-red { color: var(--cls-ink-red); }
  [data-themed][data-th-class="bar"] [data-cls] { box-shadow: inset 3px 0 0 var(--cls-accent); }
  [data-themed][data-th-class="outline"] [data-cls] { box-shadow: inset 0 0 0 1.6px var(--cls-accent); }
  [data-themed][data-th-class="tint"] [data-cls] .course-tag, [data-themed][data-th-class="tint"] .div-cell[data-cls] { color: var(--cls-ink, var(--cls-accent)); }
  [data-themed][data-th-class="highlight"] [data-cls] { box-shadow: inset 2.5px 0 0 var(--cls-accent); }
  [data-themed][data-th-class="highlight"] [data-cls] .course-tag { align-self: flex-start; padding: 0 3px; background: linear-gradient(transparent 35%, var(--cls-base) 35%, var(--cls-base) 90%, transparent 90%); }
  [data-themed][data-th-class="tape"] [data-cls] .course-tag { align-self: flex-start; padding: 0 8px; background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--cls-base) 85%, transparent) 0 5px, color-mix(in srgb, var(--cls-base) 55%, transparent) 5px 10px); }
  /* Dark pages: dark writing on the pieces that stay pale (holiday yellow, cancelled lessons, highlights, unit tags) */
  [data-themed][data-th-dark="1"] .pt-pale, [data-themed][data-th-dark="1"] .note-mark, [data-themed][data-th-dark="1"] .seq { color: #111827; }
  [data-themed][data-th-dark="1"] .pt-pale .ink-pencil { color: #1f2937; }
  [data-themed][data-th-dark="1"] .pt-pale .ink-blue { color: #1648a8; }
  [data-themed][data-th-dark="1"] .pt-pale .ink-red { color: #c02323; }
  [data-themed][data-th-class="wash"] [data-cls] { background: radial-gradient(ellipse 70% 60% at 40% 45%, color-mix(in srgb, var(--cls-wash) 80%, transparent), color-mix(in srgb, var(--cls-wash) 30%, transparent) 60%, transparent 85%); }
`;
