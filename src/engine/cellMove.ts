// Arrow keys on a timetable lesson reached with the keyboard: which lesson comes next.

export interface GridCell {
  date: string;
  periodId: string;
}
export type MoveKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
export const isMoveKey = (k: string): k is MoveKey => /^Arrow(Left|Right|Up|Down)$/.test(k);

/**
 * The nearest cell that way, skipping gaps. 'prev' / 'next' when Left or Right runs off the week,
 * null when there is nowhere to go.
 */
export function nextCell(cells: GridCell[], periodIds: string[], from: GridCell, key: MoveKey): GridCell | 'prev' | 'next' | null {
  const step = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const at = periodIds.indexOf(from.periodId);
    for (let i = at + step; at >= 0 && i >= 0 && i < periodIds.length; i += step) {
      const hit = cells.find((c) => c.date === from.date && c.periodId === periodIds[i]);
      if (hit) return hit;
    }
    return null;
  }
  const row = cells
    .filter((c) => c.periodId === from.periodId && (step > 0 ? c.date > from.date : c.date < from.date))
    .sort((a, b) => step * a.date.localeCompare(b.date));
  return row[0] ?? (step > 0 ? 'next' : 'prev');
}
