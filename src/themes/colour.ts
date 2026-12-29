// Small colour helpers for themes (hex in, hex out).

const HEX = /^#([0-9a-f]{6})$/i;
const HEX3 = /^#([0-9a-f]{3})$/i;

export function isHex(v: unknown): v is string {
  return typeof v === 'string' && (HEX.test(v.trim()) || HEX3.test(v.trim()));
}

/** '#abc' or '#aabbcc' → '#aabbcc' (lower case). Anything else → the fallback. */
export function normHex(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const s = v.trim().toLowerCase();
  if (HEX.test(s)) return s;
  const m = HEX3.exec(s);
  if (m) return `#${m[1].split('').map((c) => c + c).join('')}`;
  return fallback;
}

function rgb(hex: string): [number, number, number] {
  const h = normHex(hex, '#000000');
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** a mixed with b: t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function luminance(hex: string): number {
  const ch = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function isDark(hex: string): boolean {
  return luminance(hex) < 0.18;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Black-ish or white text, whichever reads better on bg. */
export function readableOn(bg: string, dark = '#111827', light = '#ffffff'): string {
  return contrast(bg, dark) >= contrast(bg, light) ? dark : light;
}

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  if (s === 0) return toHex(l * 255, l * 255, l * 255);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return toHex(f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255);
}

/** More colourful and a little darker (pastels become clear colours). */
export function vivid(hex: string): string {
  const [h, s, l] = toHsl(hex);
  if (s < 0.04) return fromHsl(h, s, l * 0.9);
  return fromHsl(h, Math.min(1, s * 1.35 + 0.12), Math.max(0.18, Math.min(0.78, l * 0.9)));
}

/** A strong version of the colour for thin lines and text on a light page. */
export function deepen(hex: string): string {
  const [h, s, l] = toHsl(hex);
  if (s < 0.04) return fromHsl(h, s, Math.min(l, 0.35));
  return fromHsl(h, Math.min(1, Math.max(s, 0.55)), Math.min(l, 0.45));
}

/** A bright version of the colour for lines and text on a dark page. */
export function brighten(hex: string): string {
  const [h, s, l] = toHsl(hex);
  if (s < 0.04) return fromHsl(h, s, Math.max(l, 0.75));
  return fromHsl(h, Math.min(1, Math.max(s, 0.7)), Math.max(l, 0.68));
}

/**
 * Text colour that reads on bg: the theme's own colour when it already has enough contrast
 * (WCAG 4.5:1 by default), otherwise nudged towards black or white until it does.
 */
export function readable(fg: string, bg: string, min = 4.5): string {
  if (!isHex(fg) || !isHex(bg) || contrast(fg, bg) >= min) return fg;
  const target = readableOn(bg);
  for (let t = 0.1; t < 1; t += 0.1) {
    const c = mix(fg, target, t);
    if (contrast(c, bg) >= min) return c;
  }
  return target;
}

/** One text colour that reads on every one of these backgrounds (a page, its cards and its rows). */
export function readableOnAll(fg: string, bgs: string[], min = 4.5): string {
  const ok = (c: string) => bgs.every((bg) => contrast(c, bg) >= min);
  if (!isHex(fg) || ok(fg)) return fg;
  const target = readableOn(bgs[0]);
  for (let t = 0.1; t < 1; t += 0.1) {
    const c = mix(fg, target, t);
    if (ok(c)) return c;
  }
  return target;
}
