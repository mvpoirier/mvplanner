// Prints a standalone HTML document (binder spread, pacing sheet).
// On the website it opens in a new tab that prints itself. The installed Mac app has no tabs,
// so there the document is saved to ~/Downloads and opened in the default web browser, where it
// prints itself the same way. If that fails, or a browser blocks the new tab, the pages are drawn
// into this window (inside a shadow root, so the app's own styles don't leak in) and printed here.

import { peekDesktopApp } from '../../platform/desktop';

export interface PrintParts {
  title: string;
  /** @page rules: these only work in the main document. */
  pageCss: string;
  /** Every other rule, with `body` selectors pointed at the wrapper div. */
  css: string;
  /** The body's markup with scripts removed. */
  bodyHtml: string;
}

const PAGE_RULE = /@page\b[^{]*\{[^}]*\}/g;

/** Splits a print document into the pieces the in-window printer needs. */
export function extractPrintParts(html: string): PrintParts {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? '';
  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  const pageCss = (styles.match(PAGE_RULE) ?? []).join('\n');
  const css = styles
    .replace(PAGE_RULE, '')
    .replace(/(^|[\s,}])body(?=[\s,{.:#[])/g, '$1.print-doc-body');
  const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  const bodyHtml = body.replace(/<script\b[\s\S]*?<\/script>/gi, '');
  return { title, pageCss, css, bodyHtml };
}

const LAYER_ID = 'mvp-print-layer';

function decodeEntities(s: string): string {
  const t = document.createElement('textarea');
  t.innerHTML = s;
  return t.value;
}

/** Draws the document into this window (print only) and returns a cleanup function. */
function mountPrintLayer(html: string): () => void {
  document.getElementById(LAYER_ID)?.remove();
  document.getElementById(`${LAYER_ID}-style`)?.remove();
  const parts = extractPrintParts(html);

  const docStyle = document.createElement('style');
  docStyle.id = `${LAYER_ID}-style`;
  docStyle.textContent = `
    #${LAYER_ID} { display: none; }
    @media print {
      ${parts.pageCss}
      html, body { height: auto !important; min-height: 0 !important; overflow: visible !important; background: #fff !important; margin: 0 !important; }
      body > *:not(#${LAYER_ID}) { display: none !important; }
      #${LAYER_ID} { display: block !important; }
    }`;
  document.head.appendChild(docStyle);

  const host = document.createElement('div');
  host.id = LAYER_ID;
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `${parts.css}\n@media print { .print-doc-body { background: #fff !important; } }`;
  const wrap = document.createElement('div');
  wrap.className = 'print-doc-body';
  // The markup is built by our own exporters, which escape every user value.
  wrap.innerHTML = parts.bodyHtml;
  root.append(style, wrap);
  document.body.appendChild(host);

  const oldTitle = document.title;
  if (parts.title) document.title = decodeEntities(parts.title); // names the saved PDF
  return () => {
    host.remove();
    docStyle.remove();
    document.title = oldTitle;
  };
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export type PrintOutcome = 'tab' | 'browser' | 'dialog' | 'failed';

/** A safe file name for the print document, from its title. */
export function printFileName(html: string): string {
  const title = extractPrintParts(html)
    .title.replace(/&amp;/g, '&')
    .replace(/&[a-z#0-9]+;/gi, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return `${title || 'MVPlanner Print'}.html`;
}

/** Mac app: save to Downloads and open in the default browser. False if the app can't. */
async function printViaBrowser(html: string): Promise<boolean> {
  const d = peekDesktopApp();
  if (!d?.fs || !d.shell?.openPath) return false;
  const path = `~/Downloads/${printFileName(html)}`;
  try {
    await d.fs.writeFile(path, html, 'utf8');
    await d.shell.openPath(path);
    return true;
  } catch {
    return false;
  }
}

async function printInWindow(html: string, viaDesktop: boolean): Promise<PrintOutcome> {
  const cleanup = mountPrintLayer(html);
  try {
    await nextFrame();
    await nextFrame();
    if (viaDesktop) {
      const win = peekDesktopApp()?.window;
      if (win?.print) {
        try {
          await win.print();
          return 'dialog';
        } catch {
          // Fall through to the browser's own print.
        }
      }
    }
    window.print();
    return 'dialog';
  } catch {
    return 'failed';
  } finally {
    cleanup();
  }
}

/** Opens the system print dialog for a standalone HTML document. Call from a click. */
export async function printHtmlDocument(html: string): Promise<PrintOutcome> {
  if (await printViaBrowser(html)) return 'browser';
  if (peekDesktopApp()?.window?.print) return printInWindow(html, true);
  const w = window.open('', '_blank');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    return 'tab';
  }
  return printInWindow(html, false);
}
