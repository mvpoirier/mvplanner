// Zustand workspace store with IndexedDB persistence, Undo/Redo history,
// optional AES-GCM local lock, and multi-year Binder Shelf actions.

import { forgetTimetableNames } from '../services/deviceNames';
import { create } from 'zustand';
import { closingStore, dropClosingCopy, keepClosingCopy, openClosingStore, readClosingCopies, removeClosingCopy } from './closingStore';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import {
  cellKey,
  type AcademicYearBinder,
  type BinderCoverTheme,
  type CellPlan,
  type NoteFontMode,
  type BindingStyle,
  type PaperSize,
  type PlannerWorkspace,
  type ViewMode,
  type NotesDisplay,
  DEFAULT_NOTES_DISPLAY,
  type TitleLook,
  DEFAULT_TITLE_LOOK,
  type ClassSeating,
  type PlannerEvent,
  type UnplacedLesson,
} from '../types/planner';
import { createDemoBinder, createInitialWorkspace, DEMO_BINDER_ID, withDemoClassLists } from '../presets/demoBinder';
import { smartBumpForward, type BumpScope } from '../engine/smartBumpEngine';
import { locateToday, resolveSchedule, resolveSlot } from '../engine/cycleEngine';
import { moveReplacedLesson, withEventDaySkipped, withEventSaved, withoutEvent } from '../engine/events';
import { scheduleOn } from '../engine/scheduleChanges';
import { todayISO } from '../engine/dateUtils';
import { editStamp } from '../engine/editStamp';
import { cloneForNewYear, hasStudentNames, type CloneYear } from '../engine/cloneBinder';
import { addTask, mergeOldNotes, todosToNotes } from '../engine/tasks';
import { modKey, offersUndo } from '../platform/keys';
import { nextCellPlan } from '../engine/clearLessons';
import { sanitizeThemeList, MAX_CUSTOM_THEMES } from '../themes/engine';
import { mergeTimerPresets, sanitizeTimerPresets, type TimerConfig } from '../engine/testTimer';
import { relockVersions, saveVersion } from '../services/savedVersions';
import { DEFAULT_PRINT_LOOK, type PrintLook, type ThemeDef } from '../themes/types';
import { withClassTools } from '../engine/classroomTools';
import {
  decryptJSON,
  encryptJSON,
  forgetKeys,
  isEncryptedEnvelope,
  type EncryptedEnvelope,
} from './cryptoLock';

export const IDB_KEY = 'mvplanner_workspace_v1';
/** Where stored data that couldn't be read is kept, so it is never saved over. */
export const RECOVERY_IDB_KEY = 'mvplanner_workspace_unreadable';
export const MAX_HISTORY = 40;

export interface SelectedCell {
  date: string;
  periodId: string;
}

type Binders = Record<string, AcademicYearBinder>;

interface PlannerState {
  workspace: PlannerWorkspace;
  hydrated: boolean;
  locked: boolean;
  lockedEnvelope: EncryptedEnvelope | null;
  lockPassphrase: string | null; // kept in memory only while unlocked

  // UI view state
  weekIndex: number;
  phoneDayIndex: number;
  viewMode: ViewMode;
  selectedCell: SelectedCell | null;
  toastMessage: string | null;

  // Undo / Redo snapshots of workspace.binders
  past: Binders[];
  future: Binders[];
  /** Typing in one lesson is one undo step: the cell being typed in, until editing ends. */
  editGroup: string | null;

  dirtyRevision: number;

  /** Set when saving in this browser fails (storage full, blocked…). Cleared by the next good save. */
  saveError: string | null;
  /** Set when the saved data couldn't be read at start. It is kept aside, never saved over. */
  recovery: { at: string; /** Only when storage refused to keep it aside. */ data?: unknown } | null;

  // Lifecycle & persistence
  hydrate: () => Promise<void>;
  unlockWithPassphrase: (passphrase: string) => Promise<boolean>;
  enableLocalLock: (passphrase: string) => Promise<void>;
  disableLocalLock: () => Promise<void>;
  dismissRecovery: () => void;
  /** Another tab may have saved: load its copy, unless this tab has edits of its own still to save. */
  checkOtherTabs: () => Promise<void>;

  // Navigation & UI
  setWeekIndex: (idx: number) => void;
  setPhoneDayIndex: (idx: number) => void;
  setViewMode: (mode: ViewMode) => void;
  setSelectedCell: (sel: SelectedCell | null) => void;
  setCoverTheme: (theme: BinderCoverTheme) => void;
  setNoteFont: (font: NoteFontMode) => void;
  setPaperSize: (size: PaperSize) => void;
  setBinding: (binding: BindingStyle) => void;
  setNotesDisplay: (patch: Partial<NotesDisplay>) => void;
  setTitleLook: (patch: Partial<TitleLook>) => void;

  // Themes (look only)
  /** A theme shown for a moment (hovering in the picker, editing); not saved. */
  themePreview: ThemeDef | null;
  setThemePreview: (theme: ThemeDef | null) => void;
  /** Uses a theme for the open timetable. */
  setBinderTheme: (themeId: string) => void;
  /** Saves (adds or updates) one of your own themes. */
  saveCustomTheme: (theme: ThemeDef) => void;
  /** Deletes one of your own themes; timetables that used it go back to Default. */
  deleteCustomTheme: (themeId: string) => void;
  /** Tools → Timer: save (or replace, by name) a timer setup. Synced with the workspace. */
  saveTimerPreset: (cfg: TimerConfig) => void;
  deleteTimerPreset: (name: string) => void;
  /** Adds timers saved on this device before v1.21.0 (names already in the list are kept as they are). */
  addTimerPresets: (list: TimerConfig[]) => void;
  setPrintLook: (themeId: string, patch: Partial<PrintLook>) => void;
  showToast: (msg: string) => void;

  // Cell & note editing
  /** Text-only changes to the same lesson join one undo step until `endEditGroup()`. */
  updateCellPlan: (date: string, periodId: string, patch: Partial<CellPlan>) => void;
  /** Editing a lesson finished: the next change starts a new undo step. */
  endEditGroup: () => void;
  bumpCourseForward: (courseId: string, date: string, periodId: string, scope: BumpScope) => number;
  /** Events: add or update one (an old banner or weekday rule becomes an event when edited). */
  saveEvent: (ev: PlannerEvent) => void;
  /** Events: delete one, or with `onlyIso` just that day of a repeating one. */
  deleteEvent: (ev: PlannerEvent, onlyIso?: string) => void;
  /** An event replaced this lesson: move its plan to the class's next lesson. */
  moveReplacedLesson: (date: string, periodId: string) => void;
  pinCellToWeeklyNotes: (mondayIso: string, date: string, periodId: string, label: string) => void;

  // Multi-year Binder Shelf
  switchBinder: (binderId: string) => void;
  addBinder: (binder: AcademicYearBinder, activate?: boolean) => void;
  updateActiveBinder: (updater: (b: AcademicYearBinder) => AcademicYearBinder) => void;
  /** Tasks and pinned notes: a quick change that doesn't touch the timetable (one undo step). */
  editNotesAndTasks: (updater: (b: AcademicYearBinder) => AcademicYearBinder) => void;
  /** Tools panel: the student names for one class. */
  setClassList: (courseId: string, names: string[]) => void;
  /** Tools: locks and own table sizes for one class. */
  setSeating: (courseId: string, seating: ClassSeating) => void;
  toggleArchiveBinder: (binderId: string) => void;
  /** `copyKept` false: the copy for Saved versions could not be made first. */
  deleteBinder: (binderId: string, copyKept?: boolean) => void;
  cloneBinderToNewYear: (sourceBinderId: string, year: CloneYear) => string;
  /** Opens a fresh Demo Timetable on this week (with its help notes) and makes it the active one. */
  openFreshDemo: () => void;
  /** Removes every timetable except the Demo Timetable, which opens fresh on this week. */
  deleteAllBinders: () => number;

  // Workspace replacement & sync
  replaceWorkspace: (next: PlannerWorkspace) => void;
  localSaveStatus: 'idle' | 'saving' | 'saved';
  lastLocalSavedAt: string | null;
  /** This tab holds edits it couldn't save because another tab turned the lock on: unlocking here keeps them. */
  heldUnsaved: boolean;
  /** Edits are in memory only so far. */
  hasUnsavedEdits: () => boolean;
  flushPersist: (closing?: boolean) => Promise<void>;

  // Undo / Redo
  undo: () => void;
  redo: () => void;
}

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const asText = (x: unknown): string => (typeof x === 'string' ? x : x === undefined || x === null ? '' : String(x));

/** Damaged lessons: an empty one goes, one without words keeps the rest. Good ones are untouched. */
function repairBinder(b: AcademicYearBinder): AcademicYearBinder {
  const plans = Object.entries(b.cellPlans as Record<string, unknown>);
  const badPlan = (p: unknown) => !isObject(p) || typeof p.text !== 'string';
  // Not placed: anything with words or a unit is kept, with what is missing filled in
  const badUnplaced = (u: unknown) => !isObject(u) || badPlan(u.plan) || [u.id, u.courseId, u.wasKey].some((x) => typeof x !== 'string');
  const fixUnplaced = (u: unknown, i: number): UnplacedLesson[] => {
    if (!badUnplaced(u)) return [u as UnplacedLesson];
    if (!isObject(u) || !isObject(u.plan)) return [];
    const plan = { ink: 'pencil', ...u.plan, text: asText(u.plan.text) } as CellPlan;
    if (!plan.text.trim() && !plan.unit) return [];
    const unitClass = plan.unit && b.units?.[plan.unit.id]?.courseId;
    const anyClass = Object.values(b.courses).find((c) => c.category === 'class')?.id;
    return [
      {
        id: asText(u.id) || `up-repaired-${i}`,
        courseId: asText(u.courseId) || unitClass || anyClass || '',
        plan,
        wasKey: asText(u.wasKey),
      },
    ];
  };
  const waiting: unknown = b.unplaced;
  const list: unknown[] = Array.isArray(waiting) ? waiting : isObject(waiting) ? Object.values(waiting) : [];
  const fixPlans = plans.some(([, p]) => badPlan(p));
  const fixWaiting = waiting !== undefined && (!Array.isArray(waiting) || list.some(badUnplaced));
  if (!fixPlans && !fixWaiting) return b;
  const out = { ...b };
  if (fixPlans) {
    out.cellPlans = Object.fromEntries(
      plans.filter(([, p]) => isObject(p)).map(([k, p]) => [k, { ink: 'pencil', ...(p as object), text: asText((p as { text?: unknown }).text) } as CellPlan]),
    );
  }
  if (fixWaiting) out.unplaced = list.flatMap(fixUnplaced);
  return out;
}

/** The parts the timetable cannot open without. */
function isUsableBinder(b: unknown): boolean {
  const x = b as AcademicYearBinder | null;
  if (!x || typeof x !== 'object' || !/^\d{4}-\d{2}-\d{2}/.test(String(x.startDate)) || !Array.isArray(x.periods)) return false;
  if (!isObject(x.cellPlans) || !isObject(x.courses)) return false;
  return x.tasks === undefined || Array.isArray(x.tasks);
}

/**
 * Checks stored data and repairs what can be repaired (e.g. the open timetable was removed:
 * open the first one). Returns null when it isn't an MVPlanner workspace at all.
 */
export function normaliseWorkspace(raw: unknown): PlannerWorkspace | null {
  const ws = raw as PlannerWorkspace | null;
  if (!ws || typeof ws !== 'object' || ws.schemaVersion !== 1) return null;
  if (!ws.binders || typeof ws.binders !== 'object') return null;
  const ids = Object.keys(ws.binders);
  if (ids.length === 0 || !ids.every((id) => isUsableBinder(ws.binders[id]))) return null;
  const activeBinderId = ws.binders[ws.activeBinderId] ? ws.activeBinderId : ids[0];
  const out: PlannerWorkspace = {
    ...ws,
    activeBinderId,
    binders: Object.fromEntries(ids.map((id) => [id, repairBinder(ws.binders[id])])),
    uiPreferences: isObject(ws.uiPreferences) ? ws.uiPreferences : createInitialWorkspace().uiPreferences,
  };
  try {
    if (ws.customThemes !== undefined) out.customThemes = sanitizeThemeList(ws.customThemes);
    if (ws.timerPresets !== undefined) out.timerPresets = sanitizeTimerPresets(ws.timerPresets);
    const ready = withDemoClassLists(withMergedNotes(out));
    todayNav(ready.binders[activeBinderId]); // the timetable must be able to open
    return ready;
  } catch (err) {
    console.error('Damaged workspace:', err);
    return null;
  }
}

/**
 * One-time: old weekly and pinned notes move into the single Notes list (the old data stays in
 * the file). Runs on everything that comes in: saved data, backups and sync files.
 */
export function withMergedNotes(ws: PlannerWorkspace): PlannerWorkspace {
  const today = todayISO();
  let changed = false;
  const binders: Binders = {};
  for (const [id, b] of Object.entries(ws.binders)) {
    const m = todosToNotes(mergeOldNotes(b, today));
    if (m !== b) changed = true;
    binders[id] = m;
  }
  return changed ? { ...ws, binders } : ws;
}

/** Undo/redo bring lessons back, never an older theme: keep each timetable's current theme. */
function keepThemes(restored: Binders, current: Binders): Binders {
  let changed = false;
  const out: Binders = { ...restored };
  for (const [id, b] of Object.entries(restored)) {
    const now = current[id]?.themeId;
    if (current[id] && b.themeId !== now) {
      out[id] = { ...b, themeId: now };
      changed = true;
    }
  }
  return changed ? out : restored;
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
/** When the oldest edit still waiting to be saved was made. */
let waitingSince: number | null = null;
/** The lesson whose words were just all deleted while typing in it, and how it looked. */
let emptied: { group: string; look: Pick<CellPlan, 'ink' | 'seqFrom'> } | null = null;
/** The dirtyRevision in this tab's closing copy, if it has one. */
let closingRev = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
/** While unreadable data is being kept aside, nothing is written over the main key until it is. */
let persistBlocked = false;
/** The dirtyRevision last saved or loaded. Equal to the current one = nothing to save, so nothing is written. */
let savedRev = 0;
/** Which copy in this browser's storage this tab last saved or loaded (see storedToken). */
let myToken: string | null = null;
/** Another tab saved while this one had edits to save: keep that copy before saving over it. */
let otherTabSaved = false;
/** Edits this tab had not saved when another tab turned the lock on: kept until it is unlocked. */
let heldEdits: PlannerWorkspace | null = null;
/** While the lock is being removed: the passphrase another tab may just have saved with. */
let removedPassphrase: string | null = null;

/** One tab at a time checks for another tab's copy and saves. */
async function oneTabAtATime(job: () => Promise<void>): Promise<void> {
  let started = false;
  const run = () => {
    started = true;
    return job();
  };
  try {
    // Never wait long for another tab (a sleeping one could hold its turn)
    if (globalThis.navigator?.locks) await navigator.locks.request('mvplanner-save', { signal: AbortSignal.timeout(2000) }, run);
  } catch (err) {
    if (started) throw err;
  }
  if (!started) await job();
}

/** Saves run one after another, so an older one can never finish last. */
let saveQueue: Promise<void> = Promise.resolve();

/** Tells the copies in storage apart: the save stamp, or the random part of a locked copy. */
function storedToken(stored: unknown): string | null {
  if (!stored) return null;
  if (isEncryptedEnvelope(stored)) return `locked:${stored.iv}`;
  return `plain:${(stored as PlannerWorkspace).updatedAt ?? ''}`;
}

/** Tabs of this browser tell each other when they save. */
const tabs = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('mvplanner-saved') : null;

function describeStorageError(err: unknown): string {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  if (name === 'QuotaExceededError') return 'This browser’s storage for MVPlanner is full.';
  if (name === 'InvalidStateError' || name === 'UnknownError') return 'This browser blocked MVPlanner’s storage (private window?).';
  return 'This browser couldn’t save MVPlanner’s data.';
}

/** How long a message stays: time to read it (about 15 letters a second), at least 3.2 and at most 12 seconds. */
export const toastMs = (msg: string): number => Math.min(12_000, Math.max(3200, 1500 + (msg.length / 15) * 1000));

/** Open on the week (and phone-view weekday) containing today. */
function todayNav(binder: AcademicYearBinder): { weekIndex: number; phoneDayIndex: number } {
  const pos = locateToday(resolveSchedule(binder), todayISO());
  return { weekIndex: pos.weekIndex, phoneDayIndex: pos.dayIndex };
}

const NAV_ZERO = { weekIndex: 0, phoneDayIndex: 0 };
const now = () => new Date().toISOString();

const initialWorkspace = createInitialWorkspace();

export const usePlannerStore = create<PlannerState>((set, get) => {
  /** Before saving over another tab's copy: keep it in Saved versions. False = don't save. */
  const keepOtherTabsCopy = async (passphrase: string | null): Promise<boolean> => {
    const stored: unknown = await idbGet(IDB_KEY);
    if (!stored || storedToken(stored) === myToken) return true;
    let theirs: PlannerWorkspace | null = null;
    if (isEncryptedEnvelope(stored)) {
      try {
        const key = passphrase ?? removedPassphrase;
        theirs = key ? await decryptJSON<PlannerWorkspace>(stored, key) : null;
      } catch {
        /* a different passphrase */
      }
      if (!theirs) {
        // Locked in the other tab: never save an unlocked copy over it. Lock this tab too.
        heldEdits = get().workspace;
        lockThisTab(stored);
        set({ heldUnsaved: true });
        return false;
      }
    } else {
      theirs = normaliseWorkspace(stored);
      // The lock was removed in the other tab (this tab last saw a locked copy): follow it, don't lock again.
      if (passphrase && myToken?.startsWith('locked:')) {
        passphrase = null;
        set({ lockPassphrase: null });
      }
    }
    if (theirs) {
      await saveVersion(theirs, 'before-restore', passphrase);
      get().showToast('Another MVPlanner tab had changes too. That copy is in ⚙ Settings → Saved versions.');
    }
    return true;
  };

  const lockThisTab = (envelope: EncryptedEnvelope) => {
    dropClosingCopy();
    const workspace = createInitialWorkspace();
    forgetKeys();
    myToken = storedToken(envelope);
    savedRev = get().dirtyRevision;
    set({ workspace, locked: true, lockedEnvelope: envelope, lockPassphrase: null, selectedCell: null, past: [], future: [], editGroup: null });
  };

  /** Shows a copy just read from storage. Nothing needs saving afterwards. */
  const loadStored = (ws: PlannerWorkspace, stored: unknown, passphrase: string | null) => {
    const state = get();
    const active = ws.binders[ws.activeBinderId];
    const samePage = state.hydrated && !state.locked && active.id === state.workspace.activeBinderId;
    // A new revision, so a linked sync file gets this copy as well
    const dirtyRevision = state.hydrated && !state.locked ? state.dirtyRevision + 1 : state.dirtyRevision;
    myToken = storedToken(stored);
    savedRev = dirtyRevision;
    otherTabSaved = false;
    set({
      workspace: ws,
      hydrated: true,
      locked: false,
      lockedEnvelope: null,
      lockPassphrase: passphrase,
      dirtyRevision,
      past: [],
      future: [],
      editGroup: null,
      ...(samePage ? {} : { ...todayNav(active), selectedCell: null }),
    });
  };

  /** Saved plans that can't be read: keeps them aside before anything can be saved over them, and opens the Demo. */
  const openWithoutPlans = async (stored: unknown, passphrase: string | null) => {
    const at = now();
    let kept = false;
    persistBlocked = true;
    try {
      await idbSet(RECOVERY_IDB_KEY, { at, data: stored });
      persistBlocked = false;
      kept = true;
    } catch (err) {
      console.error('Could not keep the unreadable data aside:', err);
      set({ saveError: describeStorageError(err) });
    }
    set({
      hydrated: true,
      locked: false,
      lockedEnvelope: null,
      lockPassphrase: passphrase,
      recovery: kept ? { at } : { at, data: stored },
      // A linked sync file must win over the demo that opens instead.
      workspace: { ...get().workspace, updatedAt: undefined },
    });
  };

  /** Edits from a page that closed before its save finished: carry on with them, or keep them in Saved versions. */
  const takeClosingCopies = async (stored: unknown) => {
    const token = storedToken(stored);
    for (const copy of readClosingCopies()) {
      const ws = normaliseWorkspace(copy.workspace);
      if (ws && isEncryptedEnvelope(stored)) {
        // Another tab turned the lock on: hold them until it is unlocked here, never lying about unlocked
        if (!heldEdits || (ws.updatedAt ?? '') > (heldEdits.updatedAt ?? '')) heldEdits = ws;
        set({ heldUnsaved: true });
      } else if (ws && copy.base === token && myToken === token && get().dirtyRevision === savedRev) {
        // Nobody saved since: these are simply the newest plans. The copy stays until they are saved.
        set({ workspace: ws, dirtyRevision: get().dirtyRevision + 1, ...todayNav(ws.binders[ws.activeBinderId]) });
        await get().flushPersist();
        if (get().hasUnsavedEdits()) continue; // not saved: leave the copy for next time
      } else if (ws && storedToken(ws) !== token) {
        try {
          await saveVersion(ws, 'before-restore', null);
          get().showToast('A tab closed with changes that weren’t saved here. That copy is in ⚙ Settings → Saved versions.');
        } catch {
          continue;
        }
      }
      removeClosingCopy(copy.key);
    }
  };

  /** Saves to IndexedDB (encrypted when the passphrase lock is on), if there is anything to save. */
  const persistNow = (closing = false): Promise<void> => {
    const save = async () => {
      // Before the saved plans are loaded, or while they are locked, what's in memory is only the demo.
      const ready = () => get().hydrated && !get().locked && !persistBlocked;
      if (!ready()) {
        set({ localSaveStatus: 'idle' });
        return;
      }
      if (get().dirtyRevision === savedRev) return;
      try {
        if ((!closing || otherTabSaved) && !(await keepOtherTabsCopy(get().lockPassphrase))) {
          set({ localSaveStatus: 'idle' });
          return;
        }
        otherTabSaved = false;
        const { workspace, lockPassphrase, dirtyRevision } = get();
        const data = lockPassphrase ? await encryptJSON(workspace, lockPassphrase) : workspace;
        if (!ready()) return;
        await idbSet(IDB_KEY, data, closing ? closingStore() : undefined);
        myToken = storedToken(data);
        savedRev = dirtyRevision;
        if (dirtyRevision >= closingRev) dropClosingCopy(); // not for an earlier save still finishing
        tabs?.postMessage(myToken);
        set({ localSaveStatus: 'saved', lastLocalSavedAt: now(), saveError: null });
      } catch (err) {
        console.error('Failed to persist workspace to IndexedDB:', err);
        const first = get().saveError === null;
        set({ localSaveStatus: 'idle', saveError: describeStorageError(err) });
        if (first) get().showToast(`Not saved: ${describeStorageError(err)} Download a backup from ⚙ Settings → Sync & backup.`);
      }
    };
    // When the tab is closing there is no time to wait or look first, unless another tab is known to have saved.
    saveQueue = saveQueue.then(() => (closing ? save() : oneTabAtATime(save)));
    return saveQueue;
  };

  const schedulePersist = () => {
    if (persistTimer) clearTimeout(persistTimer);
    set({ localSaveStatus: 'saving' });
    // A quarter of a second after the last key, but typing without a pause still saves every second
    waitingSince ??= Date.now();
    persistTimer = setTimeout(() => {
      persistTimer = null;
      waitingSince = null;
      void persistNow();
    }, Math.min(250, Math.max(0, waitingSince + 1000 - Date.now())));
  };

  /** Applies a workspace change, records it for undo (unless told not to) and saves it. */
  const commit = (
    nextWs: Omit<PlannerWorkspace, 'updatedAt'>,
    opts: { history?: boolean; group?: string | null; extra?: Partial<PlannerState> } = {},
  ) => {
    const state = get();
    const history = opts.history ?? true;
    const joinsGroup = history && !!opts.group && opts.group === state.editGroup;
    set({
      workspace: { ...nextWs, updatedAt: editStamp(state.workspace.updatedAt) },
      ...(history && !joinsGroup
        ? { past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders], future: [] }
        : {}),
      ...(history ? { editGroup: opts.group ?? null } : {}),
      dirtyRevision: state.dirtyRevision + 1,
      // A message's Undo button takes back the latest change, so it goes once there is a newer one
      ...(history && offersUndo(state.toastMessage) ? { toastMessage: null } : {}),
      ...opts.extra,
    });
    schedulePersist();
  };

  /** The open timetable, if it can be edited. */
  const editable = (): AcademicYearBinder | null => {
    const ws = get().workspace;
    const b = ws.binders[ws.activeBinderId];
    return b && !b.archived ? b : null;
  };

  const putBinder = (binder: AcademicYearBinder, opts?: Parameters<typeof commit>[1]) => {
    const ws = get().workspace;
    commit({ ...ws, binders: { ...ws.binders, [binder.id]: binder } }, opts);
  };

  const setPrefs = (patch: Partial<PlannerWorkspace['uiPreferences']>) => {
    const ws = get().workspace;
    commit({ ...ws, uiPreferences: { ...ws.uiPreferences, ...patch } }, { history: false });
  };

  return {
    workspace: initialWorkspace,
    hydrated: false,
    locked: false,
    lockedEnvelope: null,
    lockPassphrase: null,

    ...todayNav(initialWorkspace.binders[initialWorkspace.activeBinderId]),
    viewMode: 'binder',
    selectedCell: null,
    toastMessage: null,

    past: [],
    future: [],
    editGroup: null,

    dirtyRevision: 0,
    saveError: null,
    recovery: null,
    heldUnsaved: false,
    localSaveStatus: 'idle',
    lastLocalSavedAt: null,

    flushPersist: async (closing = false) => {
      if (persistTimer) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
      waitingSince = null;
      const st = get();
      if (closing && st.hydrated && !st.locked && !persistBlocked && !st.lockPassphrase && st.dirtyRevision !== savedRev) {
        closingRev = st.dirtyRevision;
        keepClosingCopy(myToken, st.workspace);
      }
      await persistNow(closing);
    },

    hydrate: async () => {
      // Ask the browser not to clear MVPlanner's storage when space runs low (best effort).
      void globalThis.navigator?.storage?.persist?.().catch(() => undefined);
      let stored: unknown;
      try {
        stored = await idbGet(IDB_KEY);
        openClosingStore();
      } catch (err) {
        // Storage can't be read: don't write over it either. The sync file and backups still work.
        console.error('IndexedDB hydrate error:', err);
        persistBlocked = true;
        set({ hydrated: true, saveError: describeStorageError(err), workspace: { ...get().workspace, updatedAt: undefined } });
        return;
      }
      if (!stored) {
        set({ hydrated: true });
        await takeClosingCopies(null);
        return;
      }
      if (isEncryptedEnvelope(stored)) {
        myToken = storedToken(stored);
        set({ hydrated: true, locked: true, lockedEnvelope: stored });
        await takeClosingCopies(stored);
        return;
      }
      const ws = normaliseWorkspace(stored);
      if (ws) {
        loadStored(ws, stored, null);
        await takeClosingCopies(stored);
        return;
      }
      await openWithoutPlans(stored, null);
      await takeClosingCopies(stored);
    },

    hasUnsavedEdits: () => get().heldUnsaved || (get().hydrated && !get().locked && get().dirtyRevision !== savedRev),

    dismissRecovery: () => set({ recovery: null }),

    checkOtherTabs: () => {
      const run = async () => {
        if (!get().hydrated || persistBlocked) return;
        let stored: unknown;
        try {
          stored = await idbGet(IDB_KEY);
        } catch {
          return; // storage can't be read: saving reports it
        }
        const token = storedToken(stored);
        if (!token || token === myToken) return;
        if (!get().locked && get().dirtyRevision !== savedRev) {
          otherTabSaved = true;
          return;
        }
        if (isEncryptedEnvelope(stored)) {
          const passphrase = get().lockPassphrase;
          const rev = get().dirtyRevision;
          const opened = passphrase
            ? await decryptJSON<PlannerWorkspace>(stored, passphrase).then(normaliseWorkspace, () => null)
            : null;
          if (get().dirtyRevision !== rev) otherTabSaved = true; // edited meanwhile
          else if (opened) loadStored(opened, stored, passphrase);
          else lockThisTab(stored);
          return;
        }
        const ws = normaliseWorkspace(stored);
        if (ws) loadStored(ws, stored, null);
      };
      // In the same queue as saves, so it never reads a copy from before this tab's own save
      saveQueue = saveQueue.then(run).catch((err: unknown) => console.error('Could not check other tabs:', err));
      return saveQueue;
    },

    unlockWithPassphrase: async (passphrase: string) => {
      const env = get().lockedEnvelope;
      if (!env) return false;
      try {
        const opened = await decryptJSON<unknown>(env, passphrase);
        const ws = normaliseWorkspace(opened);
        if (ws) loadStored(ws, env, passphrase);
        else await openWithoutPlans(env, passphrase); // the right passphrase, but the plans inside are damaged
        // Copies saved before the lock was on (or before v1.37.2) are locked now
        void relockVersions(null, passphrase).catch((err: unknown) => console.error('Could not lock older Saved versions:', err));
        if (heldEdits) {
          const held = heldEdits;
          heldEdits = null;
          await saveVersion(held, 'before-restore', passphrase).then(
            () => get().showToast('This tab had changes when another tab was locked. That copy is in ⚙ Settings → Saved versions.'),
            () => get().showToast('This tab had changes when another tab was locked, and they could not be saved.'),
          );
          set({ heldUnsaved: false });
        }
        return true;
      } catch {
        return false;
      }
    },

    enableLocalLock: async (passphrase: string) => {
      // Counts as a change, so a linked sync file is rewritten straight away (locked or unlocked to match).
      set((st) => ({
        lockPassphrase: passphrase,
        // No new edit stamp: the timetable itself is unchanged, so another computer's newer copy still wins.
        dirtyRevision: st.dirtyRevision + 1,
      }));
      const rev = get().dirtyRevision;
      await get().flushPersist();
      if (get().locked) return; // another tab locked first, with its own passphrase
      if (savedRev < rev) {
        set({ lockPassphrase: null });
        get().showToast('The passphrase lock is not on: this browser couldn’t save the locked copy.');
        return;
      }
      const older = await relockVersions(null, passphrase).then(() => true, () => false);
      get().showToast(
        older
          ? 'Passphrase lock turned on for this browser.'
          : 'Passphrase lock turned on, but older Saved versions couldn’t be locked. They are tried again each time you unlock.',
      );
    },

    disableLocalLock: async () => {
      const before = get().lockPassphrase;
      removedPassphrase = before;
      // Counts as a change, so a linked sync file is rewritten straight away (locked or unlocked to match).
      set((st) => ({
        lockPassphrase: null,
        // No new edit stamp: the timetable itself is unchanged, so another computer's newer copy still wins.
        dirtyRevision: st.dirtyRevision + 1,
      }));
      const rev = get().dirtyRevision;
      await get().flushPersist();
      removedPassphrase = null;
      if (get().locked) return;
      if (savedRev < rev) {
        set({ lockPassphrase: before });
        get().showToast('The passphrase lock is still on: this browser couldn’t save the unlocked copy.');
        return;
      }
      const older = await relockVersions(before, null).then(() => true, () => false);
      forgetKeys();
      get().showToast(older ? 'Passphrase lock removed.' : 'Passphrase lock removed, but older Saved versions still need the old passphrase.');
    },

    setWeekIndex: (idx) => set({ weekIndex: idx, selectedCell: null, editGroup: null }),
    setPhoneDayIndex: (idx) => set({ phoneDayIndex: idx }),
    setViewMode: (mode) => set({ viewMode: mode }),
    setSelectedCell: (sel) => set({ selectedCell: sel, editGroup: null }),

    setCoverTheme: (coverTheme) => setPrefs({ coverTheme }),
    setBinding: (binding) => setPrefs({ binding }),
    setNoteFont: (noteFont) => setPrefs({ noteFont }),
    setPaperSize: (paperSize) => setPrefs({ paperSize }),
    setTitleLook: (patch) =>
      setPrefs({ titleLook: { ...(get().workspace.uiPreferences.titleLook ?? DEFAULT_TITLE_LOOK), ...patch } }),
    setNotesDisplay: (patch) =>
      setPrefs({ notesDisplay: { ...(get().workspace.uiPreferences.notesDisplay ?? DEFAULT_NOTES_DISPLAY), ...patch } }),

    themePreview: null,
    setThemePreview: (theme) => set({ themePreview: theme }),

    setBinderTheme: (themeId) => {
      const ws = get().workspace;
      const b = ws.binders[ws.activeBinderId];
      if (!b) return;
      const next = { ...b };
      if (themeId === 'default') delete next.themeId;
      else next.themeId = themeId;
      // A look change, not an edit: no undo step (undo keeps the theme you chose).
      commit({ ...ws, binders: { ...ws.binders, [b.id]: next } }, { history: false });
    },

    saveCustomTheme: (theme) => {
      const ws = get().workspace;
      const list = ws.customThemes ?? [];
      const i = list.findIndex((t) => t.id === theme.id);
      const clean = { ...theme, builtIn: undefined };
      delete clean.builtIn;
      const next = i >= 0 ? list.map((t, k) => (k === i ? clean : t)) : [...list, clean].slice(-MAX_CUSTOM_THEMES);
      commit({ ...ws, customThemes: next }, { history: false });
    },

    saveTimerPreset: (cfg) => {
      const ws = get().workspace;
      const list = (ws.timerPresets ?? []).filter((p) => p.name !== cfg.name);
      commit({ ...ws, timerPresets: sanitizeTimerPresets([...list, structuredClone(cfg)]) }, { history: false });
    },

    deleteTimerPreset: (name) => {
      const ws = get().workspace;
      if (!(ws.timerPresets ?? []).some((p) => p.name === name)) return;
      commit({ ...ws, timerPresets: (ws.timerPresets ?? []).filter((p) => p.name !== name) }, { history: false });
    },

    addTimerPresets: (list) => {
      const ws = get().workspace;
      const cur = ws.timerPresets ?? [];
      const next = mergeTimerPresets(cur, list);
      if (next.length === cur.length) return;
      commit({ ...ws, timerPresets: next }, { history: false });
    },

    deleteCustomTheme: (themeId) => {
      const ws = get().workspace;
      const binders = { ...ws.binders };
      for (const [id, b] of Object.entries(binders)) {
        if (b.themeId === themeId) {
          const nb = { ...b };
          delete nb.themeId;
          binders[id] = nb;
        }
      }
      commit(
        { ...ws, binders, customThemes: (ws.customThemes ?? []).filter((t) => t.id !== themeId) },
        { history: false },
      );
    },

    setPrintLook: (themeId, patch) => {
      const prefs = get().workspace.uiPreferences;
      const cur = prefs.printLooks?.[themeId];
      setPrefs({ printLooks: { ...(prefs.printLooks ?? {}), [themeId]: { ...DEFAULT_PRINT_LOOK, ...cur, ...patch } } });
    },

    showToast: (msg) => {
      if (toastTimer) clearTimeout(toastTimer);
      set({ toastMessage: msg });
      toastTimer = setTimeout(() => set({ toastMessage: null }), toastMs(msg));
    },

    updateCellPlan: (date, periodId, patch) => {
      const binder = editable();
      if (!binder) return;
      const key = cellKey(date, periodId);
      const textOnly = Object.keys(patch).length === 1 && 'text' in patch;
      const group = textOnly ? `text:${key}` : null;
      const saved = binder.cellPlans[key];
      // All the words deleted and new ones typed in one go: still the same lesson, in the same ink
      const back = !saved && group && emptied?.group === group && get().editGroup === group ? emptied.look : {};
      const existing: CellPlan = saved ?? { text: '', ink: 'pencil', ...back };
      const updated: CellPlan = { ...existing, ...patch, updatedAt: now() };
      if (updated.text !== existing.text) delete updated.lastYear; // changed words are yours
      const kept = nextCellPlan(updated);
      const nextPlans = { ...binder.cellPlans };
      if (kept) nextPlans[key] = kept;
      else {
        delete nextPlans[key];
        if (saved && group) emptied = { group, look: { ink: saved.ink, ...(saved.seqFrom ? { seqFrom: saved.seqFrom } : {}) } };
      }
      putBinder({ ...binder, cellPlans: nextPlans }, { group });
    },

    endEditGroup: () => set({ editGroup: null }),

    saveEvent: (ev) => {
      const binder = editable();
      if (!binder) return;
      putBinder(withEventSaved(binder, ev, now()));
    },

    deleteEvent: (ev, onlyIso) => {
      const binder = editable();
      if (!binder) return;
      putBinder(onlyIso ? withEventDaySkipped(binder, ev, onlyIso, now()) : withoutEvent(binder, ev.id));
      get().showToast(onlyIso ? `“${ev.title}” taken off that day. ${modKey()}Z to undo.` : `“${ev.title}” deleted. ${modKey()}Z to undo.`);
    },

    moveReplacedLesson: (date, periodId) => {
      const binder = editable();
      if (!binder) return;
      const schedule = resolveSchedule(binder);
      const day = schedule.daysByIso[date];
      const period = binder.periods.find((p) => p.id === periodId);
      const courseId = day && period ? resolveSlot(binder, day, period).courseId : null;
      const res = courseId ? moveReplacedLesson(binder, courseId, date, periodId, schedule) : null;
      if (!res) {
        get().showToast('Nothing to move: no plan here, or no later lesson of this class.');
        return;
      }
      // The last lesson of the year has nowhere to go: keep it in Class View's "Not placed" list.
      const dropped =
        res.droppedPlan && res.droppedKey
          ? [{ id: `up-${Date.now()}-move`, courseId: courseId!, plan: res.droppedPlan, wasKey: res.droppedKey }]
          : [];
      putBinder({ ...binder, cellPlans: res.cellPlans, ...(dropped.length ? { unplaced: [...(binder.unplaced ?? []), ...dropped] } : {}) });
      const [d] = res.toKey.split('__');
      const code = binder.courses[courseId!]?.code ?? '';
      get().showToast(`Moved the ${code} plan to its next lesson (${schedule.daysByIso[d]?.dow ?? ''} ${schedule.daysByIso[d]?.shortDate ?? d}).${dropped.length ? ' The last lesson of the year had no room, so it is in Class View under “Not placed”.' : ''} ${modKey()}Z to undo.`);
    },

    bumpCourseForward: (courseId, date, periodId, scope) => {
      const binder = editable();
      if (!binder) return 0;
      const result = smartBumpForward(binder, courseId, date, periodId, scope);
      if (result.movedCount === 0) {
        get().showToast('No lessons shifted — add a note first or select an earlier slot.');
        return 0;
      }
      // The last lesson of the year has nowhere to go: keep it in Class View's "Not placed" list.
      const dropped =
        result.droppedPlan && result.droppedKey
          ? [{ id: `up-${Date.now()}-bump`, courseId, plan: result.droppedPlan, wasKey: result.droppedKey }]
          : [];
      putBinder({
        ...binder,
        cellPlans: result.nextCellPlans,
        ...(dropped.length ? { unplaced: [...(binder.unplaced ?? []), ...dropped] } : {}),
      });
      const code = binder.courses[courseId]?.code ?? courseId;
      const moved =
        scope === 'next'
          ? `Moved to the next ${code} lesson.`
          : `Moved ${result.movedCount} ${code} lesson${result.movedCount === 1 ? '' : 's'} along (${scope === 'blank' ? 'up to the next blank lesson' : 'all lessons from here'}).`;
      get().showToast(
        dropped.length
          ? `${moved} The last ${code} lesson of the year had no room, so it is in Class View under “Not placed”. ${modKey()}Z to undo.`
          : `${moved} ${modKey()}Z to undo.`,
      );
      return result.movedCount;
    },

    pinCellToWeeklyNotes: (mondayIso, date, periodId, label) => {
      const binder = editable();
      if (!binder) return;
      const key = cellKey(date, periodId);
      const cell = binder.cellPlans[key];
      if (!cell?.text.trim()) return;
      const pinned = !cell.pinNote;
      const cellPlans = { ...binder.cellPlans, [key]: { ...cell, pinNote: pinned, updatedAt: now() } };
      // One undo step for the pin and its note
      const withNote = pinned
        ? addTask(
            { ...binder, cellPlans },
            { text: `${label}: ${cell.text.split('\n')[0]}`, ink: cell.ink, sourceCellKey: key },
          )
        : { ...binder, cellPlans };
      putBinder(withNote);
      if (pinned) get().showToast('Added this callout to your Notes.');
    },

    switchBinder: (binderId) => {
      const ws = get().workspace;
      const target = ws.binders[binderId];
      if (!target) return;
      commit({ ...ws, activeBinderId: binderId }, { history: false, extra: { ...todayNav(target), selectedCell: null } });
    },

    addBinder: (binder, activate = true) => {
      const ws = get().workspace;
      commit(
        {
          ...ws,
          activeBinderId: activate ? binder.id : ws.activeBinderId,
          binders: { ...ws.binders, [binder.id]: binder },
        },
        { extra: { ...(activate ? todayNav(binder) : {}), selectedCell: null } },
      );
    },

    setClassList: (courseId, names) => {
      get().updateActiveBinder((b) => {
        const lists = { ...(b.classLists ?? {}) };
        if (names.length > 0) lists[courseId] = names;
        else delete lists[courseId];
        return { ...b, classLists: lists };
      });
    },

    setSeating: (courseId, seating) => {
      get().updateActiveBinder((b) => withClassTools(b, courseId, { seating }));
    },

    updateActiveBinder: (updater) => {
      const binder = editable();
      if (!binder) return;
      const updated = updater(structuredClone(binder));
      const weeks = resolveSchedule(updated).weeks.length;
      putBinder(updated, { extra: { weekIndex: Math.min(get().weekIndex, Math.max(0, weeks - 1)) } });
    },

    editNotesAndTasks: (updater) => {
      const binder = editable();
      if (!binder) return;
      const next = updater(binder);
      if (next !== binder) putBinder(next);
    },

    toggleArchiveBinder: (binderId) => {
      const target = get().workspace.binders[binderId];
      if (!target) return;
      putBinder({ ...target, archived: !target.archived });
      get().showToast(target.archived ? `Unarchived "${target.title}".` : `Archived "${target.title}" (read-only).`);
    },

    deleteBinder: (binderId, copyKept = true) => {
      const ws = get().workspace;
      if (binderId === DEMO_BINDER_ID) {
        get().showToast('The Demo Timetable always stays, so it can’t be deleted.');
        return;
      }
      if (Object.keys(ws.binders).length <= 1) {
        get().showToast('Cannot delete the last remaining binder.');
        return;
      }
      const binders = { ...ws.binders };
      delete binders[binderId];
      forgetTimetableNames([binderId]);
      const activeBinderId = ws.activeBinderId === binderId ? Object.keys(binders)[0] : ws.activeBinderId;
      commit({ ...ws, activeBinderId, binders }, { extra: { ...todayNav(binders[activeBinderId]), selectedCell: null } });
      get().showToast(`Deleted “${ws.binders[binderId].title}”. ${copyKept ? 'A copy is in Saved versions. ' : 'No copy could be saved. '}${modKey()}Z to undo.`);
    },

    cloneBinderToNewYear: (sourceBinderId, year) => {
      const src = get().workspace.binders[sourceBinderId];
      const cloned = cloneForNewYear(src, year);
      get().addBinder(cloned, true);
      const left = hasStudentNames(src) && !year.keepStudents ? 'lessons, notes, events and student names left out' : 'lessons, notes and events left out';
      get().showToast(`Cloned “${src.title}” to “${year.title}” (${left}).`);
      return cloned.id;
    },

    openFreshDemo: () => {
      const ws = get().workspace;
      const demo = createDemoBinder();
      forgetTimetableNames([DEMO_BINDER_ID]);
      commit(
        { ...ws, activeBinderId: demo.id, binders: { ...ws.binders, [demo.id]: demo } },
        { extra: { ...todayNav(demo), selectedCell: null } },
      );
    },

    deleteAllBinders: () => {
      const ws = get().workspace;
      const removedIds = Object.keys(ws.binders).filter((id) => id !== DEMO_BINDER_ID);
      const removed = removedIds.length;
      forgetTimetableNames(removedIds);
      const demo = createDemoBinder();
      commit(
        { ...ws, activeBinderId: demo.id, binders: { [demo.id]: demo } },
        { extra: { ...todayNav(demo), selectedCell: null } },
      );
      return removed;
    },

    replaceWorkspace: (next) => {
      const state = get();
      const active = next.binders[next.activeBinderId] ?? Object.values(next.binders)[0];
      // Same binder reloaded (e.g. newer copy from a sync) → stay on the page being viewed.
      const sameBinder = !!active && active.id === state.workspace.activeBinderId;
      // Keeps the incoming updatedAt: it says how new this copy is (the sync file compares it).
      // Themes from a file are checked: colours and choices only, never anything else.
      let checked = withMergedNotes(
        next.customThemes !== undefined ? { ...next, customThemes: sanitizeThemeList(next.customThemes) } : next,
      );
      if (checked.timerPresets !== undefined) checked = { ...checked, timerPresets: sanitizeTimerPresets(checked.timerPresets) };
      set({
        workspace: checked,
        themePreview: null,
        ...(sameBinder ? {} : active ? todayNav(active) : NAV_ZERO),
        selectedCell: null,
        past: [],
        future: [],
        editGroup: null,
        dirtyRevision: state.dirtyRevision + 1,
      });
      schedulePersist();
    },

    undo: () => {
      const state = get();
      if (state.past.length === 0) return;
      const binders = keepThemes(state.past[state.past.length - 1], state.workspace.binders);
      const activeBinderId = binders[state.workspace.activeBinderId] ? state.workspace.activeBinderId : Object.keys(binders)[0];
      commit(
        { ...state.workspace, activeBinderId, binders },
        {
          history: false,
          extra: {
            past: state.past.slice(0, -1),
            future: [state.workspace.binders, ...state.future.slice(0, MAX_HISTORY - 1)],
            editGroup: null,
          },
        },
      );
      state.showToast('Undid last edit.');
    },

    redo: () => {
      const state = get();
      if (state.future.length === 0) return;
      const binders = keepThemes(state.future[0], state.workspace.binders);
      const activeBinderId = binders[state.workspace.activeBinderId] ? state.workspace.activeBinderId : Object.keys(binders)[0];
      commit(
        { ...state.workspace, activeBinderId, binders },
        {
          history: false,
          extra: {
            past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
            future: state.future.slice(1),
            editGroup: null,
          },
        },
      );
      state.showToast('Redid edit.');
    },
  };
});

// Another tab saved, or this tab is looked at again (a sleeping tab can miss the message)
if (typeof window !== 'undefined') {
  const check = () => void usePlannerStore.getState().checkOtherTabs();
  tabs?.addEventListener('message', check);
  window.addEventListener('pageshow', check);
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
}

/** Test helper: lets a test start from a clean store. */
export function __resetPersistForTests() {
  persistBlocked = false;
  waitingSince = null;
  closingRev = 0;
  savedRev = 0;
  myToken = null;
  otherTabSaved = false;
  heldEdits = null;
  removedPassphrase = null;
  saveQueue = Promise.resolve();
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = null;
}
