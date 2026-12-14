// "Demo Timetable": what a first-time visitor sees. Made-up classes on a simple 5-day cycle;
// only the week it opens on is filled in, with lesson notes that explain how MVPlanner works.
// Every other week is blank on purpose, so nobody starts planning for real in the demo.

import { cellKey, type AcademicYearBinder, type ClassSeating, type CourseDefinition, type PlannerEvent, type PlannerWorkspace, type SavedPlan } from '../types/planner';
import { NIST_PERIODS } from './nist2026_2027';
import { currentSchoolYearStart, defaultYearDates } from './schoolYears';
import { locateToday, resolveSchedule } from '../engine/cycleEngine';
import { todayISO } from '../engine/dateUtils';
import { makeTables } from '../engine/classroomTools';

const course = (
  id: string,
  code: string,
  name: string,
  category: CourseDefinition['category'],
  color: string,
): CourseDefinition => ({ id, code, name, category, color });

const DEMO_COURSES: Record<string, CourseDefinition> = {
  PHY10: course('PHY10', 'Y10 PHY', 'Year 10 Physics', 'class', '#a7c3f2'),
  SCI8: course('SCI8', 'Y8 SCI', 'Year 8 Science', 'class', '#d3eaf1'),
  CHEM11: course('CHEM11', 'Y11 CHEM', 'Year 11 Chemistry', 'class', '#f3cccc'),
  PHY12: course('PHY12', 'Y12 PHY', 'Year 12 Physics', 'class', '#d9d2e9'),
  DUTY: course('DUTY', 'DUTY LIBRARY', 'Library duty', 'duty', '#ffff00'),
};

// Day letter → period → course. One letter per weekday, so the week reads Mon–Fri as A–E.
const DEMO_GRID: Record<string, Record<string, string>> = {
  A: { P1: 'PHY10', P2: 'SCI8', LUNCH: 'DUTY', P4: 'PHY12' },
  B: { P1: 'CHEM11', P3: 'SCI8', P4: 'SCI8' },
  C: { P2: 'PHY12', P3: 'PHY10', P4: 'CHEM11' },
  D: { P1: 'PHY10', LUNCH: 'DUTY', P3: 'SCI8', P4: 'CHEM11' },
  E: { P1: 'CHEM11', P2: 'PHY12', P4: 'PHY10' },
};

// Lesson notes for the demo week: weekday (0 = Mon) → period → note.
const DEMO_NOTES: [number, string, string, Partial<{ ink: 'pencil' | 'blue' | 'red'; star: boolean; circled: boolean }>?][] = [
  [0, 'P1', 'Double-click any lesson to write your plan.'],
  [0, 'P2', 'Notes stay with the date, even when the cycle shifts.'],
  [0, 'P4', 'Right-click a lesson: add an event there, or turn off its reminder.'],
  [0, 'BREAK1', 'Double-click a break: quick note'],
  [1, 'P1', 'Press **⌘K** (**Ctrl+K** on Windows) to search every note in the year.'],
  [1, 'P3', '← → flip the weeks. **D** jumps back to today.'],
  [2, 'P2', 'Lost a lesson? **Bump** moves your notes along.', { ink: 'blue' }],
  [2, 'P3', 'Type **1/3** at the start of a line and MVPlanner offers to fill in 2/3 and 3/3.'],
  [3, 'P1', 'Reminders pop up 10 min before each class.', { star: true }],
  [3, 'P3', 'Today’s column has a dark outline.'],
  [3, 'P4', '**Extras ▾ → Plan a unit** in the editor plans a whole unit: U2 L1, L2…'],
  [4, 'P1', 'Print or export a week: **P**, or Print / Export in the toolbar.'],
  [4, 'P4', 'Holidays? ⚙ Settings → Import school calendar.', { ink: 'red', circled: true }],
];

/** The Demo Timetable's id. It always stays in MVPlanner (it can't be deleted). */
export const DEMO_BINDER_ID = 'demo-timetable';


// Made-up students for the Tools panel (no real people).
const DEMO_FIRST = ['Ava', 'Ben', 'Chloe', 'Daniel', 'Ella', 'Felix', 'Grace', 'Harry', 'Isla', 'Jack', 'Kai', 'Lily', 'Max', 'Mia', 'Noah', 'Nora', 'Owen', 'Ruby', 'Sofia', 'Theo', 'Zara', 'Leo', 'Amir', 'Hana'];
const DEMO_LAST = ['Lindqvist', 'Okafor', 'Martin', 'Reyes', 'Novak', 'Tanaka', 'Dubois', 'Singh', 'Brooks', 'Moreau', 'Haddad', 'Evans', 'Weber', 'Silva', 'Park', 'Berg', 'Chen', 'Rossi', 'Laurent', 'Ahmed', 'Fischer', 'Khan', 'Costa', 'Ito'];
const DEMO_CLASS_SIZES: Record<string, number> = { PHY10: 22, SCI8: 24, CHEM11: 18, PHY12: 16 };

export function demoClassLists(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  Object.entries(DEMO_CLASS_SIZES).forEach(([id, size], c) => {
    const names: string[] = [];
    for (let i = 0; i < size; i++) {
      names.push(`${DEMO_FIRST[(i * 5 + c * 7) % DEMO_FIRST.length]} ${DEMO_LAST[(i * 7 + c * 3) % DEMO_LAST.length]}`);
    }
    out[id] = [...new Set(names)].sort();
  });
  return out;
}

/** A repeatable "random" order, so the demo examples are the same every time. */
function seeded(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

/** One saved groups example and one saved seating plan for the demo's 10 Physics (made-up names). */
export function demoSavedPlans(lists: Record<string, string[]>, now: Date = new Date()): {
  savedPlans: Record<string, SavedPlan[]>;
  seating: Record<string, ClassSeating>;
} {
  const names = lists.PHY10 ?? [];
  if (names.length === 0) return { savedPlans: {}, seating: {} };
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
  const seatLocks = { [names[0]]: 0 };
  const seats: SavedPlan = {
    id: 'demo-seats',
    kind: 'seating',
    name: 'Term seats (example)',
    createdAt: daysAgo(14),
    tables: makeTables(names, { mode: 'size', n: 4, locks: seatLocks }, seeded(7)).tables,
    locks: seatLocks,
  };
  const groups: SavedPlan = {
    id: 'demo-groups',
    kind: 'groups',
    name: 'Lab teams (example)',
    createdAt: daysAgo(3),
    tables: makeTables(names, { mode: 'count', n: 5 }, seeded(11)).tables,
  };
  return {
    savedPlans: { PHY10: [groups, seats] },
    seating: { PHY10: { locks: seatLocks, activePlanId: seats.id } },
  };
}

/** Older saved copies of the demo binder get the made-up class lists and saved examples too. */
export function withDemoClassLists(ws: PlannerWorkspace): PlannerWorkspace {
  const demo = ws.binders[DEMO_BINDER_ID];
  if (!demo || (demo.classLists && demo.savedPlans)) return ws;
  const classLists = demo.classLists ?? demoClassLists();
  const examples = demoSavedPlans(classLists);
  return {
    ...ws,
    binders: {
      ...ws.binders,
      [DEMO_BINDER_ID]: {
        ...demo,
        classLists,
        savedPlans: examples.savedPlans,
        seating: { ...examples.seating, ...(demo.seating ?? {}) },
      },
    },
  };
}

export function createDemoBinder(today: string = todayISO()): AcademicYearBinder {
  const year = currentSchoolYearStart(today);
  const dates = defaultYearDates(year);
  const binder: AcademicYearBinder = {
    id: DEMO_BINDER_ID,
    title: 'Demo Timetable',
    schoolLabel: 'DEMO',
    archived: false,
    ...dates,
    cycleLetters: ['A', 'B', 'C', 'D', 'E'],
    periods: structuredClone(NIST_PERIODS),
    courses: structuredClone(DEMO_COURSES),
    cycleGrid: structuredClone(DEMO_GRID),
    exceptions: [],
    recurringRules: [],
    cellPlans: {},
    weeklyNotes: {},
    classLists: demoClassLists(),
    createdAt: new Date().toISOString(),
  };
  Object.assign(binder, demoSavedPlans(binder.classLists ?? {}));

  // Fill in the week the planner will open on
  const schedule = resolveSchedule(binder);
  const week = schedule.weeks[locateToday(schedule, today).weekIndex];
  if (!week) return binder;
  binder.demoWeek = week.mondayIso;
  for (const [dayIdx, periodId, text, extra] of DEMO_NOTES) {
    const day = week.days[dayIdx];
    if (!day) continue;
    binder.cellPlans[cellKey(day.iso, periodId)] = { text, ink: 'pencil', ...extra };
  }
  // Events (v1.23.0): one that sits on top of a lesson, one that replaces a lesson, one on a break
  const ev = (dayIdx: number, id: string, rest: Partial<PlannerEvent>): PlannerEvent | null => {
    const day = week.days[dayIdx];
    if (!day) return null;
    return { id, title: '', color: '#7c3aed', repeat: 'once', start: day.iso, end: day.iso, rows: [], mode: 'keep', createdAt: binder.createdAt ?? '', ...rest };
  };
  binder.events = [
    ev(1, 'demo-ev-drill', { title: 'Fire drill', icon: '🔥', color: '#dc2626', at: '10:40' }),
    ev(3, 'demo-ev-parents', { title: 'Parents’ meeting', icon: '👪', color: '#f59e0b', rows: ['BREAK1'], place: 'Library' }),
    ev(4, 'demo-ev-assembly', { title: 'Assembly', icon: '🎤', color: '#7c3aed', rows: ['P2'], mode: 'replace', place: 'Hall' }),
  ].filter((e): e is PlannerEvent => !!e);
  // Notes panel: a few made-up notes and to-dos, two of them due in a lesson (badge + reminder)
  const at = (dayIdx: number, periodId: string) => {
    const day = week.days[dayIdx];
    return day ? { due: day.iso, dueKey: cellKey(day.iso, periodId) } : {};
  };
  const made = binder.createdAt ?? new Date().toISOString();
  binder.taskCategories = [{ id: 'demo-cat-admin', name: 'Admin', color: '#e2e8f0' }];
  const stamp = (i: number) => new Date(Date.parse(made) + i).toISOString();
  binder.tasks = [
    { id: 'demo-n0', text: 'Notes stay every week until you archive 📥 or delete 🗑 them.', note: true, ink: 'red', cat: 'other', order: 0, createdAt: stamp(0) },
    { id: 'demo-n1', text: 'Welcome! This is a demo — only this week is filled in.', note: true, ink: 'pencil', cat: 'other', order: 0, createdAt: stamp(1) },
    { id: 'demo-n2', text: 'Start your own: ⚙ Settings → Set up a new year', note: true, ink: 'blue', cat: 'other', order: 0, createdAt: stamp(2) },
    { id: 'demo-n3', text: 'Click “Not synced” (top of the right page) to save to iCloud or OneDrive.', note: true, ink: 'pencil', cat: 'other', order: 0, createdAt: stamp(3) },
    { id: 'demo-t1', text: 'Mark circuits test', cat: 'PHY10', order: 0, ...at(3, 'P1'), createdAt: made },
    { id: 'demo-t2', text: 'Print worksheet 3.2', cat: 'PHY10', order: 1, createdAt: made },
    { id: 'demo-t3', text: 'Order titration kit', cat: 'CHEM11', order: 0, ...at(1, 'P1'), createdAt: made },
    { id: 'demo-t4', text: 'Report comments', cat: 'SCI8', order: 0, createdAt: made },
    { id: 'demo-t5', text: 'Dept meeting agenda', cat: 'demo-cat-admin', order: 0, createdAt: made },
    { id: 'demo-t6', text: 'Drag ⋮⋮ to reorder; tick to finish (it goes to the Archive)', cat: 'other', order: 0, createdAt: made },
  ];
  binder.notesMerged = true;
  return binder;
}

export function createInitialWorkspace(): PlannerWorkspace {
  const demo = createDemoBinder();
  return {
    schemaVersion: 1,
    activeBinderId: demo.id,
    uiPreferences: {
      coverTheme: 'nist-blue',
      noteFont: 'handwritten',
      paperSize: 'A4',
    },
    binders: {
      [demo.id]: demo,
    },
    // No stamp: an untouched demo must never count as newer than a real sync file or backup.
    updatedAt: undefined,
  };
}

/** Only the Demo Timetable, never edited (no save stamp): nothing worth keeping a copy of. */
export function isUntouchedDemo(ws: PlannerWorkspace): boolean {
  const ids = Object.keys(ws.binders);
  return !ws.updatedAt && ids.length === 1 && ids[0] === DEMO_BINDER_ID;
}
