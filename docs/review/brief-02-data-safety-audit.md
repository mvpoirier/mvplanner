# Brief 02: Data Safety Audit (Clear Lessons and Saved Versions)

**Effort:** High · **Suggested reviewer:** any · **Version to review:** v1.7.0

## Goal

Read the code behind **Clear lessons**, **Backspace to clear** and **Saved versions** and find any way they could delete, corrupt or fail to restore a teacher's lessons. These are the places in v1.7.0 where a bug costs the most.

## Context

- `CHANGELOG.md`, section **[1.7.0]**.
- `src/engine/clearLessons.ts` and its tests `src/engine/__tests__/clearLessons.test.ts`.
- `src/services/savedVersions.ts` (daily copies in the browser's IndexedDB, last 30 days, plus a copy before clearing or restoring).
- `src/components/ClearLessonsModal.tsx`, `src/components/SavedVersionsModal.tsx`, the Backspace handling in `src/components/TimetableTable.tsx`.
- `src/store/usePlannerStore.ts` (where the timetable state and Undo live) and `src/services/localFileSync.ts` (the linked sync file), to see how a clear or restore reaches the sync file.

## Tasks

1. Check the date ranges in Clear lessons: term and year edges, custom ranges that start after they end, weeks that cross months, days off and cycle days. Could it clear lessons outside the range, or miss some inside it?
2. Check "one class only" can't touch other classes, and that the tag and weekly-notes options clear only what they say.
3. Check Undo restores exactly what was cleared, including after other edits in between, and what happens if the page reloads before Undo.
4. Check Saved versions: when copies are made, how the 30-day limit prunes them, what happens when browser storage is full or blocked (private window), and whether restoring a copy from an older app version could break.
5. Check how a clear or restore interacts with the linked sync file: could it overwrite a newer file, or be overwritten by an older one?
6. Check the Backspace shortcut can't fire inside a text field or while the editor is open.
7. Run `npm ci && npm test`. List any test gaps for the cases above (describe the missing tests in words; don't write them).

## Out of Scope

- Look and feel (Brief 01 covers it). Features from before v1.7.0, unless they share this code.
- Changing any file outside `docs/review/`.

## Tools Needed

The repo and a terminal for `npm ci && npm test`. A browser helps for task 4 but isn't required.

## Output

`docs/review/report-02-data-safety-audit.md`, following `docs/review/TEMPLATE-report.md`. Any path to losing lesson text without a way back is **Must fix**.

## Done When

- All seven tasks are answered, with file and line evidence for every finding.
- The report is in a pull request on `review/02-data-safety-audit` and the queue row says **Done (PR #n)**.
