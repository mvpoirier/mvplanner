// Measures both binder pages and gives their rows one shared set of heights (see engine/evenRows.ts).

import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { evenRows } from '../engine/evenRows';

/** Row heights as % of the table, for both pages, or null before the first measurement. */
export function useEvenRows(pages: RefObject<HTMLElement | null>[]): number[] | null {
  const [rows, setRows] = useState<number[] | null>(null);

  const measure = useCallback(() => {
    const tables = pages.map((p) => p.current?.querySelector<HTMLTableElement>('table.tt-table'));
    const box = pages[0].current?.getBoundingClientRect().height ?? 0;
    if (!box || tables.some((t) => !t)) return;
    // Natural heights: with this class each row is only as tall as its own words
    for (const t of tables) t!.classList.add('tt-measure');
    const heights = tables.map((t) => Array.from(t!.rows, (r) => r.getBoundingClientRect().height));
    for (const t of tables) t!.classList.remove('tt-measure');
    if (heights.some((h) => h.length !== heights[0].length)) return;
    const [head, ...need] = heights[0].map((_, i) => Math.max(...heights.map((h) => h[i])));
    const weights = Array.from(tables[0]!.rows).slice(1).map((r) => Number(r.dataset.weight) || 1);
    const px = evenRows(box - head, need, weights);
    const total = Math.max(box, head + px.reduce((a, b) => a + b, 0));
    const next = px.map((h) => Math.round((h / total) * 10000) / 100);
    setRows((was) => (was && was.length === next.length && was.every((v, i) => Math.abs(v - next[i]) < 0.03) ? was : next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After every change to the week, the words or the look
  useLayoutEffect(measure);
  useEffect(() => {
    const el = pages[0].current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure]);

  return rows;
}
