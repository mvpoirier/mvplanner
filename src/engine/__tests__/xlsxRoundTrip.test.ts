import { describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { createDemoBinder } from '../../presets/demoBinder';
import {
  buildFinalSheetRows,
  buildGridSheetRows,
  downloadXlsxWorkbook,
} from '../../services/exporters/xlsxExporter';
import { importWorkbookFile } from '../../services/xlsxImporter';

// Keep the real library, but catch the finished workbook instead of downloading it.
const saved = vi.hoisted(() => ({ name: '', bytes: new ArrayBuffer(0) }));
vi.mock('xlsx', async (importOriginal) => {
  const real = await importOriginal<typeof import('xlsx')>();
  return {
    ...real,
    writeFile: (wb: XLSX.WorkBook, name: string) => {
      saved.name = name;
      saved.bytes = real.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    },
  };
});

describe('Excel export and import', () => {
  it('exports a workbook that reads back with the same cells and imports again', async () => {
    const binder = createDemoBinder('2026-09-14');
    await downloadXlsxWorkbook(binder, 0, 5);
    expect(saved.name).toMatch(/\.xlsx$/);

    const wb = XLSX.read(saved.bytes, { type: 'array' });
    expect(wb.SheetNames).toEqual(['Grid', 'FINAL (with notes)']);
    const rows = (name: string) =>
      XLSX.utils.sheet_to_json<string[]>(wb.Sheets[name], { header: 1, defval: '' });
    expect(rows('Grid')).toEqual(buildGridSheetRows(binder));
    expect(rows('FINAL (with notes)')).toEqual(buildFinalSheetRows(binder, 0, 5));

    const result = await importWorkbookFile(new File([saved.bytes], saved.name));
    expect(result.binder.cycleLetters).toEqual(binder.cycleLetters);
    expect(result.importedCourses).toBeGreaterThan(0);
  });
});
