// v1.35.2: the fixes from playtest report 33.
import { describe, expect, it } from 'vitest';
import { createDemoBinder } from '../../presets/demoBinder';
import { buildPreview, readCalendarFile, readIcs } from '../../services/calendarImport';
import { generateMarkdownArchive } from '../../services/exporters/archiveExporter';
import { generateIcsContent } from '../../services/exporters/icsExporter';
import { buildPrintSpreadHTML } from '../../services/exporters/printSpread';
import { buildFinalSheetRows } from '../../services/exporters/xlsxExporter';
import { usePlannerStore } from '../../store/usePlannerStore';
import type { AcademicYearBinder, PlannerEvent } from '../../types/planner';
import { cloneForNewYear, nextYearOf, yearDatesProblem } from '../cloneBinder';
import { noSchoolRows, resolveSchedule, resolveSlot } from '../cycleEngine';
import { weekdayOf } from '../dateUtils';
import { planScheduleChange } from '../scheduleChanges';

const event = (p: Partial<PlannerEvent>): PlannerEvent => ({
  id: 'e1', title: 'Whole day trip', color: '#7c3aed', repeat: 'once', start: '2027-02-10', end: '2027-02-10', rows: [], mode: 'keep', createdAt: '', ...p,
});

/** The demo with no events, and one holiday on 11 February 2027 (a Thursday). */
function base(): AcademicYearBinder {
  const b = createDemoBinder('2026-12-02');
  b.events = [];
  b.recurringRules = [];
  b.cellPlans = {};
  b.exceptions = [{ id: 'h', title: 'Founders Day', start: '2027-02-11', end: '2027-02-11', behavior: 'pause_cycle' }];
  return b;
}
const weekOf = (b: AcademicYearBinder, iso: string) => resolveSchedule(b).weeks.findIndex((w) => w.days.some((d) => d.iso === iso));
const dayOf = (b: AcademicYearBinder, iso: string) => resolveSchedule(b).weeks.flatMap((w) => w.days).find((d) => d.iso === iso)!;
const lessonOn = (b: AcademicYearBinder, iso: string) => b.periods.find((p) => p.kind === 'period' && resolveSlot(b, dayOf(b, iso), p).course)!;

describe('cloning', () => {
  it('keeps the weekdays and leaves planned units behind', () => {
    const src = base();
    src.units = { PHY10: [] } as unknown as AcademicYearBinder['units'];
    const year = nextYearOf(src);
    for (const f of ['startDate', 'endDate', 'firstCycleDate'] as const) expect(weekdayOf(year[f])).toBe(weekdayOf(src[f]));
    expect(cloneForNewYear(src, year).units).toEqual({});
    expect(yearDatesProblem(year)).toBeNull();
    expect(yearDatesProblem({ ...year, endDate: year.startDate })).toMatch(/last day/);
    expect(yearDatesProblem({ ...year, firstCycleDate: '2020-01-01' })).toMatch(/inside the year/);
  });
});

describe('exports', () => {
  it('Markdown lists the events on top of a lesson, and says a replaced lesson once', () => {
    const b = base();
    const p = lessonOn(b, '2027-02-10');
    const w = weekOf(b, '2027-02-10');
    const code = resolveSlot(b, dayOf(b, '2027-02-10'), p).course!.code;
    b.events = [event({ title: 'Visitor', rows: [p.id] })];
    expect(generateMarkdownArchive(b, w, w)).toContain(`(${code} · Visitor)`);
    b.events = [event({ mode: 'replace', rows: [p.id] })];
    expect(generateMarkdownArchive(b, w, w)).toContain(`(${code}) *(Override: Whole day trip)*`);
  });

  it('the calendar file gives every row of a Replace event its place', () => {
    const b = base();
    const w = weekOf(b, '2027-02-10');
    b.events = [event({ mode: 'replace', wholeDay: true, place: 'Zoo' })];
    const ics = generateIcsContent(b, w, w);
    expect(ics.match(/LOCATION:Zoo/g)).toHaveLength(ics.match(/SUMMARY:Whole day trip/g)!.length);
  });

  it('the spreadsheet keeps the plan of a replaced lesson, and drops the ** marks in notes', () => {
    const b = base();
    const p = lessonOn(b, '2027-02-10');
    const w = weekOf(b, '2027-02-10');
    b.events = [event({ mode: 'replace', rows: [p.id] })];
    b.cellPlans = { [`2027-02-10__${p.id}`]: { text: 'Waves lab', ink: 'pencil' } };
    b.tasks = [{ id: 'n', text: '**Order** magnets', note: true, createdAt: '2027-02-10T03:00:00.000Z' } as (typeof b.tasks & object)[number]];
    const cells = buildFinalSheetRows(b, w, w).flat();
    expect(cells).toContain('[Whole day trip]\nWaves lab');
    expect(cells).toContain('• Order magnets');
  });
});

describe('no-school days', () => {
  const b = base();
  b.events = [event({ title: 'Staff meeting', start: '2027-02-11', end: '2027-02-11', wholeDay: true, mode: 'replace', place: 'Hall' })];
  const p = b.periods.find((x) => x.kind === 'period')!;
  b.cellPlans = { [`2027-02-11__${p.id}`]: { text: 'Mark mocks', ink: 'pencil' } };
  const w = weekOf(b, '2027-02-11');

  it('show their events once, and what is written on them', () => {
    const rows = noSchoolRows(b, dayOf(b, '2027-02-11'));
    expect(rows.flatMap((r) => r.events)).toHaveLength(1);
    expect(rows.find((r) => r.plan)!.period.id).toBe(p.id);
  });

  it('are in print, the calendar, Markdown and the spreadsheet', () => {
    const print = buildPrintSpreadHTML(b, w, w, { paperSize: 'A4', noteFont: 'sans', blankMode: false });
    const ics = generateIcsContent(b, w, w);
    const md = generateMarkdownArchive(b, w, w);
    const csv = buildFinalSheetRows(b, w, w).flat().join('|');
    for (const out of [print, ics, md, csv]) {
      expect(out).toContain('Founders Day');
      expect(out).toContain('Staff meeting');
      expect(out).toContain('Mark mocks');
    }
    expect(ics).toMatch(/DTSTART;VALUE=DATE:20270211\r\nSUMMARY:Staff meeting\r\nLOCATION:Hall/);
    expect(ics.match(/SUMMARY:Staff meeting/g)).toHaveLength(1);
  });

  it('stay empty for an event that skips them', () => {
    const skip = { ...b, cellPlans: {}, events: [{ ...b.events![0], skipHolidays: true }] };
    expect(noSchoolRows(skip, dayOf(skip, '2027-02-11'))).toEqual([]);
  });
});

describe('calendar import', () => {
  const csv = (b: AcademicYearBinder, rows: string) =>
    buildPreview(b, readCalendarFile('c.csv', `date,end_date,type,label\n${rows}`).dates).map((r) => r.status);

  it('only the same title, or the same no-school days, counts as already in', () => {
    const b = base();
    b.exceptions.push({ id: 's', title: 'Sports Day', start: '2027-02-17', end: '2027-02-17', behavior: 'event', periodIds: ['AM'] });
    expect(csv(b, '2027-02-11,,event,Teacher training')).toEqual(['new']);
    expect(csv(b, '2027-02-11,,no-school,Holiday')).toEqual(['duplicate']);
    expect(csv(b, '2027-02-17,,no-school,National Holiday')).toEqual(['new']);
    expect(csv(b, '2027-02-17,,event,sports day')).toEqual(['duplicate']);
  });

  it('looks in your own events, in any alphabet', () => {
    const b = base();
    b.events = [event({ title: 'วันครู' })];
    expect(csv(b, '2027-02-10,,event,วันครู\n2027-02-10,,event,วันเด็ก')).toEqual(['duplicate', 'new']);
  });

  it('reads a length instead of an end date', () => {
    const ev = (lines: string) => readIcs(`BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:X\n${lines}\nEND:VEVENT\nEND:VCALENDAR`).dates[0];
    expect(ev('DTSTART;VALUE=DATE:20261012\nDURATION:P5D').end).toBe('2026-10-16');
    expect(ev('DTSTART;VALUE=DATE:20261012\nDURATION:P1W').end).toBe('2026-10-18');
    expect(ev('DTSTART:20261012T090000\nDURATION:PT1H30M').end).toBe('2026-10-12');
    expect(ev('DTSTART:20261012T220000\nDURATION:PT2H').end).toBe('2026-10-12');
    expect(ev('DTSTART:20261012T220000\nDURATION:PT3H').end).toBe('2026-10-13');
  });
});

describe('schedule changes', () => {
  it('name events whose cycle day goes with a later change', () => {
    const b = base();
    const letters = [...b.cycleLetters];
    b.scheduleChanges = [
      { id: 'c', from: '2027-03-01', cycleGrid: b.cycleGrid, cycleLetters: [...letters, 'Z'], startLetter: letters[0], createdAt: '' },
    ];
    b.events = [
      event({ id: 'z', title: 'Day Z club', repeat: 'cycle', cycleDays: ['Z'], start: b.startDate, end: b.endDate }),
      event({ id: 'a', title: 'Day A club', repeat: 'cycle', cycleDays: [letters[0]], start: b.startDate, end: b.endDate }),
    ];
    const plan = planScheduleChange(b, {
      from: '2027-01-11', cycleGrid: b.cycleGrid, cycleLetters: letters, startLetter: letters[0], courses: b.courses, endDate: b.endDate,
    });
    expect(plan.orphanedEvents).toEqual(['Day Z club']);
  });
});

describe('a message with Undo', () => {
  it('goes as soon as there is a newer change', () => {
    const st = usePlannerStore.getState();
    st.updateActiveBinder((b) => ({ ...b, title: 'One' }));
    st.showToast('“Mark tests” deleted. Ctrl+Z to undo.');
    st.updateActiveBinder((b) => ({ ...b, title: 'Two' }));
    expect(usePlannerStore.getState().toastMessage).toBeNull();
    st.showToast('Saved.');
    st.updateActiveBinder((b) => ({ ...b, title: 'Three' }));
    expect(usePlannerStore.getState().toastMessage).toBe('Saved.');
  });
});
