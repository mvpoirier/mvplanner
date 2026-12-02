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
} from '../types/planner';
import { createDemoBinder, createInitialWorkspace, DEMO_BINDER_ID, withDemoClassLists } from '../presets/demoBinder';
import { smartBumpForward, type BumpScope } from '../engine/smartBumpEngine';
import { locateToday, resolveSchedule } from '../engine/cycleEngine';
import { scheduleOn } from '../engine/scheduleChanges';
import { todayISO } from '../engine/dateUtils';
import { nextCellPlan } from '../engine/clearLessons';
import {
  decryptJSON,
  encryptJSON,
  isEncryptedEnvelope,
  type EncryptedEnvelope,
} from './cryptoLock';

const IDB_KEY = 'mvplanner_workspace_v1';
const MAX_HISTORY = 40;

export interface SelectedCell {
  date: string;
  periodId: string;
}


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
  past: Record<string, AcademicYearBinder>[];
  future: Record<string, AcademicYearBinder>[];

  dirtyRevision: number;

  // Lifecycle & persistence
  hydrate: () => Promise<void>;
  unlockWithPassphrase: (passphrase: string) => Promise<boolean>;
  enableLocalLock: (passphrase: string) => Promise<void>;
  disableLocalLock: () => Promise<void>;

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
  showToast: (msg: string) => void;

  // Cell & note editing
  updateCellPlan: (date: string, periodId: string, patch: Partial<CellPlan>) => void;
  bumpCourseForward: (courseId: string, date: string, periodId: string, scope: BumpScope) => number;
  addWeeklyNote: (mondayIso: string, text: string, ink?: InkTone, sourceCellKey?: string) => void;
  updateWeeklyNote: (mondayIso: string, noteId: string, text: string, ink?: InkTone) => void;
  deleteWeeklyNote: (mondayIso: string, noteId: string) => void;
  pinCellToWeeklyNotes: (mondayIso: string, date: string, periodId: string, label: string) => void;

  // Multi-year Binder Shelf
  switchBinder: (binderId: string) => void;
  addBinder: (binder: AcademicYearBinder, activate?: boolean) => void;
  updateActiveBinder: (updater: (b: AcademicYearBinder) => AcademicYearBinder) => void;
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

let persistTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

async function persistNow(
  workspace: PlannerWorkspace,
  passphrase: string | null,
  onDone?: () => void,
) {
  try {
    if (passphrase) {
      const env = await encryptJSON(workspace, passphrase);
      await idbSet(IDB_KEY, env);
    } else {
      await idbSet(IDB_KEY, workspace);
    }
    onDone?.();
  } catch (err) {
    console.error('Failed to persist workspace to IndexedDB:', err);
  }
}

function schedulePersist(
  workspace: PlannerWorkspace,
  passphrase: string | null,
  onDone?: () => void,
) {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void persistNow(workspace, passphrase, onDone);
  }, 250);
}

/** Open on the week (and phone-view weekday) containing today. */
function todayNav(binder: AcademicYearBinder): { weekIndex: number; phoneDayIndex: number } {
  const pos = locateToday(resolveSchedule(binder), todayISO());
  return { weekIndex: pos.weekIndex, phoneDayIndex: pos.dayIndex };
}

const NAV_ZERO = { weekIndex: 0, phoneDayIndex: 0 };

const initialWorkspace = createInitialWorkspace();

export const usePlannerStore = create<PlannerState>((set, get) => ({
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

  dirtyRevision: 0,
  localSaveStatus: 'idle',
  lastLocalSavedAt: null,

  flushPersist: async () => {
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    const { workspace, lockPassphrase } = get();
    set({ localSaveStatus: 'saving' });
    await persistNow(workspace, lockPassphrase, () => {
      set({ localSaveStatus: 'saved', lastLocalSavedAt: new Date().toISOString() });
    });
  },

  hydrate: async () => {
    try {
      const stored = await idbGet(IDB_KEY);
      if (!stored) {
        set({ hydrated: true });
        return;
      }
      if (isEncryptedEnvelope(stored)) {
        set({ hydrated: true, locked: true, lockedEnvelope: stored });
        return;
      }
      const raw = stored as PlannerWorkspace;
      const ws = raw?.binders ? withDemoClassLists(raw) : raw;
      if (ws && ws.schemaVersion === 1 && ws.binders && ws.activeBinderId && ws.binders[ws.activeBinderId]) {
        const active = ws.binders[ws.activeBinderId];
        set({
          workspace: ws,
          hydrated: true,
          ...todayNav(active),
        });
      } else {
        set({ hydrated: true });
      }
    } catch (err) {
      console.error('IndexedDB hydrate error:', err);
      set({ hydrated: true });
    }
  },

  unlockWithPassphrase: async (passphrase: string) => {
    const env = get().lockedEnvelope;
    if (!env) return false;
    try {
      const ws = await decryptJSON<PlannerWorkspace>(env, passphrase);
      const active = ws.binders[ws.activeBinderId] ?? Object.values(ws.binders)[0];
      set({
        workspace: ws,
        locked: false,
        lockedEnvelope: null,
        lockPassphrase: passphrase,
        ...(active ? todayNav(active) : NAV_ZERO),
      });
      return true;
    } catch {
      return false;
    }
  },

  enableLocalLock: async (passphrase: string) => {
    const ws = get().workspace;
    const env = await encryptJSON(ws, passphrase);
    await idbSet(IDB_KEY, env);
    set({ lockPassphrase: passphrase });
    get().showToast('AES-GCM passphrase lock enabled for this browser.');
  },

  disableLocalLock: async () => {
    const ws = get().workspace;
    await idbSet(IDB_KEY, ws);
    set({ lockPassphrase: null });
    get().showToast('Local passphrase lock removed.');
  },

  setWeekIndex: (idx) => set({ weekIndex: idx, selectedCell: null }),
  setPhoneDayIndex: (idx) => set({ phoneDayIndex: idx }),
  setViewMode: (mode) => set({ viewMode: mode }),
  setSelectedCell: (sel) => set({ selectedCell: sel }),

  setCoverTheme: (coverTheme) => {
    const next: PlannerWorkspace = {
      ...get().workspace,
      uiPreferences: { ...get().workspace.uiPreferences, coverTheme },
      updatedAt: new Date().toISOString(),
    };
    set({ workspace: next, dirtyRevision: get().dirtyRevision + 1 });
    schedulePersist(next, get().lockPassphrase);
  },

  setBinding: (binding) => {
    const next: PlannerWorkspace = {
      ...get().workspace,
      uiPreferences: { ...get().workspace.uiPreferences, binding },
      updatedAt: new Date().toISOString(),
    };
    set({ workspace: next, dirtyRevision: get().dirtyRevision + 1 });
    schedulePersist(next, get().lockPassphrase);
  },
  setNoteFont: (noteFont) => {
    const next: PlannerWorkspace = {
      ...get().workspace,
      uiPreferences: { ...get().workspace.uiPreferences, noteFont },
      updatedAt: new Date().toISOString(),
    };
    set({ workspace: next, dirtyRevision: get().dirtyRevision + 1 });
    schedulePersist(next, get().lockPassphrase);
  },

  setTitleLook: (patch) => {
    const ws = get().workspace;
    const current = ws.uiPreferences.titleLook ?? DEFAULT_TITLE_LOOK;
    const next: PlannerWorkspace = {
      ...ws,
      uiPreferences: { ...ws.uiPreferences, titleLook: { ...current, ...patch } },
      updatedAt: new Date().toISOString(),
    };
    set({ workspace: next, dirtyRevision: get().dirtyRevision + 1 });
    schedulePersist(next, get().lockPassphrase);
  },
  setNotesDisplay: (patch) => {
    const ws = get().workspace;
    const current = ws.uiPreferences.notesDisplay ?? DEFAULT_NOTES_DISPLAY;
    const next: PlannerWorkspace = {
      ...ws,
      uiPreferences: { ...ws.uiPreferences, notesDisplay: { ...current, ...patch } },
      updatedAt: new Date().toISOString(),
    };
    set({ workspace: next, dirtyRevision: get().dirtyRevision + 1 });
    schedulePersist(next, get().lockPassphrase);
  },

  setPaperSize: (paperSize) => {
    const next: PlannerWorkspace = {
      ...get().workspace,
      uiPreferences: { ...get().workspace.uiPreferences, paperSize },
      updatedAt: new Date().toISOString(),
    };
    set({ workspace: next, dirtyRevision: get().dirtyRevision + 1 });
    schedulePersist(next, get().lockPassphrase);
  },

  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: msg });
    toastTimer = setTimeout(() => set({ toastMessage: null }), 3200);
  },

  updateCellPlan: (date, periodId, patch) => {
    const state = get();
    const binder = state.workspace.binders[state.workspace.activeBinderId];
    if (!binder || binder.archived) return;

    const key = cellKey(date, periodId);
    const existing = binder.cellPlans[key] ?? { text: '', ink: 'pencil' as InkTone };
    const updated: CellPlan = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };

    const nextPlans = { ...binder.cellPlans };
    const kept = nextCellPlan(updated);
    if (kept) nextPlans[key] = kept;
    else delete nextPlans[key];

    const nextBinders = {
      ...state.workspace.binders,
      [binder.id]: { ...binder, cellPlans: nextPlans },
    };
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      binders: nextBinders,
      updatedAt: new Date().toISOString(),
    };

    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      dirtyRevision: state.dirtyRevision + 1,
      localSaveStatus: 'saving',
    });
    schedulePersist(nextWs, state.lockPassphrase, () => {
      set({ localSaveStatus: 'saved', lastLocalSavedAt: new Date().toISOString() });
    });
  },

  bumpCourseForward: (courseId, date, periodId, scope) => {
    const state = get();
    const binder = state.workspace.binders[state.workspace.activeBinderId];
    if (!binder || binder.archived) return 0;

    const result = smartBumpForward(binder, courseId, date, periodId, scope);
    if (result.movedCount === 0) {
      state.showToast('No lessons shifted — add a note first or select an earlier slot.');
      return 0;
    }

    const nextBinders = {
      ...state.workspace.binders,
      [binder.id]: { ...binder, cellPlans: result.nextCellPlans },
    };
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      binders: nextBinders,
      updatedAt: new Date().toISOString(),
    };

    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
    const code = binder.courses[courseId]?.code ?? courseId;
    state.showToast(
      scope === 'next'
        ? `Moved to the next ${code} lesson. ⌘Z to undo.`
        : `Moved ${result.movedCount} ${code} lesson${result.movedCount === 1 ? '' : 's'} along (${scope === 'blank' ? 'up to the next blank lesson' : 'all lessons from here'}). ⌘Z to undo.`,
    );
    return result.movedCount;
  },

  addWeeklyNote: (mondayIso, text, ink = 'pencil', sourceCellKey) => {
    const state = get();
    const binder = state.workspace.binders[state.workspace.activeBinderId];
    if (!binder || binder.archived || !text.trim()) return;

    const item: WeeklyNoteItem = {
      id: `wn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: text.trim(),
      ink,
      sourceCellKey,
    };
    const existing = binder.weeklyNotes[mondayIso] ?? [];
    const nextBinders = {
      ...state.workspace.binders,
      [binder.id]: {
        ...binder,
        weeklyNotes: { ...binder.weeklyNotes, [mondayIso]: [...existing, item] },
      },
    };
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      binders: nextBinders,
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
  },

  updateWeeklyNote: (mondayIso, noteId, text, ink) => {
    const state = get();
    const binder = state.workspace.binders[state.workspace.activeBinderId];
    if (!binder || binder.archived) return;
    const existing = binder.weeklyNotes[mondayIso] ?? [];
    const nextList = existing.map((n) =>
      n.id === noteId ? { ...n, text, ink: ink ?? n.ink } : n,
    );
    const nextBinders = {
      ...state.workspace.binders,
      [binder.id]: {
        ...binder,
        weeklyNotes: { ...binder.weeklyNotes, [mondayIso]: nextList },
      },
    };
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      binders: nextBinders,
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
  },

  deleteWeeklyNote: (mondayIso, noteId) => {
    const state = get();
    const binder = state.workspace.binders[state.workspace.activeBinderId];
    if (!binder || binder.archived) return;
    const existing = binder.weeklyNotes[mondayIso] ?? [];
    const nextList = existing.filter((n) => n.id !== noteId);
    const nextBinders = {
      ...state.workspace.binders,
      [binder.id]: {
        ...binder,
        weeklyNotes: { ...binder.weeklyNotes, [mondayIso]: nextList },
      },
    };
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      binders: nextBinders,
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
  },

  pinCellToWeeklyNotes: (mondayIso, date, periodId, label) => {
    const state = get();
    const binder = state.workspace.binders[state.workspace.activeBinderId];
    if (!binder || binder.archived) return;
    const key = cellKey(date, periodId);
    const cell = binder.cellPlans[key];
    if (!cell?.text.trim()) return;

    const alreadyPinned = Boolean(cell.pinNote);
    state.updateCellPlan(date, periodId, { pinNote: !alreadyPinned });

    if (!alreadyPinned) {
      const firstLine = cell.text.split('\n')[0];
      state.addWeeklyNote(mondayIso, `${label}: ${firstLine}`, cell.ink, key);
      state.showToast('Pinned callout to right-page NOTES.');
    }
  },

  switchBinder: (binderId) => {
    const state = get();
    const target = state.workspace.binders[binderId];
    if (!target) return;
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      activeBinderId: binderId,
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      ...todayNav(target),
      selectedCell: null,
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
  },

  addBinder: (binder, activate = true) => {
    const state = get();
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      activeBinderId: activate ? binder.id : state.workspace.activeBinderId,
      binders: { ...state.workspace.binders, [binder.id]: binder },
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      ...(activate ? todayNav(binder) : {}),
      selectedCell: null,
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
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
    get().updateActiveBinder((b) => {
      const all = { ...(b.seating ?? {}) };
      const empty = !seating.sizes?.length && !Object.keys(seating.locks ?? {}).length;
      if (empty) delete all[courseId];
      else all[courseId] = seating;
      return { ...b, seating: all };
    });
  },

  updateActiveBinder: (updater) => {
    const state = get();
    const binder = state.workspace.binders[state.workspace.activeBinderId];
    if (!binder || binder.archived) return;
    const updated = updater(structuredClone(binder));
    const nextBinders = { ...state.workspace.binders, [binder.id]: updated };
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      binders: nextBinders,
      updatedAt: new Date().toISOString(),
    };
    const sched = resolveSchedule(updated);
    const clampedWeek = Math.min(state.weekIndex, Math.max(0, sched.weeks.length - 1));
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      weekIndex: clampedWeek,
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
  },

  toggleArchiveBinder: (binderId) => {
    const state = get();
    const target = state.workspace.binders[binderId];
    if (!target) return;
    const nextBinders = {
      ...state.workspace.binders,
      [binderId]: { ...target, archived: !target.archived },
    };
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      binders: nextBinders,
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
    state.showToast(target.archived ? `Unarchived "${target.title}".` : `Archived "${target.title}" (read-only).`);
  },

  deleteBinder: (binderId) => {
    const state = get();
    if (binderId === DEMO_BINDER_ID) {
      state.showToast('The Demo Timetable always stays, so it can’t be deleted.');
      return;
    }
    const ids = Object.keys(state.workspace.binders);
    if (ids.length <= 1) {
      state.showToast('Cannot delete the last remaining binder.');
      return;
    }
    const nextBinders = { ...state.workspace.binders };
    delete nextBinders[binderId];
    const nextActiveId =
      state.workspace.activeBinderId === binderId
        ? Object.keys(nextBinders)[0]
        : state.workspace.activeBinderId;
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      activeBinderId: nextActiveId,
      binders: nextBinders,
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      ...todayNav(nextBinders[nextActiveId]),
      selectedCell: null,
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
  },

  cloneBinderToNewYear: (sourceBinderId, newTitle, startDate, endDate, firstCycleDate) => {
    const state = get();
    const src = state.workspace.binders[sourceBinderId];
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
      createdAt: new Date().toISOString(),
    };
    state.addBinder(cloned, true);
    state.showToast(`Cloned "${src.title}" → "${newTitle}" (lesson notes cleared).`);
    return id;
  },

  openFreshDemo: () => {
    const state = get();
    const demo = createDemoBinder();
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      activeBinderId: demo.id,
      binders: { ...state.workspace.binders, [demo.id]: demo },
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      ...todayNav(demo),
      selectedCell: null,
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
  },

  deleteAllBinders: () => {
    const state = get();
    const removed = Object.keys(state.workspace.binders).filter((id) => id !== DEMO_BINDER_ID).length;
    const demo = createDemoBinder();
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      activeBinderId: demo.id,
      binders: { [demo.id]: demo },
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: [],
      ...todayNav(demo),
      selectedCell: null,
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
    return removed;
  },

  replaceWorkspace: (next) => {
    const state = get();
    const active = next.binders[next.activeBinderId] ?? Object.values(next.binders)[0];
    // Same binder reloaded (e.g. newer copy from a sync) → stay on the page being viewed.
    const sameBinder = !!active && active.id === state.workspace.activeBinderId;
    set({
      workspace: next,
      ...(sameBinder ? {} : active ? todayNav(active) : NAV_ZERO),
      selectedCell: null,
      past: [],
      future: [],
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(next, state.lockPassphrase);
  },


  undo: () => {
    const state = get();
    if (state.past.length === 0) return;
    const prevBinders = state.past[state.past.length - 1];
    const activeId = prevBinders[state.workspace.activeBinderId]
      ? state.workspace.activeBinderId
      : Object.keys(prevBinders)[0];
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      activeBinderId: activeId,
      binders: prevBinders,
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: state.past.slice(0, -1),
      future: [state.workspace.binders, ...state.future.slice(0, MAX_HISTORY - 1)],
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
    state.showToast('Undid last edit.');
  },

  redo: () => {
    const state = get();
    if (state.future.length === 0) return;
    const nextBinders = state.future[0];
    const activeId = nextBinders[state.workspace.activeBinderId]
      ? state.workspace.activeBinderId
      : Object.keys(nextBinders)[0];
    const nextWs: PlannerWorkspace = {
      ...state.workspace,
      activeBinderId: activeId,
      binders: nextBinders,
      updatedAt: new Date().toISOString(),
    };
    set({
      workspace: nextWs,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.workspace.binders],
      future: state.future.slice(1),
      dirtyRevision: state.dirtyRevision + 1,
    });
    schedulePersist(nextWs, state.lockPassphrase);
    state.showToast('Redid edit.');
  },
}));
