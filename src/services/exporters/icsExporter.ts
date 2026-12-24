// RFC 5545 .ics calendar feed exporter for a selected week range.

import { rowTimes } from '../../periods/format';
import { cellKey, type AcademicYearBinder } from '../../types/planner';
import { resolveSchedule, resolveSlot } from '../../engine/cycleEngine';
import { eventLabel } from '../../engine/events';
import { exportText } from '../../engine/richText';

function icsEscape(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsDateTime(iso: string, hhmm: string): string {
  const d = iso.replace(/-/g, '');
  const [h, m] = hhmm.split(':').map((n) => n.padStart(2, '0'));
  return `${d}T${h}${m}00`;
}

export function generateIcsContent(
  binder: AcademicYearBinder,
  fromWeekIdx: number,
  toWeekIdx: number,
): string {
  const schedule = resolveSchedule(binder);
  const slice = schedule.weeks.slice(
    Math.max(0, fromWeekIdx),
    Math.min(schedule.weeks.length, toWeekIdx + 1),
  );
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MVPlanner//Teacher Timetable//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${icsEscape(binder.title)}`,
  ];

  for (const week of slice) {
    for (const day of week.days) {
      if (!day.inBinderRange) continue;

      if (day.classification.pause) {
        const dStart = day.iso.replace(/-/g, '');
        lines.push(
          'BEGIN:VEVENT',
          `UID:pause-${day.iso}@mvplanner`,
          `DTSTAMP:${stamp}`,
          `DTSTART;VALUE=DATE:${dStart}`,
          `SUMMARY:${icsEscape(day.classification.pause.title)}`,
          'END:VEVENT',
        );
      }

      for (const [pi, period] of binder.periods.entries()) {
        const slot = resolveSlot(binder, day, period);
        // A whole-day event on a day without lessons is one all-day entry
        const allDay = day.isInstructional ? [] : slot.events.filter((e) => e.wholeDay);
        for (const ev of allDay) {
          lines.push(
            'BEGIN:VEVENT',
            `UID:${day.iso}-${ev.id}@mvplanner`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${day.iso.replace(/-/g, '')}`,
            `SUMMARY:${icsEscape(eventLabel(ev))}`,
            ...(ev.place ? [`LOCATION:${icsEscape(ev.place)}`] : []),
            'END:VEVENT',
          );
        }
        const banners = slot.banners.filter((b) => !allDay.some((e) => eventLabel(e) === b));
        const plan = binder.cellPlans[cellKey(day.iso, period.id)];
        const text = plan?.text.trim() ? exportText(plan.text.trim()) : '';
        // A lesson that doesn't happen shows what replaces it, not the class
        const cancelled = slot.course && slot.exceptionLabel ? slot.course : null;
        const titleParts: string[] = [];
        if (cancelled) titleParts.push(slot.exceptionLabel!);
        else if (slot.course) titleParts.push(slot.course.code);
        else if (banners.length > 0) titleParts.push(banners[0]);
        else if (text) titleParts.push(period.label);
        else continue;

        const tag = day.occurrenceTag ?? day.cycleLetter;
        if (tag) titleParts.push(`(${tag})`);

        // Breaks run for their own times, or between the rows around them
        const t = period.kind === 'divider' ? rowTimes(binder.periods, pi) : period;
        const startT = t.start ?? (period.kind === 'divider' ? '11:45' : '08:00');
        const endT = t.end ?? (period.kind === 'divider' ? t.start ?? '12:30' : '09:00');
        const descParts: string[] = [];
        const others = banners.filter((b) => b !== titleParts[0]);
        if (cancelled) descParts.push(`No ${cancelled.code} lesson`);
        if (others.length > 0) descParts.push(others.join(' · '));
        if (text) descParts.push(text);
        const place = cancelled ? slot.replacedBy?.place : slot.replacedBy?.place || slot.course?.room || slot.events.find((e) => e.place && !allDay.includes(e))?.place;

        lines.push(
          'BEGIN:VEVENT',
          `UID:${day.iso}-${period.id}@mvplanner`,
          `DTSTAMP:${stamp}`,
          `DTSTART:${toIcsDateTime(day.iso, startT)}`,
          `DTEND:${toIcsDateTime(day.iso, endT)}`,
          `SUMMARY:${icsEscape(titleParts.join(' '))}`,
          ...(descParts.length > 0 ? [`DESCRIPTION:${icsEscape(descParts.join('\n'))}`] : []),
          ...(place ? [`LOCATION:${icsEscape(place)}`] : []),
          'END:VEVENT',
        );
      }
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
