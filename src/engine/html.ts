// The one place that makes user text safe inside the HTML that prints and exports build.

/** Escapes text for HTML content and attribute values. */
export const escHtml = (s: string | null | undefined): string =>
  (s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** A colour from the timetable, only if it is a plain hex colour; otherwise the fallback. */
export const safeColor = (c: string | null | undefined, fallback: string): string => {
  const v = (c ?? '').trim();
  return /^#[0-9a-f]{3,8}$/i.test(v) ? v : fallback;
};
