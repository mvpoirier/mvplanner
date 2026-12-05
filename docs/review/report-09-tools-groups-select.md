# Report 09: Tools Playtest: Saved Groups, Seating Plans and Select (v1.16.0)

- **Brief:** [brief-09-tools-groups-select.md](brief-09-tools-groups-select.md)
- **Reviewer model:** Gemini (Antigravity)
- **Effort / thinking level:** High
- **Date:** 2026-12-05
- **Version reviewed:** v1.16.0 (`main`, commit `23be97e`; covers v1.13.0–v1.15.5, including D5 and D8 fixes)

## What I Checked

- Full line-by-line review of `ClassroomToolsModal.tsx`, `GroupsSeatingTab.tsx`, `SelectTab.tsx`, `src/engine/classroomTools.ts`, `src/services/sounds.ts`, `src/engine/scheduleChanges.ts`, `src/presets/demoBinder.ts`, and `src/store/usePlannerStore.ts`.
- Executed `src/engine/classroomTools.ts` directly in Node 22 (`--experimental-strip-types`) to verify `SELECT_SPEEDS` Board hop timings (`Short` = 999 ms, `Medium` = 3001 ms, `Long` = 5001 ms), Wheel landing accuracy (`spinStop` + `sliceAtPointer`: 0 mismatches across `n = 1, 2, 20, 40`), and `makeTables()` edge cases (`0`, `1`, and `40` students).

## Could Not Check

- Interactive browser playtesting with live Web Audio playback and real viewport clicks (the review VM cannot run `npm ci` / `vite` or reach `mvpoirier.github.io` over the network). Every UI interaction, animation timer, keyboard handler, layout class, and edge case was audited in the v1.16.0 source plus Node 22 engine runs.

## Task-by-Task Summary

1. **Save, load, rename, delete:** Suggested names (`Groups · 5 Dec 2026` / `Seats · 5 Dec 2026`, numbered on collision), Rename, Delete with inline confirmation, crossing out absent students, and offering `"Add them"` (`addToPlan`) for newly joined students all work cleanly. **Bug:** clicking **"Update ‘…’"** silently overwrites the existing plan's custom name with today's suggested dated name (Finding 1).
2. **Locks:** `seating.groupLocks` and `seating.locks` are stored separately (`GroupsSeatingTab.tsx:74, 82`), `makeTables()` keeps locked students at their tables on Shuffle, and `ownSizes` remains scoped to `kind === 'seating'`.
3. **Saved plans travel:** Stored inside `binder.savedPlans` and `binder.seating`, so they persist in IndexedDB, travel in `.json` backups, and sync via the linked sync file. Renaming a class preserves them (keyed by `courseId`); deleting a class in Edit Schedule leaves orphaned entries in the binder JSON (Finding 6).
4. **Select (Quick, Wheel, Board):** All three draw only from `present` (`names.filter(n => !absent.includes(n))`), honour Keep names / Remove names, hit ~1 s / 3 s / 5 s timings (`SELECT_SPEEDS`), and persist `sound` and `selectSpeed` in `localStorage` (`mvplanner.toolsPrefs`). **Bugs:** pressing **Reset** doesn't clear Board's last revealed tile or Wheel's winner after a single spin (Finding 3).
5. **In front of a class (full screen, long names, 0/1/40 students):** 0 students shows `emptyList` cleanly; 1 student works without crashing in Quick/Wheel/Board (`boardHops` returns `[target]`). **Bugs:** `Show big` overlay lacks vertical scrolling for 40 students (Finding 2); Wheel 1-student label sits vertical/upside-down, long names overflow Wheel hub & Board tiles, and 40 Board tiles overflow 100vh in full screen (Finding 4).
6. **Keyboard and phone:** `ClassroomToolsModal` uses `useModal` (focus trap) + capture-phase `Escape` closing `big` → `selectFull` → Tools in order (and yielding to full-screen Timer since v1.15.5 D8). **Bug:** `grid-cols-[230px_1fr]` breaks phone layout (`390 px`) in both Groups/Seating and Select, and the tab bar doesn't scroll horizontally (Finding 5).

## Findings

### 1. Clicking "Update ‘<plan name>’" silently overwrites the saved plan's name with today's default name

- **Severity:** Must fix
- **Evidence:** `src/components/GroupsSeatingTab.tsx:176–198, 446–450`. Opening **Save…** (`openSave()`) pre-fills `saveName` with `suggestPlanName(...)` (e.g. `"Seats · 5 Dec 2026"`) even when a named plan (`source`, e.g. `"Term seats (example)"`) is loaded. Clicking **`Update "Term seats (example)"`** calls `doSave(source.id)`, which writes `name = saveName.trim() || ...` (`:181, :188`), replacing `"Term seats (example)"` with `"Seats · 5 Dec 2026"`.
- **Suggested fix:** When updating an existing plan (`updateId` is provided), keep `old.name` unless the user explicitly edited the name field (or pre-fill `saveName` with `source.name` when updating, and only suggest a dated name for `"Save as new"`).

### 2. Full-screen "Show big" for Groups and Seating clips off the bottom of the screen for large classes (e.g. 40 students)

- **Severity:** Should fix
- **Evidence:** `src/components/ClassroomToolsModal.tsx:346`: `<div className="fixed inset-0 z-[60] bg-white flex flex-col p-8">` has no `overflow-y-auto` (unlike Select's full-screen wrapper at `SelectTab.tsx:449` which does have `overflow-auto`). With 40 students (e.g. 10 groups of 4 or 20 pairs) rendered at `text-2xl`, the lower groups are cut off below the viewport with no way to scroll.
- **Suggested fix:** Add `overflow-y-auto` to the `big` full-screen container (and scale font size down slightly from `text-2xl` to `text-lg` when there are more than 8 groups/tables).

### 3. Pressing Reset in Select leaves the last student revealed on Board and (after 1 spin) still shown as winner on Wheel

- **Severity:** Should fix
- **Evidence:**
  - *Board (`src/components/SelectTab.tsx:173, 179, 349`):* `Reset` clears `picked` and Quick's `current`, but `Board` only clears `revealed` when `presentKey` changes or `New board` is clicked — so the last picked tile stays flipped open showing `🎉 Name` after pressing Reset.
  - *Wheel (`src/components/SelectTab.tsx:53–61`):* After 1 spin with `Remove names` on, `frozen` holds all `N` students and `pool` holds `N - 1`. Pressing **Reset** restores `pool` to all `N` students — making `frozen.join('|') === pool.join('|')` **true**, so line 56 (`if (!afterPick && frozen.join('|') !== pool.join('|'))`) does **not** clear `winner` (`🎉 Name`).
- **Suggested fix:** Pass a `resetTick` counter (incremented by Reset) into `Wheel` and `Board` so pressing Reset always clears `winner`/`frozen` on Wheel and `revealed`/`lit` on Board.

### 4. Select edge cases: 1 student on Wheel, long names on Wheel/Board, and 40 tiles in full-screen Board

- **Severity:** Should fix
- **Evidence:**
  - *1 student on Wheel (`SelectTab.tsx:127–139`):* `mid = 180°`, so `rotate(90 200 200) translate(380 200)` places the sole student's name rotated 90° sideways along the bottom rim.
  - *Long names on Wheel (`SelectTab.tsx:131–139`):* SVG `<text>` has no `textLength` or truncation cap, so a long first name overflows across the center hub (`r = 28`) into the opposite slice.
  - *Long names & 40 tiles on Board (`SelectTab.tsx:248–253`):* Revealed tiles use `text-3xl` in full screen with no `overflow-hidden` or `break-words`, so a long name spills outside the gold box; 40 tiles (`6` rows × `h-[12vh]` = `72vh` plus header, winner banner, and buttons) exceed `100vh` and push the Go/Reset buttons below the fold.
- **Suggested fix:** Centre a single-student label horizontally in the upper half of the Wheel; truncate/clip Wheel labels past ~14 characters; add `overflow-hidden break-words` and responsive sizing on Board tiles (e.g. `h-[9vh]` when `order.length > 24`).

### 5. Groups, Seating, and Select layouts break on phone-sized screens (`390 px`)

- **Severity:** Should fix
- **Evidence:** `src/components/GroupsSeatingTab.tsx:312` and `src/components/SelectTab.tsx:444` both use `grid grid-cols-[230px_1fr] gap-4 items-start` with no responsive breakpoint. On a `390 px` screen, the 230 px absent list leaves ~100 px for the entire tables grid, 340 px Wheel, or 4-column Board, causing severe horizontal overflow/squishing. Also the 5-tab bar in `ClassroomToolsModal.tsx:246` has no `overflow-x-auto` and includes `"more tools later"` on the same row.
- **Suggested fix:** Change to `grid-cols-1 md:grid-cols-[230px_1fr]`, add `overflow-x-auto` (and `whitespace-nowrap`) to the tablist, and hide `"more tools later"` on narrow screens (`hidden sm:inline`).

### 6. Printing a saved Groups/Seating plan doesn't cross out absent students, and deleting a class leaves orphaned saved plans

- **Severity:** Should fix
- **Evidence:**
  - `src/components/GroupsSeatingTab.tsx:249` prints every student in a saved plan in plain text without crossing out students in `absent` (unlike the screen at `:374` and `Show big` at `ClassroomToolsModal.tsx:368`), and defines a local `esc()` (`:34`) missing quote escaping instead of using `escHtml`.
  - `src/engine/scheduleChanges.ts:81–83` removes deleted classes from `next.courses` without pruning `next.classLists`, `next.seating`, and `next.savedPlans` for removed course IDs.
- **Suggested fix:** Style absent names with `text-decoration: line-through; color: #94a3b8` in `GroupsSeatingTab.print()`, use `escHtml`, and prune `classLists`/`seating`/`savedPlans` for removed courses in `planScheduleChange()`.

## Questions for the Builder

- When a class has `Remove names` on and all students have been picked (`allDone`), should clicking **Spin** / **Go** / **Pick** offer an inline Reset button right beside the disabled button so a teacher presenting full-screen doesn't have to scan down to the footer?
