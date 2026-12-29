// Excel (.xlsx) & CSV exporter matching the NIST Grid + FINAL (with notes) workbook layout.

import { cellKey, type AcademicYearBinder } from '../../types/planner';
import { resolveSchedule, resolveSlot } from '../../engine/cycleEngine';
import { exportText } from '../../engine/richText';
import { CSV_BOM } from './pacingSheet';
import { extraNoteSections, notesInWeek } from '../../engine/tasks';
import { localDayOf, longDate } from '../../engine/dateUtils';
import { topRowId } from '../../engine/events';

export function buildGridSheetRows(binder: AcademicYearBinder): string[][] {
  const rows: string[][] = [[binder.schoolLabel, '', ...binder.cycleLetters]];
  for (const period of binder.periods) {
    if (period.kind === 'banner') continue;
    const timeStr = period.start ? `${period.start}-${period.endAlt ?? period.end ?? ''}` : '';
    const row = [
      period.label,
      timeStr,
      // Class codes (Y10 PHY), not the ids the app keeps them under
      ...binder.cycleLetters.map((l) => {
        const id = binder.cycleGrid[l]?.[period.id] ?? '';
        return id ? binder.courses[id]?.code ?? id : '';
      }),
    ];
    rows.push(row);
  }
  return rows;
}

export function buildFinalSheetRows(
  binder: AcademicYearBinder,
  fromWeekIdx: number,
  toWeekIdx: number,
): string[][] {
  const schedule = resolveSchedule(binder);
  const slice = schedule.weeks.slice(
    Math.max(0, fromWeekIdx),
    Math.min(schedule.weeks.length, toWeekIdx + 1),
  );

  const occRow: string[] = ['', ''];
  const dowRow: string[] = [binder.title, ''];
  const dateRow: string[] = ['DATE', ''];
  const dayRow: string[] = ['DAY', ''];

  const periodRows: string[][] = binder.periods.map((p) => [
    p.label,
    p.start ? `${p.start}–${p.end ?? ''}${p.endAlt ? ` (${p.endAlt})` : ''}` : '',
  ]);

  for (const week of slice) {
    for (const day of week.days) {
      occRow.push(day.occurrenceTag ?? (day.classification.pause ? day.classification.pause.title : ''));
      dowRow.push(day.dow);
      dateRow.push(day.shortDate.replace(' ', '-')); // '19-Aug', like the Google Sheet's DATE row (the importer reads it back)
      dayRow.push(day.cycleLetter ?? (day.classification.pause ? day.classification.pause.title : ''));

      binder.periods.forEach((period, pIdx) => {
        const slot = resolveSlot(binder, day, period);
        const plan = binder.cellPlans[cellKey(day.iso, period.id)];
        const parts: string[] = [];
        if (slot.exceptionKind === 'full') {
          if (period.id === topRowId(binder.periods) && slot.exceptionLabel) parts.push(slot.exceptionLabel);
        } else if (slot.exceptionKind) parts.push(`[${slot.exceptionLabel}]`);
        else if (slot.course) parts.push(slot.course.code);
        const others = slot.banners.filter((b) => b !== slot.exceptionLabel);
        if (others.length > 0) parts.push(others.join(' · '));
        if (plan?.text.trim()) parts.push(exportText(plan.text.trim()));
        periodRows[pIdx].push(parts.join('\n'));
      });
    }

    // 6th column per week block = NOTES
    occRow.push('');
    dowRow.push('NOTES');
    dateRow.push(week.teachingWeekNumber ? `Wk ${week.teachingWeekNumber}` : 'Break');
    dayRow.push('');
    const weekNotes = notesInWeek(binder, week.mondayIso).map((n) => `• ${exportText(n.text)}`).join('\n');
    binder.periods.forEach((_, pIdx) => {
      periodRows[pIdx].push(pIdx === 0 ? weekNotes : '');
    });
  }

  const extraRows = extraNoteSections(binder, schedule.weeks, fromWeekIdx, toWeekIdx).flatMap((extra) => [
    [],
    [extra.title.toUpperCase()],
    ...extra.notes.map((n) => [longDate(localDayOf(n.createdAt)), exportText(n.text)]),
  ]);
  return [occRow, dowRow, dateRow, dayRow, ...periodRows, ...extraRows];
}

/** Loads the Excel library only when it is needed (it is large). */
export async function downloadXlsxWorkbook(
  binder: AcademicYearBinder,
  fromWeekIdx: number,
  toWeekIdx: number,
): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const gridWs = XLSX.utils.aoa_to_sheet(buildGridSheetRows(binder));
  const finalWs = XLSX.utils.aoa_to_sheet(buildFinalSheetRows(binder, fromWeekIdx, toWeekIdx));

  XLSX.utils.book_append_sheet(wb, gridWs, 'Grid');
  XLSX.utils.book_append_sheet(wb, finalWs, 'FINAL (with notes)');

  const safeName = binder.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
  XLSX.writeFile(wb, `${safeName}.xlsx`);
}

export function generateFinalCsv(
  binder: AcademicYearBinder,
  fromWeekIdx: number,
  toWeekIdx: number,
): string {
  const rows = buildFinalSheetRows(binder, fromWeekIdx, toWeekIdx);
  return CSV_BOM + rows
    .map((r) => r.map((c) => `"${(c ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
}
