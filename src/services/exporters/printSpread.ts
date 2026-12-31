// Duplex Binder Print / PDF exporter (A4 Portrait default or US Letter Portrait).
// Strictly enforces §4.1 (NO rowspan for NOTES; CSS Grid 73% 27%; pixel-locked row heights)
// and §4.2 (mirrored 18mm 2-ring punch margins for duplex long-edge printing; filled + blank modes).

import {
  cellKey,
  type AcademicYearBinder,
  type NoteFontMode,
  type PaperSize,
} from '../../types/planner';
import {
  formatWeekHeading,
  resolveSchedule,
  resolveSlot,
  type ResolvedDay,
  type ResolvedWeek,
} from '../../engine/cycleEngine';
import { plainText, richLineHtml } from '../../engine/richText';
import { eventLabel, topRowId } from '../../engine/events';
import { printHtmlDocument, type PrintOutcome } from './printHtml';
import { escHtml, safeColor } from '../../engine/html';
import { unitTagText } from '../../engine/unitsAndSequences';
import type { PrintLook, ThemeDef } from '../../themes/types';
import { clsAttrs, pageAttrs, PRINT_THEME_CSS, softBg, weekTheme } from '../../themes/print';
import { periodLookOf } from '../../themes/engine';
import { DEFAULT_PERIOD_LOOK, isClockFormat, type ClockFormat, type PeriodLook } from '../../periods/look';
import { breakLabelHtml, cycleColour, labelCells, labelColPct, PERIODS_CSS, tableAttrs } from '../../periods/render';
import { rowTimes, rowWeights } from '../../periods/format';
import { extraNoteSections, notesInWeek } from '../../engine/tasks';
import { localDayOf, longDate } from '../../engine/dateUtils';

const esc = escHtml;

function getRowHeightMm(kind: string): number {
  if (kind === 'banner') return 26; // AM and ECA strips: roomy, since the rows are stretched to fill the page
  if (kind === 'divider') return 7.5;
  return 38; // P1–P4 generous writing height on A4/Letter portrait
}

function getSlotBg(
  binder: AcademicYearBinder,
  day: ResolvedDay,
  periodId: string,
  theme: ThemeDef | null = null,
): { bg: string; text?: string; striped?: boolean; cls?: string } {
  const period = binder.periods.find((p) => p.id === periodId)!;
  const slot = resolveSlot(binder, day, period);
  const empty = theme ? 'var(--th-empty)' : '#e2e4e8';
  const soft = (hex: string) => (theme ? softBg(hex, theme) : hex);
  if (slot.exceptionKind === 'full') {
    return periodId === topRowId(binder.periods) ? { bg: '#f6df00' } : { bg: theme ? empty : '#e5e7eb' };
  }
  if (slot.exceptionKind === 'cohort' || slot.exceptionKind === 'blocked') {
    return { bg: '#f8ecd0', striped: true };
  }
  if (period.kind === 'banner') {
    if (periodId === 'AM') return { bg: slot.banners.length > 0 ? soft('#fabe8f') : theme ? empty : '#d1d5db' };
    return { bg: slot.banners.length > 0 ? soft('#dbeafe') : theme ? empty : '#e2e8f0' };
  }
  if (slot.course) {
    if (theme) return { bg: '', cls: safeColor(slot.course.color, '#e2e4e8') };
    return { bg: safeColor(slot.course.color, '#e2e4e8'), text: slot.course.textColor ? safeColor(slot.course.textColor, '#1e2022') : undefined };
  }
  return { bg: empty };
}

function renderPrintTable(
  binder: AcademicYearBinder,
  week: ResolvedWeek,
  dayIndices: number[],
  blankMode: boolean,
  theme: ThemeDef | null = null,
  look: PeriodLook = DEFAULT_PERIOD_LOOK,
  clock: ClockFormat = '24',
  /** Page 1 draws the period column; page 2 leaves it out. */
  labels = true,
  corner = '',
  /** Height the table may use on the page (mm); taller timetables shrink their rows to fit. */
  maxBodyMm = Infinity,
): string {
  // Row heights: the fixed heights fill the page; "by lesson length" shares the same total.
  const fixedMm = binder.periods.map((p) => getRowHeightMm(p.kind));
  const totalMm = fixedMm.reduce((a, b) => a + b, 0);
  const w = rowWeights(binder.periods, look, (p) => getRowHeightMm(p.kind));
  const wSum = w.reduce((a, b) => a + b, 0) || 1;
  // The rows fill the page (A4 or Letter): the table is as tall as the space left under the header
  const bodyMm = maxBodyMm;
  const rowMm = (look.rowHeights === 'length' ? w.map((x) => (x / wSum) * totalMm) : fixedMm).map((mm) => (mm * bodyMm) / totalMm);
  let labelIndex = -1;
  const slim = look.column === 'slim';
  const span = slim ? 1 : 2;
  const labelPct = labels ? labelColPct(look) : 0;
  const dayPct = (100 - labelPct) / Math.max(1, dayIndices.length);
  const widths = [...(labels ? (slim ? [labelPct] : [labelPct * (8 / 19), labelPct * (11 / 19)]) : []), ...dayIndices.map(() => dayPct)];
  const cols = `<colgroup>${widths.map((x) => `<col style="width:${x.toFixed(3)}%"/>`).join('')}</colgroup>`;

  const hdrOne = `<tr style="height:12mm">${labels ? `<th colspan="${span}" class="hdr-corner">${corner}</th>` : ''}${dayIndices
    .map((di) => {
      const d = week.days[di];
      const bell = d.classification.bellLabel ? ' ⏱' : '';
      const pill = d.cycleLetter
        ? `<span class="tt-daypill" style="--pill:${cycleColour(d.cycleLetter)}">Day ${esc(d.cycleLetter)}</span>`
        : '<span class="tt-daypill none">—</span>';
      return `<th class="hdr-top hdr-one"><div class="hdr-dd">${esc(d.dow)} ${esc(d.shortDate)}${bell}</div>${pill}</th>`;
    })
    .join('')}</tr>`;

  const bodyRows = binder.periods
    .map((period, pi) => {
      const h = rowMm[pi].toFixed(2);
      const times = rowTimes(binder.periods, pi);
      if (period.kind === 'divider') {
        const cells = dayIndices
          .map((di) => {
            const d = week.days[di];
            const slot = resolveSlot(binder, d, period);
            const evs = [...(slot.replacedBy ? [slot.replacedBy] : []), ...slot.events];
            const band = evs[0];
            const plan = blankMode ? undefined : binder.cellPlans[cellKey(d.iso, period.id)];
            const note = plainText(plan?.text ?? '').trim().split('\n')[0] ?? '';
            const parts = [
              band ? `<b>${esc(eventLabel(band))}${band.place ? ` · ${esc(band.place)}` : ''}</b>` : '',
              slot.course ? `<b>${esc(slot.course.code)}</b>` : '',
              note ? `<span class="pt-bnote">${esc(note)}</span>` : '',
            ].filter(Boolean);
            const content = parts.join(' · ');
            if (band) {
              const c = safeColor(band.color, '#7c3aed');
              return `<td class="div-cell pt-bev" style="background:color-mix(in srgb, ${c} 28%, #fff);color:color-mix(in srgb, ${c} 70%, #000);box-shadow:inset 0 0 0 1px ${c}">${content}</td>`;
            }
            if (!slot.course) return `<td class="div-cell"${note ? ' style="text-align:left"' : ''}>${content}</td>`;
            if (theme) return `<td class="div-cell"${clsAttrs(safeColor(slot.course.color, '#e2e4e8'), theme, 'font-weight:800')}>${content}</td>`;
            return `<td class="div-cell" style="background:${safeColor(slot.course.color, '#e2e4e8')};color:${safeColor(slot.course.textColor, '#1e2022')};font-weight:800">${content}</td>`;
          })
          .join('');
        return `<tr class="pt-brow tt-divider-row" style="height:${h}mm">${labels ? `<td colspan="${span}" class="div-cell pt-bcell">${breakLabelHtml(period, times, look, clock)}</td>` : ''}${cells}</tr>`;
      }

      labelIndex++;
      const lc = labelCells(period, times, look, clock, labelIndex);
      const labelTds = !labels
        ? ''
        : lc.merged
        ? `<td colspan="${span}" class="time-col ${lc.cls}" style="${lc.style}">${lc.html}</td>`
        : `<td class="time-col ${lc.cls}" style="${lc.style}">${lc.html}</td><td style="padding:0;vertical-align:stretch">${lc.subHtml ?? ''}</td>`;

      const cells = dayIndices
        .map((di) => {
          const d = week.days[di];
          const slot = resolveSlot(binder, d, period);
          const style = getSlotBg(binder, d, period.id, theme);
          const bgStyle = style.striped
            ? 'background:repeating-linear-gradient(-45deg,#f8ecd0,#f8ecd0 5px,#f1deaf 5px,#f1deaf 10px);'
            : `background:${style.bg};`;

          const plan = blankMode ? undefined : binder.cellPlans[cellKey(d.iso, period.id)];
          const inkCls = plan?.ink === 'red' ? 'ink-red' : plan?.ink === 'blue' ? 'ink-blue' : 'ink-pencil';
          const lines = (plan?.text ?? '').split('\n').filter(Boolean);
          const notesHtml = lines
            .map((line, i) => {
              const cls = [
                'note-line',
                inkCls,
                plan?.circled && i === 0 ? 'circled' : '',
                plan?.strike ? 'strike' : '',
              ]
                .filter(Boolean)
                .join(' ');
              const star = plan?.star && i === 0 ? '★ ' : '';
              return `<div><span class="${cls}">${star}${richLineHtml(line)}</span></div>`;
            })
            .join('');

          const chips = slot.events
            .map((ev) => {
              const c = safeColor(ev.color, '#7c3aed');
              return `<div class="pt-evchip" style="background:color-mix(in srgb, ${c} 18%, #fff);color:color-mix(in srgb, ${c} 72%, #000);box-shadow:inset 2pt 0 0 ${c}">${esc(eventLabel(ev))}${ev.place ? ` · ${esc(ev.place)}` : ''}</div>`;
            })
            .join('');

          // A lesson that doesn't happen keeps its plan: its first line prints, as on screen
          const kept = plainText(plan?.text ?? '').trim().split('\n')[0] ?? '';
          const keptPlan = kept ? `<div style="font-size:7.5pt;font-style:italic;margin-top:2px">${esc(kept)}</div>` : '';

          let inner = '';
          if (slot.exceptionKind === 'full') {
            // No school: the holiday's name, and any events or notes on that day
            inner = `${period.id === topRowId(binder.periods) ? `<div class="slot-center">${esc(slot.exceptionLabel ?? '')}</div>` : ''}${
              chips || notesHtml ? `<div class="slot-inner">${chips}<div>${notesHtml}</div></div>` : ''
            }`;
          } else if (slot.replacedBy && slot.exceptionKind === 'blocked') {
            const c = safeColor(slot.replacedBy.color, '#7c3aed');
            const ev = slot.replacedBy;
            inner = `<div class="slot-center pt-evrep" style="color:color-mix(in srgb, ${c} 72%, #000)">
              <div style="font-weight:800;font-size:9pt">${esc(eventLabel(ev))}</div>
              <div style="font-size:7.5pt;font-weight:600">${slot.course ? `Lesson cancelled · <s>${esc(slot.course.code)}</s>` : ''}${ev.place ? `${slot.course ? ' · ' : ''}${esc(ev.place)}` : ''}</div>
              ${keptPlan}
            </div>`;
            const bg = `background:repeating-linear-gradient(135deg,color-mix(in srgb, ${c} 20%, #fff) 0 5px,color-mix(in srgb, ${c} 10%, #fff) 5px 10px);box-shadow:inset 0 0 0 1px ${c};`;
            return `<td class="slot-td pt-evcell" style="${bg}">${inner}</td>`;
          } else if (slot.exceptionKind === 'cohort' || slot.exceptionKind === 'blocked') {
            inner = `<div class="slot-inner">${chips}
              ${slot.course ? `<div class="course-tag" style="opacity:0.55;text-decoration:line-through">${esc(slot.course.code)}</div>` : ''}
              <div style="font-size:8.5pt;font-weight:700;color:#78350f;margin-top:2px">${esc(slot.exceptionLabel ?? '')}</div>
              ${keptPlan}
            </div>`;
          } else {
            const unitTag = unitTagText(binder, plan);
            const headerHtml = slot.course
              ? `<div class="course-tag" style="${style.text ? `color:${style.text}` : ''}"><span>${esc(slot.course.code)}</span><span>${unitTag ? `<span class="seq">${esc(unitTag)}</span> ` : ''}${plan?.seq ? `<span class="seq">${esc(plan.seq)}</span>` : ''}${plan?.pinNote ? ' →' : ''}</span></div>`
              : slot.notices.length > 0
                ? `<div style="font-size:8pt;font-weight:800;margin-bottom:2px">${esc(slot.notices.join(' · '))}</div>`
                : '';

            inner = `<div class="slot-inner">${chips}${headerHtml}<div>${notesHtml}</div></div>`;
          }

          if (style.cls && theme) return `<td class="slot-td"${clsAttrs(style.cls, theme)}>${inner}</td>`;
          // Holiday yellow and the cancelled-lesson stripes stay pale on dark pages too
          const pale = style.striped || style.bg === '#f6df00' ? ' pt-pale' : '';
          return `<td class="slot-td${pale}" style="${bgStyle}">${inner}</td>`;
        })
        .join('');

      return `<tr style="height:${h}mm">${labelTds}${cells}</tr>`;
    })
    .join('');

  const attrs = Object.entries(tableAttrs(look))
    .map(([k, v]) => ` ${k}="${esc(v)}"`)
    .join('');
  return `<table class="tt-table"${attrs}>${cols}<tbody>${hdrOne}${bodyRows}</tbody></table>`;
}

export function buildPrintSpreadHTML(
  binder: AcademicYearBinder,
  fromWeekIdx: number,
  toWeekIdx: number,
  options: {
    paperSize: PaperSize;
    noteFont: NoteFontMode;
    blankMode: boolean;
    /** The timetable's theme and how to print it (none = the original look). */
    theme?: ThemeDef | null;
    look?: PrintLook;
    /** The cover colour chosen in ☰ → Look (themes that follow the cover). */
    coverHex?: string;
    /** @font-face rules with the theme's fonts built in. */
    fontCss?: string;
  },
): string {
  const schedule = resolveSchedule(binder);
  const slice = schedule.weeks.slice(
    Math.max(0, fromWeekIdx),
    Math.min(schedule.weeks.length, toWeekIdx + 1),
  );
  const pageSizeCss = options.paperSize === 'LETTER' ? 'letter portrait' : 'A4 portrait';
  const pageWidth = options.paperSize === 'LETTER' ? '8.5in' : '210mm';
  const pageHeight = options.paperSize === 'LETTER' ? '11in' : '297mm';
  // What's left for the rows: page, minus 10 mm top and bottom, the 9 mm bar and the 12 mm header
  // row, with 3 mm to spare (so 5 or 6 periods never run off the bottom of A4 or Letter).
  const maxBodyMm = (options.paperSize === 'LETTER' ? 279.4 : 297) - 20 - 9 - 12 - 3;
  // Periods and times: the theme's look (Default look prints Quiet classic). Dark clock screens
  // print light unless the page prints "As on screen".
  let pLook = options.theme && options.look && options.look.look !== 'default' ? periodLookOf(options.theme) : DEFAULT_PERIOD_LOOK;
  if (pLook.screen === 'dark' && options.look?.look !== 'screen') pLook = { ...pLook, screen: 'paper' };
  // Page 2 has no period column: Thu and Fri keep page 1's day width, Notes get the rest
  const rightShare = (2 * (100 - labelColPct(pLook))) / 3;
  const clock: ClockFormat = isClockFormat(binder.clockFormat) ? binder.clockFormat : '24';

  // Double-sided binder printing: sheet 1's front is blank, so its back is the first week's Mon–Wed
  // (left page) and the next sheet's front is Thu–Fri (right page). Every spread then pairs correctly.
  const blankFront = '<section class="print-page blank"></section>';
  const pagesHtml = blankFront + slice
    .map((week) => {
      const heading = formatWeekHeading(week);
      const total = schedule.summary.totalTeachingWeeks;
      const weekCorner = (w: typeof week) =>
        w.isTeachingWeek && w.teachingWeekNumber
          ? `<span class="wk-k">WEEK</span><span class="wk-n">${w.teachingWeekNumber}</span>${total ? `<span class="wk-of">of ${total}</span>` : ''}`
          : `<span class="wk-k">${esc(w.nonTeachingLabel ?? '')}</span>`;
      const wt = weekTheme(options.theme, options.look, week.mondayIso);
      const themeAttr = wt ? pageAttrs(wt, options.coverHex ?? '#1d3f7a') : '';
      const notes = options.blankMode ? [] : notesInWeek(binder, week.mondayIso).map((n) => ({ text: n.text, ink: n.ink ?? 'pencil' }));
      const notesHtml = notes
        .map((n) => {
          const ink = n.ink === 'red' ? 'ink-red' : n.ink === 'blue' ? 'ink-blue' : 'ink-pencil';
          return `<div class="callout ${ink}">${n.text.split("\n").map(richLineHtml).join("<br/>")}</div>`;
        })
        .join('');

      return `
        <section class="print-page verso"${themeAttr}>
          <div class="meta-bar">
            <span class="meta-week">${esc(heading)}</span>
            <span class="meta-sub">${esc(binder.title)} · Mon–Wed</span>
          </div>
          ${renderPrintTable(binder, week, [0, 1, 2], options.blankMode, wt, pLook, clock, true, weekCorner(week), maxBodyMm)}
        </section>
        <section class="print-page recto"${themeAttr}>
          <div class="meta-bar">
            <span class="meta-sub">${esc(week.dateRange)}</span>
            <span class="meta-sub">${schedule.summary.totalTeachingWeeks} Teaching Weeks Total</span>
          </div>
          <div class="right-grid" style="grid-template-columns:${rightShare.toFixed(2)}% ${(100 - rightShare).toFixed(2)}%">
            <div>${renderPrintTable(binder, week, [3, 4], options.blankMode, wt, pLook, clock, false, '', maxBodyMm)}</div>
            <div class="notes-panel">
              <div class="notes-hdr">NOTES</div>
              <div class="notes-body">${notesHtml}</div>
            </div>
          </div>
        </section>
      `;
    })
    .join('') + (options.blankMode ? [] : extraNoteSections(binder, schedule.weeks, fromWeekIdx, toWeekIdx))
    // After the last spread, so the double-sided pages still pair up. These may run over several pages.
    .map((extra) => `
        <section class="print-page extra-notes">
          <div class="meta-bar">
            <span class="meta-week">${esc(extra.title)}</span>
            <span class="meta-sub">${esc(binder.title)}</span>
          </div>
          ${extra.notes.map((n) => `<div class="callout ${n.ink === 'red' ? 'ink-red' : n.ink === 'blue' ? 'ink-blue' : 'ink-pencil'}"><strong>${esc(longDate(localDayOf(n.createdAt)))}</strong><br/>${n.text.split('\n').map(richLineHtml).join('<br/>')}</div>`).join('')}
        </section>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>${esc(binder.title)} — ${options.blankMode ? 'Blank Binder Sheets' : 'Binder Print'}</title>
<style>
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  @page { size: ${pageSizeCss}; margin: 0; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif; color: #181a1f; background: #e2e8f0; }
  .print-page {
    width: ${pageWidth};
    height: ${pageHeight};
    background: #fff;
    margin: 12px auto;
    page-break-after: always;
    break-after: page;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .extra-notes { display: block; height: auto; min-height: ${pageHeight}; overflow: visible; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  .extra-notes .callout { break-inside: avoid; }
  /* Mirrored 18mm 2-ring punch margins for duplex long-edge printing */
  .verso { padding: 10mm 18mm 10mm 10mm; }
  .recto { padding: 10mm 10mm 10mm 18mm; }
  /* Notes pages can start on either side of a sheet and run on, so both sides leave room for the holes */
  .extra-notes { padding: 10mm 18mm; }
  .meta-bar { height: 7mm; margin-bottom: 2mm; display: flex; align-items: center; justify-content: space-between; font-size: 9pt; color: #334155; flex-shrink: 0; }
  .meta-week { font-weight: 800; color: #0f172a; font-size: 10pt; }
  .right-grid { display: grid; grid-template-columns: 73% 27%; align-items: stretch; }
  .tt-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8.5pt; border: 1.5px solid #2b2f36; }
  .tt-table th, .tt-table td { border: 0.8px solid #484e57; padding: 0; vertical-align: top; overflow: hidden; }
  .hdr-one { line-height: 1.15; }
  .hdr-dd { font-size: 10.5pt; font-weight: 800; white-space: nowrap; }
  .hdr-corner { background: transparent !important; text-align: center; vertical-align: middle !important; line-height: 1; padding: 0 !important; }
  .hdr-corner .wk-k { display: block; font-size: 6pt; font-weight: 700; letter-spacing: 0.1em; color: #64748b; white-space: normal; }
  .hdr-corner .wk-n { display: block; font-size: 14pt; font-weight: 800; color: #1d3f7a; }
  .hdr-corner .wk-of { display: block; font-size: 6pt; color: #64748b; }
  .hdr-top { background: #e8eaed; font-weight: 700; text-align: center; vertical-align: middle !important; white-space: nowrap; }
  .hdr-date { background: #c9d5c5; font-weight: 600; text-align: center; vertical-align: middle !important; white-space: nowrap; }
  .hdr-day { background: #e6d8b9; font-weight: 700; text-align: center; vertical-align: middle !important; white-space: nowrap; }
  .time-col { background: #eceef0; font-weight: 700; text-align: center; vertical-align: middle !important; font-size: 8.5pt; }
  .time-sub { background: #f4f5f6; font-size: 7pt; text-align: right; padding: 2px 3px; display: flex; flex-direction: column; justify-content: space-between; height: 100%; color: #334155; }
  .div-cell { background: #c8ccd1; font-size: 7.5pt; font-weight: 700; text-align: center; vertical-align: middle !important; white-space: nowrap; }
  .slot-inner { padding: 3px 4px; height: 100%; display: flex; flex-direction: column; }
  .pt-evchip { font-size: 7pt; font-weight: 700; border-radius: 2pt; padding: 0.5pt 3pt 0.5pt 4pt; margin-bottom: 1.5pt; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .div-cell .pt-bnote { font-weight: 600; color: #1d4ed8; }
  .div-cell { overflow: hidden; text-overflow: ellipsis; }
  .slot-center { height: 100%; display: flex; align-items: center; justify-content: center; text-align: center; font-weight: 800; font-size: 8pt; padding: 2px; }
  .pt-evcell { vertical-align: middle !important; }
  .pt-evrep { flex-direction: column; height: auto; }
  .course-tag { font-weight: 800; font-size: 8.5pt; display: flex; justify-content: space-between; margin-bottom: 2px; }
  .seq { font-family: monospace; font-size: 7pt; padding: 0 3px; border-radius: 3px; background: rgba(255,255,255,0.75); border: 1px solid rgba(0,0,0,0.2); }
  .note-line { font-size: 8pt; line-height: 1.25; overflow-wrap: anywhere; ${options.noteFont === 'handwritten' ? 'font-family: "Comic Sans MS", "Bradley Hand", cursive, sans-serif;' : ''} }
  .ink-pencil { color: #3a3f47; }
  .ink-blue { color: #1648a8; }
  .ink-red { color: #c02323; font-weight: 600; }
  .circled { border: 1.2px solid currentColor; border-radius: 50%; padding: 0 4px; display: inline-block; }
  .strike { text-decoration: line-through; opacity: 0.68; }
  .note-mark { background: #fde047; color: inherit; padding: 0 1px; border-radius: 2px; }
  .note-link { color: inherit; text-decoration: underline; }
  s { opacity: 0.7; }
  .notes-panel { display: flex; flex-direction: column; border-top: 1.5px solid #2b2f36; border-right: 1.5px solid #2b2f36; border-bottom: 1.5px solid #2b2f36; background: #f8f8f6; }
  .notes-hdr { height: 8.5mm; background: #e8eaed; border-bottom: 0.8px solid #484e57; font-size: 8.5pt; font-weight: 700; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .notes-body { flex: 1; padding: 5px; }
  .callout { font-size: 8pt; border-left: 2px solid #c02323; background: rgba(192,35,35,0.05); padding: 3px 5px; margin-bottom: 5px; ${options.noteFont === 'handwritten' ? 'font-family: "Comic Sans MS", "Bradley Hand", cursive, sans-serif;' : ''} }
  ${options.theme ? `${options.fontCss ?? ''}
${PRINT_THEME_CSS}` : ''}
  ${PERIODS_CSS}
  .time-col.pt-cell { font-size: 8.5pt; }
  @media print {
    body { background: #fff; }
    .print-page { margin: 0; box-shadow: none; }
  }
</style>
</head>
<body>
${pagesHtml}
<script>window.onload = () => setTimeout(() => window.print(), 250);</script>
</body>
</html>`;
}

export function openPrintSpread(
  binder: AcademicYearBinder,
  fromWeekIdx: number,
  toWeekIdx: number,
  options: Parameters<typeof buildPrintSpreadHTML>[3],
): Promise<PrintOutcome> {
  return printHtmlDocument(buildPrintSpreadHTML(binder, fromWeekIdx, toWeekIdx, options));
}
