# Report 19: Break Notes and Events Playtest

- **Brief:** [brief-19-v1230-events-playtest.md](brief-19-v1230-events-playtest.md)
- **Model:** Claude Sonnet 5.5 · **Effort:** Medium (the brief suggests High; this is a partial pass, see Could Not Check) · **Date:** 2026-12-10
- **Version reviewed:** v1.29.0 (current `main`, run locally with `npm run dev`)

## What I Checked

- Code read: `src/engine/events.ts` (all of it), `resolveSlot` in `src/engine/cycleEngine.ts` (~l.275–360), `agendaFor` in `src/engine/todayAgenda.ts`, `moveReplacedLesson` with `listValidCourseSlots` in `smartBumpEngine.ts`.
- Playwright (Chromium, desktop 1300×850) on the Demo Timetable: typed a break note on Tue BREAK 1 and tested Enter, Esc, clearing, ⌘Z/Ctrl+Z and a page reload; opened Events with the E key.

## Could Not Check

- Tasks 2 and 3 by hand (making each repeat kind and checking weeks either side), the Move plan flow in the UI, task 5 on an older-version timetable, task 7 (phone, print preview, search), task 8 (dark themes), and sync or backup restore of break notes. I checked the logic of repeats, replace and move-plan in the code only; I did not step through them in the app.
- Reminders were read in code, not fired.

## Findings

### 1. A timed "replace" event gets its reminder at the start of the row, not at its time

- **Severity:** Should fix
- **Confidence:** Likely (from the code; I did not fire a reminder)
- **Where:** `agendaFor` in `src/engine/todayAgenda.ts` ~l.55–62 and ~l.77–80, with `resolveSlot` in `cycleEngine.ts` ~l.284–286.
- **Evidence:** `resolveSlot` takes the first replace event out of `slot.events` (`replacedBy`), and `agendaFor` only gives an event its own clock-time reminder if it is in `slot.events` (`timed`). So a Replace event with "At 10:40" is shown as the row's blocked title (label includes the time) and its reminder is set at the row's start, not at 10:40. A Keep event with a time does get its reminder at 10:40.
- **Suggested fix:** In `agendaFor`, also make a timed item for `slot.replacedBy` when it has `at`, and let the row item use the row start only for the other events.

### 2. "At a time" events ignore alternate bell times for the day

- **Severity:** Idea
- **Confidence:** Likely (from the code)
- **Where:** `rowForTime` and `rowSpan` in `src/engine/events.ts` ~l.108–128.
- **Evidence:** the row is found from `binder.periods` start/end times only. On a day with a custom or alternate bell schedule, "At 10:40" may land on a different row from the one actually running at 10:40 that day.
- **Suggested fix:** Either accept this and say so in the editor, or use the day's bell times when they differ.

## Things That Worked

- Break notes (Demo, Tue BREAK 1): Enter saves ("Meet Sam"), Esc cancels an edit (the saved text stays), clearing with Delete then Enter empties the note, Ctrl+Z brings it back, and the note is still there after a page reload.
- The Events list (E key) shows the demo's two events and one past event, with old-style banners listed once ("Parents' meeting" and "Assembly · replaces lesson").
- Code read: a Replace event makes the slot `exceptionKind: 'blocked'`, so `listValidCourseSlots` (used by Bump and Move plan) skips it and a plan is never moved into a cancelled lesson. `withEventSaved` turns an edited old banner or weekday rule into a normal event and removes the old one, so it is only listed once. "Delete just this day" adds a `skip` date (or removes a one-day event) and does not touch other days.
- No page errors in the console during my run.

## Questions for the Builder

- An old event banner with no period list is placed on a row called `AM` (`fromException`, and `exceptionResolver.ts` did the same before). A timetable with no row of that id would not show it. Is that wanted?

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
| 2 | | |
