# Brief 24: Areas the Earlier Playtests Skipped

**Suggested reviewer:** needs a browser with print preview (and two browser profiles, and a phone or phone emulation) · **Effort:** High · **Run with:** Neon High · Opus 5.5 High · **Branch:** `review/24-skipped-areas-playtest` · **Output:** `docs/review/report-24-skipped-areas-playtest.md` · **Version to review:** v1.29.1 or later

## Goal

Reports 17 to 22 were partial passes. Cover the parts they could not check, so no big area of the app has gone unseen since v1.21.0.

## Context

- `docs/review/report-17` to `report-22`, section **Could Not Check** in each (on `main` once PRs #94 to #98 are merged; otherwise on branches `review/17-…` to `review/22-…`).
- `CHANGELOG.md` for v1.21.0 to v1.29.1, and `README.md` for how each feature is reached.
- Demo Timetable is fine for everything. Never remove it.

## Tasks

1. **Print preview.** Print / Export in A4 and Letter for each Periods & times quick pick and the three newer themes, with the slim and Wide period columns, 4, 6 and 8 periods, and an ID card. Look for clipped rows, missing Now/break styling, unit tags and break notes, and dark-theme headers.
2. **Dark themes.** Midnight, Chalkboard and one more: lesson editor, Events and Reminders windows, Tasks tab and board, Random tab, toolbar customiser, and the Settings menu.
3. **Phone editor.** Phone emulation (a real phone if you have one): typing, B/I/S/H, lists, Enter, pasting from another app, Undo and Redo, and reopening to compare with the binder and print.
4. **Toolbar customiser.** Add, remove, reorder (drag and arrows), a ninth button, Reset, reload, every one of the 17 buttons with privacy mode on and off, narrow widths and 200% zoom.
5. **Two-profile sync.** With two browser profiles (Chrome or Edge) linked to the same sync file: break notes, events, saved timers, tasks, theme and clock format. Check each appears on the other profile and that a conflict never silently loses text.
6. **Events by hand.** Make each repeat kind (once, dates, weekly, cycle days), Keep and Replace, Move plan, Delete just this day, and check the weeks either side. Open a timetable made before v1.23.0.
7. **Sound.** If you have audio: timer chimes and the Random tab sounds and their mute switches.

## Out of Scope

- Sync-file data safety audits (brief 21).
- Changing any code.

## Tools Needed

A browser with print preview, two browser profiles, phone emulation. If one is missing, do the other tasks and say which you skipped.

## Output

`docs/review/report-24-skipped-areas-playtest.md`, following `docs/review/TEMPLATE-report.md`. Screenshots, if any, in `docs/review/shots/24/`.

## Done When

- Every task above is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/24-skipped-areas-playtest` and the queue row says **Done (PR #n)**.
