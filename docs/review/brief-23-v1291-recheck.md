# Brief 23: Recheck the v1.29.1 Fixes

**Suggested reviewer:** needs a browser (desktop, narrow window and phone emulation) · **Effort:** High · **Run with:** Neon High · Opus 5.5 High · **Branch:** `review/23-v1291-recheck` · **Output:** `docs/review/report-23-v1291-recheck.md` · **Version to review:** v1.29.1 or later (☰ / ⚙ Settings shows the version)

## Goal

v1.29.1 fixed five bugs found in reports 17 to 22. Confirm each fix works in a real browser and did not break anything next to it.

## Context

- `CHANGELOG.md` **[1.29.1]**, and reports 17, 18, 19, 20 and 22 in `docs/review/` for the original steps.
- `src/engine/lessonClipboard.ts` (`itemsFor`, `planOnto`, the `nth` position), `src/components/TimetableTable.tsx` (Now chip on the right page, slim column minimum width), `src/index.css` (`.binder-search`, the 900 px and 1100 px rules), `src/engine/todayAgenda.ts` (`replacedTimed`), `src/components/RandomTab.tsx` (range note, `setRemove`).
- Demo Timetable is fine for everything below. Never remove it.

## Tasks

1. **Paste keeps position.** Demo week of 7 Dec: empty Monday's Y10 PHY lesson, write "SECOND" in Wednesday's, copy the week and paste onto the week of 14 Dec. It must land on Wed 16 Dec P3. Repeat with Copy day, with the first lesson empty on a day where a class meets twice, and with a class that has fewer lessons in the target week (skipped count shown). Check Add below, Replace and Undo.
2. **Now chip on Thu and Fri.** With a faked clock on a Thursday and Friday lesson in the default look (Quiet classic), and in two other looks, is the "NOW" chip drawn in the lesson cell? Check Tue/Wed still show the label on the period column and no double marker. Check the phone Day view and that print shows no Now marker.
3. **Narrow windows.** At 820, 900, 1024 and 1100 px wide: does the search box stay clear of the toolbar icons, does the magnifier open over the toolbar when clicked or when Ctrl+K is pressed, and does it close again? Are BREAK 1, BREAK 2, LUNCH, the break times and the last row's end time all readable on the left page, and do the two pages keep equal row heights? Try Wide column and the other period styles too.
4. **Timed Replace event.** Make an event "At 10:40" in Replace mode with Always remind me, set the clock to just before 10:40 and check when the reminder shows (use the reminder lead time). Also try a Keep event at a time, and a Replace event with no time, to see nothing changed for them.
5. **Random range.** Range 0 to 5,000,000: is the note shown and do the labels read 0 and 1,000,000? Keep then Remove after four picks: do "picked" and "left" add up? Switch back to Keep.

## Out of Scope

- Anything in the Idea findings of reports 17 to 22 unless a fix made them worse.
- Changing any code.

## Tools Needed

A browser with phone emulation and the ability to resize and fake the clock. If a tool is missing, do the rest and say so in the report.

## Output

`docs/review/report-23-v1291-recheck.md`, following `docs/review/TEMPLATE-report.md`. Screenshots, if any, in `docs/review/shots/23/`.

## Done When

- Every task above is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/23-v1291-recheck` and the queue row says **Done (PR #n)**.
