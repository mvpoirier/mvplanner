# Report 27: Proofread v1.21 to v1.29.1

- **Brief:** [brief-27-proofread-v1210-v1291.md](brief-27-proofread-v1210-v1291.md)
- **Model:** Gemini (Antigravity) · **Effort:** Medium · **Date:** 2026-12-14
- **Version reviewed:** v1.30.5 (live `https://mvpoirier.github.io/mvplanner/` and `main` @ `39baec4`)

## What I Checked

- Read `README.md`, `CHANGELOG.md` (`v1.21.0` to `v1.29.1`), and `src/presets/demoBinder.ts`.
- Swept user-facing text, tooltips, toasts, labels, and exports across `src/components/`, `src/hooks/`, `src/services/`, `src/store/`, and `src/engine/`.
- Verified wording live in headless Chromium (`1440×900` and Android touch emulation `390×844`) on `https://mvpoirier.github.io/mvplanner/` (`v1.30.5`, note `README.md` version line is already current at `1.30.5`).

## Could Not Check

Native macOS desktop-app-only dialogs and menus in a live Mac window (running on Linux VM; checked their source strings in `src/` instead).

## Findings

### 1. Technical jargon still shown in live export toasts and lock/restore modals

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/ExportStudioModal.tsx:195, 202, 214, 221`; `src/components/BinderShelfModal.tsx:135, 373`
- **Evidence:** `ExportStudioModal.tsx:214` toasts `'Downloaded RFC 5545 .ics calendar feed.'` (Report 10 removed `RFC 5545` from `README.md`, but this toast still uses it); lines 195, 202, and 221 toast `'Downloaded Grid + FINAL Excel (.xlsx) workbook.'`, `'Downloaded FINAL CSV.'`, and `'Downloaded standalone offline HTML archive.'`. In `BinderShelfModal.tsx`, line 135 mentions `'lock local storage'` and line 373 labels the button `'Decrypt & Restore'`.
- **Suggested fix:** Use plain teacher wording matching the modal format titles: `'Downloaded calendar file (.ics).'`, `'Downloaded Excel workbook (.xlsx).'`, `'Downloaded spreadsheet (.csv).'`, `'Downloaded offline HTML copy.'`, `'lock your timetables in this browser'`, and `'Unlock & Restore'`.

### 2. Stale menu symbols (`☰`) and pre-v1.30 feature names (`Tasks`, `Weekly notes`, `Binder Shelf`, `More → Sync`) remain in hints, toasts, and exports

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/PeriodsEditor.tsx:138`; `src/store/usePlannerStore.ts:259`; `src/engine/startupChecks.ts:225`; `src/components/phone/PhoneLessonSheet.tsx:243, 308`; `src/components/ClearLessonsModal.tsx:156`; `src/components/FileSyncDrawer.tsx:565`; `src/components/SetupDrawer.tsx:106`; `src/components/SidePanel.tsx:713`; `src/services/exporters/archiveExporter.ts:69`
- **Evidence:** Since `v1.24` and `v1.30.0`, the binder menu uses `⚙ Settings` instead of `☰`, Notes and Tasks merged into **Notes** (notes are no longer weekly), Phone More names the option `Sync file` (`PhoneMore.tsx:79`), and Settings labels the switcher `Active binder`. Several places still refer to old names:
  - `PeriodsEditor.tsx:138`: `'13:45 or 1:45 pm is set per timetable in ☰ → Edit schedule.'`
  - `usePlannerStore.ts:259` & `startupChecks.ts:225`: `'☰ → Sync & backup'`
  - `PhoneLessonSheet.tsx:243`: `'Task added. It shows on this lesson and in Tasks.'`
  - `PhoneLessonSheet.tsx:308`: `title="Copy to this week's Notes"`
  - `ClearLessonsModal.tsx:156`: `'Weekly notes'`
  - `FileSyncDrawer.tsx:565`: `'More → Sync'`
  - `SetupDrawer.tsx:106`: `'Unarchive it from the Binder Shelf to edit.'`
  - `SidePanel.tsx:713`: `'Back up (.json)'` (vs `'Full backup'` in `BinderToolbar.tsx:57` and `ExportStudioModal.tsx:256`)
  - `archiveExporter.ts:69`: `'**Weekly NOTES:**'`
- **Suggested fix:** Update to `'⚙ Settings → Timetable → Edit schedule…'`, `'⚙ Settings → Sync & backup'`, `'… and in Notes.'`, `'Copy to Notes'`, `'Notes written in these dates'`, `'More → Sync file'`, `'Unarchive it in ⚙ Settings → Active binder to edit.'`, `'Full backup (.json)'`, and `'**Notes:**'`.

### 3. Grammar, touch wording, UK/US spelling, and casing slips in the live UI

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/SearchBox.tsx:113`; `src/components/LessonClipboard.tsx:64, 93, 99, 153`; `src/components/BinderShelfModal.tsx:217`; `src/components/SetupWizardModal.tsx:438`; `src/components/ExportStudioModal.tsx:297, 312, 327`
- **Evidence:**
  - `SearchBox.tsx:113` formats `${hits.length}${hits.length === 30 ? '+' : ''} RESULTS`, displaying **`1 RESULTS`** when 1 match is found (verified live).
  - `LessonClipboard.tsx:64` uses case-sensitive `.replace(/Right-click/g, 'Hold')`, leaving lowercase `'right-click'` in the Copy week toast (`:93`) on touch screens, and lines 99 and 153 append `${modKey()}Z to undo.` even on touch phones.
  - `BinderShelfModal.tsx:217` uses US `'colors'` and `SetupWizardModal.tsx:438` uses US `'customize'` inside a UK-English UI (`colours`, `Customise`).
  - `ExportStudioModal.tsx:297, 312, 327` use Title Case (`'From Week'`, `'To Week'`, `'Paper Size'`) while surrounding labels use sentence case.
- **Suggested fix:** Use singular `'1 RESULT'` vs plural `'N RESULTS'`, make the touch `"right-click"` replacement case-insensitive and omit/adapt keyboard undo hints on touch devices, change `'colors'` → `'colours'` and `'customize'` → `'customise'`, and align export field labels to sentence case (`From week`, `To week`, `Paper size`).

### 4. `README.md` has four minor mismatches with v1.30.5

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `README.md:19, 27, 53, 54`
- **Evidence:**
  - Line 19 mentions `Add a task`, whereas the on-screen menu (`EventBits.tsx:293`) says `Add a to-do due this lesson`.
  - Line 27 lists shortcuts `← → D T C R P S, H …` and omits **`E`** (Events, `App.tsx:476`).
  - Line 53 titles the section `Your data (⚙ Settings)`, whereas the menu section (`SidePanel.tsx:665`) is called **`Sync & backup`**.
  - Line 54 still says `Find lesson notes, weekly notes…` after `v1.30.0` merged weekly notes into Notes.
- **Suggested fix:** Update those four lines in `README.md` to match the live app.

### 5. Minor wording notes in released `CHANGELOG.md` (v1.21.0–v1.29.1) — leave released history as-is

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `CHANGELOG.md:90, 235`
- **Evidence:** `CHANGELOG.md` is clear and readable for teachers throughout `v1.21.0–v1.29.1`. Only two tiny wording quirks appear in older released entries: line 90 (`v1.28.0`) writes `'☰ Settings'` (mixing the old `☰` icon with the new `Settings` name), and line 235 (`v1.21.1`) writes `'signs the file with this'` (which could briefly read like signing in).
- **Suggested fix:** Leave released `CHANGELOG.md` entries untouched (per convention), and keep future notes using `⚙ Settings` and plain phrases like `"tags the file with this device"` instead of `"signs"`.

## Questions for the Builder

- Should `ExportStudioModal` keep `"Grid"` / `"FINAL"` in its downloaded workbook/CSV names for teachers familiar with the old spreadsheet layout, or switch to plain names (`Timetable`, `Full schedule`) everywhere?

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
