// The phone view (portrait on a phone): fills the whole screen like an app. A header with ☰,
// sync and Today, then one of four tabs chosen at the bottom: Day, Week, Notes and More.
// It uses the timetable's theme, the same as the binder.

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Menu } from 'lucide-react';
import type { AcademicYearBinder } from '../../types/planner';
import { formatWeekHeading, type ResolvedSchedule, type ResolvedWeek } from '../../engine/cycleEngine';
import { dayNumber, minutesNow, phoneDayTitle, stepDay } from '../../engine/phoneDay';
import { openNotes } from '../../engine/tasks';
import { todayISO } from '../../engine/dateUtils';
import type { SearchHit } from '../../engine/search';
import { usePlannerStore, type SelectedCell } from '../../store/usePlannerStore';
import type { FileSyncStatus } from '../../hooks/useLocalFileSync';
import { coverOf, isPlainDefault } from '../../themes/engine';
import { contrast, mix, readableOn } from '../../themes/colour';
import { useActiveTheme, useChosenCoverHex } from '../../themes/useTheme';
import { NotesPanel } from '../NotesPanel';
import type { PhoneLayout } from '../SidePanel';
import { PhoneDayView } from './PhoneDayView';
import { PhoneWeekView } from './PhoneWeekView';
import { PhoneLessonSheet } from './PhoneLessonSheet';
import { PhoneMore } from './PhoneMore';
import { TouchEditContext } from './touchEdit';
import { PrivacyIcon } from '../PrivacyMode';
import { setPrivate, usePrivacy } from '../../store/privacy';

export type PhoneTab = 'day' | 'week' | 'notes' | 'more';
const TABS: { id: PhoneTab; label: string; icon: string }[] = [
  { id: 'day', label: 'Day', icon: '☀' },
  { id: 'week', label: 'Week', icon: '▦' },
  { id: 'notes', label: 'Notes', icon: '✎' },
  { id: 'more', label: 'More', icon: '⋯' },
];
const TAB_KEY = 'mvplanner-phone-tab';

function readTab(): PhoneTab {
  try {
    const saved = localStorage.getItem(TAB_KEY);
    // The old Tasks tab is part of Notes now
    const t = (saved === 'tasks' ? 'notes' : saved) as PhoneTab | null;
    return t && TABS.some((x) => x.id === t) ? t : 'day';
  } catch {
    return 'day';
  }
}

interface PhoneAppProps {
  /** A bar under the header, such as the backup reminder. */
  notice?: React.ReactNode;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  week: ResolvedWeek;
  weekIndex: number;
  dayIndex: number;
  themeName: string;
  syncStatus: FileSyncStatus;
  syncChip: React.ReactNode;
  phoneLayout: PhoneLayout;
  onPhoneLayout: (l: PhoneLayout) => void;
  onSelectDay: (idx: number) => void;
  onGoWeek: (idx: number) => void;
  onToday: () => void;
  onSelectCell: (cell: SelectedCell | null) => void;
  onFinishEdit: () => void;
  onPlanUnit: (courseId: string, key: string) => void;
  onSearchPick: (hit: SearchHit) => void;
  onMenu: () => void;
  onSync: () => void;
  onTools: () => void;
  onClassView: () => void;
  onToPlan: () => void;
  onLastYear: () => void;
  onTwoClasses: () => void;
  onReminders: () => void;
  onSchedule: () => void;
  onExport: () => void;
  onThemes: () => void;
}

/** The header's sync button: a cloud showing the state, with a word under it (v1.24.1). */
const SYNC_STATE: Record<FileSyncStatus, { color: string | null; word: string; label: string; glyph: 'check' | 'up' | 'alert' | 'off' }> = {
  idle: { color: '#22c55e', word: 'Synced', label: 'Synced: tap for sync settings', glyph: 'check' },
  saving: { color: '#f59e0b', word: 'Saving…', label: 'Saving to your sync file', glyph: 'up' },
  'needs-permission': { color: '#f59e0b', word: 'Reconnect', label: 'Sync paused: tap to reconnect', glyph: 'up' },
  conflict: { color: '#ef4444', word: 'Check sync', label: 'Sync conflict: tap to choose which copy to keep', glyph: 'alert' },
  error: { color: '#ef4444', word: 'Check sync', label: 'Sync problem: tap for details', glyph: 'alert' },
  unlinked: { color: null, word: 'Not synced', label: 'Not synced: tap to set up a sync file', glyph: 'off' },
  unsupported: { color: null, word: 'Not synced', label: 'Not synced: tap to save or open a copy', glyph: 'off' },
};

const GLYPHS = {
  check: <path d="m9 14 2 2 4-4" />,
  up: (
    <>
      <path d="M12 12v6" />
      <path d="m9 15 3-3 3 3" />
    </>
  ),
  alert: (
    <>
      <path d="M12 11v3" />
      <path d="M12 17h.01" />
    </>
  ),
  off: <path d="m2 2 20 20" />,
};

const SyncCloud: React.FC<{ glyph: keyof typeof GLYPHS }> = ({ glyph }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
    {GLYPHS[glyph]}
  </svg>
);

export const PhoneApp: React.FC<PhoneAppProps> = (p) => {
  const { binder, schedule, week, weekIndex } = p;
  const [tab, setTabState] = useState<PhoneTab>(readTab);
  const privacy = usePrivacy();
  const [sheet, setSheet] = useState<SelectedCell | null>(null);
  /** Opened from To plan: ready to type. */
  const [typing, setTyping] = useState(false);
  const [nowMin, setNowMin] = useState(() => minutesNow());
  const selectedCell = usePlannerStore((s) => s.selectedCell);

  const setTab = (t: PhoneTab) => {
    setTabState(t);
    try {
      localStorage.setItem(TAB_KEY, t);
    } catch {
      /* storage unavailable */
    }
  };

  // The "now" outline and time left move along every 30 seconds
  useEffect(() => {
    const t = window.setInterval(() => setNowMin(minutesNow()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  // Header colour: the theme's cover (or the cover chosen in ☰ → Look). Android's status bar matches it.
  const theme = useActiveTheme(week.mondayIso);
  const chosenCover = useChosenCoverHex();
  const bar = isPlainDefault(theme) ? chosenCover : coverOf(theme, chosenCover);
  const barText = readableOn(bar, '#111827', '#ffffff');
  // Header buttons: a shade of the bar. On a mid-tone bar the shade goes the other way, so the words still read.
  const shade = mix(bar, barText, 0.13);
  const chip = contrast(barText, shade) >= 4.5 ? shade : mix(bar, barText === '#ffffff' ? '#000000' : '#ffffff', 0.13);
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const before = meta.content;
    meta.content = bar;
    return () => {
      meta.content = before;
    };
  }, [bar]);

  const safeDay = Math.min(Math.max(0, p.dayIndex), week.days.length - 1);
  const day = week.days[safeDay];
  const canPrev = weekIndex > 0;
  const canNext = weekIndex < schedule.weeks.length - 1;
  const today = todayISO();
  const notes = openNotes(binder);

  const swipeDay = (dir: 'next' | 'prev') => {
    const step = stepDay(safeDay, dir, week.days.length, canPrev, canNext);
    if (!step) return;
    if (step.weekStep) p.onGoWeek(weekIndex + step.weekStep);
    p.onSelectDay(step.dayIndex);
  };
  const swipeWeek = (dir: 'next' | 'prev') => {
    if (dir === 'next' && canNext) p.onGoWeek(weekIndex + 1);
    if (dir === 'prev' && canPrev) p.onGoWeek(weekIndex - 1);
  };
  const openLesson = (date: string, periodId: string) => {
    const cell = { date, periodId };
    p.onSelectCell(cell);
    setSheet(cell);
  };
  // A lesson picked in "To plan" opens on its day
  useEffect(() => {
    const onOpen = (e: Event) => {
      const cell = (e as CustomEvent<SelectedCell>).detail;
      setTab('day');
      openLesson(cell.date, cell.periodId);
      setTyping(true);
    };
    // Lessons just brought across from last year: show the first one's day
    const onShow = () => setTab('day');
    window.addEventListener('mvp-phone-open-lesson', onOpen);
    window.addEventListener('mvp-phone-show-day', onShow);
    return () => {
      window.removeEventListener('mvp-phone-open-lesson', onOpen);
      window.removeEventListener('mvp-phone-show-day', onShow);
    };
  });
  const closeSheet = () => {
    setSheet(null);
    setTyping(false);
    p.onFinishEdit();
    p.onSelectCell(null);
  };

  const weekArrows = (
    <div className="ph-weekbar">
      <button type="button" onClick={() => swipeWeek('prev')} disabled={!canPrev} aria-label="Previous week">
        <ChevronLeft className="w-4 h-4" />
        {canPrev && schedule.weeks[weekIndex - 1] ? 'Previous' : ''}
      </button>
      <span>{week.dateRange}</span>
      <button type="button" onClick={() => swipeWeek('next')} disabled={!canNext} aria-label="Next week">
        {canNext ? 'Next' : ''}
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );

  const header = (() => {
    switch (tab) {
      case 'day':
        return {
          title: phoneDayTitle(day),
          sub: (
            <>
              {day.cycleLetter ? (
                <>
                  Day&nbsp;{day.cycleLetter}
                  <span className="ph-occ"> ({day.occurrenceTag})</span>
                </>
              ) : (
                (day.classification.pause?.title ?? 'No lessons')
              )}
              {/* A line break goes between the parts, never inside "Week 19 of 44". A holiday week has only its name. */}
              {week.isTeachingWeek && (
                <>
                  {' · '}
                  <span className="ph-weekno">{formatWeekHeading(week)}</span>
                </>
              )}
            </>
          ),
          extra: (
            <div className="ph-daystrip">
              <button type="button" className="ph-arrow" onClick={() => swipeWeek('prev')} disabled={!canPrev} aria-label="Previous week">
                <ChevronLeft className="w-4 h-4" />
              </button>
              {week.days.map((d, di) => (
                <button
                  key={d.iso}
                  type="button"
                  className={`ph-daypill${di === safeDay ? ' on' : ''}`}
                  onClick={() => p.onSelectDay(di)}
                  aria-pressed={di === safeDay}
                  aria-label={`${d.dow} ${dayNumber(d)} ${d.cycleLetter ?? '★'}, ${phoneDayTitle(d)}${d.cycleLetter ? `, Day ${d.cycleLetter}` : ''}${d.iso === today ? ' (today)' : ''}`}
                >
                  <span className="n">
                    {d.dow} {dayNumber(d)}
                  </span>
                  <span className="l">{d.cycleLetter ?? '★'}</span>
                  {d.iso === today && <i className="ph-today-dot" aria-hidden />}
                </button>
              ))}
              <button type="button" className="ph-arrow" onClick={() => swipeWeek('next')} disabled={!canNext} aria-label="Next week">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ),
        };
      case 'week':
        return { title: week.isTeachingWeek ? formatWeekHeading(week) : (week.nonTeachingLabel ?? 'Break'), sub: week.dateRange, extra: weekArrows };
      case 'notes':
        return {
          title: 'Notes',
          sub: `${notes.length} note${notes.length === 1 ? '' : 's'}`,
        };
      default:
        return { title: 'More', sub: binder.schoolLabel };
    }
  })();

  const sync = SYNC_STATE[p.syncStatus] ?? SYNC_STATE.unlinked;

  return (
    <TouchEditContext.Provider value={true}>
      <div
        className="phone-app"
        style={{ '--ph-bar': bar, '--ph-bar-text': barText, '--ph-chip': chip } as React.CSSProperties}
      >
        <header className="ph-header">
          <div className="ph-header-row">
            <button type="button" className="ph-hbtn" onClick={p.onMenu} aria-label="Open the menu">
              <Menu className="w-5 h-5" />
            </button>
            <div className="ph-htitle">
              <div className="t">{header.title}</div>
              <div className="s">{header.sub}</div>
            </div>
            <button
              type="button"
              className={`ph-sync${sync.color ? '' : ' ph-sync-off'}`}
              onClick={p.onSync}
              aria-label={sync.label}
              title={sync.label}
            >
              <span className="ph-sync-icon" style={sync.color ? { color: sync.color } : undefined}>
                <SyncCloud glyph={sync.glyph} />
              </span>
              <span className="ph-sync-word">{sync.word}</span>
            </button>
            <button
              type="button"
              className={`ph-hbtn${privacy.forced ? ' privacy-btn-on' : ''}`}
              onClick={() => setPrivate(!privacy.forced)}
              aria-label={privacy.forced ? 'Show plans' : 'Hide plans (privacy mode)'}
              aria-pressed={privacy.forced}
            >
              <PrivacyIcon className="w-5 h-5" />
            </button>
            <button type="button" className="ph-today-btn" onClick={() => {
              p.onToday();
              if (tab !== 'week' && tab !== 'notes') setTab('day');
            }}>
              Today
            </button>
          </div>
          {header.extra}
        </header>

        {p.notice}
        <main className="ph-body">
          {tab === 'day' && (
            <>
              {notes.length > 0 && (
                <div className="ph-summary">
                  {notes.length > 0 && (
                    <button type="button" className="truncate min-w-0 flex-1 text-left" onClick={() => setTab('notes')}>
                      🗒 {notes[0].text.split('\n')[0]}
                      {notes.length > 1 ? ` +${notes.length - 1}` : ''}
                    </button>
                  )}
                </div>
              )}
              <PhoneDayView
                binder={binder}
                day={day}
                mondayIso={week.mondayIso}
                nowMin={nowMin}
                selectedCell={selectedCell}
                onOpenLesson={openLesson}
                onSwipe={swipeDay}
              />
            </>
          )}
          {tab === 'week' && (
            <PhoneWeekView
              binder={binder}
              week={week}
              nowMin={nowMin}
              dayIndex={safeDay}
              onOpenLesson={(di, date, periodId) => {
                p.onSelectDay(di);
                openLesson(date, periodId);
              }}
              onPickDay={(di) => {
                p.onSelectDay(di);
                setTab('day');
              }}
              onSwipe={swipeWeek}
              onOpenNotes={() => setTab('notes')}
            />
          )}
          {tab === 'notes' && (
            <div className="ph-panel">
              <NotesPanel binder={binder} showHeading={false} />
            </div>
          )}
          {tab === 'more' && (
            <PhoneMore
              binder={binder}
              schedule={schedule}
              themeName={p.themeName}
              syncChip={p.syncChip}
              phoneLayout={p.phoneLayout}
              onPhoneLayout={p.onPhoneLayout}
              onSearchPick={(hit) => {
                p.onSearchPick(hit);
                setTab(hit.dayIso ? 'day' : 'week');
              }}
              onTools={p.onTools}
              onClassView={p.onClassView}
              onToPlan={p.onToPlan}
              onLastYear={p.onLastYear}
              onTwoClasses={p.onTwoClasses}
              onReminders={p.onReminders}
              onSchedule={p.onSchedule}
              onExport={p.onExport}
              onThemes={p.onThemes}
              onSync={p.onSync}
              onMenu={p.onMenu}
            />
          )}
        </main>

        <nav className="ph-nav" aria-label="Phone view">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? 'on' : ''}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
            >
              <span className="ph-nav-icon" aria-hidden>
                {t.icon}
              </span>
              {t.label}
            </button>
          ))}
        </nav>

        {sheet && (
          <PhoneLessonSheet
            binder={binder}
            schedule={schedule}
            cell={sheet}
            typing={typing}
            onDone={closeSheet}
            onPlanUnit={p.onPlanUnit}
          />
        )}
      </div>
    </TouchEditContext.Provider>
  );
};
