// Tools panel: class lists, random groups and the random picker. Pure functions, so they can be tested.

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
