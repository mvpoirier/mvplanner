// The phone's lesson editor shows formatting as you type (v1.29.0). It reads what is on screen as
// a list of "runs" (a piece of text and how it is styled) and this file turns runs into the
// stored markup: **bold** *italic* ~~strike~~ ==highlight== [text](link). Pure (richRuns.test.ts).

import { parseInline, type InlineToken } from './richText';

export interface Run {
  /** The text, or "\n" for a line break. */
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  mark?: boolean;
  href?: string;
}

const same = (a: Run, b: Run): boolean =>
  !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.strike === !!b.strike && !!a.mark === !!b.mark && (a.href ?? '') === (b.href ?? '');

function wrap(r: Run): string {
  if (!r.bold && !r.italic && !r.strike && !r.mark && !r.href) return r.text;
  // Markers hug the words: spaces at either end stay outside, or the markup would not read back
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.text)!;
  let core = m[2];
  if (!core) return r.text;
  if (r.href) core = `[${core.replace(/[[\]]/g, '')}](${r.href})`;
  // Bold and italic together use _ for the italic: ***x*** does not read back
  if (r.italic) core = r.bold ? `_${core}_` : `*${core}*`;
  if (r.bold) core = `**${core}**`;
  if (r.strike) core = `~~${core}~~`;
  if (r.mark) core = `==${core}==`;
  return m[1] + core + m[3];
}

/** Runs → stored markup. Styling never crosses a line break. */
export function runsToMarkup(runs: Run[]): string {
  const merged: Run[] = [];
  for (const r of runs) {
    if (!r.text) continue;
    for (const part of r.text.split(/(\n)/)) {
      if (!part) continue;
      const piece: Run = part === '\n' ? { text: '\n' } : { ...r, text: part };
      const last = merged[merged.length - 1];
      if (last && last.text !== '\n' && piece.text !== '\n' && same(last, piece)) last.text += piece.text;
      else merged.push(piece);
    }
  }
  return merged.map(wrap).join('');
}

/** A list line: its marker ("- ", "3. ") and the words after it. */
export function listPrefix(line: string): { prefix: string; rest: string; number: number | null } | null {
  const b = /^(\s*[-•*]\s+)(.*)$/.exec(line);
  if (b) return { prefix: b[1], rest: b[2], number: null };
  const n = /^(\s*(\d+)[.)]\s+)(.*)$/.exec(line);
  if (n) return { prefix: n[1], rest: n[3], number: Number(n[2]) };
  return null;
}

/** What a list button does to one line: the marker to put at its start ('' = take it off). */
export function nextListPrefix(line: string, kind: 'bullet' | 'number', previousLine: string | null): string {
  const cur = listPrefix(line);
  if (kind === 'bullet') return cur && cur.number === null ? '' : '- ';
  if (cur && cur.number !== null) return '';
  const prev = previousLine === null ? null : listPrefix(previousLine);
  return `${prev && prev.number !== null ? prev.number + 1 : 1}. `;
}

// ---------- Stored markup → runs, and editing runs ----------


export type RunStyle = 'bold' | 'italic' | 'strike' | 'mark';

function flatten(tokens: InlineToken[], style: Omit<Run, 'text'>, out: Run[]): void {
  for (const t of tokens) {
    if (t.kind === 'text') out.push({ ...style, text: t.text });
    else if (t.kind === 'link') out.push({ ...style, text: t.text, href: t.href });
    else flatten(t.children, { ...style, [t.kind]: true }, out);
  }
}

/** Stored markup → runs. List markers ("- ", "1. ") stay as plain words. */
export function markupToRuns(text: string): Run[] {
  const out: Run[] = [];
  text.split('\n').forEach((line, i) => {
    if (i > 0) out.push({ text: '\n' });
    flatten(parseInline(line), {}, out);
  });
  return out.filter((r) => r.text);
}

export const runsText = (runs: Run[]): string => runs.map((r) => r.text).join('');

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Runs → the HTML the editor shows. Ends with a spare <br> when the last line is empty. */
export function runsToHtml(runs: Run[]): string {
  let html = '';
  for (const r of runs) {
    let h = esc(r.text);
    if (r.href) h = `<a class="note-link" href="${esc(r.href)}">${h}</a>`;
    if (r.italic) h = `<i>${h}</i>`;
    if (r.bold) h = `<b>${h}</b>`;
    if (r.strike) h = `<s>${h}</s>`;
    if (r.mark) h = `<mark class="note-mark">${h}</mark>`;
    html += h;
  }
  return runsText(runs).endsWith('\n') ? `${html}<br data-spare="1">` : html;
}

/** Cut the runs so that `at` (a character position) falls between two runs; gives that index. */
function splitAt(runs: Run[], at: number): number {
  let pos = 0;
  for (let i = 0; i < runs.length; i++) {
    const len = runs[i].text.length;
    if (at === pos) return i;
    if (at < pos + len) {
      const r = runs[i];
      runs.splice(i, 1, { ...r, text: r.text.slice(0, at - pos) }, { ...r, text: r.text.slice(at - pos) });
      return i + 1;
    }
    pos += len;
  }
  return runs.length;
}

/** Replace characters start..end with plain text. */
export function replaceRange(runs: Run[], start: number, end: number, text: string): Run[] {
  const out = runs.map((r) => ({ ...r }));
  const a = splitAt(out, start);
  const b = splitAt(out, end);
  out.splice(a, b - a, ...(text ? [{ text }] : []));
  return out;
}

/** Turn a style on for characters start..end, or off when all of them already have it. */
export function toggleRunStyle(runs: Run[], start: number, end: number, style: RunStyle): Run[] {
  const out = runs.map((r) => ({ ...r }));
  const a = splitAt(out, start);
  const b = splitAt(out, end);
  const picked = out.slice(a, b).filter((r) => r.text.trim());
  const on = !(picked.length > 0 && picked.every((r) => r[style]));
  for (let i = a; i < b; i++) if (out[i].text !== '\n') out[i][style] = on || undefined;
  return out;
}

/** The word around a caret, as [start, end); null when the caret is not touching a word. */
export function wordAt(text: string, caret: number): [number, number] | null {
  let s = caret;
  let e = caret;
  while (s > 0 && /\S/.test(text[s - 1])) s--;
  while (e < text.length && /\S/.test(text[e])) e++;
  return e > s ? [s, e] : null;
}

/** Enter key: where a new line goes, with the next list marker; a second Enter on an empty item ends the list. */
export function enterEdit(text: string, start: number, end: number): { from: number; to: number; insert: string } {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const lp = start === end ? listPrefix(text.slice(lineStart, start)) : null;
  if (!lp) return { from: start, to: end, insert: '\n' };
  if (!lp.rest.trim()) return { from: lineStart, to: start, insert: '' };
  return { from: start, to: end, insert: `\n${lp.number === null ? lp.prefix : lp.prefix.replace(/\d+/, String(lp.number + 1))}` };
}

/** List button: the marker changes for every line the selection touches, last line first. */
export function listEdits(text: string, start: number, end: number, kind: 'bullet' | 'number'): { from: number; to: number; insert: string }[] {
  const first = text.lastIndexOf('\n', start - 1) + 1;
  const starts: number[] = [];
  for (let p = first; p <= Math.max(end, first); ) {
    starts.push(p);
    const nl = text.indexOf('\n', p);
    if (nl === -1 || nl >= end) break;
    p = nl + 1;
  }
  const lineAt = (p: number) => text.slice(p, text.indexOf('\n', p) === -1 ? text.length : text.indexOf('\n', p));
  const edits: { from: number; to: number; insert: string }[] = [];
  let prev: string | null = first > 0 ? lineAt(text.lastIndexOf('\n', first - 2) + 1) : null;
  for (const p of starts) {
    const line = lineAt(p);
    const insert = nextListPrefix(line, kind, prev);
    edits.push({ from: p, to: p + (listPrefix(line)?.prefix.length ?? 0), insert });
    prev = insert + (listPrefix(line)?.rest ?? line);
  }
  return edits.reverse();
}
