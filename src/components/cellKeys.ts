// Walking the timetable with the arrow keys once Tab has reached a lesson (engine/cellMove.ts picks the next one).

import { addDays, mondayOf } from '../engine/dateUtils';
import { nextCell, type GridCell, type MoveKey } from '../engine/cellMove';

/** Tab was the last way of getting about, not the mouse. */
let byKeys = false;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => (byKeys = false), true);
  window.addEventListener(
    'keydown',
    (e) => {
      const t = e.target as HTMLElement | null;
      // Tab inside the lesson editor goes to the next lesson's editor; it isn't getting about the page
      if (e.key === 'Tab' && !/^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName ?? '')) byKeys = true;
    },
    true,
  );
}

const read = (el: Element): GridCell => {
  const [date, periodId] = (el as HTMLElement).dataset.cell!.split('__');
  return { date, periodId };
};

/** The lesson that has the keyboard, when it was reached with the keyboard. */
export function cellFromKeys(): GridCell | null {
  // The bin or an event inside a lesson counts as that lesson
  const el = document.activeElement?.closest('.table-fit [data-cell]');
  return byKeys && el ? read(el) : null;
}

const cellEl = (c: GridCell) =>
  [...document.querySelectorAll<HTMLElement>('main .table-fit [data-cell][tabindex="0"]')].find(
    (el) => el.dataset.cell === `${c.date}__${c.periodId}` && !el.closest('[inert]'),
  );

/** Moves to the next lesson. Off the end of the week it says which way to turn (-1 or 1) and lands on the new page. */
export function moveCell(from: GridCell, key: MoveKey, periodIds: string[]): -1 | 1 | 0 {
  const cells = [...document.querySelectorAll('main .table-fit [data-cell][tabindex="0"]')].filter((el) => !el.closest('[inert]')).map(read);
  const to = nextCell(cells, periodIds, from, key);
  if (!to) return 0;
  if (to !== 'prev' && to !== 'next') {
    cellEl(to)?.focus();
    return 0;
  }
  const monday = mondayOf(from.date);
  const days = to === 'next' ? [7, 8, 9, 10, 11] : [-3, -4, -5, -6, -7];
  let tries = 30;
  const land = () => {
    const el = days.map((d) => cellEl({ date: addDays(monday, d), periodId: from.periodId })).find(Boolean);
    if (el) el.focus();
    else if (tries-- > 0) requestAnimationFrame(land);
  };
  requestAnimationFrame(land);
  return to === 'next' ? 1 : -1;
}
