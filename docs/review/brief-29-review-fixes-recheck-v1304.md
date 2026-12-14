# Brief 29: Recheck of the Review Fixes in v1.30.2 to v1.30.4

**Suggested reviewer:** needs a browser (desktop, a dark theme, two profiles help) · **Effort:** High · **Run with:** Neon High · Opus 5.5 High · **Branch:** `review/29-review-fixes-recheck-v1304` · **Output:** `docs/review/report-29-review-fixes-recheck-v1304.md` · **Version to review:** v1.30.4 (live site, or `main`)

## Goal

Confirm that the fixes built from reports 21, 23, 24 and 25 work in the live app and did not break anything nearby. These are mostly data-safety and privacy fixes, so a failed fix matters more than a missed polish item.

## Context

- `docs/review/check-21-25-v1292.md`: what was confirmed, built and rejected, with the version for each.
- `CHANGELOG.md`: entries for 1.30.2, 1.30.3 and 1.30.4.
- Use the Demo Timetable or your own test timetable. Never use real student names.

## Tasks

1. **Move plan to next lesson (v1.30.2):** replace the second-last lesson of a class near the end of the year, with a plan in the last lesson too. Move the plan. The last lesson should appear in Class View under "Not placed" and the toast should say so. Also move a replaced lesson that has only a to-do (no text) and check the to-do follows it. Undo each.
2. **Sync conflict (v1.30.2):** with two profiles linked to one sync file, edit both, then choose "Keep this device's copy". Check Saved versions now holds the other copy.
3. **Privacy Mode (v1.30.2):** with plans hidden, hover break and lunch cells and lesson cells: no tooltip should show a plan, note or event. Show plans again: tooltips return.
4. **Absent names (v1.30.2):** mark a made-up student absent, then check the browser's storage next day (or change the system date) and after deleting the timetable. Old names should be gone.
5. **Sync file path (v1.30.2):** link a sync file on a Mac if possible, open the saved JSON and check no `/Users/<name>/` appears (it should read `~/`) and the sync panel still names the cloud place.
6. **Clear lessons, Edit schedule, Saved versions (v1.30.2):** Clear lessons for all classes leaves break and lunch notes. Changing the cycle in Edit schedule warns about events on removed cycle days. Saved versions rows list tasks and events.
7. **Dark themes (v1.30.3):** in Chalkboard, Midnight and Retro Terminal check the Board cards, the Today tab, late due dates and the corner week number. Try 200% browser zoom on a 1280×720 window too (the toolbar overlap was not reproduced; say if you can reproduce it).
8. **Now marker (v1.30.3):** while a Replace event (assembly) is happening now, the Now marker shows on it; the chip is not clipped in a narrow column; browser print preview shows no Now marker; Wide period column at 820 to 900 px stacks break names and times.
9. **Small fixes (v1.30.4):** Reminders "Next reminder" with Always remind me on and Meetings & events off; reminder text with a timed event; Random range commas with 0 to 5,000,000; coin flip muted mid-flip stays silent; the Setup wizard restarts at step 1 on a second opening.

## Out of Scope

- New features and style preferences. Anything about the Notes merge (brief 28).
- Changing code or the queue file.

## Tools Needed

A desktop browser with print preview (Chrome or Edge), two browser profiles for the sync task, and optionally the Mac app. If a tool is missing, do the rest and say so.

## Output

`docs/review/report-29-review-fixes-recheck-v1304.md` following `docs/review/TEMPLATE-report.md`. Say for each task: fixed, not fixed, or could not check.

## Done When

- Every task is answered or marked not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/29-review-fixes-recheck-v1304` and the queue row says **Done (PR #n)**.
