# Brief 28: Notes (merged Notes and Tasks) Playtest

**Suggested reviewer:** needs a browser · **Effort:** High · **Run with:** Neon High · Opus 5.5 High · **Branch:** `review/28-notes-merge` · **Output:** `docs/review/report-28-notes-merge-playtest.md` · **Version to review:** v1.30.0

## Goal

Find bugs and confusing spots in the merged Notes list (notes and to-dos in one list), and check that nothing was lost when old weekly and pinned notes were converted.

## Context

- `README.md` (Notes bullet) and `CHANGELOG.md` (1.30.0) describe the intended behaviour.
- `src/components/TasksPanel.tsx`, `NotesPanel.tsx`, `src/engine/tasks.ts` (`mergeOldNotes`, `visibleItems`, `notesInWeek`), `src/components/phone/PhoneApp.tsx`.
- The demo binder has four notes and six to-dos. Use a phone-size profile for the phone tab.

## Tasks

1. Desktop: add a note, add a to-do (tick box), give each a class and due date, edit, switch note and to-do both ways, archive (📥 or tick), put back, delete. Try every choice of the **Everything** dropdown and check the counts.
2. Check **+ Add**, **Board** and **Archive** stay at the bottom, with a long list and a short one, in light and dark themes, and on the phone above the bottom tabs.
3. Drag to reorder to-dos and move one to another class. Check the Board shows the same order.
4. Due dates: the 🔔 badge on the lesson, the reminder text, and what happens after bumping a lesson or editing the schedule.
5. Migration: import an older backup or sync file (v1.29.x) with weekly and pinned notes. Pinned and this week's stay shown, earlier weeks are in the Archive, nothing is duplicated after opening twice or syncing two profiles.
6. Print, Excel and archive export, Search and Clear lessons: notes appear by the week they were written.
7. Privacy mode: the Notes list and phone Notes tab are blurred.
8. "How notes look" settings (one colour, palette, list) still apply to notes.

## Out of Scope

- Code changes (report only).
- Unrelated screens.

## Tools Needed

A browser with a second profile and phone emulation, and an old backup file if one is available (otherwise say so).

## Output

`docs/review/report-28-notes-merge-playtest.md` following `docs/review/TEMPLATE-report.md`. Screenshots in `docs/review/shots/28/`.

## Done When

- Every task is answered ("no findings" counts) or marked not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/28-notes-merge` and the queue row says **Done (PR #n)**.
