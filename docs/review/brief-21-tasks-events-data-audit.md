# Brief 21: Code Audit: Tasks, Pinned Notes, Break Notes and Events Through Sync, Backup and Clone

**Effort:** High · **Suggested reviewer:** Non-Claude preferred · **Version to review:** v1.24.0 or later (live at https://mvpoirier.github.io/mvplanner/)

## Goal

v1.18.0 to v1.23.0 added new kinds of data to each timetable: tasks and task categories, pinned notes, break notes and events. Claude wrote all of it. Check, independently, that none of it can be lost, duplicated or attached to the wrong place when it travels through sync, backups, restores, Saved versions, cloning, undo and schedule changes.

## Context

- `CHANGELOG.md` **[1.18.0]**, **[1.23.0]** and the releases between them.
- `src/types/planner.ts` (`AcademicYearBinder`: `tasks`, `taskCategories`, `pinnedNotes`, `events`, and how break notes are stored).
- `src/engine/tasks.ts`, `src/engine/todayAgenda.ts`, and the events and break-note code named in the v1.23.0 pull request (#79).
- `src/store/usePlannerStore.ts`: `normaliseWorkspace`, `cloneBinderToNewYear`, `bumpCourseForward`, `deleteAllBinders`, undo and redo.
- `src/engine/scheduleChanges.ts` (Edit schedule), `src/engine/clearLessons.ts`, `src/engine/smartBumpEngine.ts`.
- `src/services/backup.ts`, `src/services/savedVersions.ts`, `src/services/localFileSync.ts`, `src/hooks/useLocalFileSync.ts`.
- Already known, don't re-report: 14.1 (task badges don't follow bumps or check the class) and 14.2 (cloning keeps tasks, pins and events) in `check-12-16-v1240.md`.

## Tasks

1. **Old files:** does a backup or sync file from before v1.18.0 (no tasks, pins or events) still open cleanly? Does a newer file opened by an older app version lose anything when that app saves it again? Say which version starts losing what.
2. **Sync and conflicts:** two devices each add a task or event, then sync. In each conflict choice, what happens to the other device's tasks and events? Is anything lost without a Saved version?
3. **Moving lessons:** for Bump (all three modes), Move plan to next lesson, Edit schedule (swap classes, take a class off, change the cycle) and Clear lessons, follow every task, break note and event that points at a lesson or slot. List each case where one ends up on the wrong class, an empty slot, or nowhere.
4. **Undo:** does one ⌘Z / Ctrl+Z undo each task, pin, break-note and event action fully (including deleting just one day of a repeating event)?
5. **Saved versions and Delete all:** do restores bring back tasks, pins and events, and does Delete all timetables remove them while keeping the Demo?
6. **Privacy:** confirm none of the new data leaves the device except through the user's own sync file or downloads.

## Out of Scope

- Layout and wording (other briefs).
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

The code, and `npm ci && npm test` if you can run it. A browser helps but isn't needed.

## Output

`docs/review/report-21-tasks-events-data-audit.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All six tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/21-tasks-events-data-audit` and the queue row says **Done (PR #n)**.
