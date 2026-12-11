import { describe, expect, it } from 'vitest';
import { createDemoBinder } from '../../presets/demoBinder';
import { buildPrintSpreadHTML } from '../../services/exporters/printSpread';
import { extractPrintParts, printFileName } from '../../services/exporters/printHtml';

describe('in-window printing (Mac app)', () => {
  const html = buildPrintSpreadHTML(createDemoBinder(), 11, 11, {
    paperSize: 'A4',
    noteFont: 'sans',
    blankMode: false,
  });
  const parts = extractPrintParts(html);

  it('keeps the pages and drops the self-printing script', () => {
    expect(parts.bodyHtml).toContain('print-page');
    expect(parts.bodyHtml).not.toMatch(/<script/i);
    expect(parts.bodyHtml).not.toContain('window.print');
  });

  it('moves @page rules out and points body rules at the wrapper', () => {
    expect(parts.pageCss).toMatch(/@page\s*\{[^}]*size:\s*A4/);
    expect(parts.css).not.toContain('@page');
    expect(parts.css).toMatch(/\.print-doc-body\s*\{/);
    expect(parts.css).toContain('.notes-body'); // class names containing "body" are untouched
    expect(parts.css).not.toMatch(/(^|[\s,}])body\s*\{/);
  });

  it('keeps the title for the saved PDF name', () => {
    expect(parts.title).toContain('Binder Print');
  });
});

describe('Mac app print file name', () => {
  it('uses the document title, made safe for a file name', () => {
    const html = '<html><head><title>Y10 / PHY: Pacing &amp; Plan</title></head><body></body></html>';
    expect(printFileName(html)).toBe('Y10 - PHY- Pacing & Plan.html');
  });

  it('falls back when there is no title', () => {
    expect(printFileName('<html><body></body></html>')).toBe('MVPlanner Print.html');
  });
});

describe('double-sided binder print order', () => {
  it('starts with a blank front, then Mon–Wed, Thu–Fri for each week', () => {
    const html = buildPrintSpreadHTML(createDemoBinder(), 11, 12, { paperSize: 'A4', noteFont: 'sans', blankMode: false });
    const pages = [...html.matchAll(/<section class="print-page (blank|verso|recto)"/g)].map((m) => m[1]);
    expect(pages).toEqual(['blank', 'verso', 'recto', 'verso', 'recto']);
  });
});
