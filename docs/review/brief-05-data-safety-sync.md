# Brief 05: Data Safety and Sync Audit (v1.11.0)

**Effort:** High · **Suggested reviewer:** any (a Chromium browser helps for task 6) · **Version to review:** v1.11.0 (live at https://mvpoirier.github.io/mvplanner/)

## Goal

Find any way lesson text, notes, class lists or settings can be lost, overwritten or leaked. v1.11.0 rewrote how saving, undo and the sync file work, and nothing independent has checked it. Brief 02 audited v1.7.0.

## Context

- `CHANGELOG.md` **[1.11.0]**, the "Safer saving", "Sync file on open" and "Undo" entries.
- `src/store/usePlannerStore.ts`: the `commit()` helper, `editGroup` (one undo step per lesson edit), `persistNow` and `saveError`, `hydrate` (`normaliseWorkspace`, data kept aside under `mvplanner_workspace_unreadable`).
- `src/hooks/useLocalFileSync.ts` and `src/services/localFileSync.ts`: `reconcileDecision()` and the sync base stamp (`mvplanner-sync-base`), conflicts, the save debounce.
- `src/services/savedVersions.ts` (30 daily copies plus the last 10 others), `src/services/backup.ts`, `src/store/cryptoLock.ts` (passphrase lock).
- `src/engine/clearLessons.ts`, `src/engine/scheduleChanges.ts`, `src/engine/smartBumpEngine.ts`.
- Earlier findings: `docs/review/check-01-03-v170.md`.

## Tasks

1. **Undo:** can any action change data without an undo step, or can one undo step cover too much (for example typing in two lessons, or typing then changing the ink)? What is lost after 40 steps?
2. **Saving in the browser:** trace what happens when IndexedDB fails on save, fails at start, or holds data from an older version. Can the demo or an empty workspace ever be saved over real data?
3. **Sync file:** work through these cases on paper or in two browser profiles: edits on two computers while offline, a file restored from a backup, a saved version restored, a passphrase turned on or off on one computer only, the sync file deleted or moved. In each case, which copy wins, is the person asked, and can anything be lost silently?
4. **Saved versions and backups:** limits, pruning, locked copies, and whether "Replace all" and Delete all are clear and can be undone.
5. **Clear lessons, bumps, Edit schedule and units:** check edge cases (holidays, a backwards date range, the last week of the year, unit and sequence tags, "Not placed" lessons).
6. **Privacy:** confirm nothing leaves the device except the sync file the person picks. Check `index.html`, the network requests in a browser, and every `fetch`, `import()` and external URL in `src/`. The demo data must stay made up.

## Out of Scope

- Visual layout and wording (briefs 04 and 07).
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

`npm ci && npm test` and reading the code. A Chromium browser with two profiles is helpful for task 3. If you have no browser, reason from the code and say so.

## Output

`docs/review/report-05-data-safety-sync.md`, following `docs/review/TEMPLATE-report.md`. Any path that can lose data is **Must fix**.

## Done When

- All six tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/05-data-safety-sync` and the queue row says **Done (PR #n)**.
