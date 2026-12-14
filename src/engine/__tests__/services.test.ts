import { describe, expect, it } from 'vitest';
import { createDemoBinder } from '../../presets/demoBinder';
import { createNist2026Binder as nistForExport } from '../../presets/nist2026_2027';
import {
  parseCsvOrTextExceptions,
  parseIcsExceptions,
} from '../../services/calendarExceptionImporter';
import { generateIcsContent } from '../../services/exporters/icsExporter';
import { buildCoursePacingRows, pacingToCsv, pacingToMarkdown } from '../../services/exporters/pacingSheet';
import { buildPrintSpreadHTML } from '../../services/exporters/printSpread';
import { idCardsPerSheet } from '../../services/exporters/idCard';
import { buildGridSheetRows } from '../../services/exporters/xlsxExporter';
import { resolveSchedule, resolveSlot } from '../cycleEngine';
import { generateMarkdownArchive } from '../../services/exporters/archiveExporter';
import { decryptJSON, encryptJSON, isEncryptedEnvelope } from '../../store/cryptoLock';

describe('Calendar Exception Bulk Importer', () => {
  it('parses RFC 5545 .ics all-day holiday events with exclusive DTEND adjustment', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20261012',
      'DTEND;VALUE=DATE:20261017',
      'SUMMARY:October Break',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20261218',
      'DTEND;VALUE=DATE:20261219',
      'SUMMARY:Early Dismissal (11:30)',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const res = parseIcsExceptions(ics, '2026-08-01', '2027-06-30');
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({
      start: '2026-10-12',
      end: '2026-10-16',
      title: 'October Break',
      behavior: 'pause_cycle',
      selected: true,
    });
    expect(res[1]).toMatchObject({
      start: '2026-12-18',
      end: '2026-12-18',
      behavior: 'custom_bell',
    });
  });

  it('parses CSV and date-range paste lines', () => {
    const raw = `Start Date, End Date, Title, Behavior
2026-09-18, 2026-09-18, PL DAY, pause_cycle
2026-10-12..2026-10-16 October Break
2026-12-07 Rama IX Birthday`;
    const res = parseCsvOrTextExceptions(raw);
    expect(res).toHaveLength(3);
    expect(res[0].title).toBe('PL DAY');
    expect(res[1]).toMatchObject({ start: '2026-10-12', end: '2026-10-16', title: 'October Break' });
    expect(res[2]).toMatchObject({ start: '2026-12-07', end: '2026-12-07', title: 'Rama IX Birthday' });
  });
});

describe('Demo Timetable', () => {
  it('fills in only the week it opens on, with made-up classes', () => {
    const demo = createDemoBinder('2026-11-26');
    expect(demo.title).toBe('Demo Timetable');
    expect(demo.demoWeek).toBe('2026-11-23');
    const dates = new Set(Object.keys(demo.cellPlans).map((k) => k.slice(0, 10)));
    expect([...dates].every((d) => d >= '2026-11-23' && d <= '2026-11-27')).toBe(true);
    expect(demo.tasks?.some((t) => t.note)).toBe(true); // notes live in the single Notes list
    expect(Object.values(demo.courses).some((c) => c.code === 'Y10 PHY')).toBe(true);
  });

  it('opens on the coming week at the weekend', () => {
    expect(createDemoBinder('2026-11-28').demoWeek).toBe('2026-11-30');
  });
});

describe('Exporters', () => {
  const binder = nistForExport({ title: 'NIST 2026–2027 (Demo)' });

  it('generates valid ICS feed, Pacing Sheet, Markdown archive, and A4/Letter duplex print HTML', () => {
    const ics = generateIcsContent(binder, 10, 12);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('END:VCALENDAR');

    const rows = buildCoursePacingRows(binder, '13 PHY', 0, 45);
    expect(rows.length).toBeGreaterThan(100);
    expect(pacingToMarkdown(binder, '13 PHY', rows)).toContain('# 13 PHY — Pacing sheet');
    expect(pacingToCsv(rows)).toContain('Lesson #');

    const md = generateMarkdownArchive(binder, 10, 11);
    expect(md).toContain('# NIST 2026–2027 (Demo)');

    const htmlA4 = buildPrintSpreadHTML(binder, 11, 11, {
      paperSize: 'A4',
      noteFont: 'handwritten',
      blankMode: false,
    });
    expect(htmlA4).toContain('size: A4 portrait');
    expect(htmlA4).toContain('18mm');
    expect(htmlA4).not.toContain('rowspan');

    const htmlLetterBlank = buildPrintSpreadHTML(binder, 11, 11, {
      paperSize: 'LETTER',
      noteFont: 'sans',
      blankMode: true,
    });
    expect(htmlLetterBlank).toContain('size: letter portrait');
    expect(htmlLetterBlank).not.toContain('A2 Forces &amp; FBDs');
  });

  it('round-trips AES-GCM encrypted JSON envelopes', async () => {
    const sample = { hello: 'mvplanner', weeks: 38 };
    const env = await encryptJSON(sample, 'super-secret-pass');
    expect(isEncryptedEnvelope(env)).toBe(true);
    const decrypted = await decryptJSON<typeof sample>(env, 'super-secret-pass');
    expect(decrypted).toEqual(sample);
    await expect(decryptJSON(env, 'wrong-pass')).rejects.toThrow();
  });
});

describe('v1.25.2 print and export fixes (review 6)', () => {
  const rowHeights = (html: string) => {
    const table = html.slice(html.indexOf('<table class="tt-table"'), html.indexOf('</table>'));
    return [...table.matchAll(/<tr[^>]*style="height:([\d.]+)mm"/g)].map((m) => Number(m[1]));
  };

  it('6.1: six periods fit on A4 and US Letter (rows shrink to the page)', () => {
    const b = createDemoBinder('2026-12-08');
    const p4 = b.periods.find((p) => p.id === 'P4')!;
    const at = b.periods.indexOf(p4) + 1;
    b.periods = [...b.periods.slice(0, at), { ...p4, id: 'P5', label: 'P5' }, { ...p4, id: 'P6', label: 'P6' }, ...b.periods.slice(at)];
    for (const [paperSize, pageMm] of [['A4', 297], ['LETTER', 279.4]] as const) {
      const h = rowHeights(buildPrintSpreadHTML(b, 14, 14, { paperSize, noteFont: 'sans', blankMode: false }));
      expect(h.length).toBeGreaterThan(8);
      const total = h.reduce((a, x) => a + x, 0); // header row + period rows
      expect(total + 20 + 9).toBeLessThanOrEqual(pageMm);
    }
    // A timetable that already fits keeps its heights
    const demo = createDemoBinder('2026-12-08');
    const h = rowHeights(buildPrintSpreadHTML(demo, 14, 14, { paperSize: 'A4', noteFont: 'sans', blankMode: false }));
    expect(Math.max(...h)).toBeGreaterThan(38);
  });

  it('6.2: unit tags print on binder pages and show in the pacing sheet', () => {
    const b = createDemoBinder('2026-12-08');
    const sched = resolveSchedule(b);
    const week = sched.weeks.findIndex((w) => w.days.some((d) => d.iso === '2026-12-08'));
    const key = Object.keys(b.cellPlans).find((k) => k.startsWith('2026-12-08') && resolveSlot(b, sched.daysByIso['2026-12-08'], b.periods.find((p) => p.id === k.split('__')[1])!).courseId)!;
    const courseId = resolveSlot(b, sched.daysByIso['2026-12-08'], b.periods.find((p) => p.id === key.split('__')[1])!).courseId!;
    b.units = { u1: { id: 'u1', courseId, number: '2', name: 'Forces', total: 6, createdAt: '2026-12-01T00:00:00Z' } };
    b.cellPlans[key] = { ...b.cellPlans[key], unit: { id: 'u1', lesson: 3 } };
    expect(buildPrintSpreadHTML(b, week, week, { paperSize: 'A4', noteFont: 'sans', blankMode: false })).toContain('U2 L3');
    const rows = buildCoursePacingRows(b, courseId, week, week);
    expect(rows.find((r) => r.date === '2026-12-08')?.unit).toBe('U2 L3');
    expect(pacingToCsv(rows).startsWith('﻿')).toBe(true); // 6.9: Excel reads it as UTF-8
  });

  it('6.4: says how many ID cards fit on a sheet', () => {
    expect(idCardsPerSheet(75, 45, 'A4')).toBeGreaterThanOrEqual(10);
    expect(idCardsPerSheet(86, 54, 'A4')).toBe(8);
  });

  it('6.5: the Excel grid shows class codes, not ids', () => {
    const b = createDemoBinder('2026-12-08');
    const letter = b.cycleLetters[0];
    const pid = Object.keys(b.cycleGrid[letter])[0];
    const id = b.cycleGrid[letter][pid];
    b.courses['course-1730000'] = { ...b.courses[id], id: 'course-1730000', code: 'BIO 11' };
    b.cycleGrid[letter][pid] = 'course-1730000';
    const flat = buildGridSheetRows(b).flat();
    expect(flat).toContain('BIO 11');
    expect(flat).not.toContain('course-1730000');
  });

  it('6.8: the pacing sheet shows school holidays between lessons, once per break', () => {
    const b = nistForExport();
    const rows = buildCoursePacingRows(b, '13 PHY', 0, 45);
    const hol = rows.filter((r) => r.status === 'holiday');
    expect(hol.length).toBeGreaterThan(0);
    expect(hol.every((r) => r.statusNote)).toBe(true);
  });
});
