// Clone a timetable into a new school year (Binder shelf → Clone, and the setup wizard).

import type { AcademicYearBinder } from '../types/planner';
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
 * lessons, notes, events, holidays and (unless asked for) student names stay in the old year.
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
    weeklyNotes: {},
    // Last year's notes and dated events don't carry over; your categories do.
    tasks: [],
    pinnedNotes: [],
    notesMerged: true,
    events: [],
    createdAt: now.toISOString(),
  };
}

/** The title and dates a year later: "NIST 2026–2027" → "NIST 2027–2028". */
export function nextYearOf(src: AcademicYearBinder): Omit<CloneYear, 'keepStudents'> {
  const later = (iso: string) => `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`;
  const title = src.title.replace(/(\d{4})/g, (y) => String(Number(y) + 1));
  return {
    title: title === src.title ? `${src.title} (Next Year)` : title,
    startDate: later(src.startDate),
    endDate: later(src.endDate),
    firstCycleDate: later(src.firstCycleDate),
  };
}

export const hasStudentNames = (b: AcademicYearBinder) =>
  Object.values(b.classLists ?? {}).some((names) => names.length > 0) || Object.values(b.savedPlans ?? {}).some((plans) => plans.length > 0);
