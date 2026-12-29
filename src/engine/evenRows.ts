// The binder's two pages are two tables. When a long lesson makes a row taller on one page, the
// other page has to use the same height, or the rows no longer line up across the rings.

/**
 * Shares `total` between the rows by weight, but never gives a row less than it needs (`min`).
 * When the rows need more than there is, each gets just what it needs.
 */
export function evenRows(total: number, min: number[], weight: number[]): number[] {
  const out = [...min];
  const free = new Set(min.map((_, i) => i));
  let left = total;
  for (;;) {
    const w = [...free].reduce((a, i) => a + weight[i], 0);
    if (!free.size || w <= 0) return out;
    const tight = [...free].filter((i) => (left * weight[i]) / w < min[i]);
    if (!tight.length) {
      for (const i of free) out[i] = (left * weight[i]) / w;
      return out;
    }
    for (const i of tight) {
      free.delete(i);
      left -= min[i];
    }
  }
}
