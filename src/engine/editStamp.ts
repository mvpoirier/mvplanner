/**
 * The save stamp for a new edit: now, but never older than the copy it was made on. A computer
 * whose clock runs a little behind another's would otherwise stamp its edit "older" than the copy
 * it loaded, and the sync file would see a false "older copy".
 */
export function editStamp(previous: string | undefined, at: string = new Date().toISOString()): string {
  const prev = previous ? Date.parse(previous) : NaN;
  if (Number.isNaN(prev) || Date.parse(at) > prev) return at;
  return new Date(prev + 1).toISOString();
}
