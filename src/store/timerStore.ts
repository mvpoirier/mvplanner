// Tools → Timer state. It lives outside the Tools panel so the timer keeps running (and
// chiming) when the panel is closed. Saved timers ("presets") live in the workspace since v1.21.0,
// so they sync; timers saved on a device before that are moved in by takeLocalPresets().

import { create } from 'zustand';
import { DEFAULT_TIMER, MIN, timerAt, type TimerConfig } from '../engine/testTimer';

const CFG_KEY = 'mvplanner.timer.config';
const PRESETS_KEY = 'mvplanner.timer.presets';
const MUTED_KEY = 'mvplanner.timer.muted';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private window */
  }
}

export interface TimerRun {
  /** The running copy (+1 min changes this, not the saved setup). */
  cfg: TimerConfig;
  /** Elapsed time banked before the last resume. */
  bankedMs: number;
  /** When it was last started or resumed; null while paused. */
  resumedAt: number | null;
  /** Elapsed time already checked for chimes. */
  checkedMs: number;
  /** Chimes that have already sounded (eventKey), so + 1 min never repeats one. */
  fired?: string[];
  done: boolean;
}

interface TimerState {
  config: TimerConfig;
  run: TimerRun | null;
  big: boolean;
  /** Timer sounds off on this device (messages still show). */
  muted: boolean;
  setMuted: (muted: boolean) => void;
  /** Bumped by the ticker so the clock re-renders. */
  tick: number;
  setConfig: (cfg: TimerConfig) => void;
  start: (cfg?: TimerConfig) => void;
  pause: () => void;
  resume: () => void;
  addMinute: () => void;
  skipStage: () => void;
  reset: () => void;
  setBig: (big: boolean) => void;
}

/**
 * Timers saved on this device before v1.21.0 (they were kept only here). Returns them once and
 * clears the old list, so the caller can add them to the synced workspace.
 */
export function takeLocalPresets(): TimerConfig[] {
  const list = read<TimerConfig[]>(PRESETS_KEY, []);
  if (!Array.isArray(list) || list.length === 0) return [];
  try {
    // Kept under another name, just in case, but never added again.
    localStorage.setItem(`${PRESETS_KEY}.moved`, JSON.stringify(list));
    localStorage.removeItem(PRESETS_KEY);
  } catch {
    /* private window */
  }
  return list;
}

export function elapsedOf(run: TimerRun, now = Date.now()): number {
  return run.bankedMs + (run.resumedAt ? now - run.resumedAt : 0);
}

export const useTimerStore = create<TimerState>((set, get) => ({
  config: read<TimerConfig>(CFG_KEY, DEFAULT_TIMER),
  run: null,
  big: false,
  muted: read<boolean>(MUTED_KEY, false),
  setMuted: (muted) => {
    write(MUTED_KEY, muted);
    set({ muted });
  },
  tick: 0,
  setConfig: (cfg) => {
    write(CFG_KEY, cfg);
    set({ config: cfg });
  },
  start: (cfg) => {
    const c = structuredClone(cfg ?? get().config);
    set({ run: { cfg: c, bankedMs: 0, resumedAt: Date.now(), checkedMs: 0, done: false } });
  },
  pause: () => {
    const run = get().run;
    if (!run || !run.resumedAt) return;
    set({ run: { ...run, bankedMs: elapsedOf(run), resumedAt: null } });
  },
  resume: () => {
    const run = get().run;
    if (!run || run.resumedAt || run.done) return;
    set({ run: { ...run, resumedAt: Date.now() } });
  },
  addMinute: () => {
    const run = get().run;
    if (!run || run.done) return;
    const st = timerAt(run.cfg, elapsedOf(run));
    const cfg = structuredClone(run.cfg);
    cfg.stages[st.stageIdx].minutes += 1;
    set({ run: { ...run, cfg } });
  },
  skipStage: () => {
    const run = get().run;
    if (!run || run.done) return;
    const el = elapsedOf(run);
    const st = timerAt(run.cfg, el);
    const jump = st.stageLeftMs;
    // Move time forward to the stage's end. The caller announces the new stage straight away
    // (also while paused), so nothing chimes later on Resume.
    set({ run: { ...run, bankedMs: run.bankedMs + jump }, tick: get().tick + 1 });
  },
  reset: () => set({ run: null, big: false }),
  setBig: (big) => set({ big }),
}));

/** Quick one-stage timer. */
export function quickTimer(minutes: number): TimerConfig {
  return { name: `${minutes} min`, stages: [{ label: 'Timer', minutes }], warnings: minutes > 5 ? [1] : [], alarm: true };
}

export { MIN };
