// MVPlanner — core domain & workspace schemas (see mvplanner_design_plan.md §5)

import type { PrintLook, ThemeDef } from '../themes/types';
import type { TimerConfig } from '../engine/testTimer';

export type InkTone = 'pencil' | 'blue' | 'red';
export type NoteFontMode = 'handwritten' | 'sans';
export type BinderCoverTheme = 'nist-blue' | 'charcoal' | 'forest' | 'burgundy' | 'linen';
export type PaperSize = 'A4' | 'LETTER';
/** How the on-screen spread is bound: a stitched notebook, or a 2- or 3-ring binder. */
export type BindingStyle = 'notebook' | 'ring2' | 'ring3';
export type ViewMode = 'binder' | 'flat' | 'phone';

export type ExceptionBehavior =
  | 'pause_cycle' // non-instructional day: cycle letter does not advance
  | 'skip_letter' // instructional day, but one letter is skipped before assigning this date
  | 'partial_block' // instructional day with specific periods blocked (assembly, exams…)
  | 'custom_bell' // instructional day on an alternate bell (e.g. Early Dismissal 11:30)
  | 'cohort_override' // instructional day where specific year groups are away (exams, trips)
  | 'event'; // informational banner only (e.g. "1st Day of School", "SPTC")

export type PeriodKind = 'period' | 'divider' | 'banner';

export interface PeriodRow {
  id: string; // 'P1', 'LUNCH', 'AM' …
  label: string; // printed row label
  kind: PeriodKind; // period = timetable slot, divider = thin band (BREAK/LUNCH), banner = AM/ECA strip
  start?: string; // '8:50'
  end?: string; // '10:05'
  endAlt?: string; // '10:10' (staggered/dual dismissal time shown in brackets)
  acceptsCourses: boolean; // whether cycle grid courses/duties can be painted onto this row
  height?: number; // optional screen row height override in px
}

export type CourseCategory = 'class' | 'advisory' | 'meeting' | 'duty' | 'other';

export interface CourseDefinition {
  id: string; // stable key, usually equal to code
  code: string; // '13 PHY'
  name?: string; // 'IB Physics HL Y13'
  room?: string;
  yearGroup?: string; // 'Y13' (used by cohort_override)
  category: CourseCategory;
  color: string; // hex fill
  textColor?: string; // optional hex text override
}

export interface CalendarException {
  id: string;
  title: string;
  start: string; // ISO date (inclusive)
  end: string; // ISO date (inclusive)
  behavior: ExceptionBehavior;
  periodIds?: string[]; // partial_block / custom_bell: periods cancelled; event: rows to show banner in (default AM)
  yearGroups?: string[]; // cohort_override
  bellLabel?: string; // custom_bell label e.g. 'Early Dismissal 11:30'
}

export interface RecurringWeekdayRule {
  id: string;
  weekday: 1 | 2 | 3 | 4 | 5; // 1 = Monday
  periodId: string;
  text: string;
  start: string;
  end: string;
  skipHolidays: boolean;
}

/** How an event repeats (Events, v1.23.0). */
export type EventRepeat = 'once' | 'dates' | 'weekly' | 'cycle';

/**
 * A one-off or repeating event placed on rows of the day (periods, breaks, the whole day or a
 * clock time). Not tied to a class: it lands on whatever is in that slot that day.
 */
export interface PlannerEvent {
  id: string;
  title: string;
  /** One emoji, optional. */
  icon?: string;
  /** Hex colour of the chip. */
  color: string;
  /** Where it happens (optional), e.g. "Hall". */
  place?: string;
  repeat: EventRepeat;
  /** once: the first day; weekly / cycle: the first day it can happen. */
  start: string;
  /** once: the last day (same as start for one day); weekly / cycle: the last day it can happen. */
  end: string;
  /** repeat 'dates': the chosen days. */
  dates?: string[];
  /** repeat 'weekly': 1 = Monday … 5 = Friday. */
  weekdays?: number[];
  /** repeat 'weekly': every N weeks (1 = every week), counted from the week of `start`. */
  everyWeeks?: number;
  /** repeat 'cycle': the cycle days (letters) it happens on. */
  cycleDays?: string[];
  /** Only on school days (weekly and cycle always skip holidays; once / dates show on any day). */
  skipHolidays?: boolean;
  /** The rows it sits on (period ids). Empty with `wholeDay` or `at`. */
  rows: string[];
  /** The whole day: a chip on the first row (Keep), or every row (Replace). */
  wholeDay?: boolean;
  /** A clock time ('10:40'): it lands on the row that covers that time. */
  at?: string;
  /** Keep the lesson underneath (chip on top) or replace it (the class doesn't happen). */
  mode: 'keep' | 'replace';
  /** Always remind me (10 min before, or your reminder lead time), even if that kind is off. */
  remind?: boolean;
  /** Days taken out of a repeating event ("Delete just this day"). */
  skip?: string[];
  createdAt: string;
}

export interface CellPlan {
  text: string;
  ink: InkTone;
  circled?: boolean;
  star?: boolean;
  strike?: boolean;
  /** @deprecated no longer shown */
  pinNote?: boolean;
  /** @deprecated no longer shown */
  seq?: string;
  /** Part of a planned unit: shows "U2 L3" in the corner. Moves with the text when bumped. */
  unit?: { id: string; lesson: number };
  /** Line added automatically by a 1/3-style sequence started in this cell (cell key). */
  seqFrom?: string;
  updatedAt?: string;
  /** Brought across from last year and not checked yet: a short code of the words it came with (engine/lastYear.ts). */
  lastYear?: string;
  /** Copied between two classes of one course: the copies share this link (engine/twoClasses.ts). */
  twin?: string;
  /** Break notes: remind me when the break starts. */
  remind?: boolean;
}

export interface UnitPlan {
  id: string;
  courseId: string;
  number: string; // '2'
  name: string; // 'Chemical reactions'
  total: number; // lessons in the unit
  createdAt: string;
}

/**
 * A change to the timetable from a date onward (☰/toolbar → Edit schedule). Days before `from`
 * use the binder's own cycleGrid (or an earlier change); days from `from` use this one.
 * The bell schedule (periods) never changes mid-year.
 */
export interface ScheduleChange {
  id: string;
  from: string; // ISO date, inclusive
  cycleGrid: Record<string, Record<string, string>>;
  /** Set when the cycle itself changes: the letters restart on the first school day from `from`. */
  cycleLetters?: string[];
  startLetter?: string;
  createdAt: string;
}

/** A lesson that no longer had a slot after a schedule change. Shown in Class View. */
export interface UnplacedLesson {
  id: string;
  courseId: string;
  plan: CellPlan;
  /** Where it used to be (cell key). */
  wasKey: string;
}

/** modern = flat cards like the to-dos (default); single/palette = sticky notes; list = bullets. */
export type NotesDisplayMode = 'modern' | 'single' | 'palette' | 'list';
export interface NotesDisplay {
  mode: NotesDisplayMode;
  color: string; // single colour
  palette: string[]; // up to 4, cycled
  /** Sticky notes sit at a slight angle (default) or square to the page. */
  tilt?: 'tilted' | 'straight';
}
export const DEFAULT_NOTES_DISPLAY: NotesDisplay = {
  mode: 'modern',
  tilt: 'straight',
  color: '#fff59d',
  palette: ['#fff59d', '#f8c9dc', '#cdeccd', '#d3e5fb'],
};

/** How the timetable's name looks at the top of the left page. */
export type TitleLookStyle = 'tape' | 'banner' | 'plain' | 'emboss';
export type TitleFont = 'sans' | 'rounded' | 'serif' | 'hand' | 'type';
export interface TitleLook {
  style: TitleLookStyle;
  /** 'cover' follows the cover colour; otherwise a hex colour. */
  color: string;
  font: TitleFont;
  size: 'S' | 'M' | 'L' | 'fit';
  bold: boolean;
  caps: boolean;
  align: 'left' | 'center';
  /** Title switched off: the band shows only the week. */
  hidden?: boolean;
}
export const DEFAULT_TITLE_LOOK: TitleLook = {
  style: 'banner',
  color: 'cover',
  font: 'sans',
  size: 'fit',
  bold: true,
  caps: true,
  align: 'center',
};

export interface WeeklyNoteItem {
  id: string;
  text: string;
  ink: InkTone;
  sourceCellKey?: string; // when pinned from a cell
}

/** A note pinned to every week from `since` (a Monday) until it is unpinned. */
export interface PinnedNote extends WeeklyNoteItem {
  since: string;
}

/**
 * One note in the Notes panel. Not tied to a week: it shows every week until it is archived
 * (`doneAt`) or deleted. Items made before v1.31.0 could be to-dos; they are turned into notes
 * on load (see todosToNotes), so `due`, `dueKey` and `order` are only read for that.
 */
export interface TaskItem {
  id: string;
  text: string;
  /** Always true once loaded (older files may lack it: those were to-dos). */
  note?: boolean;
  /** Ink colour of a note. */
  ink?: InkTone;
  /** A note made from a lesson's callout (see CellPlan.pinNote). */
  sourceCellKey?: string;
  /** A class (course id), one of your own categories (taskCategories id), or 'other'. */
  cat: string;
  /** @deprecated Only old to-dos used it. */
  order: number;
  /** @deprecated Old to-do fields, moved into the text by todosToNotes. */
  due?: string;
  /** @deprecated */
  dueKey?: string;
  /** Set when archived: the note is then in the Archive. */
  doneAt?: string;
  createdAt: string;
}

/** Your own task category (e.g. Admin, Marking). */
export interface TaskCategory {
  id: string;
  name: string;
  color: string;
}

export interface TermRange {
  id: string;
  label: string;
  start: string;
  end: string;
}

export interface IdCardLabel {
  text: string;
  bold: boolean;
  italic: boolean;
  /** 50–200 (% of the normal size). */
  sizePct: number;
  align: 'left' | 'center' | 'right';
  color: string;
  /** '' = no background. */
  bg: string;
  border: 'none' | 'thin' | 'thick';
  borderColor: string;
  rounded: boolean;
}

/** Print / Export → ID card. Saved with the timetable. */
export interface IdCardOptions {
  widthMm: number;
  heightMm: number;
  style: 'light' | 'dark' | 'ink';
  colours: 'class' | 'bold' | 'grey';
  /** 70–150 (% of the normal text size). */
  textPct: number;
  showTimes: boolean;
  showBreaks: boolean;
  showDuties: boolean;
  showLabel: boolean;
  label: IdCardLabel;
  copies: number;
}

export interface ClassSeating {
  /** Seating plan: student name -> table index (0-based). */
  locks?: Record<string, number>;
  /** Own size per table (seats at each table); missing = equal tables. */
  sizes?: number[];
  /** Groups tab: student name -> group index (0-based), kept apart from the seating locks. */
  groupLocks?: Record<string, number>;
  /** The saved seating plan last saved or loaded; the Seating plan tab reopens on it. */
  activePlanId?: string;
}

export type SavedPlanKind = 'groups' | 'seating';

/** Tools → a named, saved set of groups or seating plan for one class. */
export interface SavedPlan {
  id: string;
  kind: SavedPlanKind;
  name: string;
  /** When it was first saved (ISO date-time). */
  createdAt: string;
  /** When it was last updated with "Update" (ISO date-time). */
  updatedAt?: string;
  /** Names per group or table, in order. */
  tables: string[][];
  /** Seating plan: own seats per table, if used. */
  sizes?: number[];
  /** Locks at the time it was saved (name -> group or table index). */
  locks?: Record<string, number>;
}

export interface AcademicYearBinder {
  id: string; // e.g. 'nist-2026-2027'
  title: string; // 'NIST 2026–2027'
  schoolLabel: string; // 'NIST 26/27'
  archived: boolean; // true => read-only browsable archive on Binder Shelf
  startDate: string; // '2026-08-03'
  endDate: string; // '2027-06-18'
  firstCycleDate: string; // '2026-08-19'
  cycleLetters: string[]; // ['A','B',…,'J']
  periods: PeriodRow[];
  courses: Record<string, CourseDefinition>;
  cycleGrid: Record<string, Record<string, string>>; // cycleLetter -> periodId -> courseId
  exceptions: CalendarException[];
  /** @deprecated shown as Events (see events.ts); kept so older copies of the app still see them. */
  recurringRules: RecurringWeekdayRule[];
  /** One-off and repeating events (v1.23.0). Old event banners and weekday rules show here too. */
  events?: PlannerEvent[];
  cellPlans: Record<string, CellPlan>; // `${date}__${periodId}` -> CellPlan
  weeklyNotes: Record<string, WeeklyNoteItem[]>; // `${mondayIsoDate}` -> notes
  /** Notes pinned to every week from their `since` Monday on. */
  pinnedNotes?: PinnedNote[];
  /** Set once the old weekly and pinned notes were moved into `tasks` (the single Notes list). */
  notesMerged?: boolean;
  /** Notes panel → Tasks. */
  tasks?: TaskItem[];
  /** Your own task categories, in order. */
  taskCategories?: TaskCategory[];
  terms?: TermRange[];
  /** Planned units, by id (see CellPlan.unit). */
  units?: Record<string, UnitPlan>;
  /** Timetable changes from a date onward, oldest first (see ScheduleChange). */
  scheduleChanges?: ScheduleChange[];
  /** Lessons that didn't fit after a schedule change. */
  unplaced?: UnplacedLesson[];
  /** Student names per class (courseId -> names), for the Tools panel. */
  classLists?: Record<string, string[]>;
  /** Tools → Groups & seating, per class: who is locked to which table, and own table sizes. */
  seating?: Record<string, ClassSeating>;
  /** Tools → saved groups and seating plans, per class (courseId -> plans, newest first). */
  savedPlans?: Record<string, SavedPlan[]>;
  /** Print / Export → ID card settings. */
  idCard?: IdCardOptions;
  /** Demo binder only: Monday of the one week that is filled in. */
  demoWeek?: string;
  createdAt?: string;
  /** Theme (look only): a built-in theme id or one of workspace.customThemes. Missing = Default. */
  themeId?: string;
  /** How bell times show everywhere: 13:45 (default), 1:45 or 1:45 pm. */
  clockFormat?: '24' | '12' | '12ap';
}

export interface PlannerWorkspace {
  schemaVersion: 1;
  activeBinderId: string;
  uiPreferences: {
    coverTheme: BinderCoverTheme;
    noteFont: NoteFontMode;
    paperSize: PaperSize;
    notesDisplay?: NotesDisplay;
    /** Notes panel shows weekly Notes (default) or Tasks. */
    notesTab?: 'notes' | 'tasks';
    /** Missing = 'ring2' (the original look). */
    binding?: BindingStyle;
    /** Missing = DEFAULT_TITLE_LOOK. */
    titleLook?: TitleLook;
    /** Print / Export → Look, per theme id. */
    printLooks?: Record<string, PrintLook>;
  };
  /** Themes you made or edited (synced with the workspace). */
  customThemes?: ThemeDef[];
  /** Tools → Timer → saved timers (synced with the workspace since v1.21.0). */
  timerPresets?: TimerConfig[];
  /** @deprecated Google Drive sync was removed; kept so older saved workspaces still load. */
  googleSync?: {
    driveFileId?: string;
    lastSyncedAt?: string;
    remoteModifiedTime?: string;
    linkedSpreadsheetId?: string;
    linkedSheetTab?: string;
    clientId?: string;
  };
  binders: Record<string, AcademicYearBinder>;
  updatedAt?: string;
}

export const cellKey = (date: string, periodId: string) => `${date}__${periodId}`;
export const parseCellKey = (key: string) => {
  const [date, periodId] = key.split('__');
  return { date, periodId };
};
