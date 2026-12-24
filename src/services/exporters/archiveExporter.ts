// Standalone Offline HTML Archive, Markdown Archive, and Full Workspace JSON (plain or passphrase-locked).

import { cellKey, type AcademicYearBinder, type PlannerWorkspace } from '../../types/planner';
import { formatWeekHeading, resolveSchedule, resolveSlot } from '../../engine/cycleEngine';
import { encryptJSON } from '../../store/cryptoLock';
import { richLineHtml } from '../../engine/richText';
import { escHtml, safeColor } from '../../engine/html';
import { readableOn } from '../../themes/colour';
import { extraNoteSections, notesInWeek } from '../../engine/tasks';
import { localDayOf, longDate } from '../../engine/dateUtils';

export function triggerFileDownload(content: string, filename: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function generateMarkdownArchive(
  binder: AcademicYearBinder,
  fromWeekIdx: number,
  toWeekIdx: number,
): string {
  const schedule = resolveSchedule(binder);
  const slice = schedule.weeks.slice(
    Math.max(0, fromWeekIdx),
    Math.min(schedule.weeks.length, toWeekIdx + 1),
  );

  const lines: string[] = [
    `# ${binder.title}`,
    '',
    `> ${schedule.summary.totalTeachingWeeks} Teaching Weeks · ${schedule.summary.totalInstructionalDays} Instructional Days (${binder.startDate} → ${binder.endDate})`,
    '',
  ];

  for (const week of slice) {
    lines.push(`## ${formatWeekHeading(week)} (${week.dateRange})`, '');
    for (const day of week.days) {
      const tag = day.occurrenceTag ? `Day ${day.occurrenceTag}` : day.classification.pause?.title ?? 'Non-instructional';
      lines.push(`### ${day.dow} ${day.shortDate} — ${tag}`);
      if (day.classification.pause) {
        lines.push(`- *${day.classification.pause.title} (Cycle Paused)*`);
      }
      for (const period of binder.periods) {
        const slot = resolveSlot(binder, day, period);
        const plan = binder.cellPlans[cellKey(day.iso, period.id)];
        // The class, then its events; what replaces the lesson, or the holiday above, isn't said twice
        const override = slot.exceptionKind === 'full' ? null : slot.exceptionLabel;
        const label = [slot.course?.code, ...slot.banners.filter((b) => b !== override)].filter(Boolean).join(' · ');
        const note = plan?.text.trim() ? plan.text.trim().replace(/\n/g, ' / ') : '';
        if (label || note || override) {
          const seq = plan?.seq ? ` \`[${plan.seq}]\`` : '';
          const ex = override ? ` *(Override: ${override})*` : '';
          lines.push(`- **${period.label}**${label ? ` (${label})` : ''}${seq}${ex}${note ? `: ${note}` : ''}`);
        }
      }
      lines.push('');
    }
    const notes = notesInWeek(binder, week.mondayIso);
    if (notes.length > 0) {
      lines.push('**Notes:**');
      for (const n of notes) lines.push(`- ${n.text}`);
      lines.push('');
    }
  }
  for (const extra of extraNoteSections(binder, schedule.weeks, fromWeekIdx, toWeekIdx)) {
    lines.push(`## ${extra.title}`, '');
    for (const n of extra.notes) lines.push(`- ${longDate(localDayOf(n.createdAt))}: ${n.text}`);
    lines.push('');
  }

  return lines.join('\n');
}

export function generateOfflineHtmlArchive(
  binder: AcademicYearBinder,
  fromWeekIdx: number,
  toWeekIdx: number,
): string {
  const esc = escHtml;
  const schedule = resolveSchedule(binder);
  const slice = schedule.weeks.slice(
    Math.max(0, fromWeekIdx),
    Math.min(schedule.weeks.length, toWeekIdx + 1),
  );

  const sections = slice
    .map((week) => {
      const notes = notesInWeek(binder, week.mondayIso);
      const rows = week.days
        .map((day) => {
          const tag = day.occurrenceTag ?? day.classification.pause?.title ?? '—';
          const items = binder.periods
            .map((p) => {
              const slot = resolveSlot(binder, day, p);
              const plan = binder.cellPlans[cellKey(day.iso, p.id)];
              if (!slot.course && !plan?.text.trim() && slot.banners.length === 0 && !slot.exceptionLabel) {
                return '';
              }
              const bg = safeColor(slot.course?.color, '#f1f5f9');
              const fg = slot.course?.textColor ? safeColor(slot.course.textColor, readableOn(bg)) : readableOn(bg);
              return `<div style="margin:3px 0;padding:4px 6px;border-radius:4px;overflow-wrap:anywhere;background:${bg};color:${fg}">
                <strong>${esc(p.label)}</strong>${slot.course ? ` · ${esc(slot.course.code)}` : ''}${slot.banners.length ? ` · ${esc(slot.banners.join(' · '))}` : ''}${slot.exceptionLabel ? ` <em>(${esc(slot.exceptionLabel)})</em>` : ''}
                ${plan?.text.trim() ? `<div style="margin-top:2px">${plan.text.split('\n').map(richLineHtml).join('<br/>')}</div>` : ''}
              </div>`;
            })
            .filter(Boolean)
            .join('');
          return `<td style="vertical-align:top;border:1px solid #cbd5e1;padding:6px;width:20%">
            <div style="font-weight:700;margin-bottom:4px">${esc(day.dow)} ${esc(day.shortDate)} <span style="color:#475569;font-weight:500">(${esc(tag)})</span></div>
            ${items || '<div style="color:#94a3b8;font-size:11px">—</div>'}
          </td>`;
        })
        .join('');

      return `<section style="margin-bottom:24px;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden">
        <div style="background:#1b4487;color:#fff;padding:8px 12px;display:flex;justify-content:space-between;font-weight:700">
          <span>${esc(formatWeekHeading(week))}</span><span>${esc(week.dateRange)}</span>
        </div>
        <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px"><tr>${rows}</tr></table>
        ${notes.length > 0 ? `<div style="background:#f8fafc;padding:8px 12px;border-top:1px solid #cbd5e1;font-size:12px"><strong>NOTES:</strong> ${notes.map((n) => n.text.split('\n').map(richLineHtml).join(' ')).join(' · ')}</div>` : ''}
      </section>`;
    })
    .join('') + extraNoteSections(binder, schedule.weeks, fromWeekIdx, toWeekIdx)
    .map((extra) => `<section style="margin-bottom:24px;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden">
        <div style="background:#1b4487;color:#fff;padding:8px 12px;font-weight:700">${esc(extra.title)}</div>
        <div style="padding:8px 12px;font-size:12px">${extra.notes.map((n) => `<p style="margin:4px 0"><strong>${esc(longDate(localDayOf(n.createdAt)))}</strong> ${n.text.split('\n').map(richLineHtml).join('<br/>')}</p>`).join('')}</div>
      </section>`)
    .join('');

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${esc(binder.title)} — Offline Archive</title>
  <style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;max-width:1200px;margin:24px auto;padding:0 16px;color:#0f172a;}.note-mark{background:#fde047;color:inherit;padding:0 1px;border-radius:2px}</style>
  </head><body>
    <h1>${esc(binder.title)}</h1>
    <p style="color:#475569">${schedule.summary.totalTeachingWeeks} Teaching Weeks · ${schedule.summary.totalInstructionalDays} Instructional Days · Exported ${new Date().toLocaleDateString()}</p>
    ${sections}
  </body></html>`;
}

export async function downloadWorkspaceJson(
  workspace: PlannerWorkspace,
  passphrase?: string,
): Promise<void> {
  const payload = passphrase?.trim()
    ? await encryptJSON(workspace, passphrase.trim())
    : workspace;
  const suffix = passphrase?.trim() ? '.encrypted.json' : '.json';
  triggerFileDownload(
    JSON.stringify(payload, null, 2),
    `mvplanner-workspace-${new Date().toISOString().slice(0, 10)}${suffix}`,
    'application/json',
  );
}
