# Report 17: Random Tab and Synced Timers Playtest

- **Brief:** [brief-17-v1210-random-tools-playtest.md](brief-17-v1210-random-tools-playtest.md)
- **Model:** Claude Sonnet 5.5 · **Effort:** Medium (the brief suggests High; a deeper pass may still be worth it) · **Date:** 2026-12-10
- **Version reviewed:** v1.29.0 (current `main`, run locally with `npm run dev`; the Random tab and timers are unchanged since v1.21.0 as far as I can tell)

## What I Checked

- Code read: `src/components/RandomTab.tsx`, `src/engine/randomNumbers.ts`, `src/store/timerStore.ts`, the timer-preset actions in `usePlannerStore.ts`.
- Playwright (Chromium) on the dev build, desktop 1300×850 and a Pixel 7 profile:
  - Dice: custom sides typed as 1000, 7, -5, 0, letters, 12, 20.
  - Range: 1 to 10 at 5 at a time (two picks), reversed ends, equal ends, leave-out with 3 to 3 and 3 to 4, Keep then Remove, 0 to 5,000,000, Space inside an input, Full screen then Esc.
  - Timer: a pre-v1.21.0 timer put in `mvplanner.timer.presets` before first load.
  - Phone: Tools tabs and Random's four modes for sideways overflow.

## Could Not Check

- Task 5 across two profiles or devices (sync file): I only checked the local half (migration and the store tests). The sync file picker needs a person.
- Sound (no audio output) and the real visual pips animation.
- Coin fairness statistics and Names mode (Quick, Wheel, Board, absent ticks) were not tested in depth.

## Findings

### 1. Keep then Remove counts repeated picks as "picked"

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** Range with Keep numbers, 1 to 6, pick 4 times, then switch to Remove numbers.
- **Evidence:** the line read "4 picked · 4 left · order: 1, 3, 3, 3". Keep mode stores every pick (up to 200) in the same list that Remove mode uses (`RangeMode`, `save(...)` in `RandomTab.tsx`). 3 appears three times, so "picked" and "left" no longer add up, and 1 and 3 count as already drawn.
- **Suggested fix:** Keep the history of Keep mode apart from the Remove draw, or clear the draw when the mode changes, or count unique numbers.

### 2. A range wider than ±1,000,000 is silently cut

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** Range, From 0, To 5000000.
- **Evidence:** the button still says "Include 0 and 5000000" but the line says "1000001 left", so 0 to 1,000,000 is used. `rangeBounds` clamps, but the labels use the typed values (`lo`/`hi` in `RangeMode`). Numbers above 1,000,000 can never come up.
- **Suggested fix:** Show a short note ("Largest range is -1,000,000 to 1,000,000"), or clamp the typed value when the box loses focus.

### 3. Large ranges can stall near the end of a Remove draw

- **Severity:** Idea
- **Confidence:** Likely (from the code; not reproduced, it needs about 5,000 picks)
- **Where:** `drawNumbers`, ranges over 5,000 numbers with Remove.
- **Evidence:** it picks at random and retries up to `k × 1000` times. With one number left among 6,000, a retry run usually fails, `result` is empty and Pick does nothing, while the screen still says numbers are left.
- **Suggested fix:** When fewer than about half of the numbers remain, build the list of what's left (as the small-range path does).

### 4. Pre-v1.21.0 timers move to the synced list only when the Timer tab is opened

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `takeLocalPresets()` is called from `TimerTool.tsx`.
- **Evidence:** with an old timer in `mvplanner.timer.presets`, opening Tools → Timer showed "Old quiz (12 min)", the old key was cleared and `.moved` was written, so it comes once and doesn't return. A device that is updated but never opens Timer keeps its old timers local, so they don't sync until it does.
- **Suggested fix:** Optionally run the move once at start-up. Low priority.

### 5. d6 shows a 6 before the first roll

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** Tools → Random → Dice, before pressing Roll.
- **Evidence:** a six-pip die is shown beside "Press Roll", which can look like a result (`Die value={... sides === 6 ? 6 : sides}` in `DiceMode`). Same for other dice, which show their top number.
- **Suggested fix:** Show a blank or "?" face until the first roll.

## Things That Worked

- Dice: every typed value stayed in 2 to 1000 (0 and -5 became 2, letters were ignored, 1000 and 12 typed fine). Space inside a number box does not roll.
- Range: all 10 numbers appeared exactly once over two picks of 5, then Pick disabled and "0 left"; reversed ends (10 to 1) kept the same draw; equal ends work; leave-out of 3 to 3 and 3 to 4 shows "There are no whole numbers…"; Space inside From does not pick.
- Full screen closes with Esc.
- Phone (Pixel 7): the five Tools tabs fit without scrolling and Names, Dice, Range and Coin have no sideways overflow.

## Questions for the Builder

- Is Keep mode meant to keep a history that Remove mode then uses (finding 1)?

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
