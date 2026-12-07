# Brief 17: Random Tab and Synced Timers Playtest (v1.21.0)

**Effort:** High · **Suggested reviewer:** needs a browser (a phone or phone emulation too) · **Version to review:** v1.21.0 or later (live at https://mvpoirier.github.io/mvplanner/). **Start only when the ☰ menu shows v1.21.0 or later.**

## Goal

v1.21.0 adds Tools → **Random** (Names, Dice, Range, Coin), renames the Tools tabs (Classes, Seating, Groups, Random, Timer) and makes saved timers sync with the workspace. Find anything that is not really random, repeats when it shouldn't, loses saved timers, or works differently on the website, Mac app and phone view.

## Context

- `CHANGELOG.md` **[1.21.0]** and the *Tools (T)* line of `README.md` (read these first).
- `src/components/RandomTab.tsx`, `src/engine/randomNumbers.ts`, `src/components/ClassroomToolsModal.tsx`, `src/components/SelectTab.tsx`, `src/components/TimerTool.tsx`, `src/store/timerStore.ts`, and `saveTimerPreset` / `addTimerPresets` / `normaliseWorkspace` in `src/store/usePlannerStore.ts`.
- In the app: toolbar → Tools (or press T); on a phone, More → Classroom tools.

## Tasks

1. **Dice:** roll 1 to 6 dice for each preset number of sides and a typed x (try 2, 7, 1000, 0, -5, letters). Are results always in range, is the total right, does the history list match? Does a d6 show the right pips?
2. **Range:** check Include and Leave out with a to b in either order, equal ends, negative numbers and big ranges (for example -1,000,000 to 1,000,000). With Remove numbers, does every number come up exactly once before "Every number has been picked"? Do 2, 3 and 5 at a time ever repeat? Does changing the range start a fresh draw? Does Copy order paste the right list?
3. **Coin and Names:** does the coin count add up? Does Names still do everything Select did (Quick, Wheel, Board, speeds, Keep/Remove names, absent ticks, Reset, Full screen)?
4. **Keyboard and screens:** does the space bar roll / pick / flip only when it should (not while typing in From/To or a number of sides)? Do Full screen and Esc work in each mode? Is sound on/off respected?
5. **Saved timers:** save, replace and delete timers by name. Do they reach a second browser profile or device through the sync file? Do timers saved before v1.21.0 (in `localStorage` key `mvplanner.timer.presets`) join the list once and not come back after being deleted?
6. **Phone view:** in More → Classroom tools, do all five tabs fit or scroll, and do Random's controls, wheel, board and number grid fit a phone screen?

## Out of Scope

- Sync itself (brief 15) and the rest of the phone view (brief 16), unless this release breaks them.
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A browser with two profiles (or two devices) for task 5; phone emulation (for example Pixel 7) or a real phone for task 6. `npm ci && npm test` for a code read.

## Output

`docs/review/report-17-v1210-random-tools-playtest.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All six tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/17-v1210-random-tools-playtest` and the queue row says **Done (PR #n)**.
