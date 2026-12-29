import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Lock, Redo2, Undo2 } from 'lucide-react';
import { usePlannerStore } from './store/usePlannerStore';
import { adjacentLessonKey, locateToday, resolveSchedule, resolveSlot } from './engine/cycleEngine';
import { todayISO } from './engine/dateUtils';
import { pruneOldAbsent } from './services/deviceNames';
import { SidePanel } from './components/SidePanel';
import { BinderSpread } from './components/BinderSpread';
import { FlatGridView } from './components/FlatGridView';
import { refocusCell } from './components/TimetableTable';
import { PhoneApp } from './components/phone/PhoneApp';
import { FloatingEditBar, type ActiveEditTarget } from './components/FloatingEditBar';
import { BinderShelfModal } from './components/BinderShelfModal';
import { SetupDrawer } from './components/SetupDrawer';
import { FileSyncDrawer } from './components/FileSyncDrawer';
import { SearchBox } from './components/SearchBox';
import { useSmallWindow } from './hooks/useSmallWindow';
import { cellFromKeys, moveCell } from './components/cellKeys';
import { isMoveKey } from './engine/cellMove';
import './store/textSize';
import { RemindersDrawer } from './components/RemindersDrawer';
import { EventEditor, EventsList } from './components/EventEditor';
import { PastePrompt, copyCell, copyWeekOf, pasteAt } from './components/LessonClipboard';
import { allEvents, draftEvent } from './engine/events';
import { parseCellKey, type PlannerEvent } from './types/planner';
import { SequencePrompt } from './components/SequencePrompt';
import { UnitPlannerModal } from './components/UnitPlannerModal';
import { findSequenceStart } from './engine/richText';
import {
  fillSequence,
  removeUnit,
  removeWholeSequence,
  sequenceAlreadyFilled,
} from './engine/unitsAndSequences';
import { SyncStatusChip } from './components/SyncStatusChip';
import { syncLinkView } from './services/syncLinkInfo';
import type { SearchHit } from './engine/search';
import { useLocalFileSync } from './hooks/useLocalFileSync';
import { useDesktopApp } from './hooks/useDesktopApp';
import { isAway, useToday } from './hooks/useToday';
import { captureSpread } from './components/PageTurn';
import { ClearLessonsModal } from './components/ClearLessonsModal';
import { ClassViewModal } from './components/ClassViewModal';
import { ToPlanDrawer } from './components/ToPlanDrawer';
import { TwoClassesModal } from './components/TwoClassesModal';
import { LastYearBar, LastYearModal } from './components/LastYear';
import { SavedVersionsModal } from './components/SavedVersionsModal';
import { ensureDailyVersion, localDay } from './services/savedVersions';
import type { PanelTool, PhoneLayout } from './components/SidePanel';
import { isModalOpen, useModal } from './hooks/useModal';
import { modKey, redoKeys, offersUndo } from './platform/keys';
import { BinderToolbar } from './components/BinderToolbar';
import { ToolbarCustomizer } from './components/ToolbarCustomizer';
import type { ToolbarId } from './store/toolbarPrefs';
import { TimerBig, TimerPill, useTimerTicker } from './components/TimerTool';
import { YourDataModal } from './components/YourDataModal';
import { StartupCheckModal, startupCheckEnabled } from './components/StartupCheckModal';
import { downloadBackup, downloadLockedCopy, downloadRecoveredData } from './services/backup';
import { useApplyTheme } from './themes/useTheme';
import type { ThemeDef } from './themes/types';
import { BackupReminder } from './components/BackupReminder';
import { UpdateBar } from './components/UpdateBar';
import { useOfflineCopy } from './services/offlineCopy';
import { PrivacyPill, PrivacySettings, privateHint, usePrivacyMode } from './components/PrivacyMode';
import { isPrivate, setMenuOpen, togglePrivate, usePrivacy } from './store/privacy';

// Big windows load the first time they open, so the planner itself starts faster.
const ExportStudioModal = lazy(() => import('./components/ExportStudioModal').then((m) => ({ default: m.ExportStudioModal })));
const SetupWizardModal = lazy(() => import('./components/SetupWizardModal').then((m) => ({ default: m.SetupWizardModal })));
const CalendarImportModal = lazy(() => import('./components/CalendarImportModal').then((m) => ({ default: m.CalendarImportModal })));
const ClassroomToolsModal = lazy(() => import('./components/ClassroomToolsModal').then((m) => ({ default: m.ClassroomToolsModal })));
const ThemesModal = lazy(() => import('./components/ThemesModal').then((m) => ({ default: m.ThemesModal })));
const ThemeEditor = lazy(() => import('./components/ThemeEditor').then((m) => ({ default: m.ThemeEditor })));
const EditScheduleModal = lazy(() => import('./components/EditScheduleModal').then((m) => ({ default: m.EditScheduleModal })));

/** True once `open` has been true: the window then stays mounted, so it keeps its choices. */
function useOpenedOnce(open: boolean): boolean {
  const [seen, setSeen] = useState(open);
  if (open && !seen) setSeen(true);
  return seen || open;
}

export default function App() {
  const workspace = usePlannerStore((s) => s.workspace);
  const hydrated = usePlannerStore((s) => s.hydrated);
  const locked = usePlannerStore((s) => s.locked);
  const lockPassphrase = usePlannerStore((s) => s.lockPassphrase);
  const weekIndex = usePlannerStore((s) => s.weekIndex);
  const phoneDayIndex = usePlannerStore((s) => s.phoneDayIndex);
  const viewMode = usePlannerStore((s) => s.viewMode);
  const selectedCell = usePlannerStore((s) => s.selectedCell);
  const toastMessage = usePlannerStore((s) => s.toastMessage);
  const localSaveStatus = usePlannerStore((s) => s.localSaveStatus);
  const lastLocalSavedAt = usePlannerStore((s) => s.lastLocalSavedAt);
  const saveError = usePlannerStore((s) => s.saveError);
  const recovery = usePlannerStore((s) => s.recovery);
  const heldUnsaved = usePlannerStore((s) => s.heldUnsaved);
  const canUndo = usePlannerStore((s) => s.past.length > 0);
  const canRedo = usePlannerStore((s) => s.future.length > 0);

  const hydrate = usePlannerStore((s) => s.hydrate);
  const flushPersist = usePlannerStore((s) => s.flushPersist);
  const updateReady = useOfflineCopy((s) => s.updateReady);
  const [updateLater, setUpdateLater] = useState(false);
  const unlockWithPassphrase = usePlannerStore((s) => s.unlockWithPassphrase);
  const setWeekIndex = usePlannerStore((s) => s.setWeekIndex);
  const setPhoneDayIndex = usePlannerStore((s) => s.setPhoneDayIndex);
  const setViewMode = usePlannerStore((s) => s.setViewMode);
  const setSelectedCell = usePlannerStore((s) => s.setSelectedCell);
  const setCoverTheme = usePlannerStore((s) => s.setCoverTheme);
  const setNoteFont = usePlannerStore((s) => s.setNoteFont);
  const undo = usePlannerStore((s) => s.undo);
  const updateActiveBinder = usePlannerStore((s) => s.updateActiveBinder);
  const redo = usePlannerStore((s) => s.redo);
  const showToast = usePlannerStore((s) => s.showToast);
  const dismissRecovery = usePlannerStore((s) => s.dismissRecovery);
  useTimerTicker(showToast);

  const [unlockInput, setUnlockInput] = useState('');
  const [unlockErr, setUnlockErr] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportStart, setExportStart] = useState<{ on: 'id-card' | null; n: number }>({ on: null, n: 0 });
  const [themesOpen, setThemesOpen] = useState(false);
  const [editTheme, setEditTheme] = useState<ThemeDef | null>(null);
  const [fileSyncOpen, setFileSyncOpen] = useState(false);
  const [calendarImportOpen, setCalendarImportOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const [eventsOpen, setEventsOpen] = useState(false);
  const [eventEdit, setEventEdit] = useState<{ ev: PlannerEvent; isNew: boolean; onDay?: string } | null>(null);
  const [unitPlanner, setUnitPlanner] = useState<{ courseId: string; startKey: string } | null>(null);
  const [seqMake, setSeqMake] = useState(false);
  const [tool, setTool] = useState<PanelTool | null>(null);
  /** Same course, two classes: the class to start with, when opened from Class View. */
  const [twoClassesFrom, setTwoClassesFrom] = useState<string | null>(null);
  const openTwoClasses = (courseId: string | null) => {
    setTwoClassesFrom(courseId);
    setTool('twoclasses');
  };
  const wizardMounted = useOpenedOnce(wizardOpen);
  const exportMounted = useOpenedOnce(exportOpen);
  const themesMounted = useOpenedOnce(themesOpen || !!editTheme);
  const calendarMounted = useOpenedOnce(calendarImportOpen);
  const toolsMounted = useOpenedOnce(tool === 'tools');
  const scheduleMounted = useOpenedOnce(tool === 'schedule');
  const [confirmClear, setConfirmClear] = useState<{ date: string; periodId: string; top: number; left: number; label: string } | null>(null);
  const dailyCheckedRef = useRef('');
  const [seqDismissed, setSeqDismissed] = useState<Set<string>>(() => new Set());
  const fileSync = useLocalFileSync();
  const fileSyncSaveNow = fileSync.saveNow;

  const [activeEdit, setActiveEdit] = useState<ActiveEditTarget | null>(null);
  const [flipDir, setFlipDir] = useState<'next' | 'prev' | null>(null);
  const [flipKey, setFlipKey] = useState(0);

  // Phones only: landscape shows the binder, portrait the phone view (unless locked in ☰).
  // Computers, browsers and the Mac app never switch to the phone view by themselves.
  const small = useSmallWindow();
  const readPhone = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches &&
    Math.min(window.screen.width, window.screen.height) < 600;
  const readPortrait = () => typeof window !== 'undefined' && window.matchMedia('(orientation: portrait)').matches;
  const [isPhone, setIsPhone] = useState(readPhone);
  const [isPortrait, setIsPortrait] = useState(readPortrait);
  const [phoneLayout, setPhoneLayoutState] = useState<PhoneLayout>(() => {
    try {
      return (localStorage.getItem('mvplanner-phone-layout') as PhoneLayout) || 'rotate';
    } catch {
      return 'rotate';
    }
  });
  const setPhoneLayout = useCallback((l: PhoneLayout) => {
    setPhoneLayoutState(l);
    try {
      localStorage.setItem('mvplanner-phone-layout', l);
    } catch {
      /* storage unavailable */
    }
  }, []);
  // Absent names from earlier days are forgotten at start-up, not only when Tools opens
  useEffect(() => pruneOldAbsent(todayISO()), []);
  useEffect(() => {
    const mq = window.matchMedia('(orientation: portrait)');
    const on = () => {
      setIsPortrait(mq.matches);
      setIsPhone(readPhone());
    };
    mq.addEventListener('change', on);
    window.addEventListener('resize', on);
    return () => {
      mq.removeEventListener('change', on);
      window.removeEventListener('resize', on);
    };
  }, []);
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  useEffect(() => {
    const current = usePlannerStore.getState().viewMode;
    if (!isPhone) {
      if (current === 'phone') setViewMode('binder');
      return;
    }
    const want = phoneLayout === 'rotate' ? (isPortrait ? 'phone' : 'binder') : phoneLayout;
    if (current !== want && !(want === 'binder' && current === 'flat')) setViewMode(want);
  }, [isPhone, isPortrait, phoneLayout, setViewMode]);

  const activeBinder =
    workspace.binders[workspace.activeBinderId] ?? Object.values(workspace.binders)[0];

  const schedule = useMemo(() => resolveSchedule(activeBinder), [activeBinder]);
  const desktopApp = useDesktopApp(activeBinder, schedule);
  const safeWeekIdx = Math.min(Math.max(0, weekIndex), Math.max(0, schedule.weeks.length - 1));
  const currentWeek = schedule.weeks[safeWeekIdx];
  const activeTheme = useApplyTheme(currentWeek?.mondayIso);

  // Small windows show the Flat Grid; the view you chose comes back when the window is wide enough
  const crowded = small && !isPhone && viewMode === 'binder';
  const shownView = crowded ? 'flat' : viewMode;

  const [showSaveBadge, setShowSaveBadge] = useState(false);

  const finishEditingCell = useCallback(() => {
    setActiveEdit((cur) => {
      if (cur) refocusCell(`${cur.date}__${cur.periodId}`);
      return null;
    });
    usePlannerStore.getState().endEditGroup();
    void flushPersist();
    void fileSyncSaveNow();
  }, [flushPersist, fileSyncSaveNow]);

  /** Update reloads the page, so the plans (and the sync file, if it answers in time) are saved first. */
  const saveBeforeReload = useCallback(async () => {
    finishEditingCell();
    await flushPersist();
    await Promise.race([fileSyncSaveNow().catch(() => undefined), new Promise((r) => setTimeout(r, 5000))]);
    if (usePlannerStore.getState().locked) return false; // another tab turned the lock on: the lock screen says what to do
    if (usePlannerStore.getState().saveError === null) return true;
    usePlannerStore.getState().showToast('Not updated: your latest changes aren’t saved in this browser yet. Download a backup first.');
    return false;
  }, [finishEditingCell, flushPersist, fileSyncSaveNow]);

  // Tab / Shift+Tab while editing: save and open the next / previous lesson (down the day, then the next day)
  const [pendingEditKey, setPendingEditKey] = useState<string | null>(null);
  const tabEdit = useCallback(
    (dir: 1 | -1) => {
      if (!activeEdit) return;
      const next = adjacentLessonKey(activeBinder, schedule, activeEdit.date, activeEdit.periodId, dir);
      if (!next) return;
      finishEditingCell();
      if (next.weekIndex !== safeWeekIdx) setWeekIndex(next.weekIndex);
      setPendingEditKey(next.key);
    },
    [activeEdit, activeBinder, schedule, safeWeekIdx, finishEditingCell, setWeekIndex],
  );
  useEffect(() => {
    if (!pendingEditKey) return;
    let tries = 0;
    const open = () => {
      const el = document.querySelector<HTMLElement>(`[data-cell="${pendingEditKey}"]`);
      if (!el) {
        if (tries++ < 20) requestAnimationFrame(open);
        else setPendingEditKey(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const [date, periodId] = pendingEditKey.split('__');
      setSelectedCell({ date, periodId });
      setActiveEdit({ date, periodId, rect: { top: r.top, bottom: r.bottom, left: r.left, width: r.width } });
      setPendingEditKey(null);
    };
    requestAnimationFrame(open);
  }, [pendingEditKey, setSelectedCell]);

  const goToWeek = useCallback(
    (targetIdx: number) => {
      const clamped = Math.min(Math.max(0, targetIdx), schedule.weeks.length - 1);
      if (clamped === safeWeekIdx) return;
      if (activeEdit) finishEditingCell();
      captureSpread();
      setFlipDir(clamped > safeWeekIdx ? 'next' : 'prev');
      setFlipKey((k) => k + 1);
      setWeekIndex(clamped);
    },
    [safeWeekIdx, schedule.weeks.length, setWeekIndex, activeEdit, finishEditingCell],
  );

  const goToToday = useCallback(() => {
    const pos = locateToday(schedule, todayISO());
    goToWeek(pos.weekIndex);
    setPhoneDayIndex(pos.dayIndex);
  }, [schedule, goToWeek, setPhoneDayIndex]);

  // Left open overnight: the highlight follows the date. If you were on today's page (and away), so does the page.
  const onNewDay = useCallback(
    (was: string) => {
      const st = usePlannerStore.getState();
      const before = locateToday(schedule, was);
      const onToday = st.weekIndex === before.weekIndex && (st.viewMode !== 'phone' || st.phoneDayIndex === before.dayIndex);
      if (onToday && isAway() && !activeEdit && !isModalOpen()) goToToday();
    },
    [schedule, activeEdit, goToToday],
  );
  const today = useToday(onNewDay);

  const openSearchHit = useCallback(
    (hit: SearchHit) => {
      goToWeek(hit.weekIndex);
      if (hit.dayIso && hit.periodId) setSelectedCell({ date: hit.dayIso, periodId: hit.periodId });
      if (hit.dayIso) {
        const di = schedule.weeks[hit.weekIndex]?.days.findIndex((d) => d.iso === hit.dayIso) ?? -1;
        if (di >= 0) setPhoneDayIndex(di);
      }
    },
    [goToWeek, schedule, setSelectedCell, setPhoneDayIndex],
  );

  /** Turns to a lesson and selects it (the phone view opens on that day too). */
  const showLesson = (wk: number, date: string, periodId: string) => {
    goToWeek(wk);
    setSelectedCell({ date, periodId });
    const di = schedule.weeks[wk]?.days.findIndex((d) => d.iso === date) ?? -1;
    if (di >= 0) setPhoneDayIndex(di);
  };
  const selectedCourseId = (() => {
    if (!selectedCell) return null;
    const day = schedule.daysByIso[selectedCell.date];
    const period = activeBinder.periods.find((p) => p.id === selectedCell.periodId);
    return day && period ? resolveSlot(activeBinder, day, period).courseId : null;
  })();

  // Close inline editor & auto-save immediately when clicking outside
  useEffect(() => {
    if (!activeEdit) return;
    const onDocClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      if (el.closest('.tt-slot.editing') || el.closest('.floating-toolbar') || el.closest('.seq-prompt')) return;
      finishEditingCell();
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [activeEdit, finishEditingCell]);

  // Flush pending local save if tab is hidden or closed
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flushPersist(true);
    };
    const onPageHide = () => {
      void flushPersist(true);
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [flushPersist]);

  // Closing with edits not saved yet (the last quarter of a second, or storage is full): save now, and the
  // browser asks first. Not in the Mac app, where a window that can't ask would just refuse to close.
  useEffect(() => {
    if (fileSync.desktopMode || (localSaveStatus !== 'saving' && !saveError && !heldUnsaved)) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!usePlannerStore.getState().hasUnsavedEdits()) return;
      void flushPersist(true);
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [fileSync.desktopMode, localSaveStatus, saveError, heldUnsaved, flushPersist]);

  // Quick "Clear this lesson?" under a lesson (Backspace on a selected lesson, or its hover trash can)
  const askClear = useCallback(
    (date: string, periodId: string, el: HTMLElement) => {
      const binder = usePlannerStore.getState().workspace.binders[usePlannerStore.getState().workspace.activeBinderId];
      if (!binder || binder.archived) return;
      const r = el.getBoundingClientRect();
      const day = schedule.daysByIso[date];
      const period = binder.periods.find((p) => p.id === periodId);
      const course = day && period ? resolveSlot(binder, day, period).course : null;
      setConfirmClear({
        date,
        periodId,
        top: Math.min(r.bottom + 6, window.innerHeight - 120),
        left: Math.max(8, Math.min(r.right - 256, window.innerWidth - 264)),
        label: [course?.code, day ? `${day.dow} ${day.shortDate}` : '', period?.label].filter(Boolean).join(' · '),
      });
    },
    [schedule],
  );
  useEffect(() => {
    const onAsk = (e: Event) => {
      const { date, periodId } = (e as CustomEvent<{ date: string; periodId: string }>).detail;
      const el = document.querySelector<HTMLElement>(`[data-cell="${date}__${periodId}"]`);
      if (el) askClear(date, periodId, el);
    };
    // A lesson's right-click menu: Plan a unit from here…
    const onPlan = (e: Event) => {
      const d = (e as CustomEvent<{ courseId: string; key: string }>).detail;
      if (d?.courseId && d.key) setUnitPlanner({ courseId: d.courseId, startKey: d.key });
    };
    window.addEventListener('mvp-ask-clear', onAsk);
    window.addEventListener('mvp-plan-unit', onPlan);
    return () => {
      window.removeEventListener('mvp-ask-clear', onAsk);
      window.removeEventListener('mvp-plan-unit', onPlan);
    };
  }, [askClear]);

  // Events: open the editor (new for a slot, or an existing one) and the 📅 Events list
  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<{ id?: string; date?: string; periodId?: string | null; onDay?: string }>).detail;
      const b = usePlannerStore.getState().workspace.binders[usePlannerStore.getState().workspace.activeBinderId];
      if (!b) return;
      if (d.id) {
        const ev = allEvents(b).find((x) => x.id === d.id);
        if (ev) setEventEdit({ ev, isNew: false, onDay: d.onDay ?? d.date });
      } else if (!b.archived && d.date) {
        setEventEdit({ ev: draftEvent(d.date, d.periodId ?? null), isNew: true });
      }
    };
    const onList = () => setEventsOpen(true);
    window.addEventListener('mvp-event-open', onOpen);
    window.addEventListener('mvp-events-list', onList);
    return () => {
      window.removeEventListener('mvp-event-open', onOpen);
      window.removeEventListener('mvp-events-list', onList);
    };
  }, []);

  // A click anywhere outside "Clear this lesson?" closes it
  useEffect(() => {
    if (!confirmClear) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest?.('[data-clear-confirm]')) setConfirmClear(null);
    };
    const t = setTimeout(() => document.addEventListener('pointerdown', onDown), 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [confirmClear]);

  // Show subtle bottom-left save badge briefly after each save
  useEffect(() => {
    if (localSaveStatus === 'idle') return;
    setShowSaveBadge(true);
    if (localSaveStatus === 'saving') return;
    const t = setTimeout(() => setShowSaveBadge(false), 2600);
    return () => clearTimeout(t);
  }, [localSaveStatus, lastLocalSavedAt]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!(e.target as HTMLElement | null)?.isContentEditable;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && !inField && (k === 'z' || (k === 'y' && e.ctrlKey && !e.metaKey))) {
        // Undo belongs to the page: a dialog that is open keeps the key to itself
        if (isModalOpen()) return;
        e.preventDefault();
        if (k === 'y' || e.shiftKey) redo();
        else undo();
        return;
      }
      // H: privacy mode on/off. Works over Tools too, so plans can be hidden while a tool is projected.
      if (k === 'h' && !inField && !mod && !e.altKey && !e.repeat) {
        e.preventDefault();
        if (activeEdit) finishEditingCell();
        togglePrivate();
        return;
      }
      // Everything below belongs to the page, so it pauses while a window, drawer or the menu is open.
      if (isModalOpen() || activeEdit) return;
      // While plans are hidden, a selected lesson can't be cleared or opened from the keyboard
      if (isPrivate() && !inField && (e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Enter')) {
        if (usePlannerStore.getState().selectedCell) privateHint();
        return;
      }
      // Backspace / Delete on a selected lesson: quick confirm, then clear (Undo brings it back)
      if (!inField && (e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Enter' || e.key === 'Escape')) {
        if (confirmClear) {
          e.preventDefault();
          if (e.key === 'Escape') setConfirmClear(null);
          else {
            usePlannerStore.getState().updateCellPlan(confirmClear.date, confirmClear.periodId, { text: '' });
            setConfirmClear(null);
            showToast(`Lesson cleared. Press ${modKey()}Z to undo.`);
          }
          return;
        }
        const sel = usePlannerStore.getState().selectedCell;
        if (sel && e.key !== 'Enter' && e.key !== 'Escape') {
          const binder = usePlannerStore.getState().workspace.binders[usePlannerStore.getState().workspace.activeBinderId];
          const plan = binder?.cellPlans[`${sel.date}__${sel.periodId}`];
          const el = document.querySelector<HTMLElement>(`[data-cell="${sel.date}__${sel.periodId}"]`);
          if (binder && !binder.archived && plan?.text.trim() && el) {
            e.preventDefault();
            askClear(sel.date, sel.periodId, el);
          }
          return;
        }
      }
      // ⌘C / Ctrl+C on a selected lesson copies it (unless some text on the page is selected)
      if (mod && !e.shiftKey && !e.altKey && k === 'c' && !inField) {
        const sel = usePlannerStore.getState().selectedCell;
        if (sel && !window.getSelection()?.toString()) {
          e.preventDefault();
          if (isPrivate()) privateHint();
          else copyCell(sel.date, sel.periodId);
        }
        return;
      }
      // ⌘P / Ctrl+P: the Print / Export studio instead of printing the screen
      if (mod && !e.shiftKey && !e.altKey && k === 'p' && viewMode !== 'phone') {
        e.preventDefault();
        setExportOpen(true);
        return;
      }
      if (inField || mod || e.altKey) return;
      if (k === 't') return setTool('tools');
      if (k === 'c') return setTool('class');
      if (k === 's' && !activeBinder.archived) return setTool('schedule');
      if (k === 'r') return setRemindersOpen(true);
      if (k === 'e') return setEventsOpen(true);
      if (k === 'p' && viewMode !== 'phone') return setExportOpen(true);
      if (k === 'd') return goToToday();
      // A lesson reached with Tab: the arrows walk between lessons. After a click they turn the page.
      const cell = isMoveKey(e.key) ? cellFromKeys() : null;
      if (cell && isMoveKey(e.key)) {
        e.preventDefault();
        const turn = moveCell(cell, e.key, activeBinder.periods.map((p) => p.id));
        if (turn) goToWeek(safeWeekIdx + turn);
        return;
      }
      if (e.key === 'ArrowLeft') goToWeek(safeWeekIdx - 1);
      if (e.key === 'ArrowRight') goToWeek(safeWeekIdx + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToWeek, goToToday, safeWeekIdx, undo, redo, activeEdit, confirmClear, askClear, schedule, showToast, viewMode, activeBinder.archived, activeBinder.periods, finishEditingCell]);

  // ⌘V / Ctrl+V on a selected lesson pastes the copied lesson, day or week (or text from another app)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      if (isModalOpen() || activeEdit) return;
      const sel = usePlannerStore.getState().selectedCell;
      if (!sel) return;
      e.preventDefault();
      if (isPrivate()) return privateHint();
      pasteAt(sel.date, sel.periodId, e.clipboardData?.getData('text/plain') ?? '');
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [activeEdit]);

  // The binder toolbar's buttons (the ones chosen in Customise toolbar)
  const toolbarAction = (id: Exclude<ToolbarId, 'privacy'>) => {
    const openToolsOn = (tab: 'timer' | 'picker' | 'lists' | 'groups' | 'seating') => {
      try {
        const saved = JSON.parse(localStorage.getItem('mvplanner.toolsPrefs') ?? '{}') as Record<string, unknown>;
        localStorage.setItem('mvplanner.toolsPrefs', JSON.stringify({ ...saved, tab }));
      } catch {
        /* storage unavailable: Tools opens on its last tab */
      }
      setTool('tools');
    };
    // While plans are hidden, windows that show them stay shut (the same rule as the keys).
    // Seating, Groups and Class lists open like the rest of Tools: they are for the projector.
    const showsPlans = id === 'idcard' || id === 'class' || id === 'toplan' || id === 'events' || id === 'reminders' || id === 'print' || id === 'schedule' || id === 'versions' || id === 'copyweek';
    if (showsPlans && isPrivate()) return privateHint();
    switch (id) {
      case 'tools':
        return setTool('tools');
      case 'class':
        return setTool('class');
      case 'toplan':
        return setTool('toplan');
      case 'events':
        return setEventsOpen(true);
      case 'reminders':
        return setRemindersOpen(true);
      case 'print':
        return setExportOpen(true);
      case 'schedule':
        return activeBinder.archived ? showToast('This timetable is archived, so its schedule can’t be changed.') : setTool('schedule');
      case 'themes':
        return setThemesOpen(true);
      case 'timer':
        return openToolsOn('timer');
      case 'seating':
        return openToolsOn('seating');
      case 'groups':
        return openToolsOn('groups');
      case 'classes':
        return openToolsOn('lists');
      case 'today':
        return goToToday();
      case 'idcard':
        setExportStart((x) => ({ on: 'id-card', n: x.n + 1 }));
        return setExportOpen(true);
      case 'undo':
        return undo();
      case 'redo':
        return redo();
      case 'random':
        return openToolsOn('picker');
      case 'sync':
        return setFileSyncOpen(true);
      case 'holidays':
        return setSetupOpen(true);
      case 'versions':
        return setTool('versions');
      case 'copyweek':
        return copyWeekOf();
      case 'backup':
        return void downloadBackup().then(
          (name) => showToast(`Backup saved as ${name} in your Downloads.`),
          () => showToast('The backup could not be saved.'),
        );
      case 'newyear':
        return setWizardOpen(true);
    }
  };

  // Privacy mode: hides plans, notes, tasks and events on screen (H, the eye button, or by itself)
  usePrivacyMode();
  // Tools or the App menu hides plans while open (if that setting is on), then they come back
  const privacyForced = usePrivacy().forced;
  useLayoutEffect(() => {
    setMenuOpen(tool === 'tools' || panelOpen);
  }, [tool, panelOpen]);
  // While hidden, windows that show plans close (or don't open) and the lesson being typed is saved
  useLayoutEffect(() => {
    if (!privacyForced) return;
    let blocked = false;
    if (tool === 'class' || tool === 'toplan' || tool === 'lastyear' || tool === 'twoclasses' || tool === 'schedule' || tool === 'versions' || tool === 'clear') {
      setTool(null);
      blocked = true;
    }
    if (exportOpen || remindersOpen || eventsOpen || eventEdit || unitPlanner) {
      setExportOpen(false);
      setRemindersOpen(false);
      setEventsOpen(false);
      setEventEdit(null);
      setUnitPlanner(null);
      blocked = true;
    }
    if (confirmClear) setConfirmClear(null);
    if (activeEdit) finishEditingCell();
    if (blocked) privateHint();
  }, [privacyForced, tool, exportOpen, remindersOpen, eventsOpen, eventEdit, unitPlanner, confirmClear, activeEdit, finishEditingCell]);

  // Clear prompt: Tab stays inside, Esc cancels, focus goes back to the lesson
  const clearRef = useModal(!!confirmClear, () => setConfirmClear(null));

  // A changed selection or week closes the clear prompt
  useEffect(() => setConfirmClear(null), [selectedCell, safeWeekIdx]);

  // Mac app: the startup check opens once when the app starts (unless turned off in it)
  const startupShownRef = useRef(false);
  // Only the check that opens by itself at launch closes by itself; one opened from the menu stays.
  const [startupAuto, setStartupAuto] = useState(false);
  useEffect(() => {
    if (!hydrated || locked || !desktopApp.isApp || startupShownRef.current) return;
    startupShownRef.current = true;
    if (startupCheckEnabled()) {
      setStartupAuto(true);
      setTool((t) => t ?? 'startup');
    }
  }, [hydrated, locked, desktopApp.isApp]);

  // Saved versions: today's copy is made the first time MVPlanner runs each day
  useEffect(() => {
    if (!hydrated || locked) return;
    const check = () => {
      const day = localDay();
      if (dailyCheckedRef.current === day) return;
      dailyCheckedRef.current = day;
      const st = usePlannerStore.getState();
      void ensureDailyVersion(st.workspace, st.lockPassphrase).catch(() => {
        dailyCheckedRef.current = '';
      });
    };
    check();
    const t = window.setInterval(check, 15 * 60 * 1000);
    return () => window.clearInterval(t);
  }, [hydrated, locked]);

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading MVPlanner…
      </div>
    );
  }

  if (locked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-100">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#1b4487] text-white flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">MVPlanner Locked</h1>
              <p className="text-xs text-slate-500">
                Enter your passphrase to open your timetables in this browser
              </p>
            </div>
          </div>
          {heldUnsaved && (
            <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
              <b>This tab has changes that aren’t saved yet.</b> Unlock it here before you close or reload it, and they
              go into Saved versions.
            </p>
          )}
          <input
            type="password"
            value={unlockInput}
            onChange={(e) => {
              setUnlockInput(e.target.value);
              setUnlockErr('');
            }}
            onKeyDown={async (e) => {
              if (e.key === 'Enter') {
                const ok = await unlockWithPassphrase(unlockInput);
                if (!ok) setUnlockErr('That passphrase didn’t open your plans. Try again.');
              }
            }}
            placeholder="Passphrase…"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            autoFocus
          />
          {unlockErr && <div className="text-xs text-red-600 font-medium">{unlockErr}</div>}
          <button
            type="button"
            onClick={async () => {
              const ok = await unlockWithPassphrase(unlockInput);
              if (!ok) setUnlockErr('That passphrase didn’t open your plans. Try again.');
            }}
            className="w-full py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 cursor-pointer"
          >
            Unlock Binder
          </button>
          {unlockErr && (
            <p className="text-xs text-slate-500">
              Sure it is right? The saved copy may be damaged.{' '}
              <button type="button" onClick={downloadLockedCopy} className="font-semibold text-blue-700 underline cursor-pointer">
                Download the Locked Copy
              </button>{' '}
              to keep it safe.
            </p>
          )}
        </div>
      </div>
    );
  }

  const fontClass =
    workspace.uiPreferences.noteFont === 'handwritten' ? 'font-handwritten' : 'font-sans';

  const handleStartEdit = (
    date: string,
    periodId: string,
    rect: { top: number; bottom: number; left: number; width: number },
  ) => {
    setSelectedCell({ date, periodId });
    setActiveEdit({ date, periodId, rect });
  };

  // ----- Sequences & units for the lesson being edited -----
  const editKey = activeEdit ? `${activeEdit.date}__${activeEdit.periodId}` : null;
  const editPlan = editKey ? activeBinder.cellPlans[editKey] : undefined;
  const editCourseId = (() => {
    if (!activeEdit) return null;
    const day = schedule.daysByIso[activeEdit.date];
    const period = activeBinder.periods.find((p) => p.id === activeEdit.periodId);
    return day && period ? resolveSlot(activeBinder, day, period).courseId ?? null : null;
  })();
  const seqStart = editPlan && !editPlan.seqFrom ? findSequenceStart(editPlan.text) : null;
  const showSeqPrompt =
    !!editKey &&
    !!editCourseId &&
    (seqMake ||
      (!!seqStart && !sequenceAlreadyFilled(activeBinder, editKey) && !seqDismissed.has(`${editKey}|${seqStart.line}`)));
  const addSequence = (total: number) => {
    if (!editKey || !editCourseId) return;
    updateActiveBinder((b) => {
      const plan = b.cellPlans[editKey] ?? { text: '', ink: 'pencil' as const };
      let text = plan.text;
      let rest = seqStart?.rest ?? '';
      if (seqMake || !seqStart) {
        const [first, ...others] = text.split('\n');
        rest = first.trim();
        text = [`1/${total} ${rest}`, ...others].join('\n');
      }
      const withSource = { ...b, cellPlans: { ...b.cellPlans, [editKey]: { ...plan, text } } };
      return { ...withSource, cellPlans: fillSequence(withSource, editCourseId, editKey, total, rest) };
    });
    setSeqMake(false);
  };
  const extraUnitItems: { label: string; onClick: () => void }[] = [];
  if (editKey && sequenceAlreadyFilled(activeBinder, editKey)) {
    extraUnitItems.push({
      label: 'Remove the lines this 1/N added',
      onClick: () => updateActiveBinder((b) => ({ ...b, cellPlans: removeWholeSequence(b, editKey) })),
    });
  }
  if (editPlan?.seqFrom) {
    const src = editPlan.seqFrom;
    extraUnitItems.push({
      label: 'Remove this whole sequence',
      onClick: () => updateActiveBinder((b) => ({ ...b, cellPlans: removeWholeSequence(b, src) })),
    });
  }

  // One bar at a time: a new version first, then the backup reminder
  const backupReminder = updateReady && !updateLater ? (
    <UpdateBar phone={viewMode === 'phone'} onSave={saveBeforeReload} onLater={() => setUpdateLater(true)} />
  ) : (
    <BackupReminder
      phone={viewMode === 'phone'}
      syncReady={fileSync.startupDone}
      syncStatus={fileSync.status}
      onOpenSync={() => setFileSyncOpen(true)}
    />
  );

  return (
    <div className={`min-h-screen w-full ${fontClass}${viewMode === 'phone' ? ' phone-mode' : ''}`}>
      {/* Single Auto-Hide Corner Button + Slide-Out Overlay Side Panel */}
      <SidePanel
        onOpenTool={setTool}
        onOpenClassroomTools={() => setTool('tools')}
        open={panelOpen}
        onToggle={() => setPanelOpen((o) => !o)}
        onClose={() => setPanelOpen(false)}
        binder={activeBinder}
        schedule={schedule}
        weekIndex={safeWeekIdx}
        coverTheme={workspace.uiPreferences.coverTheme}
        noteFont={workspace.uiPreferences.noteFont}
        viewMode={viewMode}
        hideCornerButton={shownView === 'binder'}
        smallWindow={crowded}
        isLockedEnabled={Boolean(lockPassphrase)}
        canUndo={canUndo}
        canRedo={canRedo}
        onPrevWeek={() => goToWeek(safeWeekIdx - 1)}
        onNextWeek={() => goToWeek(safeWeekIdx + 1)}
        onSelectWeek={goToWeek}
        onJumpToday={goToToday}
        onCoverChange={setCoverTheme}
        onToggleFont={() =>
          setNoteFont(workspace.uiPreferences.noteFont === 'handwritten' ? 'sans' : 'handwritten')
        }
        onViewChange={(m) => {
          setActiveEdit(null);
          setViewMode(m);
        }}
        onUndo={undo}
        onRedo={redo}
        onOpenShelf={() => setShelfOpen(true)}
        onOpenWizard={() => setWizardOpen(true)}
        isPhone={isPhone}
        phoneLayout={phoneLayout}
        onPhoneLayout={setPhoneLayout}
        onOpenSetup={() => setSetupOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onOpenThemes={() => {
          setPanelOpen(false);
          setThemesOpen(true);
        }}
        onOpenToolbar={() => {
          setPanelOpen(false);
          setToolbarOpen(true);
        }}
        themeName={activeTheme.name}
        fileSyncStatus={fileSync.status}
        fileSyncName={fileSync.fileName}
        onOpenFileSync={() => setFileSyncOpen(true)}
        onOpenCalendarImport={() => setCalendarImportOpen(true)}
        desktopApp={desktopApp}
        onOpenReminders={() => setRemindersOpen(true)}
      />

      {/* Phone view: fills the screen like an app (portrait on a phone) */}
      {viewMode === 'phone' && (
        <PhoneApp
          notice={backupReminder}
          binder={activeBinder}
          schedule={schedule}
          week={currentWeek}
          weekIndex={safeWeekIdx}
          dayIndex={phoneDayIndex}
          themeName={activeTheme.name}
          syncStatus={fileSync.status}
          syncChip={
            <SyncStatusChip
              status={fileSync.status}
              view={syncLinkView(fileSync)}
              lastSavedAt={fileSync.lastSavedAt}
              localSaving={localSaveStatus === 'saving'}
              onClick={() => {
                if (fileSync.status === 'needs-permission') void fileSync.reconnect();
                else setFileSyncOpen(true);
              }}
            />
          }
          phoneLayout={phoneLayout}
          onPhoneLayout={setPhoneLayout}
          onSelectDay={setPhoneDayIndex}
          onGoWeek={goToWeek}
          onToday={goToToday}
          onSelectCell={setSelectedCell}
          onFinishEdit={finishEditingCell}
          onPlanUnit={(courseId, key) => setUnitPlanner({ courseId, startKey: key })}
          onSearchPick={openSearchHit}
          onMenu={() => setPanelOpen(true)}
          onSync={() => {
            if (fileSync.status === 'needs-permission') void fileSync.reconnect();
            else setFileSyncOpen(true);
          }}
          onTools={() => setTool('tools')}
          onClassView={() => setTool('class')}
          onToPlan={() => setTool('toplan')}
          onLastYear={() => setTool('lastyear')}
          onTwoClasses={() => openTwoClasses(null)}
          onReminders={() => setRemindersOpen(true)}
          onSchedule={() => setTool('schedule')}
          onExport={() => setExportOpen(true)}
          onThemes={() => setThemesOpen(true)}
        />
      )}

      {/* Full-Screen Desk Stage */}
      {viewMode !== 'phone' && backupReminder}
      {viewMode !== 'phone' && (
      <main className="desk-stage desk-fullscreen">
        {shownView === 'binder' && (
          <BinderSpread
            binder={activeBinder}
            schedule={schedule}
            week={currentWeek}
            coverTheme={workspace.uiPreferences.coverTheme}
            flipDir={flipDir}
            flipKey={flipKey}
            canPrev={safeWeekIdx > 0}
            canNext={safeWeekIdx < schedule.weeks.length - 1}
            selectedCell={selectedCell}
            editingCell={activeEdit ? { date: activeEdit.date, periodId: activeEdit.periodId } : null}
            onSelectCell={(date, periodId) => setSelectedCell({ date, periodId })}
            onStartEdit={handleStartEdit}
            onStopEdit={finishEditingCell}
            onPrevWeek={() => goToWeek(safeWeekIdx - 1)}
            onNextWeek={() => goToWeek(safeWeekIdx + 1)}
            onJumpWeek={goToWeek}
            onJumpToday={goToToday}
            todayIso={today}
            onTabEdit={tabEdit}
            onStartWizard={() => setWizardOpen(true)}
            onOpenSync={() => setFileSyncOpen(true)}
            toolbarSlot={
              <BinderToolbar onAction={toolbarAction} onSettings={() => setPanelOpen(true)} onCustomize={() => setToolbarOpen(true)} />
            }
            searchSlot={<SearchBox binder={activeBinder} schedule={schedule} onPick={openSearchHit} />}
            syncSlot={
              <SyncStatusChip
                status={fileSync.status}
                view={syncLinkView(fileSync)}
                lastSavedAt={fileSync.lastSavedAt}
                localSaving={localSaveStatus === 'saving'}
                onClick={() => {
                  if (fileSync.status === 'needs-permission') void fileSync.reconnect();
                  else setFileSyncOpen(true);
                }}
              />
            }
            statusSlot={
              <span className="flex items-center gap-1.5">
              <button
                type="button"
                className="undo-btn"
                onClick={undo}
                disabled={!canUndo}
                aria-label="Undo"
                title={`Undo (${modKey()}Z)`}
              >
                <Undo2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                className="undo-btn"
                onClick={redo}
                disabled={!canRedo}
                aria-label="Redo"
                title={`Redo (${redoKeys()})`}
              >
                <Redo2 className="w-3 h-3" />
              </button>

              </span>
            }
          />
        )}

        {shownView === 'flat' && (
          <FlatGridView
            small={small}
            canPrev={safeWeekIdx > 0}
            canNext={safeWeekIdx < schedule.weeks.length - 1}
            onPrevWeek={() => goToWeek(safeWeekIdx - 1)}
            onNextWeek={() => goToWeek(safeWeekIdx + 1)}
            onJumpToday={goToToday}
            searchSlot={<SearchBox binder={activeBinder} schedule={schedule} onPick={openSearchHit} />}
            binder={activeBinder}
            schedule={schedule}
            week={currentWeek}
            selectedCell={selectedCell}
            editingCell={activeEdit ? { date: activeEdit.date, periodId: activeEdit.periodId } : null}
            onSelectCell={(date, periodId) => setSelectedCell({ date, periodId })}
            onStartEdit={handleStartEdit}
            onStopEdit={finishEditingCell}
            onTabEdit={tabEdit}
          />
        )}

      </main>
      )}

      {/* Floating Mini-Toolbar (only visible while double-click inline editing) */}
      {activeEdit && viewMode !== 'phone' && (
        <FloatingEditBar
          binder={activeBinder}
          schedule={schedule}
          week={currentWeek}
          target={activeEdit}
          onDone={finishEditingCell}
          onPlanUnit={() => {
            if (editCourseId && editKey) {
              setUnitPlanner({ courseId: editCourseId, startKey: editKey });
              finishEditingCell();
            }
          }}
          onMakeSequence={() => setSeqMake(true)}
          onRemoveUnit={() => {
            const id = editPlan?.unit?.id;
            if (id) updateActiveBinder((b) => removeUnit(b, id));
          }}
          extraUnitItems={extraUnitItems}
        />
      )}

      {/* Modals & Drawers */}
      <BinderShelfModal
        open={shelfOpen}
        onClose={() => setShelfOpen(false)}
        onOpenWizard={() => setWizardOpen(true)}
      />

      {wizardMounted && (
        <Suspense fallback={null}>
          <SetupWizardModal open={wizardOpen} onClose={() => setWizardOpen(false)} />
        </Suspense>
      )}

      <SetupDrawer open={setupOpen} onClose={() => setSetupOpen(false)} binder={activeBinder} />

      {themesMounted && (
        <Suspense fallback={null}>
          <ThemesModal
            open={themesOpen && !editTheme}
            onClose={() => setThemesOpen(false)}
            onEdit={(t) => setEditTheme(t)}
          />
          <ThemeEditor theme={editTheme} onClose={() => setEditTheme(null)} />
        </Suspense>
      )}

      {exportMounted && (
        <Suspense fallback={null}>
          <ExportStudioModal
            key={activeBinder.id}
            open={exportOpen}
            startOn={exportStart.on}
            openKey={exportStart.n}
            onClose={() => setExportOpen(false)}
            binder={activeBinder}
            schedule={schedule}
          />
        </Suspense>
      )}


      {activeEdit && showSeqPrompt && editKey && editCourseId && (
        <SequencePrompt
          key={`${editKey}-${seqMake ? 'make' : seqStart?.total}`}
          binder={activeBinder}
          schedule={schedule}
          courseId={editCourseId}
          fromKey={editKey}
          total={seqMake ? null : (seqStart?.total ?? null)}
          anchor={{
            top: Math.min(activeEdit.rect.bottom + 6, window.innerHeight - 230),
            left: Math.min(activeEdit.rect.left, window.innerWidth - 350),
          }}
          onAdd={addSequence}
          onDismiss={() => {
            if (seqMake) setSeqMake(false);
            else if (seqStart) setSeqDismissed((d) => new Set(d).add(`${editKey}|${seqStart.line}`));
          }}
        />
      )}

      <UnitPlannerModal
        open={!!unitPlanner}
        onClose={() => setUnitPlanner(null)}
        binder={activeBinder}
        schedule={schedule}
        courseId={unitPlanner?.courseId ?? null}
        startKey={unitPlanner?.startKey ?? null}
      />

      <EventsList
        open={eventsOpen}
        onClose={() => setEventsOpen(false)}
        binder={activeBinder}
        schedule={schedule}
      />
      <ToolbarCustomizer open={toolbarOpen} onClose={() => setToolbarOpen(false)} />
      <EventEditor binder={activeBinder} initial={eventEdit} onClose={() => setEventEdit(null)} />

      <RemindersDrawer
        open={remindersOpen}
        onClose={() => setRemindersOpen(false)}
        binder={activeBinder}
        schedule={schedule}
        desktopApp={desktopApp}
      />

      <ClearLessonsModal
        key={tool === 'clear' ? 'clear-open' : 'clear-closed'}
        open={tool === 'clear'}
        onClose={() => setTool(null)}
        binder={activeBinder}
        schedule={schedule}
        viewMonday={schedule.weeks[safeWeekIdx]?.mondayIso ?? activeBinder.startDate}
      />
      <ClassViewModal
        key={tool === 'class' ? 'class-open' : 'class-closed'}
        open={tool === 'class'}
        onClose={() => setTool(null)}
        binder={activeBinder}
        schedule={schedule}
        initialCourseId={selectedCourseId}
        onLastYear={() => setTool('lastyear')}
        onTwoClasses={openTwoClasses}
        onOpenLesson={(wk, date, periodId) => {
          setTool(null);
          showLesson(wk, date, periodId);
        }}
      />
      <ToPlanDrawer
        key={tool === 'toplan' ? 'toplan-open' : 'toplan-closed'}
        open={tool === 'toplan'}
        onClose={() => setTool(null)}
        binder={activeBinder}
        schedule={schedule}
        today={today}
        onOpenLesson={(l) => {
          setTool(null);
          showLesson(l.weekIndex, l.date, l.periodId);
          if (viewMode === 'phone') window.dispatchEvent(new CustomEvent('mvp-phone-open-lesson', { detail: { date: l.date, periodId: l.periodId } }));
          else if (!activeBinder.archived) setPendingEditKey(l.key);
        }}
      />
      <TwoClassesModal
        key={tool === 'twoclasses' ? 'twoclasses-open' : 'twoclasses-closed'}
        open={tool === 'twoclasses'}
        onClose={() => {
          setTool(null);
          setTwoClassesFrom(null);
        }}
        binder={activeBinder}
        schedule={schedule}
        initialCourseId={twoClassesFrom ?? selectedCourseId}
      />
      <LastYearModal
        key={tool === 'lastyear' ? 'lastyear-open' : 'lastyear-closed'}
        open={tool === 'lastyear' && !activeBinder.archived}
        onClose={() => setTool(null)}
        binder={activeBinder}
        schedule={schedule}
        initialCourseId={selectedCourseId}
        onDone={(key) => {
          setTool(null);
          if (!key) return;
          const { date, periodId } = parseCellKey(key);
          const wk = schedule.weeks.findIndex((w) => w.days.some((d) => d.iso === date));
          if (wk >= 0) showLesson(wk, date, periodId);
          if (viewMode === 'phone') window.dispatchEvent(new Event('mvp-phone-show-day'));
        }}
      />
      {!activeEdit && <LastYearBar binder={activeBinder} week={currentWeek} phone={viewMode === 'phone'} />}
      {toolsMounted && (
        <Suspense fallback={null}>
          <ClassroomToolsModal
            key={tool === 'tools' ? `tools-${activeBinder.id}` : 'tools-closed'}
            open={tool === 'tools'}
            onClose={() => setTool(null)}
            binder={activeBinder}
            initialCourseId={selectedCourseId}
          />
        </Suspense>
      )}
      <SavedVersionsModal open={tool === 'versions'} onClose={() => setTool(null)} />
      {scheduleMounted && (
        <Suspense fallback={null}>
          <EditScheduleModal
            key={tool === 'schedule' ? `open-${activeBinder.id}` : 'schedule-closed'}
            open={tool === 'schedule' && !activeBinder.archived}
            onClose={() => setTool(null)}
            binder={activeBinder}
            schedule={schedule}
          />
        </Suspense>
      )}
      <StartupCheckModal
        open={tool === 'startup'}
        autoClose={startupAuto}
        onClose={() => {
          setTool(null);
          setStartupAuto(false);
        }}
        binder={activeBinder}
        schedule={schedule}
        desktopApp={desktopApp}
        sync={fileSync}
        onOpenSync={() => setFileSyncOpen(true)}
        onOpenReminders={() => setRemindersOpen(true)}
        onOpenShelf={() => setShelfOpen(true)}
      />
      <YourDataModal key={tool === 'demo' || tool === 'delete' ? `data-${tool}` : 'data-closed'} action={tool === 'demo' || tool === 'delete' ? tool : null} onClose={() => setTool(null)} sync={fileSync} />

      <PastePrompt />

      {confirmClear && (
        <div
          ref={clearRef}
          role="alertdialog"
          aria-label="Clear this lesson?"
          data-clear-confirm
          onKeyDown={(e) => {
            // A second ⌫ / Delete confirms, like the hint says
            if (e.key !== 'Backspace' && e.key !== 'Delete') return;
            e.preventDefault();
            usePlannerStore.getState().updateCellPlan(confirmClear.date, confirmClear.periodId, { text: '' });
            setConfirmClear(null);
            showToast(`Lesson cleared. Press ${modKey()}Z to undo.`);
          }}
          className="fixed z-[70] w-64 p-3 rounded-xl bg-white border border-slate-200 shadow-xl text-xs flex flex-col gap-2"
          style={{ top: confirmClear.top, left: confirmClear.left }}
        >
          <div className="font-bold text-[13px] text-slate-900">Clear this lesson?</div>
          <div className="text-slate-500">{confirmClear.label}</div>
          <div className="flex gap-1.5">
            <button
              type="button"
              autoFocus
              onClick={() => {
                usePlannerStore.getState().updateCellPlan(confirmClear.date, confirmClear.periodId, { text: '' });
                setConfirmClear(null);
                showToast(`Lesson cleared. Press ${modKey()}Z to undo.`);
              }}
              className="flex-1 h-8 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
            >
              Clear <span className="opacity-80 font-semibold">⌫ / ↵</span>
            </button>
            <button type="button" onClick={() => setConfirmClear(null)} className="flex-1 h-8 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer">
              Cancel <span className="text-slate-500">Esc</span>
            </button>
          </div>
        </div>
      )}

      {calendarMounted && (
        <Suspense fallback={null}>
          <CalendarImportModal
            key={calendarImportOpen ? 'cal-open' : 'cal-closed'}
            open={calendarImportOpen}
            onClose={() => setCalendarImportOpen(false)}
            binder={activeBinder}
          />
        </Suspense>
      )}

      <FileSyncDrawer open={fileSyncOpen} onClose={() => setFileSyncOpen(false)} sync={fileSync} />
      <TimerPill />
      <TimerBig />

      {/* Subtle Auto-Save Status Pill (fades away cleanly when idle) */}
      {showSaveBadge && shownView === 'flat' && (
        <div className="fixed bottom-4 left-4 z-40 rounded-full px-3 py-1 text-[11px] font-semibold shadow-md border backdrop-blur transition-opacity bg-white/90 border-slate-200 text-slate-700">
          {localSaveStatus === 'saving'
            ? 'Saving…'
            : fileSync.status === 'idle'
              ? 'Saved to sync file ✓'
              : 'Saved locally ✓'}
        </div>
      )}

      {(saveError || recovery) && (
        <div
          role="alert"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[80] w-[min(92vw,560px)] rounded-xl border border-red-300 bg-red-50 text-red-900 text-xs px-3.5 py-2.5 shadow-lg flex flex-col gap-1.5"
        >
          {recovery && (
            <div>
              <b>MVPlanner couldn’t read the timetables saved in this browser.</b>{' '}
              {recovery.data === undefined
                ? 'They were kept aside, not deleted.'
                : 'They are still there, and nothing is saved over them.'}{' '}
              Download them and send the file to whoever helps you, or open your sync file or a backup.
            </div>
          )}
          {saveError && (
            <div>
              <b>Changes aren’t being saved in this browser.</b> {saveError} Your sync file (if linked) still saves.
              Download a backup now to be safe.
            </div>
          )}
          <div className="flex gap-1.5">
            {recovery && (
              <button
                type="button"
                className="h-7 px-2.5 rounded-lg bg-red-700 text-white font-semibold cursor-pointer"
                onClick={() => void downloadRecoveredData()}
              >
                Download the kept data
              </button>
            )}
            {saveError && (
              <button
                type="button"
                className="h-7 px-2.5 rounded-lg bg-red-700 text-white font-semibold cursor-pointer"
                onClick={() => void downloadBackup()}
              >
                Download a backup
              </button>
            )}
            {recovery && (
              <button
                type="button"
                className="h-7 px-2.5 rounded-lg border border-red-300 bg-white font-semibold cursor-pointer"
                onClick={dismissRecovery}
              >
                Hide
              </button>
            )}
          </div>
        </div>
      )}

      <PrivacyPill phone={viewMode === 'phone'} toolsOpen={tool === 'tools'} />
      <PrivacySettings />

      {/* Screen readers: a page heading, and a live region that stays mounted so every message is read out */}
      <h1 className="sr-only">MVPlanner: {activeBinder.title}</h1>
      <div className="sr-only" role="status" aria-live="polite">
        {toastMessage ?? ''}
      </div>
      {toastMessage && (
        <div className={`app-toast fixed z-[75] flex items-center gap-3 rounded-lg bg-slate-900 text-white text-xs font-medium px-3.5 py-2.5 shadow-xl max-w-md ${viewMode === 'phone' ? 'bottom-[76px] left-3 right-3' : 'bottom-5 right-5'}`}>
          <span>{toastMessage}</span>
          {offersUndo(toastMessage) && (
            <button
              type="button"
              className="shrink-0 font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
              onClick={() => {
                undo();
                usePlannerStore.setState({ toastMessage: null });
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
