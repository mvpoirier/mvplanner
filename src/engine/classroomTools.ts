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
