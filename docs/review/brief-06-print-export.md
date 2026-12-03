# Brief 06: Print and Export Review (v1.11.0)

**Effort:** High · **Suggested reviewer:** needs a browser with print preview · **Version to review:** v1.11.0 (live at https://mvpoirier.github.io/mvplanner/)

## Goal

Check that every print and export comes out right and readable on paper and in other apps. Since v1.7.0 these have changed: formatted lesson notes in prints, equal label columns, the ID card timetable, and the in-window printer used by the Mac app.

## Context

- `CHANGELOG.md` **[1.8.1]** to **[1.11.0]**, plus `README.md` ("Export & Print Studio").
- Print / Export (toolbar printer icon, or P): `src/components/ExportStudioModal.tsx`.
- `src/services/exporters/`: `printSpread.ts` (binder pages), `idCard.ts`, `pacingSheet.ts`, `xlsxExporter.ts`, `icsExporter.ts`, `archiveExporter.ts`, `printHtml.ts` (new tab, Mac app and in-window printing).
- `src/engine/html.ts`: escaping and colour checks for everything that prints. `src/engine/richText.ts`: formatting in prints and plain text in exports.

## Tasks

1. **Binder print:** A4 and US Letter, one week and a range, and blank sheets. Look at the page breaks, ring gutters, equal label columns, long notes, formatting (bold, lists, highlight, links), holidays and banners.
2. **ID card:** every size, style (Light, Dark, Ink saver), colour mode and text size. Try a label with each option, 1 to 10 copies and cut lines. Does it fit a 7.5 × 4.5 cm and an 8.6 × 5.4 cm card holder?
3. **Pacing sheet:** print, Markdown and CSV for a class with units, sequences and holidays.
4. **Excel and CSV:** open them in Excel, Numbers or Google Sheets. Check the sheets, the dates, links kept as "text (url)" and special characters.
5. **Calendar (.ics) and the archive exports:** import the .ics into a calendar app. Check that the HTML and Markdown archives open and read well.
6. **Odd input:** use course codes, titles and notes containing quotes, `<`, `&`, emoji and very long words. Nothing should break the layout or show as code.
7. If you can, print to PDF from Safari and Firefox as well as Chrome.

## Out of Scope

- The on-screen binder layout (brief 04). The Mac app itself, which needs Mike's computer: note anything to check there under **Questions for the builder**.
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A browser with print preview or print to PDF, and a spreadsheet app and a calendar app if you have them. Describe or attach PDFs and screenshots in the report, without real names.

## Output

`docs/review/report-06-print-export.md`, following `docs/review/TEMPLATE-report.md`. Group findings by export type.

## Done When

- All seven tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/06-print-export` and the queue row says **Done (PR #n)**.
