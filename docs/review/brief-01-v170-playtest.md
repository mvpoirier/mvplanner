# Brief 01: v1.7.0 Playtest

**Effort:** High · **Suggested reviewer:** needs a browser · **Version to review:** v1.7.0 (live at https://mvpoirier.github.io/mvplanner/)

## Goal

Use the five new v1.7.0 features the way a teacher would and report anything that is broken, confusing or could lose lesson text. Nothing has reviewed this release yet.

## Context

- `CHANGELOG.md`, section **[1.7.0]**: what each feature is meant to do.
- `README.md`: the overall app.
- The live site above. Use the made-up demo timetable (or the setup wizard), never real student or staff names.
- If you want to read the code behind what you see: `src/App.tsx` (Today tab, keyboard shortcuts), `src/components/TimetableTable.tsx` (Backspace to clear), `src/components/ClearLessonsModal.tsx`, `src/components/ClassViewModal.tsx`, `src/components/SavedVersionsModal.tsx`, `src/components/FloatingEditBar.tsx` (editor toolbar).

## Tasks

1. **Today tab:** click it and press T from different months and weeks. Does it always land on today's week? What happens on a weekend, a holiday or outside the school year?
2. **Clear lessons** (☰): try each range (week, month, term, year, custom dates), with and without "one class only" and the unit/sequence tags and weekly notes options. Check the count shown before clearing matches what is cleared, and that Undo brings everything back.
3. **Backspace to clear:** select a lesson, press ⌫ (and Delete), then confirm with ⌫ or ↵, and cancel with Esc. Make sure it never fires while you are typing inside a lesson, the search box or any other field.
4. **Class view** (☰): pick each class. Are the lessons, weeks and unit progress right? Does clicking a lesson jump to the right week and lesson?
5. **Saved versions** (☰): check a copy appears before clearing and before restoring. Restore one and download one. Is it clear which copy is which and what restoring will replace?
6. **Editor toolbar:** check every button and its tooltip shortcut (Ink, Style with Link and ⌘K, List, Extras with Unit and Bump, ✓ Done, trash Clear with ⌘⌫).
7. Repeat a short pass at phone width and in a second browser if you can.

## Out of Scope

- Features from before v1.7.0, unless a new feature breaks them.
- Code style. Changing any file outside `docs/review/`.

## Tools Needed

A browser (two if possible, plus phone-width emulation). No sign-in is needed.

## Output

`docs/review/report-01-v170-playtest.md`, following `docs/review/TEMPLATE-report.md`. Group findings by feature. Give exact steps to reproduce for every bug.

## Done When

- All seven tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/01-v170-playtest` and the queue row says **Done (PR #n)**.
