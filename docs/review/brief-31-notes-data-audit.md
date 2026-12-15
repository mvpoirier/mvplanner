# Brief 31: Data Audit of the To-do to Note Conversion

**Suggested reviewer:** Non-Claude preferred · **Effort:** High · **Run with:** Neon High · **Branch:** `review/31-notes-data-audit` · **Output:** `docs/review/report-31-notes-data-audit.md` · **Version to review:** v1.34.1 (`main`)

## Goal

Make sure nobody loses or garbles data when an older file, backup, sync file or Saved version is opened in v1.32.0 or later. To-dos and the Board were removed and every old to-do became a note, and older weekly and pinned notes were merged into one list earlier (v1.30.0). Data loss is Must fix.

## Context

- `src/engine/tasks.ts`: the conversion functions (to-dos to notes, old notes merged), `notesInWeek`.
- `src/store/`, `src/services/localFileSync.ts`, `src/services/backup.ts`, `src/services/savedVersions.ts`: where a file or version is loaded and where the conversion runs.
- `src/engine/clearLessons.ts`, `src/engine/search.ts`, `src/services/exporters/`: places that read notes.
- `CHANGELOG.md` 1.30.0, 1.32.0, 1.34.1.
- Never use real student names; build test data from the Demo Timetable.

## Tasks

1. **Convert once, losslessly:** read the conversion code and write down how each old field maps (text, class, ink, due date, done, order, linked lesson, source cell, created date). List anything dropped or changed. Test with old-shape data: open tasks, ticked tasks, tasks with due dates and lesson links, categories, pinned notes, weekly notes, archived notes.
2. **Every way in:** the same data opened from IndexedDB on upgrade, a JSON backup, a sync file (two profiles, one on the old shape and one new), Restore from Saved versions and a passphrase-locked backup. Check each converts, nothing doubles on a second open or second import, and a newer-version file still opens in an older tab without damage (say what happens).
3. **Round trip:** after conversion, save, reload, sync to the second profile and back. Are the notes identical? Does the old to-do field disappear cleanly, or can a stale copy resurrect to-dos from the sync file?
4. **Readers of notes:** Print, Excel, CSV, Markdown archive, ID card and Search, using notes written on Monday early morning, Sunday late night, and before the first week. Which week does each go in?
5. **Clear lessons, Clone to next year and Clear all:** do they treat notes sensibly (clone clears lesson notes: does it still clear them? do archived notes carry over?).
6. **Privacy:** do converted notes keep Privacy Mode blur, and do any old to-do words leak into tooltips, exports or the sync file path?

## Out of Scope

- Layout and wording, new features, performance.
- Changing code or the queue file.

## Tools Needed

A browser with developer tools (IndexedDB view) and two profiles, the checks in `AGENTS.md` (`npm test`), and a way to edit JSON backups. If a tool is missing, do the rest and say so.

## Output

`docs/review/report-31-notes-data-audit.md` following `docs/review/TEMPLATE-report.md`, with the field mapping table from task 1.

## Done When

- Every task is answered or marked not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/31-notes-data-audit` and the queue row says **Done (PR #n)**.
