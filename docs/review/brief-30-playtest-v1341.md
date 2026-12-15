# Brief 30: Playtest of v1.31 to v1.34 (Notes, Toolbar, Privacy)

**Suggested reviewer:** needs a browser (desktop, phone emulation and two profiles help) · **Effort:** High · **Run with:** Neon High · Opus 5.5 High · **Branch:** `review/30-playtest-v1341` · **Output:** `docs/review/report-30-playtest-v1341.md` · **Version to review:** v1.34.1 (live site, or `main`)

## Goal

Playtest everything built since brief 29 was written: seven new toolbar buttons, the removal of to-dos and the Board, rearranging and the new card layout of notes, Privacy Mode's new menu behaviour, and the fixes in v1.30.6, v1.32.1 and v1.34.1. Find bugs, confusing wording and anything that still mentions to-dos.

## Context

- `CHANGELOG.md`: entries 1.31.0, 1.32.0, 1.33.0, 1.34.0, 1.34.1 and 1.30.6, 1.32.1.
- `docs/review/check-26-29-v1305.md`: what the last round found, for the fixes you are rechecking.
- Use the Demo Timetable or a test timetable. Never use real student names.

## Tasks

1. **Toolbar (v1.31.0):** in Customise toolbar add every new button (Seating plans, Groups, Class lists, Go to today, ID cards, Undo, Redo). Each opens the right place, sits well at 820 to 1100 px width, has a clear tooltip, and Undo/Redo grey out correctly. Check on phone emulation.
2. **To-dos gone (v1.32.0):** search the whole app (all menus, windows, tooltips, right-click menu, phone, print, Export, Help) for any leftover to-do, task, tick box, Board or 🔔 wording or button. Each leftover is a finding.
3. **Notes cards (v1.34.0):** drag a note by the grip to reorder (mouse and touch emulation), including between classes and to the first and last place. Check the class pill, the ✕ menu (Archive, Delete), undo, Archive list and Put back, two-line minimum height, and that the order survives a reload.
4. **Privacy Mode (v1.33.0):** off by default on a fresh profile; blurs while Tools or the App menu is open and comes back after; H and the eye button force it on; H while a menu is open pins it on. Check the pill wording and that other windows are unchanged.
5. **Fixes to recheck:** paste a day onto a day with fewer slots of that class; replaced-lesson title tooltip in Privacy Mode; fresh demo does not wipe other timetables' names; Lunch notes survive Clear lessons; Undo key does nothing behind an open dialog; touch toasts say "hold"; Search finds a note written before the first week; Clear lessons "This week" includes weekend notes.
6. **Wording (v1.34.1):** check the export toasts, "Full backup (.json)", "From week / To week / Paper size", "1 RESULT" and the Settings menu names read plainly and match the real menu.

## Out of Scope

- New features, style preferences and anything in the data audit (brief 31).
- Changing code or the queue file.

## Tools Needed

A desktop browser with print preview (Chrome or Edge), phone emulation, and two browser profiles. If a tool is missing, do the rest and say so.

## Output

`docs/review/report-30-playtest-v1341.md` following `docs/review/TEMPLATE-report.md`. Say for each task: fine, finding, or could not check.

## Done When

- Every task is answered or marked not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/30-playtest-v1341` and the queue row says **Done (PR #n)**.
