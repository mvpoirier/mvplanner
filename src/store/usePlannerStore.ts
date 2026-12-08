// Zustand workspace store with IndexedDB persistence, Undo/Redo history,
// optional AES-GCM local lock, and multi-year Binder Shelf actions.

import { create } from 'zustand';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import {
  cellKey,
  type AcademicYearBinder,
  type BinderCoverTheme,
  type CellPlan,
  type InkTone,
  type NoteFontMode,
  type BindingStyle,
  type PaperSize,
  type PlannerWorkspace,
  type ViewMode,
  type WeeklyNoteItem,
  type NotesDisplay,
  DEFAULT_NOTES_DISPLAY,
  type TitleLook,
  DEFAULT_TITLE_LOOK,
  type ClassSeating,
  type PlannerEvent,
} from '../types/planner';
import { createDemoBinder, createInitialWorkspace, DEMO_BINDER_ID, withDemoClassLists } from '../presets/demoBinder';
import { smartBumpForward, type BumpScope } from '../engine/smartBumpEngine';
import { locateToday, resolveSchedule, resolveSlot } from '../engine/cycleEngine';
import { moveReplacedLesson, withEventDaySkipped, withEventSaved, withoutEvent } from '../engine/events';
import { scheduleOn } from '../engine/scheduleChanges';
import { todayISO } from '../engine/dateUtils';
import { remapTaskLessons } from '../engine/tasks';
import { modKey } from '../platform/keys';
import { nextCellPlan } from '../engine/clearLessons';
import { sanitizeThemeList, MAX_CUSTOM_THEMES } from '../themes/engine';
import { mergeTimerPresets, sanitizeTimerPresets, type TimerConfig } from '../engine/testTimer';
import { DEFAULT_PRINT_LOOK, type PrintLook, type ThemeDef } from '../themes/types';
import { withClassTools } from '../engine/classroomTools';
import {
  decryptJSON,
  encryptJSON,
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
  recovery: { at: string } | null;

  // Lifecycle & persistence
  hydrate: () => Promise<void>;
  unlockWithPassphrase: (passphrase: string) => Promise<boolean>;
  enableLocalLock: (passphrase: string) => Promise<void>;
  disableLocalLock: () => Promise<void>;
  dismissRecovery: () => void;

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
  addWeeklyNote: (mondayIso: string, text: string, ink?: InkTone, sourceCellKey?: string) => void;
  updateWeeklyNote: (mondayIso: string, noteId: string, text: string, ink?: InkTone) => void;
  deleteWeeklyNote: (mondayIso: string, noteId: string) => void;
  pinCellToWeeklyNotes: (mondayIso: string, date: string, periodId: string, label: string) => void;

  // Multi-year Binder Shelf
  switchBinder: (binderId: string) => void;
  addBinder: (binder: AcademicYearBinder, activate?: boolean) => void;
  updateActiveBinder: (updater: (b: AcademicYearBinder) => AcademicYearBinder) => void;
  /** Tasks and pinned notes: a quick change that doesn't touch the timetable (one undo step). */
  editNotesAndTasks: (updater: (b: AcademicYearBinder) => AcademicYearBinder) => void;
  setNotesTab: (tab: 'notes' | 'tasks') => void;
  /** Tools panel: the student names for one class. */
  setClassList: (courseId: string, names: string[]) => void;
  /** Tools: locks and own table sizes for one class. */
  setSeating: (courseId: string, seating: ClassSeating) => void;
  toggleArchiveBinder: (binderId: string) => void;
  deleteBinder: (binderId: string) => void;
  cloneBinderToNewYear: (sourceBinderId: string, newTitle: string, startDate: string, endDate: string, firstCycleDate: string) => string;
  /** Opens a fresh Demo Timetable on this week (with its help notes) and makes it the active one. */
  openFreshDemo: () => void;
  /** Removes every timetable except the Demo Timetable, which opens fresh on this week. */
  deleteAllBinders: () => number;

  // Workspace replacement & sync
  replaceWorkspace: (next: PlannerWorkspace) => void;
  localSaveStatus: 'idle' | 'saving' | 'saved';
  lastLocalSavedAt: string | null;
  flushPersist: () => Promise<void>;

  // Undo / Redo
  undo: () => void;
  redo: () => void;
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
  if (ids.length === 0) return null;
  const activeBinderId = ws.binders[ws.activeBinderId] ? ws.activeBinderId : ids[0];
  const out: PlannerWorkspace = { ...ws, activeBinderId };
  if (ws.customThemes !== undefined) out.customThemes = sanitizeThemeList(ws.customThemes);
  if (ws.timerPresets !== undefined) out.timerPresets = sanitizeTimerPresets(ws.timerPresets);
  return withDemoClassLists(out);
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
let toastTimer: ReturnType<typeof setTimeout> | null = null;
/** While unreadable data is being kept aside, nothing is written over the main key until it is. */
let persistBlocked = false;

function describeStorageError(err: unknown): string {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  if (name === 'QuotaExceededError') return 'This browser’s storage for MVPlanner is full.';
  if (name === 'InvalidStateError' || name === 'UnknownError') return 'This browser blocked MVPlanner’s storage (private window?).';
  return 'This browser couldn’t save MVPlanner’s data.';
}

/** Open on the week (and phone-view weekday) containing today. */
function todayNav(binder: AcademicYearBinder): { weekIndex: number; phoneDayIndex: number } {
  const pos = locateToday(resolveSchedule(binder), todayISO());
  return { weekIndex: pos.weekIndex, phoneDayIndex: pos.dayIndex };
}

const NAV_ZERO = { weekIndex: 0, phoneDayIndex: 0 };
const now = () => new Date().toISOString();

/**
 * The save stamp for a new edit: now, but never older than the copy it was made on. A computer
 * whose clock runs a little behind another's would otherwise stamp its edit "older" than the copy
 * it loaded, and the sync file would see a false "older copy".
 */
export function editStamp(previous: string | undefined, at: string = now()): string {
  const prev = previous ? Date.parse(previous) : NaN;
  if (Number.isNaN(prev) || Date.parse(at) > prev) return at;
  return new Date(prev + 1).toISOString();
}

const initialWorkspace = createInitialWorkspace();

export const usePlannerStore = create<PlannerState>((set, get) => {
  /** Saves to IndexedDB now (encrypted when the passphrase lock is on). */
  const persistNow = async (workspace: PlannerWorkspace, passphrase: string | null) => {
    if (persistBlocked) {
      set({ localSaveStatus: 'idle' });
      return;
    }
    try {
      await idbSet(IDB_KEY, passphrase ? await encryptJSON(workspace, passphrase) : workspace);
      set({ localSaveStatus: 'saved', lastLocalSavedAt: now(), saveError: null });
    } catch (err) {
      console.error('Failed to persist workspace to IndexedDB:', err);
      const first = get().saveError === null;
      set({ localSaveStatus: 'idle', saveError: describeStorageError(err) });
      if (first) get().showToast(`Not saved: ${describeStorageError(err)} Download a backup from ☰ → Sync & backup.`);
    }
  };

  const schedulePersist = () => {
    if (persistTimer) clearTimeout(persistTimer);
    set({ localSaveStatus: 'saving' });
    persistTimer = setTimeout(() => {
      persistTimer = null;
      const { workspace, lockPassphrase } = get();
      void persistNow(workspace, lockPassphrase);
    }, 250);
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

  const setNotes = (b: AcademicYearBinder, mondayIso: string, list: WeeklyNoteItem[]) =>
    putBinder({ ...b, weeklyNotes: { ...b.weeklyNotes, [mondayIso]: list } });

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
    localSaveStatus: 'idle',
    lastLocalSavedAt: null,

    flushPersist: async () => {
      if (persistTimer) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
      const { workspace, lockPassphrase } = get();
      await persistNow(workspace, lockPassphrase);
    },

    hydrate: async () => {
      // Ask the browser not to clear MVPlanner's storage when space runs low (best effort).
      void globalThis.navigator?.storage?.persist?.().catch(() => undefined);
      let stored: unknown;
      try {
        stored = await idbGet(IDB_KEY);
      } catch (err) {
        // Storage can't be read: don't write over it either. The sync file and backups still work.
        console.error('IndexedDB hydrate error:', err);
        persistBlocked = true;
        set({ hydrated: true, saveError: describeStorageError(err), workspace: { ...get().workspace, updatedAt: undefined } });
        return;
      }
      if (!stored) {
        set({ hydrated: true });
        return;
      }
      if (isEncryptedEnvelope(stored)) {
        set({ hydrated: true, locked: true, lockedEnvelope: stored });
        return;
      }
      const ws = normaliseWorkspace(stored);
      if (ws) {
        set({ workspace: ws, hydrated: true, ...todayNav(ws.binders[ws.activeBinderId]) });
        return;
      }
      // Unreadable: keep it aside before anything can be saved over it.
      const at = now();
      persistBlocked = true;
      try {
        await idbSet(RECOVERY_IDB_KEY, { at, data: stored });
        persistBlocked = false;
      } catch (err) {
        console.error('Could not keep the unreadable data aside:', err);
        set({ saveError: describeStorageError(err) });
      }
      // A linked sync file must win over the demo that opens instead.
      set({ hydrated: true, recovery: { at }, workspace: { ...get().workspace, updatedAt: undefined } });
    },

    dismissRecovery: () => set({ recovery: null }),

    unlockWithPassphrase: async (passphrase: string) => {
      const env = get().lockedEnvelope;
      if (!env) return false;
      try {
        const ws = normaliseWorkspace(await decryptJSON<PlannerWorkspace>(env, passphrase));
        if (!ws) return false;
        set({
          workspace: ws,
          locked: false,
          lockedEnvelope: null,
          lockPassphrase: passphrase,
          ...todayNav(ws.binders[ws.activeBinderId]),
        });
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
      await get().flushPersist();
      get().showToast('Passphrase lock turned on for this browser.');
    },

    disableLocalLock: async () => {
      // Counts as a change, so a linked sync file is rewritten straight away (locked or unlocked to match).
      set((st) => ({
        lockPassphrase: null,
        // No new edit stamp: the timetable itself is unchanged, so another computer's newer copy still wins.
        dirtyRevision: st.dirtyRevision + 1,
      }));
      await get().flushPersist();
      get().showToast('Passphrase lock removed.');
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
      toastTimer = setTimeout(() => set({ toastMessage: null }), 3200);
    },

    updateCellPlan: (date, periodId, patch) => {
      const binder = editable();
      if (!binder) return;
      const key = cellKey(date, periodId);
      const existing = binder.cellPlans[key] ?? { text: '', ink: 'pencil' as InkTone };
      const kept = nextCellPlan({ ...existing, ...patch, updatedAt: now() });
      const nextPlans = { ...binder.cellPlans };
      if (kept) nextPlans[key] = kept;
      else delete nextPlans[key];
      const textOnly = Object.keys(patch).length === 1 && 'text' in patch;
      putBinder({ ...binder, cellPlans: nextPlans }, { group: textOnly ? `text:${key}` : null });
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
      putBinder(remapTaskLessons({ ...binder, cellPlans: res.cellPlans }, courseId!, res.lessonMoves));
      const [d] = res.toKey.split('__');
      const code = binder.courses[courseId!]?.code ?? '';
      get().showToast(`Moved the ${code} plan to its next lesson (${schedule.daysByIso[d]?.dow ?? ''} ${schedule.daysByIso[d]?.shortDate ?? d}). ${modKey()}Z to undo.`);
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
      putBinder(
        remapTaskLessons(
          {
            ...binder,
            cellPlans: result.nextCellPlans,
            ...(dropped.length ? { unplaced: [...(binder.unplaced ?? []), ...dropped] } : {}),
          },
          courseId,
          result.lessonMoves ?? [],
        ),
      );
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

    addWeeklyNote: (mondayIso, text, ink = 'pencil', sourceCellKey) => {
      const binder = editable();
      if (!binder || !text.trim()) return;
      const item: WeeklyNoteItem = {
        id: `wn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: text.trim(),
        ink,
        sourceCellKey,
      };
      setNotes(binder, mondayIso, [...(binder.weeklyNotes[mondayIso] ?? []), item]);
    },

    updateWeeklyNote: (mondayIso, noteId, text, ink) => {
      const binder = editable();
      if (!binder) return;
      const list = (binder.weeklyNotes[mondayIso] ?? []).map((n) =>
        n.id === noteId ? { ...n, text, ink: ink ?? n.ink } : n,
      );
      setNotes(binder, mondayIso, list);
    },

    deleteWeeklyNote: (mondayIso, noteId) => {
      const binder = editable();
      if (!binder) return;
      setNotes(binder, mondayIso, (binder.weeklyNotes[mondayIso] ?? []).filter((n) => n.id !== noteId));
    },

    pinCellToWeeklyNotes: (mondayIso, date, periodId, label) => {
      const binder = editable();
      if (!binder) return;
      const key = cellKey(date, periodId);
      const cell = binder.cellPlans[key];
      if (!cell?.text.trim()) return;
      const pinned = !cell.pinNote;
      const cellPlans = { ...binder.cellPlans, [key]: { ...cell, pinNote: pinned, updatedAt: now() } };
      const weeklyNotes = pinned
        ? {
            ...binder.weeklyNotes,
            [mondayIso]: [
              ...(binder.weeklyNotes[mondayIso] ?? []),
              {
                id: `wn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                text: `${label}: ${cell.text.split('\n')[0]}`,
                ink: cell.ink,
                sourceCellKey: key,
              },
            ],
          }
        : binder.weeklyNotes;
      // One undo step for the pin and its note
      putBinder({ ...binder, cellPlans, weeklyNotes });
      if (pinned) get().showToast('Pinned callout to right-page NOTES.');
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

    setNotesTab: (tab) => setPrefs({ notesTab: tab }),

    toggleArchiveBinder: (binderId) => {
      const target = get().workspace.binders[binderId];
      if (!target) return;
      putBinder({ ...target, archived: !target.archived });
      get().showToast(target.archived ? `Unarchived "${target.title}".` : `Archived "${target.title}" (read-only).`);
    },

    deleteBinder: (binderId) => {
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
      const activeBinderId = ws.activeBinderId === binderId ? Object.keys(binders)[0] : ws.activeBinderId;
      commit({ ...ws, activeBinderId, binders }, { extra: { ...todayNav(binders[activeBinderId]), selectedCell: null } });
      get().showToast(`Deleted “${ws.binders[binderId].title}”. A copy is in Saved versions. ${modKey()}Z to undo.`);
    },

    cloneBinderToNewYear: (sourceBinderId, newTitle, startDate, endDate, firstCycleDate) => {
      const src = get().workspace.binders[sourceBinderId];
      const id = `binder-${Date.now()}`;
      // The new year starts from the timetable in force at the end of this one
      const latest = scheduleOn(src, src.endDate);
      const cloned: AcademicYearBinder = {
        ...structuredClone(src),
        cycleGrid: structuredClone(latest.cycleGrid),
        cycleLetters: [...latest.cycleLetters],
        scheduleChanges: [],
        unplaced: [],
        demoWeek: undefined,
        id,
        title: newTitle,
        schoolLabel: newTitle.slice(0, 14),
        archived: false,
        startDate,
        endDate,
        firstCycleDate,
        exceptions: [],
        recurringRules: [],
        cellPlans: {},
        weeklyNotes: {},
        // Last year's to-dos, pinned notes and dated events don't carry over; your task categories do.
        tasks: [],
        pinnedNotes: [],
        events: [],
        createdAt: now(),
      };
      get().addBinder(cloned, true);
      get().showToast(`Cloned "${src.title}" → "${newTitle}" (lessons, tasks, notes and events cleared).`);
      return id;
    },

    openFreshDemo: () => {
      const ws = get().workspace;
      const demo = createDemoBinder();
      commit(
        { ...ws, activeBinderId: demo.id, binders: { ...ws.binders, [demo.id]: demo } },
        { extra: { ...todayNav(demo), selectedCell: null } },
      );
    },

    deleteAllBinders: () => {
      const ws = get().workspace;
      const removed = Object.keys(ws.binders).filter((id) => id !== DEMO_BINDER_ID).length;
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
      let checked = next.customThemes !== undefined ? { ...next, customThemes: sanitizeThemeList(next.customThemes) } : next;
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

/** Test helper: lets a test start from a clean store. */
export function __resetPersistForTests() {
  persistBlocked = false;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = null;
}
