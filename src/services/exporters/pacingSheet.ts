// Single-Course Chronological Pacing Sheet exporter (A1..H18) in Markdown, CSV, or Printable HTML.

import { cellKey, type AcademicYearBinder } from '../../types/planner';
import { resolveSchedule, resolveSlot, type ResolvedDay } from '../../engine/cycleEngine';
import { exportText, richLineHtml } from '../../engine/richText';
import { printHtmlDocument, type PrintOutcome } from './printHtml';
import { escHtml, safeColor } from '../../engine/html';
import { unitTagText } from '../../engine/unitsAndSequences';
import { readableOn } from '../../themes/colour';

/** Excel reads a CSV as UTF-8 (dashes, bullets, emoji) only when it starts with this mark. */
export const CSV_BOM = '\uFEFF';

export interface PacingRow {
  lessonNumber: number;
  weekLabel: string;
  date: string;
  dow: string;
  occurrenceTag: string;
  periodLabel: string;
  /** holiday: a run of school days off (no school), shown as one row between lessons. */
  status: 'scheduled' | 'blocked' | 'cohort' | 'holiday';
  statusNote: string;
  planText: string;
  seq: string;
  /** "U2 L3" when the lesson is part of a planned unit. */
  unit: string;
}

export function buildCoursePacingRows(
  binder: AcademicYearBinder,
  courseId: string,
  fromWeekIdx: number,
  toWeekIdx: number,
): PacingRow[] {
  const schedule = resolveSchedule(binder);
  const slice = schedule.weeks.slice(
    Math.max(0, fromWeekIdx),
    Math.min(schedule.weeks.length, toWeekIdx + 1),
  );
  const rows: PacingRow[] = [];
  let lessonNum = 0;

  // Days off in a row become one "holiday" row (shown once the class has had a lesson).
  let off: { from: ResolvedDay; to: ResolvedDay; label: string } | null = null;
  const flushOff = () => {
    if (off && rows.length) {
      const same = off.from.iso === off.to.iso;
      rows.push({
        lessonNumber: 0,
        weekLabel: '',
        date: same ? off.from.iso : `${off.from.iso} – ${off.to.iso}`,
        dow: same ? off.from.dow : `${off.from.dow}–${off.to.dow}`,
        occurrenceTag: '',
        periodLabel: '',
        status: 'holiday',
        statusNote: off.label,
        planText: '',
        seq: '',
        unit: '',
      });
    }
    off = null;
  };

  for (const week of slice) {
    for (const day of week.days) {
      if (!day.inBinderRange) continue;
      if (!day.isInstructional || !day.cycleLetter) {
        const label = day.classification.pause?.title || 'No school';
        if (off && off.label === label) off.to = day;
        else {
          flushOff();
          off = { from: day, to: day, label };
        }
        continue;
      }
      if (off) flushOff();
      for (const period of binder.periods) {
        if (!period.acceptsCourses || period.kind === 'divider') continue;
        const slot = resolveSlot(binder, day, period);
        if (slot.courseId !== courseId) continue;

        const isActive = slot.exceptionKind === null;
        if (isActive) lessonNum += 1;
        const plan = binder.cellPlans[cellKey(day.iso, period.id)];

        rows.push({
          lessonNumber: isActive ? lessonNum : 0,
          weekLabel: week.teachingWeekNumber ? `Wk ${week.teachingWeekNumber}` : '—',
          date: day.iso,
          dow: day.dow,
          occurrenceTag: day.occurrenceTag ?? day.cycleLetter,
          periodLabel: period.label,
          status:
            slot.exceptionKind === 'blocked'
              ? 'blocked'
              : slot.exceptionKind === 'cohort'
                ? 'cohort'
                : 'scheduled',
          statusNote: slot.exceptionLabel ?? '',
          planText: plan?.text ?? '',
          seq: plan?.seq ?? '',
          unit: unitTagText(binder, plan),
        });
      }
    }
  }
  return rows;
}

export function pacingToMarkdown(binder: AcademicYearBinder, courseId: string, rows: PacingRow[]): string {
  const course = binder.courses[courseId];
  const header = `# ${course?.code ?? courseId} — Pacing sheet (${binder.title})\n\n| # | Week | Date | Day | Cycle | Period | Unit | Seq | Lesson Plan / Notes |\n|---:|:---|:---|:---|:---|:---|:---|:---|:---|\n`;
  const body = rows
    .map((r) => {
      if (r.status === 'holiday') return `| | | ${r.date} | ${r.dow} | | | | | *${r.statusNote.replace(/\|/g, '\\|')}* |`;
      const notes =
        r.status !== 'scheduled'
          ? `*[${r.statusNote}]*`
          : r.planText.replace(/\r?\n/g, ' · ').replace(/\|/g, '\\|');
      return `| ${r.lessonNumber || '—'} | ${r.weekLabel} | ${r.date} | ${r.dow} | ${r.occurrenceTag} | ${r.periodLabel} | ${r.unit} | ${r.seq} | ${notes} |`;
    })
    .join('\n');
  return header + body + '\n';
}

export function pacingToCsv(rows: PacingRow[]): string {
  const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const head = ['Lesson #', 'Week', 'Date', 'DOW', 'Cycle', 'Period', 'Status', 'Unit', 'Seq', 'Plan'].join(',');
  const lines = rows.map((r) =>
    [
      String(r.lessonNumber || ''),
      r.weekLabel,
      r.date,
      r.dow,
      r.occurrenceTag,
      r.periodLabel,
      r.status === 'scheduled' ? 'Active' : r.statusNote,
      r.unit,
      r.seq,
      exportText(r.planText).replace(/\r?\n/g, ' / '),
    ]
      .map(csvCell)
      .join(','),
  );
  return CSV_BOM + [head, ...lines].join('\n');
}

export function openPacingPrintView(
  binder: AcademicYearBinder,
  courseId: string,
  rows: PacingRow[],
  paperSize: 'A4' | 'LETTER' = 'A4',
): Promise<PrintOutcome> {
  const course = binder.courses[courseId];
  const esc = escHtml;
  const thBg = safeColor(course?.color, '#e2e8f0');
  const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${esc(course?.code ?? courseId)} pacing sheet</title>
<style>
  @page { size: ${paperSize === 'LETTER' ? 'letter' : 'A4'} portrait; margin: 14mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; font-size: 11px; }
  h1 { font-size: 16px; margin: 0 0 4px 0; }
  .meta { color: #475569; margin-bottom: 12px; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: top; }
  th { background: ${thBg}; color: ${readableOn(thBg)}; font-weight: 700; }
  td { overflow-wrap: anywhere; }
  tr.hol td { background: #f1f5f9; color: #475569; font-style: italic; }
  .note-mark { background: #fde047; color: inherit; padding: 0 1px; border-radius: 2px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .note-link { color: inherit; text-decoration: underline; }
  tr.exc td { background: #fef3c7; color: #78350f; font-style: italic; }
</style></head><body>
  <h1>${esc(course?.code ?? courseId)} ${course?.name ? `— ${esc(course.name)}` : ''}</h1>
  <div class="meta">${esc(binder.title)} · ${rows.filter((r) => r.status === 'scheduled').length} lessons</div>
  <table><thead><tr><th>#</th><th>Week</th><th>Date</th><th>Day</th><th>Cycle</th><th>Per</th><th>Unit</th><th>Seq</th><th>Lesson plan</th></tr></thead><tbody>
  ${rows
    .map(
      (r) =>
        r.status === 'holiday'
          ? `<tr class="hol"><td></td><td></td><td>${esc(r.date)}</td><td>${esc(r.dow)}</td><td colspan="5">${esc(r.statusNote)}</td></tr>`
          : `<tr class="${r.status !== 'scheduled' ? 'exc' : ''}">
        <td>${r.lessonNumber || '—'}</td><td>${esc(r.weekLabel)}</td><td>${esc(r.date)}</td><td>${esc(r.dow)}</td>
        <td><strong>${esc(r.occurrenceTag)}</strong></td><td>${esc(r.periodLabel)}</td><td>${esc(r.unit)}</td><td>${esc(r.seq)}</td>
        <td>${r.status !== 'scheduled' ? esc(r.statusNote) : r.planText.split('\n').map(richLineHtml).join('<br/>')}</td>
      </tr>`,
    )
    .join('')}
  </tbody></table>
  <script>window.onload = () => setTimeout(() => window.print(), 200);</script>
</body></html>`;
  return printHtmlDocument(html);
}
