# Brief 10: Proofread v1.12 to v1.15 and the README (v1.15.4)

**Effort:** Medium · **Suggested reviewer:** any · **Version to review:** v1.15.4 (live at https://mvpoirier.github.io/mvplanner/)

## Goal

Proofread every piece of on-screen text added in v1.12.0 to v1.15.4, and bring the README in line with the app. The owner is a teacher writing for teachers, so text should be short, plain and consistent.

## Context

- `CHANGELOG.md` **[1.12.0]** to **[1.15.4]**: the list of what changed.
- `README.md`: the Features list.
- On-screen text in `src/components/StartupCheckModal.tsx`, `FileSyncDrawer.tsx`, `SyncStatusChip.tsx`, `ClassroomToolsModal.tsx`, `GroupsSeatingTab.tsx`, `SelectTab.tsx` and `SidePanel.tsx`.
- `docs/review/check-01-03-v170.md`: item C3 (README lines that still list circle, star and "Unit ▾") and the open wording questions 4 and 5.

## Tasks

1. Proofread the on-screen text in the files above: spelling, grammar, and the same name for the same thing everywhere (for example "sync file" versus "Sync File", "Mac app", "Select").
2. Check tooltips and shortcut labels for Mac and Windows (⌘ versus Ctrl).
3. Compare the README Features list with the app at v1.15.4. List anything missing, out of date or no longer in the app, with suggested wording.
4. Flag jargon a teacher wouldn't know, with a plainer version.
5. List the CHANGELOG entries from v1.12.0 on that a teacher would find unclear.

## Out of Scope

- How features behave (briefs 08 and 09).
- Changing any file outside `docs/review/` and `docs/ideas/`. Put suggested wording in the report.

## Tools Needed

The repo. A browser is helpful to see text in place.

## Output

`docs/review/report-10-proofread-v1150.md`, following `docs/review/TEMPLATE-report.md`. Give each fix as file, current text and suggested text.

## Done When

- All five tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/10-proofread-v1150` and the queue row says **Done (PR #n)**.
