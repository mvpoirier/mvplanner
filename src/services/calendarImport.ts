// Import holidays, no-school days and events from a school calendar file.
//  • .ics (iCalendar) from Google / Apple / Outlook Calendar or a school website
//  • .csv with a header row: date, end_date, type, label  (end_date and type optional)

import type { AcademicYearBinder, CalendarException } from '../types/planner';
import { addDays, diffDays } from '../engine/dateUtils';
import { allEvents, occursOn } from '../engine/events';
import { repeatDays } from './icsRepeat';

export type ImportedKind = 'no-school' | 'event';

export interface ImportedDate {
  start: string; // ISO, inclusive
  end: string; // ISO, inclusive
  label: string;
  kind: ImportedKind;
}

export type PreviewStatus = 'new' | 'duplicate' | 'outside';

export interface PreviewRow extends ImportedDate {
  status: PreviewStatus;
}

const NO_SCHOOL_WORDS =
  /\b(holiday|holidays|break|vacation|no school|no students|closed|closure|day off|songkran|half[- ]term|pl day|pd day|professional (learning|development)|inset|staff day|teacher work ?day)\b/i;

/** Guess whether a calendar entry means "no lessons" or just an event on a school day. */
export function guessKind(label: string, typeHint?: string): ImportedKind {
  const hint = (typeHint ?? '').trim().toLowerCase();
  if (/^(no[- ]?school|holiday|closed|break|pause|off)$/.test(hint)) return 'no-school';
  if (/^(event|banner|special|half[- ]?day|early[- ]?dismissal)$/.test(hint)) return 'event';
  return NO_SCHOOL_WORDS.test(label) ? 'no-school' : 'event';
}

// ---------- iCalendar ----------

function unfoldIcs(text: string): string[] {
  // Lines starting with a space or tab continue the previous line (RFC 5545 §3.1)
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}

function unescapeIcs(v: string): string {
  return v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
}

interface IcsDate {
  /** The date on this computer's clock. */
  iso: string;
  /** The date as written in the file (differs from `iso` only for times given in UTC). */
  written: string;
  allDay: boolean;
  utc: boolean;
  /** Minutes after midnight on this computer's clock (0 for a whole day). */
  minutes: number;
}

/** DTSTART/DTEND value → its date (timed UTC values are converted to local dates). */
function icsDate(prop: string, value: string): IcsDate | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, hh, mi, ss, z] = m;
  const allDay = /VALUE=DATE(?!-)/i.test(prop) || hh === undefined;
  const written = `${y}-${mo}-${d}`;
  if (!allDay && z) {
    const dt = new Date(Date.UTC(+y, +mo - 1, +d, +hh, +mi, +ss));
    const pad = (n: number) => String(n).padStart(2, '0');
    const iso = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    return { iso, written, allDay, utc: true, minutes: dt.getHours() * 60 + dt.getMinutes() };
  }
  return { iso: written, written, allDay, utc: false, minutes: allDay ? 0 : +hh * 60 + +mi };
}

/** DURATION value ("P5D", "P1W", "PT1H30M") → minutes. */
function icsMinutes(value: string): number {
  const m = value.match(/^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/i);
  if (!m) return 0;
  const [w, d, h, min] = m.slice(1).map((n) => Number(n ?? 0));
  return (w * 7 + d) * 1440 + h * 60 + min;
}

type IcsProps = Record<string, { prop: string; value: string }[]>;

function icsEvents(text: string): IcsProps[] {
  const out: IcsProps[] = [];
  let ev: IcsProps | null = null;
  for (const line of unfoldIcs(text)) {
    if (/^BEGIN:VEVENT/i.test(line)) ev = {};
    else if (/^END:VEVENT/i.test(line)) {
      if (ev) out.push(ev);
      ev = null;
    } else if (ev) {
      const idx = line.indexOf(':');
      if (idx > 0) {
        const prop = line.slice(0, idx);
        const name = prop.split(';')[0].toUpperCase();
        (ev[name] ??= []).push({ prop, value: line.slice(idx + 1).trim() });
      }
    }
  }
  return out;
}

export interface CalendarFile {
  dates: ImportedDate[];
  /** Repeating events whose pattern couldn't be followed: only their first date is in `dates`. */
  unreadRepeats: string[];
}

/** Reads an .ics file. Repeating events are worked out within `range` (the school year). */
export function readIcs(text: string, range?: { start: string; end: string }): CalendarFile {
  const dates: ImportedDate[] = [];
  const unreadRepeats: string[] = [];
  const events = icsEvents(text);

  // One day of a repeating event that was moved or cancelled is its own entry: leave it out of the repeat
  const changedDays: Record<string, { prop: string; value: string }[]> = {};
  for (const ev of events) {
    const uid = ev.UID?.[0].value;
    if (uid && ev['RECURRENCE-ID']) (changedDays[uid] ??= []).push(ev['RECURRENCE-ID'][0]);
  }

  for (const ev of events) {
    const start = ev.DTSTART && icsDate(ev.DTSTART[0].prop, ev.DTSTART[0].value);
    if (!start || /^cancelled$/i.test(ev.STATUS?.[0].value ?? '')) continue;
    let end = start.iso;
    if (ev.DTEND) {
      const e = icsDate(ev.DTEND[0].prop, ev.DTEND[0].value);
      // All-day DTEND is exclusive, and an event that ends at 00:00 ends the day before
      if (e) end = e.allDay || e.minutes === 0 ? addDays(e.iso, -1) : e.iso;
    } else if (ev.DURATION) {
      // A length instead of an end ("P5D"), up to but not including its last moment
      const last = start.minutes + icsMinutes(ev.DURATION[0].value) - 1;
      end = addDays(start.iso, Math.floor(last / 1440));
    }
    if (end < start.iso) end = start.iso;
    const label = unescapeIcs(ev.SUMMARY?.[0].value ?? 'Untitled');
    const kind = guessKind(label, ev.CATEGORIES ? unescapeIcs(ev.CATEGORIES[0].value) : undefined);
    const single = { start: start.iso, end, label, kind };

    if ((!ev.RRULE && !ev.RDATE) || ev['RECURRENCE-ID']) {
      dates.push(single);
      continue;
    }

    // Repeats are worked out on the dates as the file writes them, then moved to this computer's clock
    const written = (prop: string, value: string) => {
      const d = icsDate(prop, value);
      return d && (start.utc ? d.written : d.iso);
    };
    const listed = (items: { prop: string; value: string }[] = []) =>
      items.flatMap(({ prop, value }) => value.split(',').map((v) => written(prop, v.trim()))).filter((d): d is string => !!d);
    const shift = diffDays(start.written, start.iso);
    const span = diffDays(start.iso, end);
    const from = range?.start ?? start.iso;
    const to = range?.end ?? addDays(start.iso, 366);

    const repeats = ev.RRULE ? repeatDays(ev.RRULE[0].value, start.written, addDays(to, 1), (v) => written('', v)) : [start.written];
    if (!repeats) {
      unreadRepeats.push(label);
      dates.push(single);
      continue;
    }
    const left = new Set([...listed(ev.EXDATE), ...listed(changedDays[ev.UID?.[0].value ?? ''])]);
    const days = [...new Set([...repeats, ...listed(ev.RDATE)])]
      .filter((d) => !left.has(d))
      .map((d) => addDays(d, shift))
      .filter((d) => d <= to && addDays(d, span) >= from)
      .sort();
    // Days in a row become one entry ("Mon–Fri"), so a daily event isn't a long list
    let run: ImportedDate | null = null;
    for (const day of days) {
      if (run && day <= addDays(run.end, 1)) run.end = addDays(day, span);
      else dates.push((run = { start: day, end: addDays(day, span), label, kind }));
    }
  }
  return { dates, unreadRepeats };
}

export function parseIcs(text: string): ImportedDate[] {
  return readIcs(text).dates;
}

// ---------- CSV ----------

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',' || ch === ';' || ch === '\t') {
      cells.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

/** Accepts 2026-12-21, 21/12/2026, 21-12-2026 or 21.12.2026 (day first, as in Thailand and the UK). */
export function parseCsvDate(v: string): string | null {
  const s = v.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

export class CalendarFileError extends Error {}

export function parseCalendarCsv(text: string): ImportedDate[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) throw new CalendarFileError('That file is empty.');
  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z]/g, ''));
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iDate = col('date', 'start', 'startdate', 'from');
  const iEnd = col('enddate', 'end', 'to', 'until');
  const iType = col('type', 'kind', 'category');
  const iLabel = col('label', 'title', 'name', 'event', 'description', 'summary');
  if (iDate === -1 || iLabel === -1) {
    throw new CalendarFileError(
      'The first row of the CSV needs column names, including "date" and "label" (also optional "end_date" and "type").',
    );
  }
  const out: ImportedDate[] = [];
  lines.slice(1).forEach((line, n) => {
    const cells = splitCsvLine(line);
    const start = parseCsvDate(cells[iDate] ?? '');
    if (!start) {
      if ((cells[iDate] ?? '').trim()) {
        throw new CalendarFileError(`Row ${n + 2}: "${cells[iDate]}" isn't a date. Use 2026-12-21 or 21/12/2026.`);
      }
      return;
    }
    const endRaw = iEnd >= 0 ? (cells[iEnd] ?? '') : '';
    const end = (endRaw && parseCsvDate(endRaw)) || start;
    const label = (cells[iLabel] ?? '').trim() || 'Untitled';
    out.push({ start, end: end < start ? start : end, label, kind: guessKind(label, iType >= 0 ? cells[iType] : '') });
  });
  return out;
}

export function readCalendarFile(fileName: string, text: string, range?: { start: string; end: string }): CalendarFile {
  const looksIcs = /\.ics$/i.test(fileName) || /BEGIN:VCALENDAR/i.test(text.slice(0, 500));
  const file = looksIcs ? readIcs(text, range) : { dates: parseCalendarCsv(text), unreadRepeats: [] };
  if (file.dates.length === 0) throw new CalendarFileError('No dates were found in that file.');
  file.dates.sort((a, b) => a.start.localeCompare(b.start) || a.label.localeCompare(b.label));
  return file;
}

export function parseCalendarFile(fileName: string, text: string): ImportedDate[] {
  return readCalendarFile(fileName, text).dates;
}

// ---------- Preview & apply ----------

const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
/** A title without its case, spaces and anything in brackets, in any alphabet. */
const normTitle = (s: string) => letters(s.replace(/\(.*?\)/g, '')) || letters(s) || s.trim();

/** Whether the timetable already has this date: the same title on the same day, or the same no-school days. */
function alreadyIn(binder: AcademicYearBinder, d: ImportedDate): boolean {
  const title = normTitle(d.label);
  const day = { iso: d.start, isInstructional: true, cycleLetter: null };
  return (
    binder.exceptions.some(
      (e) =>
        e.start === d.start &&
        (normTitle(e.title) === title || (e.end === d.end && e.behavior === 'pause_cycle' && d.kind === 'no-school')),
    ) ||
    allEvents(binder).some(
      (ev) => normTitle(ev.title) === title && (ev.repeat === 'once' ? ev.start === d.start : d.start === d.end && occursOn(ev, day)),
    )
  );
}

/** Mark each entry as new, already in the binder, or outside the binder's school year. */
export function buildPreview(binder: AcademicYearBinder, dates: ImportedDate[]): PreviewRow[] {
  const seen = new Set<string>();
  return dates
    .filter((d) => {
      const k = `${d.start}|${d.end}|${normTitle(d.label)}`;
      if (seen.has(k)) return false; // repeated inside the file itself
      seen.add(k);
      return true;
    })
    .map((d) => {
      if (d.end < binder.startDate || d.start > binder.endDate) return { ...d, status: 'outside' as const };
      return { ...d, status: alreadyIn(binder, d) ? ('duplicate' as const) : ('new' as const) };
    });
}

export function toException(d: ImportedDate, idSeed: number): CalendarException {
  const base = { id: `ex-import-${Date.now().toString(36)}-${idSeed}`, title: d.label, start: d.start, end: d.end };
  return d.kind === 'no-school'
    ? { ...base, behavior: 'pause_cycle' }
    : { ...base, behavior: 'event', periodIds: ['AM'] };
}

export const CSV_TEMPLATE = `date,end_date,type,label
2026-12-21,2027-01-08,no-school,Winter break
2027-03-19,,no-school,PL DAY
2027-03-30,,event,SPT Conference
`;
