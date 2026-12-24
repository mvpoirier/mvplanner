// v1.34.4: nothing planned is missing or wrong in an export, and repeating calendar events come in whole.
import { describe, expect, it } from 'vitest';
import { createDemoBinder } from '../../presets/demoBinder';
import { createInitialWorkspace } from '../../presets/demoBinder';
import { type AcademicYearBinder, type PlannerEvent } from '../../types/planner';
import { CalendarFileError, readCalendarFile, readIcs } from '../../services/calendarImport';
import { repeatDays } from '../../services/icsRepeat';
import { generateIcsContent } from '../../services/exporters/icsExporter';
import { generateMarkdownArchive, generateOfflineHtmlArchive } from '../../services/exporters/archiveExporter';
import { buildPrintSpreadHTML } from '../../services/exporters/printSpread';
import { generateFinalCsv } from '../../services/exporters/xlsxExporter';
import { summarise } from '../../services/savedVersions';
import { resolveSchedule, resolveSlot } from '../cycleEngine';
import { localDayOf, rangeLabel } from '../dateUtils';
import { mergeOldNotes } from '../tasks';
import { planScheduleChange, scheduleOn } from '../scheduleChanges';

const event = (patch: Partial<PlannerEvent>): PlannerEvent => ({
  id: 'e1', title: 'Field Trip', color: '#f59e0b', repeat: 'once', start: '', end: '', rows: [], mode: 'keep', createdAt: '2026-08-01T00:00:00.000Z', ...patch,
});

/** A lesson of the demo week, and the week it is in. */
function demoLesson(b: AcademicYearBinder) {
  const sched = resolveSchedule(b);
  const w = sched.weeks.findIndex((x) => x.mondayIso === b.demoWeek);
  for (const day of sched.weeks[w].days)
    for (const p of b.periods) {
      const s = resolveSlot(b, day, p);
      if (p.kind !== 'divider' && s.course && !s.exceptionLabel) return { w, day, p, course: s.course };
    }
  throw new Error('no lesson');
}

const icsBlock = (ics: string, uid: string) => ics.split('BEGIN:VEVENT').find((x) => x.includes(`UID:${uid}@`)) ?? '';

describe('calendar export (.ics)', () => {
  it('shows what replaces a lesson, not the class', () => {
    const b = createDemoBinder('2026-12-02');
    const { w, day, p, course } = demoLesson(b);
    b.events = [event({ start: day.iso, end: day.iso, rows: [p.id], mode: 'replace', place: 'Museum' })];
    const block = icsBlock(generateIcsContent(b, w, w), `${day.iso}-${p.id}`);
    expect(block).toMatch(/SUMMARY:Field Trip/);
    expect(block).toContain(`DESCRIPTION:No ${course.code} lesson`);
    expect(block).toContain('LOCATION:Museum');
  });

  it('includes events and notes on breaks, at the time of the break', () => {
    const b = createDemoBinder('2026-12-02');
    const { w, day } = demoLesson(b);
    const brk = b.periods.find((p) => p.kind === 'divider')!;
    b.events = [event({ title: 'Tea', start: day.iso, end: day.iso, rows: [brk.id] })];
    b.cellPlans[`${day.iso}__${brk.id}`] = { text: 'Bring the register', ink: 'pencil' };
    const block = icsBlock(generateIcsContent(b, w, w), `${day.iso}-${brk.id}`);
    expect(block).toMatch(/SUMMARY:Tea/);
    expect(block).toContain('Bring the register');
    expect(generateMarkdownArchive(b, w, w)).toContain('Bring the register');
  });
});

describe('notes from outside the school year', () => {
  const b = createDemoBinder('2026-12-02');
  const last = resolveSchedule(b).weeks.length - 1;
  b.tasks = [
    { id: 'n1', text: 'Order <lab> coats', note: true, ink: 'pencil', cat: 'other', order: 0, createdAt: '2026-07-01T05:00:00.000Z' },
    { id: 'n2', text: 'Return the keys', note: true, ink: 'red', cat: 'other', order: 0, createdAt: '2027-07-20T05:00:00.000Z' },
  ];
  const print = (from: number, to: number, blankMode = false) => buildPrintSpreadHTML(b, from, to, { paperSize: 'A4', noteFont: 'sans', blankMode });

  it('are in every whole-year export', () => {
    for (const out of [generateMarkdownArchive(b, 0, last), generateOfflineHtmlArchive(b, 0, last), generateFinalCsv(b, 0, last), print(0, last)]) {
      expect(out).toMatch(/Notes Before the Year/i);
      expect(out).toMatch(/Order .*lab.* coats/);
      expect(out).toMatch(/Notes After the Year/i);
      expect(out).toContain('Return the keys');
    }
    expect(print(0, last)).toContain('Order &lt;lab&gt; coats');
  });

  it('stay out of a few weeks in the middle, and off blank sheets', () => {
    for (const out of [generateMarkdownArchive(b, 5, 6), generateFinalCsv(b, 5, 6), print(5, 6), print(0, last, true)]) {
      expect(out).not.toContain('Return the keys');
      expect(out).not.toMatch(/Notes Before the Year/i);
    }
  });
});

describe('repeating events in a calendar file', () => {
  const until = (v: string) => (/^\d{8}/.test(v) ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}` : null);
  const days = (rule: string, start: string, last = '2027-06-30') => repeatDays(rule, start, last, until);

  it('follows the usual patterns', () => {
    expect(days('FREQ=WEEKLY;COUNT=3', '2027-01-06')).toEqual(['2027-01-06', '2027-01-13', '2027-01-20']);
    expect(days('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;UNTIL=20270122', '2027-01-05')).toEqual(['2027-01-05', '2027-01-07', '2027-01-19', '2027-01-21']);
    expect(days('FREQ=DAILY;INTERVAL=2;COUNT=3', '2027-01-30')).toEqual(['2027-01-30', '2027-02-01', '2027-02-03']);
    expect(days('FREQ=MONTHLY;COUNT=3', '2027-01-31')).toEqual(['2027-01-31', '2027-03-31', '2027-05-31']);
    expect(days('FREQ=MONTHLY;BYDAY=2MO;COUNT=3', '2027-01-11')).toEqual(['2027-01-11', '2027-02-08', '2027-03-08']);
    expect(days('FREQ=MONTHLY;BYDAY=-1FR;COUNT=2', '2027-01-29')).toEqual(['2027-01-29', '2027-02-26']);
    expect(days('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=2', '2027-01-29')).toEqual(['2027-01-29', '2027-02-26']);
    expect(days('FREQ=MONTHLY;BYMONTHDAY=-1;COUNT=2', '2027-01-31')).toEqual(['2027-01-31', '2027-02-28']);
    expect(days('FREQ=YEARLY', '2020-04-06', '2022-12-31')).toEqual(['2020-04-06', '2021-04-06', '2022-04-06']);
    expect(days('FREQ=YEARLY;BYMONTH=1;BYDAY=2SA', '2026-01-10')).toEqual(['2026-01-10', '2027-01-09']);
  });

  it('says so when it cannot follow a pattern', () => {
    expect(days('FREQ=YEARLY;BYWEEKNO=20', '2027-01-04')).toBeNull();
    expect(days('FREQ=HOURLY', '2027-01-04')).toBeNull();
    expect(days('FREQ=WEEKLY;INTERVAL=0', '2027-01-04')).toBeNull();
  });

  const cal = (...events: string[][]) => ['BEGIN:VCALENDAR', ...events.flatMap((e) => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
  const year = { start: '2026-08-01', end: '2027-06-30' };

  it('adds each date in the school year, without days taken out or moved', () => {
    const { dates, unreadRepeats } = readIcs(
      cal(
        ['UID:a', 'SUMMARY:Assembly', 'DTSTART;TZID=Asia/Bangkok:20260107T080000', 'DTEND;TZID=Asia/Bangkok:20260107T090000', 'RRULE:FREQ=WEEKLY;UNTIL=20260902T165959Z', 'EXDATE;TZID=Asia/Bangkok:20260812T080000'],
        ['UID:a', 'RECURRENCE-ID;TZID=Asia/Bangkok:20260819T080000', 'SUMMARY:Assembly (moved)', 'DTSTART;TZID=Asia/Bangkok:20260820T080000'],
      ),
      year,
    );
    expect(unreadRepeats).toEqual([]);
    expect(dates.map((d) => `${d.start} ${d.label}`)).toEqual(['2026-08-05 Assembly', '2026-08-26 Assembly', '2026-09-02 Assembly', '2026-08-20 Assembly (moved)']);
  });

  it('joins days in a row, and names a repeat it could only read once', () => {
    const { dates, unreadRepeats } = readCalendarFile(
      'x.ics',
      cal(
        ['SUMMARY:Exam week', 'DTSTART;VALUE=DATE:20270510', 'DTEND;VALUE=DATE:20270511', 'RRULE:FREQ=DAILY;COUNT=5'],
        ['SUMMARY:Odd one', 'DTSTART;VALUE=DATE:20270601', 'RRULE:FREQ=YEARLY;BYYEARDAY=152'],
      ),
      year,
    );
    expect(dates.map((d) => [d.label, d.start, d.end])).toEqual([['Exam week', '2027-05-10', '2027-05-14'], ['Odd one', '2027-06-01', '2027-06-01']]);
    expect(unreadRepeats).toEqual(['Odd one']);
    expect(() => readCalendarFile('x.ics', cal(['SUMMARY:Old', 'DTSTART;VALUE=DATE:20200101', 'RRULE:FREQ=DAILY;COUNT=2']), year)).toThrow(CalendarFileError);
  });

  it('ends an event that finishes at midnight on the day before', () => {
    const { dates } = readIcs(cal(['SUMMARY:Gala', 'DTSTART:20270305T180000', 'DTEND:20270306T000000'], ['SUMMARY:Late', 'DTSTART:20270305T180000', 'DTEND:20270306T010000']));
    expect(dates.map((d) => d.end)).toEqual(['2027-03-05', '2027-03-06']);
  });
});

describe('schedule changes that are already there', () => {
  const at = (b: AcademicYearBinder, from: string) => {
    const s = scheduleOn(b, from);
    return { from, cycleGrid: structuredClone(s.cycleGrid), cycleLetters: [...s.cycleLetters], startLetter: s.cycleLetters[0], endDate: b.endDate, courses: b.courses };
  };

  it('names the later changes a new schedule replaces, but not the one being edited', () => {
    let b = createDemoBinder('2026-12-02');
    b = planScheduleChange(b, at(b, '2027-01-18')).next;
    b = planScheduleChange(b, at(b, '2027-03-01')).next;
    expect(planScheduleChange(b, at(b, '2027-02-01')).replacedChanges.map((c) => c.from)).toEqual(['2027-03-01']);
    expect(planScheduleChange(b, at(b, '2027-03-01')).replacedChanges).toEqual([]);
  });

  it('keeps a new cycle when its own date is edited again', () => {
    for (const from of ['2027-01-18', createDemoBinder('2026-12-02').firstCycleDate]) {
      const b = createDemoBinder('2026-12-02');
      const changed = planScheduleChange(b, { ...at(b, from), cycleLetters: ['X', 'Y', 'Z'], startLetter: 'Y', cycleGrid: { X: {}, Y: {}, Z: {} } }).next;
      const again = planScheduleChange(changed, at(changed, from)).next;
      const letters = (x: AcademicYearBinder) => Object.values(resolveSchedule(x).daysByIso).map((d) => d.cycleLetter);
      expect(letters(changed)).toContain('Y');
      expect(letters(again)).toEqual(letters(changed));
    }
  });
});

describe('small fixes from review 31', () => {
  it('old weekly notes stay on their own Monday, also in copies moved before', () => {
    const b = createDemoBinder('2026-12-02');
    b.tasks = [];
    b.notesMerged = false;
    b.weeklyNotes = { '2026-09-07': [{ id: 'w', text: 'Hi', ink: 'pencil' }] } as AcademicYearBinder['weeklyNotes'];
    const moved = mergeOldNotes(b, '2026-12-02');
    expect(localDayOf(moved.tasks![0].createdAt)).toBe('2026-09-07');
    const older = { ...moved, tasks: moved.tasks!.map((t) => ({ ...t, createdAt: '2026-09-07T00:00:00.000Z' })) };
    expect(mergeOldNotes(older, '2026-12-02').tasks).toEqual(moved.tasks);
    expect(mergeOldNotes(moved, '2026-12-02')).toBe(moved);
    expect(localDayOf(moved.tasks![0].doneAt!)).toBe('2026-11-30'); // archived on this week's Monday
    const olderArchive = { ...moved, tasks: moved.tasks!.map((t) => ({ ...t, doneAt: '2026-11-30T00:00:00.000Z' })) };
    expect(mergeOldNotes(olderArchive, '2026-12-02').tasks).toEqual(moved.tasks);
  });

  it('counts every note in a saved version, and writes one day as one day', () => {
    const ws = createInitialWorkspace();
    const b = Object.values(ws.binders)[0];
    const n = summarise(ws).notes;
    b.notesMerged = false;
    b.weeklyNotes = {};
    b.pinnedNotes = [];
    expect(summarise(ws).notes).toBe(n);
    expect(rangeLabel('2026-07-01', '2026-07-01')).toBe('Jul 1, 2026');
  });
});
