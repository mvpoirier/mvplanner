# Report 06: Print and Export Review (v1.16.0)

- **Brief:** [brief-06-print-export.md](brief-06-print-export.md)
- **Reviewer model:** Gemini (Antigravity)
- **Effort / thinking level:** High
- **Date:** 2026-12-05
- **Version reviewed:** v1.16.0 (`main`, commit `23be97e`; covers all print/export changes since v1.7.0, including the v1.15.5 fixes D4, D6, D7)

## What I Checked

- Full source audit of `ExportStudioModal.tsx`, `IdCardPanel.tsx`, `printSpread.ts`, `idCard.ts`, `pacingSheet.ts`, `xlsxExporter.ts`, `icsExporter.ts`, `archiveExporter.ts`, `printHtml.ts`, `html.ts`, and `richText.ts`.
- Executed the actual TypeScript exporters directly in Node 22 (`--experimental-strip-types`) against a Demo Timetable augmented with odd inputs (`<script>`, `"quotes"`, `&`, emoji `🚀`/`🧪`, 40-char unbreakable words, unit tags `U1 L2`, sequences `1/3`, holidays, bold/highlight/links/lists, a 5-period schedule, and a custom course id `course-1730000`).
- Rendered the generated **Binder Print (A4 & US Letter, 4-period & 5-period)**, **ID Card (7.5 × 4.5 cm & 8.6 × 5.4 cm, 10 copies)**, and **Offline HTML Archive** in headless Chromium (Playwright) with `media="print"` and generated real Chromium PDFs (`page.pdf(prefer_css_page_size=True)`) to measure exact card sizes, page counts, and page overflow.

## Could Not Check

- Printing to PDF from Safari and Firefox, opening `.xlsx`/`.csv` interactively in desktop Excel/Numbers/Google Sheets, and importing `.ics` into Apple/Google Calendar (not installed in this Linux VM). Also did not test the Mac app's `~/Downloads` print flow (see Questions for the Builder).

## Summary by Export Type

1. **Binder print:** 4-period A4 (`1123/1123 px`) and US Letter (`1056/1056 px`) fit cleanly with mirrored 18 mm gutters, equal label columns (`labelColWidths`), and formatted notes (`richLineHtml`). **Issues:** 5+ periods clip off the bottom of US Letter (and 6+ clip A4); unit tags (`U1 L2`) never print; weekly notes print raw markdown.
2. **ID card:** Card bodies measure exact `75.0 × 45.0 mm` and `86.0 × 54.0 mm` in Chromium PDF, and v1.15.5 Ink saver (`inkStyle`) and Custom size fixes work. **Issues:** dashed cut lines sit 1.5 mm *outside* each edge (`+3 mm` bigger if cut on the line); 9–10 copies of `8.6 × 5.4 cm` spill onto 2 A4 pages despite the UI promising "one A4 sheet"; long single-word course codes clip without shrinking.
3. **Pacing sheet:** Print, Markdown, and CSV work cleanly for formatted notes and blocked/cohort days. **Issues:** unit tags (`U1 L2`) are completely omitted; full-day holidays (`pause`) are skipped; `pacingSheet.ts:122` interpolates `course.color` without `safeColor()`; filenames/toasts show raw `courseId` instead of `course.code`.
4. **Excel and CSV:** Links flatten to `text (url)` via `exportText()`. **Issues:** `Grid` tab exports raw internal `courseId` (e.g. `course-1730000`) instead of `course.code`; CSVs lack a UTF-8 BOM (`\uFEFF`), garbling `–`, `·`, `•`, and emoji in desktop Excel.
5. **Calendar (`.ics`) and archives:** `.ics` escapes `\`, `;`, `,`, `\n` properly; HTML and Markdown archives render cleanly. **Issues:** divider duties hardcode `11:45–12:30` (`icsExporter.ts:67–68`); `archiveExporter.ts:101` omits `safeColor()` and text contrast.
6. **Odd input:** Zero XSS (`<script>` escaped everywhere in text/titles/codes; `xss: false` across all Chromium checks). Long unbreakable words clip in fixed-width table cells (`overflow: hidden` without `overflow-wrap: anywhere`).

## Findings

### 1. Binder Print silently clips 5-period timetables on US Letter (and 6-period timetables on A4)

- **Severity:** Must fix
- **Evidence:** `src/services/exporters/printSpread.ts:25–29, 229, 236`. Every teaching period is fixed at `38mm` and `.print-page` has `height: 11in; overflow: hidden`. In Chromium `media="print"`, a 5-period timetable on US Letter measured `scrollHeight: 1135px` inside `clientHeight: 1056px` — **79 px (~21 mm) silently clipped off the bottom of both pages** (cutting off P5/ECA with no overflow warning). Six periods overflow A4 (`297mm`) too.
- **Suggested fix:** Scale period row heights dynamically from the available page height (`(pageHeight - margins - headers - banners - dividers) / periodCount`) instead of hardcoding `38mm`, so 5- or 6-period schools fit cleanly on both A4 and US Letter.

### 2. Unit tags (`U1 L5`) are completely missing from Binder Print and from all Pacing Sheet exports

- **Severity:** Must fix
- **Evidence:**
  - `src/services/exporters/printSpread.ts:143–149` prints `slot.course.code`, `plan.seq`, and `plan.pinNote`, but never renders `plan.unit` (`U1 L2`). Verified in Node: `spreadHasUnitTag === false`.
  - `src/services/exporters/pacingSheet.ts:10–64` omits `unit` from `PacingRow`, Markdown, CSV, and Print HTML. Verified in Node: `pacingHasUnitTag === false`.
- **Suggested fix:** Render the unit pill (`U1 L2`) in `printSpread.ts` next to `course.code`/`seq`, and add a **Unit** column (e.g. `U1 L2 — Kinematics`) to `PacingRow`, Print, Markdown, and CSV pacing sheets.

### 3. ID card dashed cut lines sit 1.5 mm outside the card (`+3 mm` wider and taller), so cutting on the line makes cards too big for snug holders

- **Severity:** Should fix
- **Evidence:** `src/services/exporters/idCard.ts:212, 214`: `.cut { outline: 0.25mm dashed #94a3b8; outline-offset: 1.5mm; }` while the header states `"cut on the dashed lines"`. Cutting on the dashed line yields a **7.8 × 4.8 cm** or **8.9 × 5.7 cm** card — 3 mm too large in both dimensions for a snug 7.5 × 4.5 cm or 8.6 × 5.4 cm lanyard holder.
- **Suggested fix:** Draw the dashed cut line directly on the card boundary (`outline-offset: 0`) — or draw corner crop marks aligned to the exact card edges — so cutting along the line produces the exact requested size.

### 4. `8.6 × 5.4 cm` ID card with 9–10 copies spills onto 2 A4 pages despite the UI saying "on one A4 sheet"

- **Severity:** Should fix
- **Evidence:** `src/services/exporters/idCard.ts:208–211`, `ExportStudioModal.tsx:439`, `IdCardPanel.tsx:145`. Verified in Chromium PDF: 10 copies at `7.5 × 4.5 cm` fit on `1` A4 page (`lastCutBottomMm = 266.7 mm`), whereas 10 copies at `8.6 × 5.4 cm` produce **`2` PDF pages** (`lastCutBottomMm = 311.7 mm > 273 mm` printable height).
- **Suggested fix:** Either reduce the vertical `gap` / top margin slightly (e.g. `margin: 8mm; gap: 3mm` fits 2 × 5 = 10 bank-card copies in `282 mm`—still tight; 8 copies fit cleanly on 1 A4 sheet), or update the UI copy to say how many sheets/cards fit rather than always promising "on one A4 sheet".

### 5. Excel `Grid` sheet exports raw internal `courseId` (e.g. `course-1730000`) instead of `course.code`

- **Severity:** Should fix
- **Evidence:** `src/services/exporters/xlsxExporter.ts:15` outputs `binder.cycleGrid[l]?.[period.id] ?? ''` without looking up `binder.courses[id]?.code`. Verified in Node: `gridRowP3` output `['P3', '12:30-13:50', 'course-1730000', 'SCI8', 'PHY10', 'SCI8', '']` instead of `BIO 11`, `Y8 SCI`, `Y10 PHY`.
- **Suggested fix:** Map each non-empty `courseId` to `binder.courses[id]?.code ?? id` in `buildGridSheetRows()` (while keeping `xlsxImporter.ts` able to import codes cleanly).

### 6. `pacingSheet.ts:122` and `archiveExporter.ts:101` interpolate `course.color` into CSS without `safeColor()`

- **Severity:** Should fix
- **Evidence:** `src/services/exporters/pacingSheet.ts:122` (`th { background: ${course?.color ?? '#e2e8f0'}; }`) and `src/services/exporters/archiveExporter.ts:101` (`background:${slot.course?.color ?? '#f1f5f9'}`). Unlike `printSpread.ts` and `idCard.ts`, neither calls `safeColor()` from `src/engine/html.ts`, and neither adjusts text colour when a class has a dark background colour (leaving dark text unreadable on dark blue/purple courses).
- **Suggested fix:** Wrap `course?.color` in `safeColor(...)` in both files and apply `course.textColor` (or luminance-based light/dark text contrast).

### 7. Calendar `.ics` hardcodes `11:45–12:30` for every divider duty (even Morning Break or custom lunch times)

- **Severity:** Should fix
- **Evidence:** `src/services/exporters/icsExporter.ts:60–73` exports every `period.kind === 'divider'` duty with hardcoded `DTSTART:...T114500` and `DTEND:...T123000`, ignoring `period.start` and `period.end`. Also ignores alternate bell times (`endAlt`) on early-dismissal days.
- **Suggested fix:** Use `period.start ?? '11:45'` and `period.end ?? '12:30'` (and alternate bell times when `day.classification.bellLabel` is active).

### 8. Pacing sheet omits full-day holidays and uses raw `courseId` in titles, toasts, and filenames

- **Severity:** Should fix
- **Evidence:** `src/services/exporters/pacingSheet.ts:38` skips non-instructional days (`if (!day.isInstructional || !day.cycleLetter) continue`), so full-day holidays never show up on the pacing sheet (`pacingHasHoliday === false`). Also `pacingSheet.ts:114` and `ExportStudioModal.tsx:124, 130, 136, 140` use `pacingId` (e.g. `PHY10` or `course-1730000`) instead of `course.code`.
- **Suggested fix:** Optionally include a compact holiday/break marker row when a pause occurs between lessons, and use `course?.code ?? pacingId` in the print `<title>`, filename, and toast.

### 9. CSV exports omit UTF-8 BOM, garbling `–`, `·`, `•`, and emoji when opened in Excel

- **Severity:** Should fix
- **Evidence:** `src/services/exporters/xlsxExporter.ts:104–107` and `src/services/exporters/pacingSheet.ts:104` generate plain UTF-8 without a leading `\uFEFF` BOM (`csvHasBom === false`). Double-clicking the `.csv` in Excel on macOS/Windows defaults to legacy encoding and mangles en-dashes (`8:00–9:00`), bullets (`•`), and emoji.
- **Suggested fix:** Prefix CSV download strings with `'\uFEFF'`.

### 10. Export Studio bottom summary always shows "duplex binder pages" even when Pacing, JSON, Excel, or `.ics` is selected

- **Severity:** Should fix
- **Evidence:** `src/components/ExportStudioModal.tsx:436–453`. Only `format === 'id-card'` gets its own summary; every other format (Pacing Sheet, JSON Archive, Excel/CSV, `.ics`, Offline HTML/Markdown) displays `"N weeks selected → 2N A4 pages (N duplex spreads). Aligned row-for-row across left & right pages with mirrored 18mm punch gutters."`
- **Suggested fix:** Show a format-specific summary line (e.g. pacing slot count, full workspace backup, spreadsheet sheets, or calendar/archive week count).

### 11. Minor print polish: weekly notes show raw markdown, and very long words clip without wrapping

- **Severity:** Idea
- **Evidence:** `printSpread.ts:189` and `archiveExporter.ts:120` render weekly notes with `esc(n.text)` rather than `richLineHtml(n.text)`. Also `.note-line` in `printSpread.ts` and `.cl` in `idCard.ts` lack `overflow-wrap: anywhere`, so a long single word or URL clips cleanly at the cell edge instead of wrapping.
- **Suggested fix:** Use `richLineHtml` for weekly notes in prints/archives and add `overflow-wrap: anywhere` to lesson note cells.

## Questions for the Builder

- On macOS in the Mac app (`printHtml.ts:97–108`), `printViaBrowser()` writes `~/Downloads/${printFileName(html)}` and opens it in the default browser. Please confirm on Mike's Mac that Safari opens a local `.html` file from `~/Downloads` with `window.onload = () => setTimeout(() => window.print(), 250)` without blocking `window.print()` or showing a blank preview when printed via the in-window shadow-DOM fallback (`mountPrintLayer`).
