// Phone lesson editor that shows formatting as you type (v1.29.0): bold looks bold and highlight
// looks yellow, with no ** or == on screen. What is saved is still the same light markup as
// everywhere else, so the binder, print and sync are unchanged. The rules live in engine/richRuns.ts.

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import {
  enterEdit,
  listEdits,
  markupToRuns,
  replaceRange,
  runsText,
  runsToHtml,
  runsToMarkup,
  toggleRunStyle,
  wordAt,
  type Run,
  type RunStyle,
} from '../../engine/richRuns';

export interface RichEditorHandle {
  toggle: (style: RunStyle) => void;
  list: (kind: 'bullet' | 'number') => void;
}

interface RichEditorProps {
  value: string;
  onChange: (text: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
  label: string;
  autoFocus?: boolean;
}

type Style = Omit<Run, 'text'>;

const clear = (c: string): boolean => !c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c) || c === 'initial' || c === 'inherit';

/** How an element changes the style of the words inside it (its tag and any inline style). */
function styleOf(el: HTMLElement, base: Style): Style {
  const s: Style = { ...base };
  const tag = el.tagName;
  if (tag === 'B' || tag === 'STRONG') s.bold = true;
  if (tag === 'I' || tag === 'EM') s.italic = true;
  if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') s.strike = true;
  if (tag === 'MARK') s.mark = true;
  if (tag === 'A' && el.getAttribute('href')) s.href = el.getAttribute('href')!;
  const st = el.style;
  if (st.fontWeight) s.bold = st.fontWeight === 'bold' || Number(st.fontWeight) >= 600;
  if (st.fontStyle) s.italic = st.fontStyle === 'italic';
  if (st.textDecoration || st.textDecorationLine) s.strike = `${st.textDecoration} ${st.textDecorationLine}`.includes('line-through');
  if (st.backgroundColor) s.mark = !clear(st.backgroundColor);
  return s;
}

/** Read what is on screen as runs. A line break the browser adds after the last line is not text. */
function readRuns(root: Node, keepLastBreak = false): Run[] {
  const out: Run[] = [];
  let lastBr = -1;
  const walk = (node: Node, style: Style) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node as Text).data.replace(/​/g, '');
      if (text) out.push({ ...style, text });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    if (el.tagName === 'BR') {
      if (el.dataset.spare) return;
      const block = el.parentElement;
      const aloneInBlock = !!block && block !== root && /^(DIV|P)$/.test(block.tagName) && block.childNodes.length === 1;
      if (aloneInBlock) return;
      lastBr = out.length;
      out.push({ text: '\n' });
      return;
    }
    if (/^(DIV|P|LI)$/.test(el.tagName) && out.length > 0) out.push({ text: '\n' });
    const inner = styleOf(el, style);
    el.childNodes.forEach((c) => walk(c, inner));
  };
  root.childNodes.forEach((c) => walk(c, {}));
  if (!keepLastBreak && lastBr === out.length - 1 && lastBr >= 0) out.pop();
  return out;
}

/** How many characters come before a place in the editor. */
function offsetOf(root: HTMLElement, node: Node, offset: number): number {
  const r = document.createRange();
  r.selectNodeContents(root);
  try {
    r.setEnd(node, offset);
  } catch {
    return 0;
  }
  return runsText(readRuns(r.cloneContents(), true)).length;
}

function placeAt(root: HTMLElement, at: number): [Node, number] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let pos = 0;
  let last: Text | null = null;
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const len = n.data.length;
    // At a join, stay in the earlier piece unless that would sit before a line break's far side
    if (at < pos + len || (at === pos + len && !n.data.endsWith('\n'))) return [n, at - pos];
    pos += len;
    last = n;
  }
  const spare = root.querySelector('br[data-spare]');
  if (spare) return [root, Array.prototype.indexOf.call(root.childNodes, spare)];
  return last ? [last, last.data.length] : [root, 0];
}

function setSelection(root: HTMLElement, start: number, end: number): void {
  const sel = window.getSelection();
  if (!sel) return;
  const r = document.createRange();
  const [sn, so] = placeAt(root, start);
  const [en, eo] = start === end ? [sn, so] : placeAt(root, end);
  r.setStart(sn, so);
  r.setEnd(en, eo);
  sel.removeAllRanges();
  sel.addRange(r);
}

export const RichEditor = forwardRef<RichEditorHandle, RichEditorProps>(function RichEditor(
  { value, onChange, readOnly, placeholder, className, label, autoFocus },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const shown = useRef<string | null>(null); // the markup now on screen
  const changed = useRef(onChange);
  changed.current = onChange;

  // Show the saved text. While typing, the screen is already right and is left alone.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || value === shown.current) return;
    if (shown.current !== null && !value.trim() && !shown.current.trim() && document.activeElement === root) return;
    root.innerHTML = runsToHtml(markupToRuns(value));
    shown.current = value;
  }, [value]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !autoFocus || readOnly) return;
    root.focus();
    const end = (root.textContent ?? '').length;
    setSelection(root, end, end);
  }, [autoFocus, readOnly]);

  const emit = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const text = runsToMarkup(readRuns(root));
    if (text === shown.current) return;
    shown.current = text;
    changed.current(text);
  }, []);

  /** What is on screen and where the selection is (the end of the text when it is elsewhere). */
  const read = useCallback((): { runs: Run[]; start: number; end: number } | null => {
    const root = rootRef.current;
    if (!root) return null;
    const runs = readRuns(root);
    const total = runsText(runs).length;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !root.contains(sel.anchorNode) || !root.contains(sel.focusNode)) return { runs, start: total, end: total };
    const range = sel.getRangeAt(0);
    const start = Math.min(total, offsetOf(root, range.startContainer, range.startOffset));
    const end = range.collapsed ? start : Math.min(total, offsetOf(root, range.endContainer, range.endOffset));
    return { runs, start, end: Math.max(start, end) };
  }, []);

  const show = useCallback(
    (runs: Run[], start: number, end: number) => {
      const root = rootRef.current;
      if (!root) return;
      root.innerHTML = runsToHtml(runs);
      root.focus();
      setSelection(root, start, end);
      emit();
    },
    [emit],
  );

  const toggle = useCallback(
    (style: RunStyle) => {
      const now = read();
      const root = rootRef.current;
      if (!now || !root || readOnly) return;
      let { start, end } = now;
      const caret = start === end;
      if (caret) {
        const word = wordAt(runsText(now.runs), start);
        if (!word || start === word[0] || start === word[1]) {
          // Nothing picked and not inside a word: switch the style on (or off) for what is typed next.
          // An unseen marker holds the new style until the first letter lands in it.
          let pos = 0;
          let here: Run = { text: '' };
          for (const r of now.runs) {
            if (start > pos && start <= pos + r.text.length && r.text !== '\n') here = r;
            pos += r.text.length;
          }
          const holder: Run = { ...here, href: undefined, text: '\u200b', [style]: !here[style] || undefined };
          const a = replaceRange(now.runs, start, start, 'x');
          let at = 0;
          const i = a.findIndex((r) => (at += r.text.length) > start && r.text === 'x');
          a[i] = holder;
          root.innerHTML = runsToHtml(a);
          root.focus();
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
            const k = n.data.indexOf('\u200b');
            if (k >= 0) {
              window.getSelection()?.collapse(n, k + 1);
              break;
            }
          }
          return;
        }
        [start, end] = word;
      }
      const next = toggleRunStyle(now.runs, start, end, style);
      show(next, caret ? now.start : start, caret ? now.start : end);
    },
    [read, show, readOnly],
  );

  const edit = useCallback(
    (edits: { from: number; to: number; insert: string }[], caret: (text: string) => number, now: { runs: Run[] }) => {
      let runs = now.runs;
      for (const e of edits) runs = replaceRange(runs, e.from, e.to, e.insert);
      const at = Math.max(0, Math.min(runsText(runs).length, caret(runsText(runs))));
      show(runs, at, at);
    },
    [show],
  );

  const list = useCallback(
    (kind: 'bullet' | 'number') => {
      const now = read();
      if (!now || readOnly) return;
      const edits = listEdits(runsText(now.runs), now.start, now.end, kind);
      const grow = edits.reduce((n, e) => n + e.insert.length - (e.to - e.from), 0);
      edit(edits, () => now.end + grow, now);
    },
    [read, edit, readOnly],
  );

  useImperativeHandle(ref, () => ({ toggle, list }), [toggle, list]);

  // Enter makes a plain new line (and carries a list on); the browser's own way adds boxes
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onBefore = (e: InputEvent) => {
      const styles: Record<string, RunStyle> = { formatBold: 'bold', formatItalic: 'italic', formatStrikeThrough: 'strike' };
      if (styles[e.inputType]) {
        e.preventDefault();
        toggle(styles[e.inputType]);
        return;
      }
      if (e.inputType !== 'insertParagraph' && e.inputType !== 'insertLineBreak') return;
      if (!e.cancelable || e.isComposing) return; // mid-word on some keyboards: read back as a new line anyway
      const now = read();
      if (!now) return;
      e.preventDefault();
      const ed = enterEdit(runsText(now.runs), now.start, now.end);
      edit([ed], () => ed.from + ed.insert.length, now);
    };
    root.addEventListener('beforeinput', onBefore);
    return () => root.removeEventListener('beforeinput', onBefore);
  }, [read, edit, toggle]);

  return (
    <div
      ref={rootRef}
      className={`rich-editor ${className ?? ''}${value ? '' : ' is-empty'}`}
      contentEditable={!readOnly}
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      aria-readonly={readOnly || undefined}
      data-placeholder={placeholder}
      spellCheck
      onInput={emit}
      onBlur={emit}
      onPaste={(e) => {
        // Paste words only: no fonts, colours or boxes from other apps
        e.preventDefault();
        const now = read();
        if (!now || readOnly) return;
        const text = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
        edit([{ from: now.start, to: now.end, insert: text }], () => now.start + text.length, now);
      }}
      onDrop={(e) => e.preventDefault()}
    />
  );
});
