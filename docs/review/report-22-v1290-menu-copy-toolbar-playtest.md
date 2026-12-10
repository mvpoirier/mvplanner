# Report 22: Lesson Menu, Copy and Paste, Toolbar and Phone Editor Playtest

- **Brief:** [brief-22-v1290-menu-copy-toolbar-playtest.md](brief-22-v1290-menu-copy-toolbar-playtest.md)
- **Model:** Claude Sonnet 5.5 · **Effort:** Medium (the brief suggests High; this is a partial pass, see Could Not Check) · **Date:** 2026-12-10
- **Version reviewed:** v1.29.0 (current `main`, run locally with `npm run dev`)

## What I Checked

- Code read: `src/engine/lessonClipboard.ts` (all of it), `src/components/LessonClipboard.tsx` (copy, paste and drag helpers).
- A throw-away Vitest script (not committed, deleted after) on the demo timetable to see where a copied week lands.
- Playwright (Chromium, desktop 1300×850) on the Demo Timetable with privacy mode on (the H key): lesson text, right-click on a lesson, Ctrl+C on a lesson with the clipboard read afterwards, the Tasks tab, the pinned notes and the search results.
- A search of `src/` for jargon in screen text ("Wizard", "Studio", "JSON", "Workspace").

## Could Not Check

- Task 4 (phone editor), task 3 (drag, by mouse), task 5 (Customise toolbar: add, reorder, ninth button, reset, every button, narrow widths; my first try only opened the Privacy settings), task 6 (themed windows on five themes), task 1 beyond the privacy case (archived timetable, partial exceptions), and pasting onto another timetable. No real phone.
- The 17 toolbar buttons were not each pressed.

## Findings

### 1. Pasting a day or a week moves lessons up when an earlier lesson of the class is empty

- **Severity:** Should fix
- **Confidence:** Certain (reproduced with a script on the demo data)
- **Where:** `copyDay` / `copyWeek` keep only lessons that have words (`itemAt`), and `planOnto` then matches them to the target's slots of the same class in order (`src/engine/lessonClipboard.ts` ~l.67–125).
- **Evidence:** Demo, week of 7 Dec. Y10 PHY meets four times (Mon P1, Wed P3, Thu P1, Fri P4). I emptied Monday's lesson and wrote "SECOND" in Wednesday's, copied the week and pasted onto the week of 14 Dec. "SECOND" was planned for **Mon 14 Dec P1** (the first Y10 PHY slot), not for Wed 16 Dec P3. Every later lesson of the class shifts the same way. The lesson's position in the week is lost because empty lessons are not in the copy.
- **Suggested fix:** Keep each copied lesson's position among its class's lessons (count empty lessons too) and paste to the same position. Do the same for a day.

### 2. A paste prompt only appears for lessons that have words; Replace keeps the old reminder and unit tag

- **Severity:** Idea
- **Confidence:** Likely (from the code)
- **Where:** `applyPaste` in `src/engine/lessonClipboard.ts` ~l.140–155.
- **Evidence:** Replace removes the old sequence marker (`seqFrom`) but keeps every other field of the lesson (unit tag, reminder, star). That fits the comment at the top of the file ("reminders and tasks stay where they are"), but a pasted lesson that was copied with a reminder will not bring it. It may surprise someone who expects the lesson to arrive as it was.
- **Suggested fix:** Say so in the paste toast or in README, or decide that star and reminder should travel with the words.

## Things That Worked

- **Privacy mode (task 7), desktop:** plans in the grid, break notes, events (Assembly, Parents' meeting) and the pinned notes are blurred. The Tasks tab and the task badges (for example "Order titration kit") are blurred too, so the Must fix from the 9 Dec UX review is fixed. Search results are blurred. Right-clicking a lesson opens no menu and shows "Plans are hidden. Press H or the eye button to show them." Ctrl+C on a hidden lesson leaves the system clipboard empty, so hidden text can't be copied out.
- **Jargon (task 8):** none left in screen text: Print / Export, Full backup and Set up a new year are used. The file name `mvplanner-workspace.json` is still shown in the sync panel (`FileSyncDrawer.tsx` ~l.260), which is a real file name, so I'd leave it.
- Code read: a single lesson, a day or a week cannot be pasted into a break, holiday, blocked slot or an archived timetable (`writableSlot`, `planPaste`), a day paste skips lessons whose class does not meet that day and says how many, and a drag only works between two lessons of the same class (`canMoveLesson`); moving swaps two plans and carries the tasks (`moveLesson` with `remapTaskLessons`).

## Questions for the Builder

- Is it intended that an empty first lesson shifts the later ones up when a week or day is pasted (finding 1)? The comment at the top of `lessonClipboard.ts` says "Monday's first Y10 lesson goes to the target day's first Y10 lesson", which suggests position should count empty lessons.

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
| 2 | | |
