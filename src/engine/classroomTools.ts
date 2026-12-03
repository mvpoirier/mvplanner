// Tools panel: class lists, random groups and the random picker. Pure functions, so they can be tested.
import type { ClassSeating, SavedPlan } from '../types/planner';

/** One name per line (also commas or tabs from a spreadsheet); blanks and repeats are dropped. */
export function parseNames(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[\n\t,;]+/)) {
    const name = raw.replace(/\s+/g, ' ').trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out;
}

export type Rng = () => number;

/** A shuffled copy (Fisher–Yates). */
export function shuffle<T>(items: T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type GroupMode = 'size' | 'count';

/** How many groups: "groups of N" never makes a group bigger than N; "N groups" makes exactly N. */
export function groupCount(students: number, mode: GroupMode, n: number): number {
  if (students <= 0) return 0;
  const k = Math.max(1, Math.floor(n));
  return mode === 'size' ? Math.ceil(students / k) : Math.min(k, students);
}

/** Random groups whose sizes differ by at most one (bigger groups first). */
export function makeGroups(names: string[], mode: GroupMode, n: number, rng: Rng = Math.random): string[][] {
  const count = groupCount(names.length, mode, n);
  if (count === 0) return [];
  const mixed = shuffle(names, rng);
  const base = Math.floor(mixed.length / count);
  const extra = mixed.length % count;
  const groups: string[][] = [];
  let at = 0;
  for (let g = 0; g < count; g++) {
    const size = base + (g < extra ? 1 : 0);
    groups.push(mixed.slice(at, at + size));
    at += size;
  }
  return groups;
}

/** "2 groups of 4, 4 groups of 3" */
export function describeGroups(groups: string[][]): string {
  const bySize = new Map<number, number>();
  for (const g of groups) bySize.set(g.length, (bySize.get(g.length) ?? 0) + 1);
  return [...bySize.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([size, count]) => `${count} group${count === 1 ? '' : 's'} of ${size}`)
    .join(', ');
}

/** A random name from the pool, avoiding the last pick when there is a choice. */
export function pickName(pool: string[], last: string | null, rng: Rng = Math.random): string | null {
  if (pool.length === 0) return null;
  const choices = pool.length > 1 && last ? pool.filter((n) => n !== last) : pool;
  return choices[Math.floor(rng() * choices.length)] ?? null;
}

export interface SeatingOptions {
  mode: GroupMode;
  n: number;
  /** Own size per table: seats at each table (overrides mode and n). */
  sizes?: number[];
  /** Student name -> table index (0-based) they stay at when shuffling. */
  locks?: Record<string, number>;
}

/** Seats per table: the own sizes, or balanced sizes for this many students. */
export function tableCapacities(students: number, opts: SeatingOptions): number[] {
  if (opts.sizes && opts.sizes.length > 0) return opts.sizes.map((s) => Math.max(0, Math.floor(s)));
  const count = groupCount(students, opts.mode, opts.n);
  const base = count ? Math.floor(students / count) : 0;
  const extra = count ? students % count : 0;
  return Array.from({ length: count }, (_, g) => base + (g < extra ? 1 : 0));
}

/**
 * Random tables. Locked students stay at their table; everyone else is shuffled into the free
 * seats, emptiest table first. With own sizes, anyone who doesn't fit is returned as unseated.
 */
export function makeTables(
  names: string[],
  opts: SeatingOptions,
  rng: Rng = Math.random,
): { tables: string[][]; unseated: string[] } {
  const caps = tableCapacities(names.length, opts);
  const tables: string[][] = caps.map(() => []);
  if (tables.length === 0) return { tables, unseated: [...names] };
  const locks = opts.locks ?? {};
  const free: string[] = [];
  for (const name of names) {
    const t = locks[name];
    if (t !== undefined && t >= 0 && t < tables.length) tables[t].push(name);
    else free.push(name);
  }
  const unseated: string[] = [];
  const custom = !!(opts.sizes && opts.sizes.length > 0);
  for (const name of shuffle(free, rng)) {
    let best = -1;
    for (let t = 0; t < tables.length; t++) {
      const room = caps[t] - tables[t].length;
      if (room > 0 && (best < 0 || room > caps[best] - tables[best].length)) best = t;
    }
    if (best < 0) {
      if (custom) {
        unseated.push(name);
        continue;
      }
      // Balanced tables only overflow when locks crowd a table: use the smallest table.
      best = tables.reduce((m, tb, i) => (tb.length < tables[m].length ? i : m), 0);
    }
    tables[best].push(name);
  }
  return { tables, unseated };
}

// ---- Saved groups and seating plans ----

/** A saved plan checked against today's class list. */
export interface PlanOnToday {
  /** The saved tables, without anyone who has left the class. */
  tables: string[][];
  /** Students in the class now who aren't in the saved plan (joined since). */
  notPlaced: string[];
}

/** Drops students who have left the class; lists students who joined since as not placed. */
export function planOnToday(saved: string[][], names: string[]): PlanOnToday {
  const inClass = new Set(names);
  const tables = saved.map((t) => t.filter((n) => inClass.has(n)));
  const placed = new Set(tables.flat());
  return { tables, notPlaced: names.filter((n) => !placed.has(n)) };
}

/**
 * Adds students to an existing plan without moving anyone: each goes to the emptiest table that
 * still has room (own sizes), or the smallest table. Anyone who doesn't fit is returned as unseated.
 */
export function addToPlan(
  tables: string[][],
  extra: string[],
  sizes?: number[],
): { tables: string[][]; unseated: string[] } {
  const out = tables.map((t) => [...t]);
  const unseated: string[] = [];
  if (out.length === 0) return { tables: out, unseated: [...extra] };
  for (const name of extra) {
    let best = -1;
    for (let t = 0; t < out.length; t++) {
      const room = sizes ? (sizes[t] ?? 0) - out[t].length : Infinity;
      if (room <= 0) continue;
      if (best < 0 || out[t].length < out[best].length) best = t;
    }
    if (best < 0) unseated.push(name);
    else out[best].push(name);
  }
  return { tables: out, unseated };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "3 Dec 2026" (local date). */
export function madeDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** The suggested name: "Groups · 3 Dec 2026" or "Seats · 3 Dec 2026", numbered if already used. */
export function suggestPlanName(kind: 'groups' | 'seating', nowIso: string, taken: string[]): string {
  const base = `${kind === 'groups' ? 'Groups' : 'Seats'} · ${madeDate(nowIso)}`;
  const used = new Set(taken.map((t) => t.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) if (!used.has(`${base} (${i})`.toLowerCase())) return `${base} (${i})`;
}

/** Newest first. */
export function sortPlans<T extends { createdAt: string }>(plans: T[]): T[] {
  return [...plans].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

interface ClassToolsData {
  seating?: Record<string, ClassSeating>;
  savedPlans?: Record<string, SavedPlan[]>;
}

/** One class's seating settings and saved plans, written back in one change (empty entries removed). */
export function withClassTools<B extends ClassToolsData>(
  b: B,
  courseId: string,
  change: { seating?: ClassSeating; plans?: SavedPlan[] },
): B {
  const out = { ...b };
  if (change.seating) {
    const s = change.seating;
    const all = { ...(b.seating ?? {}) };
    const empty =
      !s.sizes?.length && !Object.keys(s.locks ?? {}).length && !Object.keys(s.groupLocks ?? {}).length && !s.activePlanId;
    if (empty) delete all[courseId];
    else all[courseId] = s;
    out.seating = all;
  }
  if (change.plans) {
    const all = { ...(b.savedPlans ?? {}) };
    if (change.plans.length > 0) all[courseId] = change.plans;
    else delete all[courseId];
    out.savedPlans = all;
  }
  return out;
}

// ---- Select: wheel and board ----

/** Short wheel labels: first names, with a last-name initial where two first names match. */
export function wheelLabels(names: string[]): string[] {
  const first = names.map((n) => n.split(' ')[0] ?? n);
  const count = new Map<string, number>();
  for (const f of first) count.set(f.toLowerCase(), (count.get(f.toLowerCase()) ?? 0) + 1);
  return names.map((n, i) => {
    const parts = n.split(' ');
    if ((count.get(first[i].toLowerCase()) ?? 0) < 2 || parts.length < 2) return first[i];
    return `${first[i]} ${parts[parts.length - 1][0]}.`;
  });
}

/**
 * The wheel turns clockwise; slice i covers [i·s, (i+1)·s) degrees from the top, where the pointer is.
 * Returns the slice under the pointer for a rotation in degrees.
 */
export function sliceAtPointer(rotation: number, count: number): number {
  if (count <= 0) return -1;
  const s = 360 / count;
  const a = (((-rotation) % 360) + 360) % 360;
  return Math.min(count - 1, Math.floor(a / s));
}

/**
 * Where to stop so that slice `winner` ends under the pointer, after at least `turns` full turns from
 * `from`. `offset` (−0.5…0.5) moves the stop inside the slice so it doesn't always land dead centre.
 */
export function spinStop(from: number, count: number, winner: number, turns = 5, offset = 0): number {
  const s = 360 / count;
  const target = -((winner + 0.5 + Math.max(-0.4, Math.min(0.4, offset))) * s);
  const delta = (((target - from) % 360) + 360) % 360;
  return from + turns * 360 + delta;
}

/** Ease-out: fast at first, slowing to a stop. */
export function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - (1 - x) ** 3;
}

/**
 * The tiles a light hops over before settling on `target`: random tiles from `open`, never the same one
 * twice in a row, ending on the target. Also returns the wait (ms) before each hop, getting longer.
 */
export function boardHops(
  open: number[],
  target: number,
  steps = 18,
  rng: Rng = Math.random,
): { tiles: number[]; delays: number[] } {
  // Built backwards from the target, so no tile is ever lit twice in a row.
  const tiles: number[] = [target];
  for (let i = 0; i < steps - 1 && open.length > 1; i++) {
    const choices = open.filter((t) => t !== tiles[0]);
    tiles.unshift(choices[Math.floor(rng() * choices.length)] ?? open[0]);
  }
  const delays = tiles.map((_, i) => Math.round(70 + 380 * (i / Math.max(1, tiles.length - 1)) ** 2.2));
  return { tiles, delays };
}

export type SelectSpeed = 'short' | 'medium' | 'long';

/** How long the wheel or board takes to land on a name, and how lively it is. */
export const SELECT_SPEEDS: Record<SelectSpeed, { label: string; ms: number; turns: number; hops: number }> = {
  short: { label: 'Short', ms: 1000, turns: 2, hops: 7 },
  medium: { label: 'Medium', ms: 3000, turns: 4, hops: 14 },
  long: { label: 'Long', ms: 5000, turns: 6, hops: 20 },
};

/** Stretches or squeezes waits (keeping their shape) so they add up to `totalMs`. */
export function scaleDelays(delays: number[], totalMs: number): number[] {
  const sum = delays.reduce((a, b) => a + b, 0);
  if (sum <= 0) return delays.map(() => 0);
  return delays.map((d) => Math.round((d * totalMs) / sum));
}
