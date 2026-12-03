# Builder Check: Bug Hunt and Suggestions Reports (v1.7.2 and v1.10.0)

- **Checked by:** Claude (builder), 2026-12-03
- **Reports:** [report-04-bug-hunt.md](report-04-bug-hunt.md) (PR #21, v1.7.2, no brief) and [report-suggestions-2026-12-02.md](report-suggestions-2026-12-02.md) (PR #29, v1.10.0, no brief). Both: Gemini in Antigravity, High effort.
- **How:** opened every file and line each finding cites on `main` at `87b5204` (**v1.15.4**, the live version), because both reports are older than the v1.11.0 rewrite. Line numbers below are for v1.15.4. Findings are labelled B (bug hunt) and S (suggestions) with the report's own number, for example B1 = report 04, F1.

## Process Notes

- Both PRs change only their own report file, and both record the model and effort. ✓
- Neither report had a brief, so neither has a queue number. They are listed in the queue as unbriefed reports (no brief number is used up, and brief 04 keeps its number).
- The reviewer had no browser and couldn't run `npm test`, so every finding is a code read. Each one is still in the code, so none was fixed by v1.11.0 to v1.15.4.

## Confirmed

| # | Finding | Severity | From |
|---|---|---|---|
| D1 | **Restoring a .json backup can be undone by the sync file.** Binder shelf → Restore from JSON backup (`BinderShelfModal.tsx:80`, `:95`) and the Sync drawer's "open a copy" for browsers without file linking (`FileSyncDrawer.tsx:59`, lower risk) pass the backup to `replaceWorkspace()` with its old `updatedAt`. Only Saved versions uses `asRestored()` (`SavedVersionsModal.tsx:56`). The "newest copy wins" sync check can then put the pre-restore copy back. The plain restore also checks only `schemaVersion` and `binders` instead of `isValidWorkspace()` (`localFileSync.ts:319`). | Must fix (lesson data) | B3 |
| D2 | **Turning the passphrase lock on or off doesn't rewrite the sync file.** `enableLocalLock` / `disableLocalLock` (`usePlannerStore.ts:332-342`) save locally but don't bump `dirtyRevision`, so the sync file stays unencrypted after the lock goes on (privacy), or stays encrypted after it comes off (sync breaks on the next open). Both last until the next edit. | Must fix (privacy) | B2 |
| D3 | **Clicking outside Class View while typing loses the text.** The backdrop closes the window on mouse-down (`ClassViewModal.tsx:187`) without `commit()`. The ✕ button commits first. | Must fix (lesson data) | S5 |
| D4 | **Print / Export keeps the last timetable's week range and pacing class** after switching or creating a timetable. `ExportStudioModal` stays mounted with no `key` (`App.tsx:719`), and `toIdx`, `pacingCourse` and the ID card options are set once (`ExportStudioModal.tsx:51-61`). Exports can drop the last weeks, and the pacing sheet can come out empty. | Should fix | B1, S note |
| D5 | **Tools can't switch class while a lesson is selected.** `initialCourseId` from the selected cell always wins over the dropdown (`ClassroomToolsModal.tsx:90-92`, dropdown at `:172`), and a selected duty or meeting picks an id the dropdown doesn't list. | Should fix | S1 |
| D6 | **ID card "Ink saver" uses pale class colours as text on white.** Only pure white is guarded (`idCard.ts:150-151`). Pastel classes, yellow duties and light greyscale become faint or invisible. `luminance()` at `:56` can fix it. | Should fix | S2 |
| D7 | **ID card Custom size is fiddly.** Custom is guessed from the numbers (`IdCardPanel.tsx:36`), so typing through a preset size hides the boxes. Clicking Custom again adds 1 mm (`:55`). Out-of-range sizes show unclamped in the preview, summary and toast. | Should fix | S3 |
| D8 | **Full-screen timer doesn't block shortcuts, and Esc closes Tools too.** `TimerBig` (`TimerTool.tsx:291`) doesn't use `useModal`, so when opened from the pill, `isModalOpen()` (`App.tsx`) is false: letter shortcuts, ← → and Backspace then Enter (clear a lesson) work behind it. Opened from Tools, the Tools Esc listener (`ClassroomToolsModal.tsx:146-157`) runs first and closes Tools as well. Undo recovers a cleared lesson. | Should fix | S4 |
| D9 | **Edit schedule ignores "Cycle day on <date>" when the change starts at the start of the year.** The from-the-start branch (`scheduleChanges.ts:85-89`) drops `startLetter`, so the year always starts on the cycle's first day. The picker still shows (`EditScheduleModal.tsx:374`). | Should fix | S6 |

## Rejected

None. Severity changes: B1 Must fix → **Should fix** (a wrong export loses no data and is easy to spot and redo). S5 Should fix → **Must fix** (it loses typed lesson text).

## Needs Mike

1. **D9:** when the cycle changes from the first day of the year, should the year start on the day you pick (keep the picker), or always on Day 1 / A (hide the picker)? **Mike, 2026-12-03: the day I pick.**

## Follow-ups

- **All nine fixed in v1.15.5** (2026-12-03), with tests for D1, D2, D6, D7 and D9 and a browser check of D3, D5, D7 and D8.
- Brief 05 (data safety and sync) overlaps D1 and D2: its reviewer should check the v1.15.5 fixes rather than re-report them.
