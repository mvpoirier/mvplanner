// Milestone 1 Export & Print Studio Modal:
// Date range picker, A4 / US Letter toggle, and all 6 export formats.

import React, { useMemo, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import type { AcademicYearBinder, IdCardOptions, PaperSize } from '../types/planner';
import { buildIdCardSheetHTML, idCardOptions, idCardsPerSheet } from '../services/exporters/idCard';
import { printHtmlDocument } from '../services/exporters/printHtml';
import { IdCardPanel } from './IdCardPanel';
import { formatWeekShortLabel, type ResolvedSchedule } from '../engine/cycleEngine';
import { RANGE_PICKS, rangeFor } from '../engine/exportRange';
import { noteBackup } from '../services/backupReminder';
import { usePlannerStore } from '../store/usePlannerStore';
import { openPrintSpread } from '../services/exporters/printSpread';
import {
  buildCoursePacingRows,
  openPacingPrintView,
  pacingToCsv,
  pacingToMarkdown,
} from '../services/exporters/pacingSheet';
import { downloadXlsxWorkbook, generateFinalCsv } from '../services/exporters/xlsxExporter';
import { generateIcsContent } from '../services/exporters/icsExporter';
import {
  downloadWorkspaceJson,
  generateMarkdownArchive,
  generateOfflineHtmlArchive,
  triggerFileDownload,
} from '../services/exporters/archiveExporter';
import { useModal } from '../hooks/useModal';
import { findTheme, isPlainDefault, printLookFor, printTheme, resolveTheme, themeFontIds } from '../themes/engine';
import { inlineFontCss } from '../themes/fonts';
import { useChosenCoverHex } from '../themes/useTheme';
import type { PrintLook } from '../themes/types';
import { mondayOf, todayISO } from '../engine/dateUtils';
import { extraNoteSections } from '../engine/tasks';

type ExportFormat = 'binder-pdf' | 'blank-pdf' | 'id-card' | 'pacing' | 'json' | 'xlsx' | 'ics-archive';

interface ExportStudioModalProps {
  open: boolean;
  onClose: () => void;
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  /** Set to 'id-card' to open on the ID card (the toolbar's ID card button); bump `openKey` each time. */
  startOn?: 'id-card' | null;
  openKey?: number;
}

export const ExportStudioModal: React.FC<ExportStudioModalProps> = ({
  open,
  onClose,
  binder,
  schedule,
  startOn = null,
  openKey = 0,
}) => {
  const workspace = usePlannerStore((s) => s.workspace);
  const paperSize = usePlannerStore((s) => s.workspace.uiPreferences.paperSize);
  const noteFont = usePlannerStore((s) => s.workspace.uiPreferences.noteFont);
  const setPaperSize = usePlannerStore((s) => s.setPaperSize);
  const showToast = usePlannerStore((s) => s.showToast);

  /** The weeks you chose; until then, this week for pages to print and the whole year for files. */
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const [format, setFormat] = useState<ExportFormat>(startOn ?? 'binder-pdf');
  React.useEffect(() => {
    if (open && startOn) setFormat(startOn);
  }, [open, startOn, openKey]);
  // Each opening starts from this week or the whole year again, not from weeks chosen days ago
  React.useEffect(() => {
    if (!open) setRange(null);
  }, [open]);
  const [pacingCourse, setPacingCourse] = useState(() => {
    const first = Object.values(binder.courses).find((c) => c.category === 'class');
    return first?.id ?? Object.keys(binder.courses)[0] ?? '';
  });
  const [pacingSubFmt, setPacingSubFmt] = useState<'print' | 'md' | 'csv'>('print');
  const [jsonPass, setJsonPass] = useState('');
  const [archiveSubFmt, setArchiveSubFmt] = useState<'ics' | 'html' | 'md'>('ics');
  const [xlsxSubFmt, setXlsxSubFmt] = useState<'xlsx' | 'csv'>('xlsx');
  const [idCard, setIdCard] = useState<IdCardOptions>(() => idCardOptions(binder));
  // Themes: how this timetable's theme prints (remembered per theme).
  const theme = findTheme(binder.themeId, workspace.customThemes);
  const themed = !isPlainDefault(theme);
  const look = printLookFor(theme.id, workspace.uiPreferences.printLooks);
  const previewCardTheme = useMemo(() => (themed ? printTheme(resolveTheme(theme, mondayOf(todayISO())), look) : null), [themed, theme, look]);
  const setPrintLook = usePlannerStore((s) => s.setPrintLook);
  const coverHex = useChosenCoverHex();
  const themeFonts = async (): Promise<string> => {
    const pt = themed ? printTheme(theme, look) : null;
    return pt ? inlineFontCss(themeFontIds(pt)) : '';
  };

  // Kept inside this timetable's weeks, in case its length changed while the window stayed open.
  const lastIdx = Math.max(0, schedule.weeks.length - 1);
  const picks = RANGE_PICKS.map((r) => ({ ...r, ...rangeFor(r.id, schedule, todayISO()) }));
  const isPages = format === 'binder-pdf' || format === 'blank-pdf';
  const chosen = range ?? picks.find((r) => r.id === (isPages ? 'week' : 'year'))!;
  const fromSel = Math.min(chosen.from, lastIdx);
  const toSel = Math.min(chosen.to, lastIdx);
  const safeFrom = Math.min(fromSel, toSel);
  const safeTo = Math.max(fromSel, toSel);
  const selectedWeeks = safeTo - safeFrom + 1;

  const classCourses = useMemo(
    () => Object.values(binder.courses).filter((c) => c.category !== 'duty'),
    [binder.courses],
  );
  // The chosen class, or the first one if it was taken off the timetable.
  const pacingId = binder.courses[pacingCourse] ? pacingCourse : classCourses[0]?.id ?? '';
  const pacingCode = binder.courses[pacingId]?.code ?? pacingId;
  // Notes from before or after the year go on pages of their own, as many as they need
  const notesPages = format === 'binder-pdf' && extraNoteSections(binder, schedule.weeks, safeFrom, safeTo).length > 0;
  const weeksText = `${selectedWeeks} week${selectedWeeks === 1 ? '' : 's'}`;
  const cardsPerSheet = idCardsPerSheet(idCard.widthMm, idCard.heightMm, paperSize);
  const cardSheets = Math.ceil(idCard.copies / cardsPerSheet);
  // What the button makes, in a line (binder pages and ID cards have their own summary)
  const exportSummary =
    format === 'pacing'
      ? `${pacingCode} pacing sheet for ${weeksText} (${pacingSubFmt === 'print' ? 'to print' : pacingSubFmt === 'md' ? 'Markdown' : 'CSV'})`
      : format === 'json'
        ? 'A full backup of every timetable, note and setting (.json)'
        : format === 'xlsx'
          ? xlsxSubFmt === 'xlsx'
            ? `Excel workbook: the cycle grid and ${weeksText} with notes`
            : `CSV of ${weeksText} with notes`
          : archiveSubFmt === 'ics'
            ? `Calendar file (.ics) with ${weeksText} of lessons`
            : `${archiveSubFmt === 'html' ? 'Offline web page' : 'Markdown'} archive of ${weeksText}`;

  const panelRef = useModal<HTMLDivElement>(open, onClose);
  if (!open) return null;

  const safeName = binder.title.replace(/[^a-zA-Z0-9_-]+/g, '_');

  const handleExport = async () => {
    if (format === 'binder-pdf' || format === 'blank-pdf') {
      const outcome = await openPrintSpread(binder, safeFrom, safeTo, {
        paperSize,
        noteFont,
        blankMode: format === 'blank-pdf',
        theme: themed ? theme : null,
        look,
        coverHex,
        fontCss: await themeFonts(),
      });
      if (outcome === 'failed') {
        showToast('The print dialog could not open. Click the window and try again.');
        return;
      }
      const pages = `${selectedWeeks * 2 + 1} ${paperSize} pages${notesPages ? ' plus notes pages' : ''} (starting with one blank front) for ${format === 'blank-pdf' ? 'blank' : 'filled'} two-sided printing`;
      showToast(
        outcome === 'browser'
          ? `Opened in your browser to print: ${pages} (saved in Downloads).`
          : `${outcome === 'tab' ? 'Opened' : 'Sent'} ${pages}.`,
      );
      return;
    }

    if (format === 'id-card') {
      usePlannerStore.getState().updateActiveBinder((b) => ({ ...b, idCard }));
      const cardTheme = themed ? printTheme(resolveTheme(theme, mondayOf(todayISO())), look) : null;
      const outcome = await printHtmlDocument(buildIdCardSheetHTML(binder, idCard, cardTheme, await themeFonts(), paperSize));
      if (outcome === 'failed') {
        showToast('The print dialog could not open. Click the window and try again.');
        return;
      }
      const what = `${idCard.copies} ID card${idCard.copies === 1 ? '' : 's'} (${idCard.widthMm / 10} × ${idCard.heightMm / 10} cm)`;
      showToast(outcome === 'browser' ? `Opened ${what} in your browser to print (saved in Downloads).` : `Sent ${what} to print. Print at 100% scale.`);
      return;
    }

    if (format === 'pacing') {
      const rows = buildCoursePacingRows(binder, pacingId, safeFrom, safeTo);
      if (pacingSubFmt === 'print') {
        const outcome = await openPacingPrintView(binder, pacingId, rows, paperSize);
        if (outcome === 'failed') {
          showToast('The print dialog could not open. Click the window and try again.');
          return;
        }
        if (outcome === 'browser') {
          showToast(`Opened the ${pacingCode} pacing sheet in your browser to print (saved in Downloads).`);
          return;
        }
      } else if (pacingSubFmt === 'md') {
        triggerFileDownload(
          pacingToMarkdown(binder, pacingId, rows),
          `${safeName}-${pacingCode.replace(/[^a-zA-Z0-9_-]+/g, '_')}-pacing.md`,
          'text/markdown;charset=utf-8',
        );
      } else {
        triggerFileDownload(
          pacingToCsv(rows),
          `${safeName}-${pacingCode.replace(/[^a-zA-Z0-9_-]+/g, '_')}-pacing.csv`,
          'text/csv;charset=utf-8',
        );
      }
      showToast(`Exported the ${pacingCode} pacing sheet (${rows.filter((r) => r.status !== 'holiday').length} lessons).`);
      return;
    }

    if (format === 'json') {
      await downloadWorkspaceJson(workspace, jsonPass);
      noteBackup(todayISO());
      showToast(
        jsonPass.trim()
          ? 'Full backup downloaded, locked with your passphrase.'
          : 'Full backup downloaded.',
      );
      return;
    }

    if (format === 'xlsx') {
      if (xlsxSubFmt === 'xlsx') {
        await downloadXlsxWorkbook(binder, safeFrom, safeTo);
        showToast('Downloaded Excel workbook (.xlsx).');
      } else {
        triggerFileDownload(
          generateFinalCsv(binder, safeFrom, safeTo),
          `${safeName}-FINAL.csv`,
          'text/csv;charset=utf-8',
        );
        showToast('Downloaded spreadsheet (.csv).');
      }
      return;
    }

    if (format === 'ics-archive') {
      if (archiveSubFmt === 'ics') {
        triggerFileDownload(
          generateIcsContent(binder, safeFrom, safeTo),
          `${safeName}.ics`,
          'text/calendar;charset=utf-8',
        );
        showToast('Downloaded calendar file (.ics).');
      } else if (archiveSubFmt === 'html') {
        triggerFileDownload(
          generateOfflineHtmlArchive(binder, safeFrom, safeTo),
          `${safeName}-archive.html`,
          'text/html;charset=utf-8',
        );
        showToast('Downloaded offline HTML copy.');
      } else {
        triggerFileDownload(
          generateMarkdownArchive(binder, safeFrom, safeTo),
          `${safeName}-archive.md`,
          'text/markdown;charset=utf-8',
        );
        showToast('Downloaded Markdown archive.');
      }
    }
  };

  const FORMATS: { id: ExportFormat; title: string; desc: string }[] = [
    {
      id: 'binder-pdf',
      title: `Binder pages, filled in (${paperSize})`,
      desc: 'Two-sided pages for your binder: Mon–Wed on the left, Thu–Fri and Notes on the right, with room for the hole punch',
    },
    {
      id: 'blank-pdf',
      title: 'Binder pages, blank',
      desc: 'Your classes, colours, dates, cycle days and duties, with empty boxes to write in by hand',
    },
    {
      id: 'id-card',
      title: 'ID card timetable (7.5 × 4.5 cm)',
      desc: 'Your whole cycle timetable on a pocket card for a lanyard ID case, with your own size, colours and label',
    },
    {
      id: 'pacing',
      title: 'One class, lesson by lesson',
      desc: 'Every lesson of one class in date order, to print or save as PDF, Markdown or CSV',
    },
    {
      id: 'json',
      title: 'Full backup',
      desc: 'Everything in one file: all your timetables and notes. You can lock it with a passphrase',
    },
    {
      id: 'xlsx',
      title: 'Excel or CSV spreadsheet',
      desc: 'A Grid sheet of your timetable and a FINAL sheet of every lesson with its notes',
    },
    {
      id: 'ics-archive',
      title: 'Calendar file or a copy to keep',
      desc: 'A calendar file (.ics) for Apple or Google Calendar, or a web page or Markdown file that opens without MVPlanner',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Print and export" className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Print / Export · {binder.title}
            </h2>
            <p className="text-xs text-slate-500">
              Pick the weeks, then print them or save them as a file
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Range & Paper Size */}
          {format !== 'json' && format !== 'id-card' && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Weeks to print or save">
              {picks.map((r) => {
                const on = r.from === safeFrom && r.to === safeTo;
                return (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setRange({ from: r.from, to: r.to })}
                    className={`px-3 py-1.5 rounded-full border font-semibold cursor-pointer ${
                      on ? 'bg-blue-700 border-blue-700 text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          )}
          {format !== 'json' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {format !== 'id-card' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-semibold text-slate-600">From week</span>
                    <select
                      value={fromSel}
                      onChange={(e) => setRange({ from: Number(e.target.value), to: toSel })}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      {schedule.weeks.map((w, i) => (
                        <option key={w.mondayIso} value={i}>
                          {formatWeekShortLabel(w)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-semibold text-slate-600">To week</span>
                    <select
                      value={toSel}
                      onChange={(e) => setRange({ from: fromSel, to: Number(e.target.value) })}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      {schedule.weeks.map((w, i) => (
                        <option key={w.mondayIso} value={i}>
                          {formatWeekShortLabel(w)}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              <div className="flex flex-col gap-1">
                <span className="font-semibold text-slate-600">Paper size</span>
                <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  {(['A4', 'LETTER'] as PaperSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setPaperSize(sz)}
                      className={`flex-1 py-1 rounded-md font-semibold cursor-pointer ${
                        paperSize === sz
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sz === 'A4' ? 'A4 Portrait' : 'US Letter'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6 Export Formats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {FORMATS.map((f) => (
              <label
                key={f.id}
                className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                  format === f.id
                    ? 'border-blue-600 bg-blue-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="expFmt"
                  checked={format === f.id}
                  onChange={() => setFormat(f.id)}
                  className="mt-0.5 accent-blue-700"
                />
                <div>
                  <div className="font-bold text-slate-900">{f.title}</div>
                  <div className="text-slate-500 mt-0.5">{f.desc}</div>
                </div>
              </label>
            ))}
          </div>

          {/* Theme: how it prints */}
          {themed && (format === 'binder-pdf' || format === 'blank-pdf' || format === 'id-card') && (
            <PrintLookPanel themeName={theme.name} look={look} onChange={(patch) => setPrintLook(theme.id, patch)} />
          )}

          {/* Contextual Sub-options */}
          {format === 'id-card' && <IdCardPanel binder={binder} opts={idCard} onChange={setIdCard} theme={previewCardTheme} />}

          {format === 'pacing' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-700">Course:</span>
                <select
                  value={pacingId}
                  onChange={(e) => setPacingCourse(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2 py-1"
                >
                  {classCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} {c.name ? `(${c.name})` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-700">Format:</span>
                {(['print', 'md', 'csv'] as const).map((sf) => (
                  <button
                    key={sf}
                    type="button"
                    onClick={() => setPacingSubFmt(sf)}
                    className={`px-2 py-1 rounded border font-semibold cursor-pointer ${
                      pacingSubFmt === sf
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    {sf === 'print' ? 'Print / PDF' : sf.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          )}

          {format === 'json' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700">Optional passphrase (locks the file):</span>
              <input
                type="password"
                value={jsonPass}
                onChange={(e) => setJsonPass(e.target.value)}
                placeholder="Leave blank for no lock…"
                className="flex-1 min-w-[200px] rounded border border-slate-300 bg-white px-2.5 py-1"
              />
            </div>
          )}

          {format === 'xlsx' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center gap-2">
              <span className="font-semibold text-slate-700">Spreadsheet Type:</span>
              {(['xlsx', 'csv'] as const).map((sf) => (
                <button
                  key={sf}
                  type="button"
                  onClick={() => setXlsxSubFmt(sf)}
                  className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                    xlsxSubFmt === sf
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  {sf === 'xlsx' ? 'Excel Workbook (.xlsx)' : 'FINAL Sheet (.csv)'}
                </button>
              ))}
            </div>
          )}

          {format === 'ics-archive' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center gap-2">
              <span className="font-semibold text-slate-700">Archive Type:</span>
              {(
                [
                  ['ics', 'Calendar Feed (.ics)'],
                  ['html', 'Offline HTML'],
                  ['md', 'Markdown (.md)'],
                ] as const
              ).map(([sf, lbl]) => (
                <button
                  key={sf}
                  type="button"
                  onClick={() => setArchiveSubFmt(sf)}
                  className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                    archiveSubFmt === sf
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          {/* Summary & Action */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-4">
            <div>
              {format === 'id-card' ? (
                <>
                  <div className="font-bold text-slate-900">
                    {idCard.copies} card{idCard.copies === 1 ? '' : 's'} at {idCard.widthMm / 10} × {idCard.heightMm / 10} cm on{' '}
                    {cardSheets === 1 ? 'one' : cardSheets} {paperSize === 'LETTER' ? 'US Letter' : 'A4'} sheet{cardSheets === 1 ? '' : 's'}
                  </div>
                  {cardSheets > 1 && (
                    <div className="text-slate-500">
                      {cardsPerSheet} cards of this size fit on one sheet; choose {cardsPerSheet} copies to use one.
                    </div>
                  )}
                  <div className="text-slate-500">Print at 100% scale (not “fit to page”) so the card matches your case.</div>
                </>
              ) : format === 'binder-pdf' || format === 'blank-pdf' ? (
                <>
                  <div className="font-bold text-slate-900">
                    {selectedWeeks} week{selectedWeeks === 1 ? '' : 's'} selected → {selectedWeeks * 2 + 1}{' '}
                    {paperSize} pages{notesPages ? ', plus pages for notes from outside the year' : ''} ({selectedWeeks + 1} two-sided
                    sheets{notesPages ? ' and the notes' : ''}, the first front blank)
                  </div>
                  <div className="text-slate-500">
                    Rows line up across both pages, with room for the hole punch.
                  </div>
                </>
              ) : (
                <div className="font-bold text-slate-900">{exportSummary}</div>
              )}
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer shrink-0"
            >
              {format === 'binder-pdf' || format === 'blank-pdf' || format === 'id-card' || (format === 'pacing' && pacingSubFmt === 'print') ? (
                <Printer className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {format === 'binder-pdf' || format === 'blank-pdf' ? 'Open Print Preview' : format === 'id-card' ? 'Print ID card' : 'Export'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/** Print/Export → Look: print the theme light, as on screen, or in the original look, plus tweaks. */
const PrintLookPanel: React.FC<{ themeName: string; look: PrintLook; onChange: (patch: Partial<PrintLook>) => void }> = ({
  themeName,
  look,
  onChange,
}) => {
  const seg = <T extends string>(value: T, options: [T, string][], set: (v: T) => void, label: string) => (
    <div className="flex rounded-lg border border-slate-200 bg-white p-0.5" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => set(v)}
          className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${value === v ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-slate-700">Look (theme: {themeName}):</span>
        {seg(look.look, [['light', 'Light print'], ['screen', 'As on screen'], ['default', 'Default look']], (v) => onChange({ look: v }), 'Print look')}
      </div>
      {look.look !== 'default' && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-slate-700">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" className="accent-blue-700" checked={look.backgrounds} onChange={(e) => onChange({ backgrounds: e.target.checked })} />
            Background colours
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" className="accent-blue-700" checked={look.fonts} onChange={(e) => onChange({ fonts: e.target.checked })} />
            Theme fonts
          </label>
          <span className="flex items-center gap-1.5">
            Class colours
            {seg(look.strength, [['soft', 'Soft'], ['normal', 'Normal'], ['vivid', 'Vivid']], (v) => onChange({ strength: v }), 'Class colour strength')}
          </span>
        </div>
      )}
      <div className="text-slate-500">
        {look.look === 'light'
          ? 'Light print keeps the theme’s fonts and colours, on white paper for dark themes (saves ink).'
          : look.look === 'screen'
            ? 'Prints exactly what you see, dark backgrounds included (uses more ink).'
            : 'Prints the original MVPlanner look.'}{' '}
        Remembered for this theme.
      </div>
    </div>
  );
};
