// Fonts themes can use. They are bundled with the app (no internet needed, works in the Mac app).
// The @font-face rules are added once; the browser only downloads a font when a theme uses it.

import interUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import nunitoUrl from '@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2?url';
import frauncesUrl from '@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2?url';
import oswaldUrl from '@fontsource-variable/oswald/files/oswald-latin-wght-normal.woff2?url';
import sourceSansUrl from '@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2?url';
import dmSansUrl from '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url';
import spaceGroteskUrl from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url';
import caveatUrl from '@fontsource-variable/caveat/files/caveat-latin-wght-normal.woff2?url';
import cormorantUrl from '@fontsource-variable/cormorant-garamond/files/cormorant-garamond-latin-wght-normal.woff2?url';
import plexMono400Url from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2?url';
import plexMono600Url from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2?url';
import patrickHandUrl from '@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2?url';
import specialEliteUrl from '@fontsource/special-elite/files/special-elite-latin-400-normal.woff2?url';
import kalam400Url from '@fontsource/kalam/files/kalam-latin-400-normal.woff2?url';
import kalam700Url from '@fontsource/kalam/files/kalam-latin-700-normal.woff2?url';
import architectsUrl from '@fontsource/architects-daughter/files/architects-daughter-latin-400-normal.woff2?url';
import vt323Url from '@fontsource/vt323/files/vt323-latin-400-normal.woff2?url';
import courier400Url from '@fontsource/courier-prime/files/courier-prime-latin-400-normal.woff2?url';
import courier700Url from '@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff2?url';
import atkinson400Url from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2?url';
import orbitronUrl from '@fontsource-variable/orbitron/files/orbitron-latin-wght-normal.woff2?url';
import shareTechMonoUrl from '@fontsource/share-tech-mono/files/share-tech-mono-latin-400-normal.woff2?url';
import atkinson700Url from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2?url';

interface FontFile {
  url: string;
  /** '400' or a range like '100 900' for variable fonts. */
  weight: string;
}

export interface FontChoice {
  id: string;
  label: string;
  /** CSS font-family value. */
  family: string;
  kind: 'Sans' | 'Serif' | 'Hand' | 'Mono' | 'Display';
  /** Bundled files; none for system fonts. */
  files?: FontFile[];
  /** Multiplies the text size (fonts that look small, like Caveat). */
  scale?: number;
}

const SANS_FALLBACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

/** Every font the theme editor offers, in menu order. 'auto' keeps the app's own font. */
export const FONT_CHOICES: FontChoice[] = [
  { id: 'auto', label: 'As now', family: '', kind: 'Sans' },
  { id: 'system', label: 'System', family: SANS_FALLBACK, kind: 'Sans' },
  { id: 'inter', label: 'Inter', family: `"MVP Inter", ${SANS_FALLBACK}`, kind: 'Sans', files: [{ url: interUrl, weight: '100 900' }] },
  { id: 'nunito', label: 'Nunito (rounded)', family: `"MVP Nunito", ${SANS_FALLBACK}`, kind: 'Sans', files: [{ url: nunitoUrl, weight: '200 1000' }] },
  { id: 'dm-sans', label: 'DM Sans', family: `"MVP DM Sans", ${SANS_FALLBACK}`, kind: 'Sans', files: [{ url: dmSansUrl, weight: '100 1000' }] },
  { id: 'source-sans', label: 'Source Sans', family: `"MVP Source Sans", ${SANS_FALLBACK}`, kind: 'Sans', files: [{ url: sourceSansUrl, weight: '200 900' }] },
  { id: 'atkinson', label: 'Atkinson (easy to read)', family: `"MVP Atkinson", ${SANS_FALLBACK}`, kind: 'Sans', files: [{ url: atkinson400Url, weight: '400' }, { url: atkinson700Url, weight: '700' }] },
  { id: 'space-grotesk', label: 'Space Grotesk', family: `"MVP Space Grotesk", ${SANS_FALLBACK}`, kind: 'Display', files: [{ url: spaceGroteskUrl, weight: '300 700' }] },
  { id: 'oswald', label: 'Oswald (tall)', family: `"MVP Oswald", ${SANS_FALLBACK}`, kind: 'Display', files: [{ url: oswaldUrl, weight: '200 700' }] },
  { id: 'fraunces', label: 'Fraunces (serif)', family: '"MVP Fraunces", Georgia, serif', kind: 'Serif', files: [{ url: frauncesUrl, weight: '100 900' }] },
  { id: 'cormorant', label: 'Cormorant (elegant)', family: '"MVP Cormorant", Georgia, serif', kind: 'Serif', files: [{ url: cormorantUrl, weight: '300 700' }], scale: 1.15 },
  { id: 'georgia', label: 'Georgia', family: 'Georgia, "Times New Roman", serif', kind: 'Serif' },
  { id: 'caveat', label: 'Caveat (handwriting)', family: '"MVP Caveat", cursive', kind: 'Hand', files: [{ url: caveatUrl, weight: '400 700' }], scale: 1.3 },
  { id: 'patrick-hand', label: 'Patrick Hand', family: '"MVP Patrick Hand", cursive', kind: 'Hand', files: [{ url: patrickHandUrl, weight: '400' }], scale: 1.12 },
  { id: 'kalam', label: 'Kalam (pen)', family: '"MVP Kalam", cursive', kind: 'Hand', files: [{ url: kalam400Url, weight: '400' }, { url: kalam700Url, weight: '700' }] },
  { id: 'architects-daughter', label: 'Architect (drafting)', family: '"MVP Architects Daughter", cursive', kind: 'Hand', files: [{ url: architectsUrl, weight: '400' }] },
  { id: 'special-elite', label: 'Special Elite (typewriter)', family: '"MVP Special Elite", "Courier New", monospace', kind: 'Mono', files: [{ url: specialEliteUrl, weight: '400' }] },
  { id: 'courier-prime', label: 'Courier Prime', family: '"MVP Courier Prime", "Courier New", monospace', kind: 'Mono', files: [{ url: courier400Url, weight: '400' }, { url: courier700Url, weight: '700' }] },
  { id: 'plex-mono', label: 'IBM Plex Mono', family: '"MVP Plex Mono", ui-monospace, monospace', kind: 'Mono', files: [{ url: plexMono400Url, weight: '400' }, { url: plexMono600Url, weight: '600' }] },
  { id: 'orbitron', label: 'Orbitron (digital clock)', family: '"MVP Orbitron", ui-monospace, monospace', kind: 'Display', files: [{ url: orbitronUrl, weight: '400 900' }] },
  { id: 'share-tech-mono', label: 'Share Tech Mono (flip board)', family: '"MVP Share Tech Mono", ui-monospace, monospace', kind: 'Mono', files: [{ url: shareTechMonoUrl, weight: '400' }] },
  { id: 'vt323', label: 'VT323 (retro screen)', family: '"MVP VT323", ui-monospace, monospace', kind: 'Mono', files: [{ url: vt323Url, weight: '400' }], scale: 1.4 },
];

export function fontChoice(id: string): FontChoice {
  return FONT_CHOICES.find((f) => f.id === id) ?? FONT_CHOICES[0];
}

export function isFontId(id: unknown): id is string {
  return typeof id === 'string' && FONT_CHOICES.some((f) => f.id === id);
}

function familyName(f: FontChoice): string {
  return /^"([^"]+)"/.exec(f.family)?.[1] ?? '';
}

function faceRules(src: (file: FontFile) => string, ids?: string[]): string {
  return FONT_CHOICES.filter((f) => f.files && (!ids || ids.includes(f.id)))
    .flatMap((f) =>
      f.files!.map(
        (file) =>
          `@font-face{font-family:"${familyName(f)}";font-style:normal;font-display:swap;font-weight:${file.weight};src:${src(file)} format("woff2");}`,
      ),
    )
    .join('\n');
}

let installed = false;
/** Adds the @font-face rules to the page (once). */
export function installThemeFonts(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const style = document.createElement('style');
  style.id = 'mvp-theme-fonts';
  style.textContent = faceRules((file) => `url("${file.url}")`);
  document.head.appendChild(style);
}

const dataUrlCache = new Map<string, string>();

async function toDataUrl(url: string): Promise<string> {
  const hit = dataUrlCache.get(url);
  if (hit) return hit;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Font not loaded (${res.status})`);
  const buf = new Uint8Array(await res.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  const data = `data:font/woff2;base64,${btoa(bin)}`;
  dataUrlCache.set(url, data);
  return data;
}

/**
 * @font-face rules with the fonts built in (for print pages, which open on their own).
 * Returns '' if the fonts can't be read; the print then falls back to system fonts.
 */
export async function inlineFontCss(ids: string[]): Promise<string> {
  const wanted = FONT_CHOICES.filter((f) => f.files && ids.includes(f.id));
  if (wanted.length === 0) return '';
  try {
    const urls = new Map<string, string>();
    for (const f of wanted) for (const file of f.files!) urls.set(file.url, await toDataUrl(file.url));
    return faceRules((file) => `url("${urls.get(file.url)}")`, ids);
  } catch {
    return '';
  }
}
