// Today's lessons, duties and events with clock times: feeds reminders and the Mac menu bar.

import type { AcademicYearBinder, PeriodRow } from '../types/planner';
import { resolveSlot, type ResolvedSchedule } from './cycleEngine';
import type { ReminderKind } from '../store/reminderPrefs';
import { plainText } from './richText';
import { eventLabel } from './events';

export interface AgendaItem {
  periodId: string;
  periodLabel: string;
  cellKey: string; // "2026-11-26__P3"
  kind: ReminderKind;
  start: string; // '12:30'
  end: string | null;
  startMin: number; // minutes after midnight
  endMin: number | null;
  title: string; // course code, duty, event text or "Free"
  note: string | null; // first line of the lesson note
  /** Events on this row (titles), shown in the reminder text. */
  events?: string[];
  /** A break note or event with 🔔 on: always gets a reminder. */
  force?: boolean;
}

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** Breaks and lunch have no bell times of their own: borrow the neighbours' end and start. */
export function timesFor(periods: PeriodRow[], i: number): { start?: string; end?: string } {
  const p = periods[i];
  if (p.start) return { start: p.start, end: p.end };
  const prev = [...periods.slice(0, i)].reverse().find((x) => x.end);
  const next = periods.slice(i + 1).find((x) => x.start);
  return { start: prev?.end, end: next?.start };
}

export function agendaFor(binder: AcademicYearBinder, schedule: ResolvedSchedule, iso: string): AgendaItem[] {
  const day = schedule.weeks.flatMap((w) => w.days).find((d) => d.iso === iso);
  if (!day || !day.inBinderRange) return [];
  // No school: only events you asked to be reminded of
  const noSchool = !!day.classification.pause;
  const items: AgendaItem[] = [];
  /** The last row that something replaced: the same thing over several rows is one item, not one per row. */
  let run: { item: AgendaItem; cause: string } | null = null;
  binder.periods.forEach((period, i) => {
    const { start, end } = timesFor(binder.periods, i);
    if (!start) return;
    const slot = resolveSlot(binder, day, period);

    const cellKey = `${iso}__${period.id}`;
    const plan = binder.cellPlans[cellKey];
    const noteLine = plainText(plan?.text ?? '').trim().split('\n')[0] || null;
    // Events at a clock time get their own reminder at that time.
    // A timed Replace event is held in slot.replacedBy, so it counts here too (its reminder is at
    // its own time, not at the start of the row).
    const replacedTimed = slot.exceptionKind === 'blocked' && slot.replacedBy?.at ? slot.replacedBy : null;
    const timed = [...(replacedTimed ? [replacedTimed] : []), ...slot.events.filter((e) => e.at && (!noSchool || e.remind))];
    for (const ev of timed) {
      items.push({
        periodId: period.id,
        periodLabel: period.label,
        cellKey: `${cellKey}__${ev.id}`,
        kind: 'event',
        start: ev.at!,
        end: null,
        startMin: toMin(ev.at!),
        endMin: null,
        title: eventLabel(ev),
        note: ev.place ? `at ${ev.place}` : null,
        ...(ev.remind ? { force: true } : {}),
      });
    }
    const rowEvents = slot.events.filter((e) => !e.at && (!noSchool || e.remind));
    // The row itself is that event, already listed at its own time
    if (replacedTimed) return;

    let kind: ReminderKind;
    let title: string;
    if (noSchool) {
      if (!rowEvents.length) return;
      title = eventLabel(rowEvents[0]);
      kind = 'event';
    } else if (slot.exceptionKind && slot.exceptionLabel) {
      // The class doesn't happen (an event replaced it, a partial-day block, or its year group is out)
      title = slot.exceptionLabel;
      kind = 'event';
    } else if (slot.course) {
      title = slot.course.code;
      const cat = slot.course.category;
      kind =
        period.id === 'ECA'
          ? 'eca'
          : cat === 'duty' || /duty/i.test(slot.course.code)
            ? 'duty'
            : cat === 'meeting' || cat === 'advisory'
              ? 'event'
              : 'class';
    } else if (rowEvents.length > 0 || slot.notices.length > 0) {
      title = rowEvents.length ? eventLabel(rowEvents[0]) : slot.notices[0];
      kind = period.id === 'ECA' || /\beca\b/i.test(title) ? 'eca' : 'event';
    } else if (period.kind === 'divider' && noteLine) {
      // A note typed into a break ("Meet Sam re: coursework")
      title = noteLine;
      kind = 'event';
    } else if (period.kind === 'period' && !slot.exceptionKind) {
      title = 'Free';
      kind = 'free';
    } else {
      return;
    }

    const replaced = slot.replacedBy;
    const others = rowEvents.map(eventLabel).filter((t) => t !== title);
    const force = !!(plan?.remind || replaced?.remind || rowEvents.some((e) => e.remind));
    const cause = !noSchool && slot.exceptionKind ? replaced?.id ?? title : '';
    if (cause && run?.cause === cause && !others.length) {
      run.item.end = end ?? run.item.end;
      run.item.endMin = end ? toMin(end) : run.item.endMin;
      if (force) run.item.force = true;
      return;
    }
    const item: AgendaItem = {
      periodId: period.id,
      periodLabel: period.label,
      cellKey,
      kind,
      start,
      end: end ?? null,
      startMin: toMin(start),
      endMin: end ? toMin(end) : null,
      title,
      note: title === noteLine ? null : noteLine,
      ...(others.length ? { events: others } : {}),
      ...(force ? { force: true } : {}),
    };
    items.push(item);
    run = cause ? { item, cause } : null;
  });
  return items.sort((a, b) => a.startMin - b.startMin);
}

/** Short menu-bar text (≤ 30 characters) for this minute of the day. */
export function menuBarText(items: AgendaItem[], nowMin: number): string {
  if (items.length === 0) return 'No lessons today';
  const now = items.find((i) => i.endMin !== null && nowMin >= i.startMin && nowMin < i.endMin);
  const next = items.find((i) => i.startMin > nowMin);
  const fit = (s: string) => (s.length > 30 ? `${s.slice(0, 29)}…` : s);
  if (now && next && next.startMin - nowMin <= 10) return fit(`Next ${next.periodLabel} ${next.title} ${next.start}`);
  if (now) return fit(`Now ${now.periodLabel} ${now.title} → ${now.end}`);
  if (next) return fit(`${next.periodLabel} ${next.title} · ${next.start}`);
  return 'Done for today';
}

/** Reminders that are due at this minute (not yet sent), given the settings. */
export function dueReminders(
  items: AgendaItem[],
  nowMin: number,
  opts: { leadMin: number; kinds: Record<ReminderKind, boolean>; skips: string[] },
  alreadySent: Set<string>,
): AgendaItem[] {
  return items.filter((i) => {
    if (alreadySent.has(i.cellKey)) return false;
    // A lesson with a task due in it always gets its reminder.
    if (!i.force && (!opts.kinds[i.kind] || opts.skips.includes(i.cellKey))) return false;
    const due = i.startMin - opts.leadMin;
    // From the reminder time until the item starts ("at start": its first minute)
    return nowMin >= due && nowMin < Math.max(i.startMin, due + 1);
  });
}

export function reminderText(i: AgendaItem, nowMin: number, includeNote: boolean): string {
  const mins = i.startMin - nowMin;
  const when = mins <= 0 ? 'Now' : `In ${mins} min`;
  // An event title can already end with its own time ("Drill 10:40"): say the time once.
  const title = i.title.endsWith(` ${i.start}`) ? i.title.slice(0, -(i.start.length + 1)) : i.title;
  const what = i.kind === 'free' ? `${i.periodLabel} free period` : `${i.periodLabel} ${title}`;
  const note = includeNote && i.note ? ` — ${i.note}` : '';
  const events = i.events?.length ? ` · ${i.events.join('; ')}` : '';
  return `${when} · ${what} at ${i.start}${events}${note}`.slice(0, 300);
}
