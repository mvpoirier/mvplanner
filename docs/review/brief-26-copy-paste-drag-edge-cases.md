# Brief 26: Copy, Paste and Drag Edge Cases

**Suggested reviewer:** needs a browser · **Effort:** High · **Run with:** Neon High · Opus 5.5 High · **Branch:** `review/26-copy-paste-drag-edge-cases` · **Output:** `docs/review/report-26-copy-paste-drag-edge-cases.md` · **Version to review:** v1.29.1 or later

## Goal

Copy and paste of a lesson, day or week, and dragging a lesson to another slot of the same class, arrived in v1.29.0. Report 22 only partly checked them. Break them with awkward schedules and see whether any lesson text, unit tag, task or reminder is lost or lands in the wrong place.

## Context

- `CHANGELOG.md` v1.29.0 and v1.29.1 for what the features do and what was already fixed (paste of a day or week no longer shifts later lessons up).
- `docs/review/report-22-v1290-menu-copy-toolbar-playtest.md` and `docs/review/check-17-22-v1291.md`: what is already known. Idea 22 #2 (Replace on paste keeps the old reminder, star and unit tag) is a known question; say whether it surprises you in use.
- `src/components/TimetableTable.tsx` and `src/engine/`: where paste, drag and bump live.
- Demo Timetable is fine for everything. Never remove it.

## Tasks

1. **Paste targets.** Paste a lesson, a day and a week onto: empty slots, slots with text (Replace, Add below, Cancel), a blocked or holiday day, a day with an event, a different class, the first and last lesson of a cycle, and a week in another month or year.
2. **Cycles.** Repeat with a rotating cycle where the copied day is a different cycle day from the target, and with a cycle that changes mid-year.
3. **What travels.** For each paste and drag, check unit tags, stars, reminders, tasks and their badges, pins, break notes and events: do they move, stay, copy or vanish, and does the toast say so?
4. **Bump and drag.** Drag a lesson into an occupied slot, onto a blocked day, and across a bump chain; then bump after a paste.
5. **Undo and Redo.** After every action above, ⌘Z and ⇧⌘Z (also with a window open and in Class View). Is anything lost or doubled?
6. **Sync and restore.** Paste, then let the sync file save, reload, and open it in a second profile if you have one. Do the results match?
7. **Phone.** Long-press menu, paste and drag (or their absence) in phone emulation.

## Out of Scope

- Print, themes and playtest areas listed in brief 24.
- Changing code.

## Tools Needed

A browser, ideally a second profile and phone emulation. If one is missing, do the other tasks and say which you skipped.

## Output

`docs/review/report-26-copy-paste-drag-edge-cases.md`, following `docs/review/TEMPLATE-report.md`. Screenshots, if any, in `docs/review/shots/26/`.

## Done When

- Every task above is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/26-copy-paste-drag-edge-cases` and the queue row says **Done (PR #n)**.
