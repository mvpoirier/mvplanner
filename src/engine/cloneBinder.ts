// Clone a timetable into a new school year (Binder shelf → Clone, and the setup wizard).

import type { AcademicYearBinder } from '../types/planner';
import { addDays } from './dateUtils';
import { scheduleOn } from './scheduleChanges';

export interface CloneYear {
  title: string;
  startDate: string;
  endDate: string;
  firstCycleDate: string;
  /** Bring class lists, seating and saved groups too. Off by default: next year's students are different. */
  keepStudents?: boolean;
}

/**
 * The classes, colours, rows and cycle of `src` with new dates, and nothing dated or personal:
 * lessons, planned units, notes, events, holidays and (unless asked for) student names stay in the old year.
 */
export function cloneForNewYear(src: AcademicYearBinder, year: CloneYear, now = new Date()): AcademicYearBinder {
  // The new year starts from the timetable in force at the end of this one
  const latest = scheduleOn(src, src.endDate);
  const { classLists, seating, savedPlans, ...rest } = structuredClone(src);
  return {
    ...rest,
    ...(year.keepStudents ? { classLists, seating, savedPlans } : {}),
    cycleGrid: structuredClone(latest.cycleGrid),
    cycleLetters: [...latest.cycleLetters],
    scheduleChanges: [],
    unplaced: [],
    demoWeek: undefined,
    id: `binder-${now.getTime()}`,
    title: year.title,
    schoolLabel: year.title.slice(0, 14),
    archived: false,
    startDate: year.startDate,
    endDate: year.endDate,
    firstCycleDate: year.firstCycleDate,
    exceptions: [],
    recurringRules: [],
    cellPlans: {},
    units: {},
    weeklyNotes: {},
    // Last year's notes and dated events don't carry over; your categories do.
    tasks: [],
    pinnedNotes: [],
    notesMerged: true,
    events: [],
    createdAt: now.toISOString(),
  };
}

/** Whole weeks, so a year that starts on a Monday still does, and a five-day cycle keeps its weekdays. */
const YEAR_IN_WEEKS = 52 * 7;

/** The title and dates a year later: "NIST 2026–2027" → "NIST 2027–2028". */
export function nextYearOf(src: AcademicYearBinder): Omit<CloneYear, 'keepStudents'> {
  const later = (iso: string) => addDays(iso, YEAR_IN_WEEKS);
  const title = src.title.replace(/(\d{4})/g, (y) => String(Number(y) + 1));
  return {
    title: title === src.title ? `${src.title} (Next Year)` : title,
    startDate: later(src.startDate),
    endDate: later(src.endDate),
    firstCycleDate: later(src.firstCycleDate),
  };
}

/** What is wrong with a new year's dates, in words, or null when they work. */
export function yearDatesProblem(y: Pick<CloneYear, 'startDate' | 'endDate' | 'firstCycleDate'>): string | null {
  if (!y.startDate || !y.endDate || !y.firstCycleDate) return 'Fill in all three dates.';
  if (y.endDate <= y.startDate) return 'The last day needs to be after the first day.';
  if (y.firstCycleDate < y.startDate || y.firstCycleDate > y.endDate) return 'The first cycle day needs to be inside the year.';
  return null;
}

export const hasStudentNames = (b: AcademicYearBinder) =>
  Object.values(b.classLists ?? {}).some((names) => names.length > 0) || Object.values(b.savedPlans ?? {}).some((plans) => plans.length > 0);
