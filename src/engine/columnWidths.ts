// Timetable column widths, shared by the binder pages and the print pages.

/** Column widths (% of the table): period, bell times, then the days. The two label columns are
 *  8% and 11% of the whole page, whatever share of the page the table has. */
export function labelColWidths(pageShare: number, days: number): number[] {
  const share = pageShare > 0 && pageShare <= 1 ? pageShare : 1;
  const period = 8 / share;
  const bell = 11 / share;
  const day = (100 - period - bell) / Math.max(1, days);
  return [period, bell, ...Array.from({ length: days }, () => day)].map((w) => Math.round(w * 100) / 100);
}
