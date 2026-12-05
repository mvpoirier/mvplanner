# Brief 11: Independent Code Re-check of the v1.16.1 Sync and Data Safety Fixes

**Effort:** High · **Suggested reviewer:** Non-Claude preferred · **Version to review:** v1.16.1 (live at https://mvpoirier.github.io/mvplanner/)

## Goal

v1.16.1 fixed the five Must fix findings and the other sync findings from reports 05 and 08. Claude wrote those fixes, so a different model should check that each fix really closes the problem and doesn't open a new way to lose lesson data.

## Context

- `docs/review/check-04-10-v1160.md`: the findings, and the **Status** section that lists what v1.16.1 fixed (and that 5.8 was left as is, with the reason).
- `CHANGELOG.md` **[1.16.1]**, and pull request #58 for the full diff.
- `src/hooks/useLocalFileSync.ts`: tab-return check, `openExistingFile`, `linkFile`, `resolveConflict`, `signIfNeeded`, `saveNow`, `reconcile`, the effect that re-reads the file when the passphrase lock changes, and the "unlocked on another computer" message in `noteSnap`.
- `src/services/localFileSync.ts`: `assertSyncFileExists`, `readSyncFile` (new `encrypted` flag), `pickNewerCopy`, `reconcileDecision`.
- `src/presets/demoBinder.ts` (`createInitialWorkspace` has no `updatedAt`), `src/store/usePlannerStore.ts` (`enableLocalLock`, `disableLocalLock`, `bumpCourseForward`), `src/engine/smartBumpEngine.ts` (`droppedKey`), `src/services/savedVersions.ts` (`ensureDailyVersion`).
- `src/components/BinderShelfModal.tsx` and `src/components/FileSyncDrawer.tsx`: the new "Replace all" confirms and the delete confirm.
- Tests: `src/engine/__tests__/store.test.ts` and `localFileSync.test.ts` (the "v1.16.1" groups).

## Tasks

1. For each fixed finding (5.1–5.7, 5.9, 5.4b, 8.1–8.4, 8.7 and H1), say whether the fix closes it fully, partly or not, with file and line.
2. Look for new problems the fixes could cause, especially:
   - a timetable with no `updatedAt` (an untouched demo, or any other way one can lose its stamp) winning or losing where it shouldn't;
   - the new conflict when the file holds an older copy, coming up when nothing is wrong (for example clocks a few seconds apart on two computers);
   - "before restore" Saved versions pushing more useful copies out of the 10 non-daily slots;
   - the passphrase-lock re-read running at the wrong time, or the warning repeating;
   - the Mac app treating a file as moved or deleted when a cloud app is just slow (for example iCloud "optimise storage" files that are not downloaded).
3. Check that the new tests would fail without each fix, and name any fix that has no test.
4. Check the H1 fix: could any other test start failing on a later date in the same way? List each one.

## Out of Scope

- Findings that belong to fix groups B to E (tools, print, wording, keyboard and phone).
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

The code. `npm ci && npm test` helps for task 3. A browser is not needed (brief 12 is the hands-on playtest).

## Output

`docs/review/report-11-v1161-sync-code-recheck.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All four tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/11-v1161-sync-code-recheck` and the queue row says **Done (PR #n)**.
