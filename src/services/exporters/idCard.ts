// Print / Export → ID card: the cycle grid (A–J across, periods down) as a small card for a
// lanyard ID case. Default 7.5 × 4.5 cm, Light style with the timetable's own class colours.

import type { AcademicYearBinder, CourseDefinition, IdCardOptions } from '../../types/planner';
import { scheduleOn } from '../../engine/scheduleChanges';
import { todayISO } from '../../engine/dateUtils';
import { escHtml, safeColor } from '../../engine/html';
import type { ThemeDef } from '../../themes/types';
import { classBase, classVars, paperIsDark } from '../../themes/engine';
import { fontChoice } from '../../themes/fonts';
import { clockText } from '../../periods/format';
import { isClockFormat } from '../../periods/look';

export const ID_CARD_SIZES: { label: string; w: number; h: number }[] = [
  { label: '7.5 × 4.5 cm', w: 75, h: 45 },
  { label: '8.6 × 5.4 cm (bank card)', w: 86, h: 54 },
];

export function defaultIdCard(binder: AcademicYearBinder): IdCardOptions {
  return {
    widthMm: 75,
    heightMm: 45,
    style: 'light',
    colours: 'class',
    textPct: 100,
    showTimes: true,
    showBreaks: true,
    showDuties: true,
    showLabel: true,
    label: {
      text: binder.schoolLabel || '',
      bold: true,
      italic: false,
      sizePct: 100,
      align: 'center',
      color: '#0f172a',
      bg: '',
      border: 'none',
      borderColor: '#1d3f7a',
      rounded: false,
    },
    copies: 6,
  };
}

/** Saved options merged over the defaults (older saves may miss newer fields). */
/** Card sizes allowed, in mm: 3–20 cm wide and 2–15 cm high. */
export const ID_CARD_LIMITS = { minW: 30, maxW: 200, minH: 20, maxH: 150 };
export const clampWidthMm = (w: number) => Math.max(ID_CARD_LIMITS.minW, Math.min(ID_CARD_LIMITS.maxW, Math.round(w)));
export const clampHeightMm = (h: number) => Math.max(ID_CARD_LIMITS.minH, Math.min(ID_CARD_LIMITS.maxH, Math.round(h)));

export function idCardOptions(binder: AcademicYearBinder): IdCardOptions {
  const d = defaultIdCard(binder);
  const s = binder.idCard;
  const o = s ? { ...d, ...s, label: { ...d.label, ...(s.label ?? {}) } } : d;
  return { ...o, widthMm: clampWidthMm(o.widthMm || d.widthMm), heightMm: clampHeightMm(o.heightMm || d.heightMm) };
}

const esc = escHtml;

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const textOn = (bg: string) => (luminance(bg) > 0.4 ? '#111111' : '#ffffff');

/** The same colour mixed with black (amount 0–1), for lines that must show on white paper. */
function darken(hex: string, amount: number): string {
  return `#${hexToRgb(hex)
    .map((v) => Math.round(v * (1 - amount)).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Ink saver: white cell, coloured border. Pale colours (pastels, yellow) get dark text and a darker border. */
export function inkStyle(bg: string): string {
  const lum = luminance(bg);
  const text = lum > 0.35 ? '#111111' : bg;
  const border = lum > 0.6 ? darken(bg, 0.45) : bg;
  return `background:#fff;color:${text};box-shadow:inset 0 0 0 0.35mm ${border}`;
}

const BOLD = ['#7c3aed', '#2563eb', '#0ea5e9', '#dc2626', '#f59e0b', '#16a34a', '#db2777', '#0d9488', '#ea580c', '#4f46e5', '#65a30d', '#9333ea'];

function fillFor(course: CourseDefinition, idx: number, opts: IdCardOptions): { bg: string; fg: string } {
  const base = safeColor(course.color, '#e2e8f0');
  if (opts.colours === 'bold') {
    const bg = course.category === 'duty' ? '#166534' : course.category === 'meeting' ? '#facc15' : BOLD[idx % BOLD.length];
    return { bg, fg: textOn(bg) };
  }
  if (opts.colours === 'grey') {
    const v = Math.round(Math.min(0.92, Math.max(0.35, Math.sqrt(luminance(base)))) * 255);
    const bg = `#${[v, v, v].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
    return { bg, fg: textOn(bg) };
  }
  return { bg: base, fg: course.textColor ? safeColor(course.textColor, textOn(base)) : textOn(base) };
}

/** "13 PHY" → "13<br>PHY"; one word stays on one line. */
function twoLines(code: string): string {
  const i = code.indexOf(' ');
  return i > 0 ? `${esc(code.slice(0, i))}<br>${esc(code.slice(i + 1))}` : esc(code);
}

/** One card as HTML (sized in mm, self-contained styles scoped to .idc). */
export function buildIdCardHTML(
  binder: AcademicYearBinder,
  opts: IdCardOptions,
  onIso: string = todayISO(),
  /** A theme's print version: its paper, lines, header colours and fonts (null = the card's own style). */
  theme: ThemeDef | null = null,
): string {
  const iso = onIso < binder.startDate ? binder.startDate : onIso > binder.endDate ? binder.endDate : onIso;
  const { cycleGrid, cycleLetters } = scheduleOn(binder, iso);
  const courseIdx = new Map(Object.keys(binder.courses).map((id, i) => [id, i]));
  const rows = binder.periods.filter((p) => {
    if (p.kind === 'period') return true;
    const hasCourse = opts.showDuties && cycleLetters.some((l) => cycleGrid[l]?.[p.id]);
    if (p.kind === 'divider') return opts.showBreaks;
    return hasCourse; // AM / ECA strips only when something is in them
  });

  const W = clampWidthMm(opts.widthMm);
  const H = clampHeightMm(opts.heightMm);
  const fr = rows.map((p) => (p.kind === 'period' ? 2 : 1.1));
  const headFr = 1.5;
  const unit = H / (headFr + fr.reduce((a, b) => a + b, 0)); // mm per fr
  const scale = Math.max(0.7, Math.min(1.5, opts.textPct / 100));
  const cellFont = Math.min(unit * 0.62, (W / (cycleLetters.length + 1.8)) * 0.3) * scale;

  const th = theme?.colors;
  const dark = !th && opts.style === 'dark';
  const ink = opts.style === 'ink';
  const lineCol = th ? th.grid : dark ? '#000000' : ink ? '#94a3b8' : '#64748b';
  const empty = th ? th.empty : '#ffffff';
  const breakBg = th ? th.breaks : dark ? '#000000' : ink ? '#ffffff' : '#e5e7eb';
  const headFg = th ? th.headTopText : dark ? '#ffffff' : '#0f172a';
  const sideBg = th ? th.label : dark ? '#ffffff' : ink ? '#ffffff' : '#f1f5f9';
  const headBg = th ? th.headTop : dark ? '#000' : '#fff';
  const sideFg = th ? th.labelText : '#0f172a';
  const breakFg = th ? th.breaksText : dark ? '#fff' : '#334155';
  const headFont = theme ? fontChoice(theme.fontHeading).family : undefined;
  const labelFont = theme ? fontChoice(theme.fontLabels).family : undefined;

  const smallFont = Math.min(cellFont * 0.8, unit * 1.1 * 0.7);
  const colW = (W * 0.83 - 0.6) / Math.max(1, cycleLetters.length);
  const L = opts.label;
  const sideW = W * 0.17;
  const chars = Math.max(1, L.text.trim().length);
  const labelSize = Math.min(
    unit * headFr * 0.55 * Math.max(0.5, Math.min(2, L.sizePct / 100)),
    (sideW - (L.border === 'none' ? 0.8 : 1.6)) / (chars * 0.72), // shrink long labels to fit the corner
  );
  const labelBg = L.bg ? safeColor(L.bg, '') : '';
  const behind = labelBg || (/^#[0-9a-f]{3,6}$/i.test(headBg) ? headBg : dark ? '#000000' : '#ffffff');
  let labelFg = safeColor(L.color, headFg);
  const ratio = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
  if (ratio(labelFg, behind) < 4.5) labelFg = textOn(behind); // keep it readable
  const labelBorder = L.border === 'none' ? 'none' : `${L.border === 'thick' ? 0.5 : 0.25}mm solid ${safeColor(L.borderColor, '#1d3f7a')}`;
  const labelCell = `<div class="c lab" style="justify-content:${L.align === 'left' ? 'flex-start' : L.align === 'right' ? 'flex-end' : 'center'}">${
    opts.showLabel && L.text.trim()
      ? `<span style="font-size:${labelSize.toFixed(2)}mm;font-weight:${L.bold ? 800 : 500};font-style:${L.italic ? 'italic' : 'normal'};color:${labelFg};${labelBg ? `background:${labelBg};` : ''}border:${labelBorder};border-radius:${L.rounded ? '1mm' : '0'};padding:0 0.6mm;line-height:1.15;white-space:nowrap;overflow:hidden;max-width:100%">${esc(L.text)}</span>`
      : ''
  }</div>`;

  const head = labelCell + cycleLetters.map((l) => `<div class="c hd">${esc(l)}</div>`).join('');
  const body = rows
    .map((p) => {
      const isPeriod = p.kind === 'period';
      const clock = isClockFormat(binder.clockFormat) ? binder.clockFormat : '24';
      const times = isPeriod && opts.showTimes && p.start ? `<span class="tm">${esc(clockText(p.start, clock))}–${esc(clockText(p.end, clock))}</span>` : '';
      const side = isPeriod
        ? `<div class="c side"><b>${esc(p.label)}</b>${times}</div>`
        : `<div class="c side brk">${esc(p.label)}</div>`;
      const cells = cycleLetters
        .map((l) => {
          const id = cycleGrid[l]?.[p.id];
          const course = id ? binder.courses[id] : undefined;
          const showIt = course && (isPeriod || opts.showDuties);
          if (!showIt) return `<div class="c ${isPeriod ? 'em' : 'bk'}"></div>`;
          let f = fillFor(course, courseIdx.get(course.id) ?? 0, opts);
          if (theme && opts.colours === 'class') {
            const v = classVars(f.bg, theme);
            const bg = v['--cls-bg'] === 'transparent' ? classBase(f.bg, paperIsDark(theme) ? 'soft' : theme.classStrength) : v['--cls-bg'];
            f = { bg, fg: v['--cls-bg'] === 'transparent' ? textOn(bg) : v['--cls-text'] };
          }
          const style = ink
            ? inkStyle(f.bg)
            : `background:${f.bg};color:${f.fg}`;
          const fit = isPeriod ? '' : `;font-size:${Math.min(smallFont, (colW - 0.4) / (course.code.length * 0.68)).toFixed(2)}mm`;
          return `<div class="c cl${isPeriod ? '' : ' sm'}" style="${style}${fit}">${isPeriod ? twoLines(course.code) : esc(course.code)}</div>`;
        })
        .join('');
      return side + cells;
    })
    .join('');

  const rowsCss = [`${headFr}fr`, ...fr.map((f) => `${f}fr`)].join(' ');
  return `<div class="idc" style="width:${W}mm;height:${H}mm">
<style>
.idc{box-sizing:border-box;display:grid;grid-template-columns:${sideW.toFixed(2)}mm repeat(${cycleLetters.length},1fr);grid-template-rows:${rowsCss};gap:0.2mm;padding:0.3mm;background:${dark ? '#000' : lineCol};font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.idc .c{display:flex;align-items:center;justify-content:center;text-align:center;overflow:hidden;min-width:0;min-height:0;line-height:1.05}
.idc .lab{background:${headBg};padding:0 0.3mm}
.idc .hd{background:${headBg};color:${headFg};${headFont ? `font-family:${headFont};` : ''}font-weight:800;font-size:${(unit * headFr * 0.62 * scale).toFixed(2)}mm}
.idc .side{background:${sideBg};color:${sideFg};${labelFont ? `font-family:${labelFont};` : ''}justify-content:flex-start;padding:0 0.5mm;gap:0.6mm}
.idc .side b{font-size:${(cellFont * 1.55).toFixed(2)}mm;font-weight:800}
.idc .side .tm{font-size:${(cellFont * 0.72).toFixed(2)}mm;font-weight:700;line-height:1.1}
.idc .brk{background:${breakBg};color:${breakFg};font-weight:700;font-size:${(cellFont * 0.95).toFixed(2)}mm}
.idc .bk{background:${breakBg}}
.idc .em{background:${empty}}
.idc .cl{font-weight:800;font-size:${cellFont.toFixed(2)}mm}
.idc .cl.sm{white-space:nowrap}
</style>
${head}${body}</div>`;
}

/** Sheet layout: 12 mm margins, the title line, and 8 mm between cards. */
const SHEET_MARGIN_MM = 12;
const SHEET_META_MM = 10;
const CARD_GAP_MM = 8;

/** How many cards of this size fit on one A4 or US Letter sheet. */
export function idCardsPerSheet(widthMm: number, heightMm: number, paperSize: 'A4' | 'LETTER' = 'A4'): number {
  const [pw, ph] = paperSize === 'LETTER' ? [215.9, 279.4] : [210, 297];
  const across = Math.floor((pw - 2 * SHEET_MARGIN_MM + CARD_GAP_MM) / (widthMm + CARD_GAP_MM));
  const down = Math.floor((ph - 2 * SHEET_MARGIN_MM - SHEET_META_MM + CARD_GAP_MM) / (heightMm + CARD_GAP_MM));
  return Math.max(1, across) * Math.max(1, down);
}

/** A4 or US Letter sheet of cards with cut lines, which prints itself. */
export function buildIdCardSheetHTML(
  binder: AcademicYearBinder,
  opts: IdCardOptions,
  theme: ThemeDef | null = null,
  fontCss = '',
  paperSize: 'A4' | 'LETTER' = 'A4',
): string {
  const copies = Math.max(1, Math.min(10, Math.floor(opts.copies || 1)));
  const card = buildIdCardHTML(binder, opts, todayISO(), theme);
  const cards = Array.from({ length: copies }, () => `<div class="cut">${card}</div>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${esc(binder.title)} — ID card</title>
<style>
  @page { size: ${paperSize === 'LETTER' ? 'letter' : 'A4'} portrait; margin: ${SHEET_MARGIN_MM}mm; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  .meta { font-size: 9pt; color: #64748b; height: ${SHEET_META_MM - 6}mm; margin-bottom: 6mm; }
  .sheet { display: flex; flex-wrap: wrap; gap: ${CARD_GAP_MM}mm; }
  /* The dashed line sits right on the card's edge, so cutting on it gives the exact size */
  .cut { outline: 0.25mm dashed #94a3b8; outline-offset: 0; break-inside: avoid; }
${theme ? fontCss : ''}
</style></head><body>
<div class="meta">${esc(binder.title)} · ID card ${opts.widthMm / 10} × ${opts.heightMm / 10} cm · cut on the dashed lines</div>
<div class="sheet">${cards}</div>
<script>window.onload = () => setTimeout(() => window.print(), 250);</script>
</body></html>`;
}
