// Tools → Timer: stages run one after another (e.g. 5 min reading, then 60 min writing), with
// warnings in the last stage (e.g. 30, 15 and 5 minutes left) and an alarm at the end.
// Pure maths on elapsed milliseconds, so it can be tested; the store and sounds live elsewhere.

export interface TimerStage {
  label: string;
  minutes: number;
}

export interface TimerConfig {
  name: string;
  stages: TimerStage[];
  /** Minutes left in the last stage when a chime sounds. */
  warnings: number[];
  /** A longer alarm when time is up. */
  alarm: boolean;
}

export const DEFAULT_TIMER: TimerConfig = {
  name: 'Test',
  stages: [
    { label: 'Reading time', minutes: 5 },
    { label: 'Writing', minutes: 60 },
  ],
  warnings: [30, 15, 5],
  alarm: true,
};

export const MIN = 60_000;

/** Start and end of each stage, in ms from the start. */
export function stageBounds(cfg: TimerConfig): { start: number; end: number }[] {
  let at = 0;
  return cfg.stages.map((s) => {
    const start = at;
    at += Math.max(0, s.minutes) * MIN;
    return { start, end: at };
  });
}

export function totalMs(cfg: TimerConfig): number {
  return stageBounds(cfg).at(-1)?.end ?? 0;
}

export interface TimerStatus {
  stageIdx: number;
  /** Time left in the current stage. */
  stageLeftMs: number;
  stageMs: number;
  totalLeftMs: number;
  done: boolean;
}

export function timerAt(cfg: TimerConfig, elapsedMs: number): TimerStatus {
  const bounds = stageBounds(cfg);
  const total = bounds.at(-1)?.end ?? 0;
  if (bounds.length === 0 || elapsedMs >= total) {
    return { stageIdx: Math.max(0, bounds.length - 1), stageLeftMs: 0, stageMs: 0, totalLeftMs: 0, done: true };
  }
  const idx = bounds.findIndex((b) => elapsedMs < b.end);
  const b = bounds[idx];
  return { stageIdx: idx, stageLeftMs: b.end - elapsedMs, stageMs: b.end - b.start, totalLeftMs: total - elapsedMs, done: false };
}

export type TimerEvent =
  | { kind: 'stage'; stageIdx: number; at: number }
  | { kind: 'warning'; minutes: number; at: number }
  | { kind: 'end'; at: number };

/** One name per event, so a chime that has sounded never sounds again (for example after + 1 min). */
export const eventKey = (e: TimerEvent): string => (e.kind === 'stage' ? `s${e.stageIdx}` : e.kind === 'warning' ? `w${e.minutes}` : 'end');

/** Every event, in time order. */
export function timerEvents(cfg: TimerConfig): TimerEvent[] {
  const bounds = stageBounds(cfg);
  if (bounds.length === 0) return [];
  const out: TimerEvent[] = [];
  bounds.forEach((b, i) => {
    if (i > 0 && b.end > b.start) out.push({ kind: 'stage', stageIdx: i, at: b.start });
  });
  const last = bounds[bounds.length - 1];
  for (const w of [...new Set(cfg.warnings)].sort((a, b) => b - a)) {
    const at = last.end - w * MIN;
    if (w > 0 && at > last.start) out.push({ kind: 'warning', minutes: w, at });
  }
  out.push({ kind: 'end', at: last.end });
  return out.sort((a, b) => a.at - b.at);
}

/** Events that happen after `fromMs` and up to `toMs`. */
export function eventsBetween(cfg: TimerConfig, fromMs: number, toMs: number): TimerEvent[] {
  return timerEvents(cfg).filter((e) => e.at > fromMs && e.at <= toMs);
}

/** The next event after `elapsedMs`, for "Next: 15 min left in 12:48". */
export function nextEvent(cfg: TimerConfig, elapsedMs: number): TimerEvent | null {
  return timerEvents(cfg).find((e) => e.at > elapsedMs) ?? null;
}

/** 27:48, or 1:05:00 for an hour or more. */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

// ---- Saved timers (synced with the workspace since v1.21.0) ----

export const MAX_TIMER_PRESETS = 50;

/** Keeps only well-formed saved timers from a file (names, stages, warnings), sorted by name. */
export function sanitizeTimerPresets(raw: unknown): TimerConfig[] {
  if (!Array.isArray(raw)) return [];
  const out: TimerConfig[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const p = r as Partial<TimerConfig>;
    const name = typeof p.name === 'string' ? p.name.trim().slice(0, 60) : '';
    if (!name || seen.has(name) || !Array.isArray(p.stages)) continue;
    const stages = p.stages
      .filter((s) => s && typeof s === 'object')
      .slice(0, 12)
      .map((s) => ({
        label: typeof s.label === 'string' ? s.label.slice(0, 60) : '',
        minutes: Number.isFinite(s.minutes) ? Math.min(600, Math.max(0, Number(s.minutes))) : 0,
      }));
    if (stages.length === 0) continue;
    const warnings = Array.isArray(p.warnings)
      ? p.warnings.filter((w) => Number.isFinite(w) && w > 0 && w <= 600).slice(0, 12).map(Number)
      : [];
    seen.add(name);
    out.push({ name, stages, warnings, alarm: p.alarm !== false });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name)).slice(0, MAX_TIMER_PRESETS);
}

/** Adds `extra` timers whose names aren't in `list` yet (list wins on a clash). */
export function mergeTimerPresets(list: TimerConfig[], extra: TimerConfig[]): TimerConfig[] {
  const names = new Set(list.map((p) => p.name));
  return sanitizeTimerPresets([...list, ...extra.filter((p) => !names.has(p.name))]);
}
