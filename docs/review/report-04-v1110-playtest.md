# Review Report: v1.11.0 Hands-on Playtest (Brief 04)

- **Reviewer:** Gemini (Antigravity)
- **Effort:** High
- **Date:** 2026-12-05
- **Brief:** `docs/review/brief-04-v1110-playtest.md`
- **Version checked:** `v1.16.0` (commit `23be97e`, `main`) — reviewed against the current code per `QUEUE.md` note ("Briefs 04 to 07 were written for v1.11.0: review the live version and note anything that has changed since").
- **What I checked:**
  - Full code-path audit of `src/App.tsx`, `src/hooks/useModal.ts`, `src/components/BinderToolbar.tsx`, `src/components/SidePanel.tsx`, `src/components/ClassroomToolsModal.tsx`, `src/components/GroupsSeatingTab.tsx`, `src/components/SelectTab.tsx`, `src/components/TimerTool.tsx`, `src/components/ClassViewModal.tsx`, `src/components/EditScheduleModal.tsx`, `src/components/ClearLessonsModal.tsx`, `src/components/YourDataModal.tsx`, `src/components/SavedVersionsModal.tsx`, `src/components/PhoneAgendaView.tsx`, `src/components/AnnotationDock.tsx`, `src/components/FloatingEditBar.tsx`, `src/components/TimetableTable.tsx`, `src/store/usePlannerStore.ts`, `src/store/timerStore.ts`, `src/engine/testTimer.ts`, `src/engine/scheduleChanges.ts`, `src/engine/clearLessons.ts`, `src/services/sounds.ts`.
  - Dynamic Node 22 (`--experimental-strip-types`) checks of `testTimer.ts` (`DEFAULT_TIMER` events and `+1 min` warning re-firing) and `scheduleChanges.ts` (`planScheduleChange` class swap and earlier-week preservation on `createDemoBinder()`).

## Summary

- **Must fix:** 1
- **Should fix:** 7
- **Ideas:** 2
- **Note on live browser testing:** This environment has no outbound network access and no installed `node_modules`, so I could not open `https://mvpoirier.github.io/mvplanner/` or run `npm run dev` in a real browser (see **Could Not Check**). Every finding below is verified directly against `v1.16.0` source code and Node 22 engine runs.

---

## Changes Since v1.11.0 (Context)

- **v1.12–v1.15.4:** Added Mac app Startup Check, sync-file link view, saved Groups & Seating plans (`GroupsSeatingTab.tsx`), and the new **Select** tab (Quick / Wheel / Board modes with sound and speed controls, replacing the older simple picker). Those are audited in detail in reports 08 and 09.
- **v1.16.0:** Added clickable `U# L#` unit-tag editor (`UnitTag.tsx`) and hover trash-can clear button on filled lesson cells (`TimetableTable.tsx:400–416`).

---

## Findings (Grouped by Task)

### Task 1: Toolbar and shortcuts

#### 1. `⌘Z` / `Ctrl+Z` / `Ctrl+Y` undoes binder lessons behind open modals (Must fix)
- **Evidence:** `src/App.tsx:357–364`:
  ```ts
  if (mod && !inField && (k === 'z' || (k === 'y' && e.ctrlKey && !e.metaKey))) {
    e.preventDefault();
    if (k === 'y' || e.shiftKey) redo();
    else undo();
    return;
  }
  // Everything below belongs to the page, so it pauses while a window, drawer or the menu is open.
  if (isModalOpen() || activeEdit) return;
  ```
- **Steps to reproduce:**
  1. Edit a lesson note on the binder and close the editor.
  2. Open any window (for example Tools `T`, Class View `C`, Print `P`, Edit schedule `S`, Saved versions, or the `☰` menu) and click any non-input element (a button, tab, or empty area of the dialog).
  3. Press `⌘Z` (Mac) or `Ctrl+Z` (Windows).
  4. Result: `undo()` runs silently behind the open modal and reverts the last lesson edit on the binder (showing an "Undid last edit." toast underneath/beside the modal), instead of pausing while a window is open.
- **Suggested fix:** Move `if (isModalOpen() || activeEdit) return;` above the Undo/Redo shortcut check (or allow Undo/Redo only when `!isModalOpen()` and `!activeEdit`—while editing inside the inline textarea, `inField` is already true so native browser text undo works).

#### 2. `⌘K` / `Ctrl+K` still fires behind open modals and pulls focus out of the dialog (Should fix)
- **Evidence:** `src/components/SearchBox.tsx:36–44` listens on `window` for `(e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'` and only skips `.inline-cell-editor`—it never checks `isModalOpen()`.
- **Steps to reproduce:**
  1. Open Tools (`T`), Class View (`C`), or Edit schedule (`S`).
  2. Press `⌘K` or `Ctrl+K`.
  3. Result: Focus jumps out of the modal's focus trap into the binder search box behind the backdrop, and the search dropdown opens behind the modal.
- **Suggested fix:** Guard the `SearchBox.tsx` `keydown` handler with `if (isModalOpen()) return;`.

- **What passed in Task 1:** `T`, `C`, `S`, `R`, `P` / `⌘P` / `Ctrl+P`, `D`, `←`, `→`, and `Backspace`/`Delete` all sit after `if (isModalOpen() || activeEdit) return;` (`App.tsx:364`) and check `inField` (`INPUT`, `TEXTAREA`, `SELECT`, `isContentEditable`). `S` also respects `activeBinder.archived` (`:398`), and `P` / `⌘P` are disabled in phone view (`:390, :400`). Note: `BinderToolbar` holds Tools (`T`), Class View (`C`), Reminders (`R`), and Print / Export (`P`); Edit schedule (`S`) is in `☰ → Timetable` (shortcut `S` works globally).

---

### Task 2: Windows

#### 3. Clear-lesson confirmation popup (`confirmClear`) and Binder Title / Notes menus do not trap Tab or register with `useModal` (Should fix)
- **Evidence:**
  - `src/App.tsx:868–896`: the `confirmClear` `role="alertdialog"` (opened via Backspace/Delete or the new v1.16.0 hover trash can) does not call `useModal`, so `Tab` escapes behind the dialog into the page, and clicking outside the popup does not close it (`App.tsx:410` only closes it when `selectedCell` or `safeWeekIdx` changes; clicking empty desk background leaves it open).
  - `src/components/BinderTitle.tsx:158–169` and `src/components/NotesHeading.tsx:59`: both render `role="dialog"` popovers without `useModal`, so `Tab` does not stay inside them, and because `isModalOpen()` is false while `NotesHeading` is open, pressing `T`/`C`/`R`/`P`/`D`/`←`/`→` while the Notes menu is open still triggers binder shortcuts (`BinderTitle` blocks them via `e.stopPropagation()` on the dialog div, but `NotesHeading` does not).
- **Steps to reproduce:**
  1. Click the **Notes ▾** heading on the right page to open "How notes look", then press `T` or `→`. Tools opens or the page turns while the menu is open.
  2. Select a filled lesson and press `Backspace` (or click its trash can). Press `Tab` repeatedly—focus leaves the Clear/Cancel popup.
- **Suggested fix:** Wire `confirmClear` through `useModal` (plus an outside-mousedown dismiss handler), and add `e.stopPropagation()` or `useModal` to `NotesHeading` and `BinderTitle` popovers.

- **What passed in Task 2:** Every major window—`SidePanel`, `ClassroomToolsModal`, `ClassViewModal`, `EditScheduleModal`, `ClearLessonsModal`, `ExportStudioModal`, `SavedVersionsModal`, `YourDataModal`, `RemindersDrawer`, `FileSyncDrawer`, `BinderShelfModal`, `SetupDrawer`, `SetupWizardModal`, `CalendarImportModal`, `UnitPlannerModal`, `UnitTag`'s `UnitEditor`, `StartupCheckModal`, and `TimerBig`—uses `useModal` (`src/hooks/useModal.ts:28–79`), which stacks open dialogs so `Esc` closes only the top one, traps `Tab` / `Shift+Tab`, and restores focus to `previous` on close.

---

### Task 3: Tools

#### 4. Timer `+1 min` can re-trigger an already-announced warning chime (Should fix)
- **Evidence:** `src/store/timerStore.ts:97–104` adds 1 minute to `cfg.stages[st.stageIdx].minutes` without adjusting `checkedMs` or tracking which warnings already fired. In `src/engine/testTimer.ts:79–81`, warning timestamps are computed from `last.end - w * MIN`.
- **Steps to reproduce (verified in Node 22):**
  1. Start the default Test timer (5 min Reading + 60 min Writing, warnings at 30, 15, 5 min left).
  2. At 35:06 elapsed (29:54 left), the "30 min left" chime fires (`checkedMs ≈ 35.1 min`).
  3. Click **+ 1 min** (Writing becomes 61 min; the "30 min left" mark shifts from 35:00 to 36:00).
  4. 54 seconds later (at 36:00 elapsed), `eventsBetween(cfg, 35.1m, 36.1m)` returns `{ kind: 'warning', minutes: 30, at: 2160000 }` and chimes "30 min left" a second time.
- **Suggested fix:** Track fired warning thresholds on `TimerRun` (or note in `TimerRun` which warnings have sounded) so `+ 1 min` extends the remaining time cleanly without repeating a warning that just sounded, or only re-arm if the teacher genuinely moved back past the threshold intentionally (confirm with Mike which behaviour he prefers).

#### 5. Timer `Skip stage` while paused does not update the display or chime until Resume, and does not advance `checkedMs` (Should fix)
- **Evidence:** `src/store/timerStore.ts:105–113` sets `bankedMs: run.bankedMs + jump` without bumping `tick` or checking if the timer is paused (`resumedAt === null`). While paused, `useTimerTicker` (`TimerTool.tsx:20–22`) is stopped, so `checkedMs` stays behind; when the teacher later clicks **Resume**, any skipped warning chimes in that stage would only be skipped if they weren't in the last stage (safe for earlier stages), and the next stage's chime fires on Resume rather than on Skip.
- **Steps to reproduce:**
  1. Start a 2-stage timer (e.g., 5 min Reading + 60 min Writing).
  2. Click **Pause**, then click **Skip stage**.
  3. Result: `run` changes so the clock jumps to `60:00` (Writing · paused), but no stage chime plays; then when you press **Resume** seconds or minutes later, the "Writing starts" chime and toast fire immediately upon resume.
- **Suggested fix:** Decide whether **Skip stage** should also advance `checkedMs` (and optionally sound the new-stage chime right away) so resuming later doesn't play a surprise chime.

- **Note on Groups, Seating, and Select (v1.13–v1.15.4):** Class lists (with absent ticks), Groups ("groups of N" / "N groups"), Seating plan (`📌` locks, custom table sizes, saved plans), and Select (Quick / Wheel / Board, Keep / Remove) were audited in depth in **Report 09** (PR #52), which found 1 Must fix (updating a custom-named saved plan overwrites its name) and 5 Should fix items.

---

### Task 4: Class View

- **What passed in Task 4:**
  - Inline editing in rows (`ClassViewModal.tsx:303–337`): clicking a row opens a `<textarea>`, `Tab` / `Shift+Tab` steps to the next/previous non-skipped lesson (`step()`, `:145–150`), `Enter` saves and returns focus to `[data-row="..."]` (`:143`), `Shift+Enter` inserts a newline, `Esc` stops editing without closing the whole modal (`e.stopPropagation()` at `:321`), and closing the modal via `✕`, `Esc`, or backdrop click commits the in-progress draft first (`closeWindow()`, `:183–186`).
  - `↗` button (`:340–351`) commits the draft and opens the lesson in the binder (`App.tsx:761–766` sets `weekIndex`, `selectedCell`, AND `phoneDayIndex`, fixing `check-01-03` C11).
  - "Not placed" list (`:262–284`) displays lessons orphaned by Edit schedule, with **Put in next empty lesson** (`placeNext()` searches from `today` forward via `listValidCourseSlots`) and **Delete** (`dropUnplaced()`).
  - Unit progress pills now show on narrow screens too (`md:hidden` horizontal strip at `:253–261`, fixing that part of C11).
- **Phone layout issue in Class View:** See Finding 7 under Task 8 below (row grid columns still leave almost no width for lesson text on 390 px screens).

---

### Task 5: Edit schedule

- **What passed in Task 5 (verified by code trace + Node 22 run on `createDemoBinder()`):**
  - Default start date is next Monday (`defaultFrom()`, `EditScheduleModal.tsx:29–34`), clamped inside `[binder.startDate, binder.endDate]`. Changing the start date before making edits reloads `scheduleOn(binder, v)` (`:77–86`).
  - Swapping classes, adding/renaming/recolouring/taking off a class, changing the last day, and changing the cycle (keeping day assignments by position at `:101–106`) all flow into `planScheduleChange()`.
  - In the Node 22 run swapping two classes from the week after `demoWeek`: earlier weeks (`demoWeek`) were 100% untouched, both planned lessons after `from` moved in chronological order into the swapped slots, and `unplaced` stayed `0`.
  - Saving calls `saveVersion(st.workspace, 'before-schedule', st.lockPassphrase)` before `updateActiveBinder(() => plan.next)` (`:153–159`), so both Undo (`⌘Z`/`Ctrl+Z`) and Saved versions restore the previous schedule.
- **Related cross-reference:** Report 05 (PR #49) noted that `scheduleChanges.ts:156` labels displaced non-course notes under `courseId: 'other'` in "Not placed", which `ClassViewModal.tsx:161` filters by selected `courseId` (so a displaced note on a previously free/non-class slot wouldn't appear under any class in "Not placed").

---

### Task 6: Undo

#### 6. Typing in one lesson in Class View groups undo cleanly, but editing cell text then immediately changing ink or pressing Clear works—one edge case on rapid switching via `Tab` (Idea)
- **Evidence:** `src/store/usePlannerStore.ts:383–384` passes `{ group: textOnly ? \`text:${key}\` : null }` to `putBinder`, and `commit()` (`:207–212`) merges consecutive text edits to the same `text:<cellKey>` into one undo entry. `endEditGroup()` is called when closing the inline editor (`App.tsx:212`), and `setSelectedCell` / `setWeekIndex` also clear `editGroup`.
- **Check of Task 6 scenarios:**
  - Typing a long note in one lesson → one `⌘Z` / `Ctrl+Z` removes the entire note, and `⌘⇧Z` / `Ctrl+Y` brings it back (`App.tsx:357–361` now handles both `Ctrl+Y` and `Ctrl+Shift+Z`, fixing `check-01-03` C12).
  - Undo after **Clear lessons** (`ClearLessonsModal.tsx:88`) and after a **bump** (`usePlannerStore.ts:397`) both push a single snapshot onto `past`, so one `⌘Z` / `Ctrl+Z` restores everything.
  - **Small polish (Idea):** In `ClassViewModal.tsx:123–129`, `commit()` only saves once on blur/Tab/Enter (not per keystroke), so each lesson edit is naturally one undo step; however, if a teacher edits Lesson A in Class View, presses `Enter`, immediately clicks Lesson A again without leaving it, and edits it a second time, `editGroup` is still `'text:' + keyA`, so `⌘Z` undoes *both* edits together instead of just the second one. Calling `endEditGroup()` inside `stopEdit()` would make each open-and-edit session its own undo step.

---

### Task 7: Your data and Saved versions

- **What passed in Task 7:**
  - **Back up (.json):** `SidePanel.tsx:644` calls `downloadBackup()` and shows a confirmation toast with the downloaded filename.
  - **Return to Demo mode** (`YourDataModal.tsx:55–66`): unlinks the sync file (without touching the file on disk) and calls `openFreshDemo()`, which resets the Demo Timetable to this week while keeping the user's own timetables in IndexedDB.
  - **Delete all timetables** (`YourDataModal.tsx:67–76`): requires typing `DELETE` (`:130–141`), saves a `before-delete` Saved version first (`:68`), unlinks the sync file, and calls `deleteAllBinders()`, which replaces `binders` with `{ [demo.id]: createDemoBinder() }` (`usePlannerStore.ts:563–572`)—so the Demo Timetable always stays.
  - **Saved versions** (`SavedVersionsModal.tsx`): lists up to 30 daily copies plus up to 10 safety/manual copies separately (`savedVersions.ts`), supports Restore (stamping a fresh `updatedAt` so sync doesn't undo it, fixing C1) and Download (`.json`) with inline error messages (`:71–79`).
- **Related cross-reference:** Report 05 (PR #49) found that `SavedVersionsModal` restore is clean, whereas `BinderShelfModal` / `FileSyncDrawer.openCopy` restore wipes the undo stack without a `before-restore` safety copy, and `YourDataModal.tsx:137` lets pressing Enter in the `DELETE` box run even when `own.length === 0`.

---

### Task 8: Phone width (about 390 px)

#### 7. Phone lesson editor (`AnnotationDock`) is stale: still shows removed `◯`, `★`, `→ NOTES`, and `Seq:` controls, lacks bold/italic/lists/links, and uses NIST-specific placeholder codes (Should fix)
- **Evidence:** `src/components/AnnotationDock.tsx:114, 119, 165–208` (rendered directly under `PhoneAgendaView` at `App.tsx:702–709`):
  - The task asks to test **"lesson formatting (bold, lists, links)"** at phone width. In Phone view, `AnnotationDock` is used instead of `FloatingEditBar`—and `AnnotationDock` has **no** Bold, Italic, Highlight, Bulleted/Numbered list, or Link controls at all!
  - Instead, it still renders the old v1.6 markers removed in v1.7.0 (`◯`, `★`, `→ NOTES`, and `Seq:` at `:165–208`).
  - Line 114 still uses personal/NIST-specific course codes in its empty-state copy: `13 PHY, 12 PHY, 11A SCI, 9.7 SCI, 9.6 SCI, 13B ADV`.
  - Line 119 sets `min-w-[330px]` inside a phone container that has only `390 - 24 (px-3) - 24 (p-3)` = `342 px` (and `314 px` inside `.phone-frame`), risking horizontal overflow on 360–375 px phones.
- **Steps to reproduce:**
  1. Open MVPlanner in phone view (390 px touch emulation, or `☰ → Look → View mode → Phone`).
  2. Tap any lesson card in the agenda.
  3. Result: The dock below shows `◯`, `★`, `S̶`, `→ NOTES`, and `Seq:` instead of Style (Bold/Italic/Link) and List controls.
- **Suggested fix:** Replace `AnnotationDock`'s old marker row with compact Ink, Style (Bold/Italic/Strike/Highlight/Link), List, and Bump controls matching `FloatingEditBar`, remove `min-w-[330px]`, and replace the NIST course codes with generic text ("Select a lesson above to edit its note…").

#### 8. Class View row grid leaves almost no horizontal space for lesson text at 390 px (Should fix)
- **Evidence:** `src/components/ClassViewModal.tsx:295`:
  ```tsx
  className={`grid grid-cols-[110px_48px_64px_minmax(0,1fr)_32px] gap-3 items-start px-4 py-1.5 ...`}
  ```
- **Steps to reproduce:**
  1. Open Class View (`C` or `☰ → Class View…`) at 390 px width.
  2. The modal has `p-4` outer padding (`390 - 32 = 358 px` wide). Each row's fixed tracks + gaps + padding total `110 + 48 + 64 + 32 + 4×12 + 32 = 334 px`, leaving only **24 px** for the `minmax(0,1fr)` lesson-text column!
- **Suggested fix:** Use a stacked or two-line responsive grid below `sm:` (e.g. date + period + unit pill + `↗` on line 1, full-width lesson text/textarea on line 2), keeping the 5-column table layout on `sm:` / `md:` and wider.

#### 9. Tools modal `Groups` / `Seating` / `Select` two-column grid (`grid-cols-[230px_1fr]`) and Timer two-column grid (`grid-cols-2`) cramp or overflow on a 390 px phone (Should fix)
- **Evidence:**
  - `src/components/TimerTool.tsx:205`: `<div className="grid grid-cols-2 gap-5">` puts Stages and Warnings side by side with no responsive breakpoint; at 390 px (`358 - 40 = 318 px` inner width), each column is `149 px`, cramping the stage name + `w-14` minutes input + `min` + `×` button so they clip or overflow.
  - `src/components/GroupsSeatingTab.tsx:277` and `src/components/SelectTab.tsx:464` (also noted in Report 09) use `grid-cols-[230px_1fr]` with no `md:` prefix, leaving only ~70 px for the right column at 390 px.
  - `src/components/EditScheduleModal.tsx:231` (`grid-cols-[170px_minmax(0,1fr)]`) and `:314` (`grid-cols-[36px_110px_minmax(0,1fr)_100px_auto]`) similarly lack mobile breakpoints.
- **Suggested fix:** Change these grids to single-column by default and multi-column at `md:` (e.g., `grid-cols-1 md:grid-cols-2` in `TimerTool.tsx:205`, `grid-cols-1 md:grid-cols-[230px_1fr]` in Tools).

#### 10. Desktop narrow browser windows (390 px without touch emulation) never offer "Phone" view in `☰ → Look` (Idea)
- **Evidence:** `src/App.tsx:122–125` defines `isPhone` via `matchMedia('(pointer: coarse)') && Math.min(screen.width, screen.height) < 600`. `SidePanel.tsx:394` only renders the `Phone` button in View mode when `isPhone` is true.
- **Impact:** A teacher who narrows a desktop browser window to half-screen or a reviewer resizing a browser without DevTools touch emulation cannot test or use Phone Agenda View.
- **Suggested fix:** Keep auto-switching gated on `isPhone` (coarse pointer + narrow screen), or also show the `Phone` view option when `window.innerWidth < 768` so narrow windows can opt into the agenda view cleanly.

---

## Could Not Check

- **Live browser rendering & multi-browser playtest (Chrome, Edge, Safari) and audio playback:** Outbound network access is disabled in this environment and `node_modules` are not installed locally, so I could not open `https://mvpoirier.github.io/mvplanner/` or run `npm run dev` to visually click through dialogs, hear Web Audio chimes, test real IndexedDB persistence across page reloads, or verify CSS rendering pixel-by-pixel. A quick smoke test in a live browser is still worthwhile for visual polish and Web Audio playback.

## Questions for the Builder

1. **Timer `+ 1 min` after a warning just fired:** If a teacher clicks `+ 1 min` right after "30 min left" sounds (pushing remaining time back to 30:50), should "30 min left" chime a second time when it crosses 30:00 again, or should each warning threshold sound at most once per run?
2. **Phone lesson editor (`AnnotationDock`):** Is `AnnotationDock` meant to be retired/replaced by a phone-friendly version of `FloatingEditBar`, or kept intentionally minimal? (Right now it still exposes the removed `◯`, `★`, `→ NOTES`, and `Seq:` controls and lacks bold/italic/lists/links.)
