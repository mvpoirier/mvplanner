# Brief 33: Playtest of v1.34.4 to v1.35.1

**Suggested reviewer:** needs a browser with print preview (phone emulation helps) · **Effort:** Medium · **Run with:** Opus Medium · **Branch:** `review/33-playtest-v1351` · **Output:** `docs/review/report-33-playtest-v1351.md` · **Version to review:** v1.35.1 (live site, or `main`)

## Goal

Playtest what was built on 24 December: the export and calendar import fixes, schedule change warnings, print quick picks, cloning, the backup reminder, and the fixes from review 30. Find bugs and confusing wording.

## Context

- `CHANGELOG.md`: entries 1.34.4, 1.35.0 and 1.35.1.
- `docs/review/report-30-playtest-v1341.md`: the findings that v1.35.1 fixes.
- Use the Demo Timetable or a test timetable. Never use real student names.

## Tasks

1. **Exports (v1.34.4):** open the real files. In the calendar file, a replaced lesson shows the event, and events and notes on breaks are there. Notes written before or after the year appear at the end of whole-year print, Excel, CSV, Markdown and web page exports, and not in a one-week export.
2. **Calendar import (v1.34.4):** import .ics files with weekly, fortnightly, monthly ("2nd Monday") and daily repeats, days taken out or moved, and an event that ends at midnight. Try files exported from Google, Apple or Outlook Calendar if you have them. Check the tick-all box and the message naming repeats it can't follow.
3. **Edit schedule (v1.34.4):** with a later change already saved, make an earlier one. The preview names the later change. Undo puts everything back.
4. **Print quick picks (v1.35.0):** each pick chooses the right weeks, including in a holiday and before and after the school year. Binder pages start on this week; other formats start on the whole year.
5. **Clone (v1.35.0):** from the shelf and from the setup wizard, with the student names box ticked and unticked. Nothing dated comes along.
6. **Backup reminder (v1.35.0):** appears with ten or more plans in your own timetable and no sync file; Download, Later, Don't Remind Me and the switch in Settings work; it never covers something you need.
7. **Review 30 fixes (v1.35.1):** go through all 11 findings again, on a phone size as well.
8. **Phone headings (v1.35.0):** at 320, 360, 390 and 430 px wide.

## Out of Scope

- How plans are saved, tabs and the lock (brief 32).
- Changing code.

## Tools Needed

A desktop browser with print preview (Chrome or Edge) and phone emulation. If a tool is missing, do the rest and say so.

## Output

`docs/review/report-33-playtest-v1351.md` following `docs/review/TEMPLATE-report.md`. Say for each task: fine, finding, or could not check.

## Done When

- Every task is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity. Anything that can lose lesson data is Must fix.
- The report is in a pull request on `review/33-playtest-v1351` and the queue row says **Done (PR #n)**.
