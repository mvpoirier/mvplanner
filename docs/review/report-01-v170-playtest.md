# Report 01: v1.7.0 Feature Playtest

- **Brief:** [brief-01-v170-playtest.md](brief-01-v170-playtest.md)
- **Reviewer model:** Gemini (Antigravity)
- **Effort / thinking level:** High
- **Date:** 2026-11-28
- **Version reviewed:** v1.7.0 (commit `6bc0210` on `main`)

## What I Checked

Audited all seven v1.7.0 feature areas by reading and tracing the complete TypeScript/React source code and CSS classes for:
- **Today tab:** `src/components/BinderSpread.tsx`, `src/engine/cycleEngine.ts` (`locateToday`), `src/App.tsx` (`goToToday`, keyboard shortcuts), `src/components/SidePanel.tsx`, `src/components/PhoneAgendaView.tsx`.
- **Clear lessons:** `src/components/ClearLessonsModal.tsx`, `src/engine/clearLessons.ts`, `src/store/usePlannerStore.ts`.
- **Backspace to clear:** `src/App.tsx` (`onKeyDown`, `confirmClear` alertdialog), `src/components/TimetableTable.tsx`, `src/store/usePlannerStore.ts` (`updateCellPlan`).
- **Class view:** `src/components/ClassViewModal.tsx`, `src/App.tsx` (`onOpenLesson`, `initialCourseId`).
- **Saved versions:** `src/components/SavedVersionsModal.tsx`, `src/services/savedVersions.ts`, `src/store/usePlannerStore.ts` (`replaceWorkspace`), `src/hooks/useLocalFileSync.ts`.
- **Editor toolbar:** `src/components/FloatingEditBar.tsx`, `src/components/TimetableTable.tsx`.
- **Phone / responsive layout:** `src/components/BinderSpread.tsx`, `src/components/ClassViewModal.tsx`, `src/components/FloatingEditBar.tsx`, `src/components/PhoneAgendaView.tsx`, `src/App.tsx`.

## Could Not Check

- **Live interactive rendering in a browser (and a second browser):** Outbound network access is blocked in this VM (so https://mvpoirier.github.io/mvplanner/ cannot be reached and `npm ci` cannot download packages to run `vite`), and `node_modules`/`dist` are not preinstalled in this repo (the bundle under `mvpoirier.github.io/mvplanner/` is an older pre-v1.7.0 build). Every task was therefore audited directly from the v1.7.0 source code, with exact reproduction steps and file/line evidence for each bug.

## Findings

### Backspace to Clear & Editor Toolbar

#### 1. Clearing a single lesson via Backspace or the toolbar Trash button silently deletes its Unit tag

- **Severity:** Must fix
- **Evidence:** `src/App.tsx:299, 739` and `src/components/FloatingEditBar.tsx:158` clear a lesson by calling `updateCellPlan(date, periodId, { text: '' })`. In `src/store/usePlannerStore.ts:332-333`:
  ```ts
  if (updated.text.trim() === '' && !updated.circled && !updated.star && !updated.strike && !updated.seq) {
    delete nextPlans[key];
  }
  ```
  `!updated.unit` and `!updated.seqFrom` are missing from that condition.
  **Steps to reproduce:** Plan a unit (`Extras → Plan a unit from here…`) so a lesson has a `U1 L2` tag and lesson text. Select that lesson and press `⌫` → `⌫` (or open the editor and click the red Trash button → Clear). Both the text **and** the `U1 L2` unit tag disappear (and `binder.units` retains the unit definition, causing Class view progress counts to go out of sync).
- **Suggested fix:** Include `&& !updated.unit && !updated.seqFrom` in `usePlannerStore.ts:332` so clearing a lesson's text keeps its unit tag intact unless the teacher removes the unit explicitly.

#### 2. Backspace to clear can fire while other modals or drawers are open

- **Severity:** Must fix
- **Evidence:** `src/App.tsx:294` guards the Backspace handler with `!inField && !activeEdit && !tool`, ignoring all other open modals/drawers (`shelfOpen`, `wizardOpen`, `setupOpen`, `exportOpen`, `fileSyncOpen`, `calendarImportOpen`, `remindersOpen`, `unitPlanner`, `panelOpen`).
  **Steps to reproduce:** Click a lesson with text on the binder so it stays selected. Open `☰ → Export / Duplex Print Studio` (or Binder Shelf, Reminders, Holidays, Calendar Import, or File Sync). Press `Backspace` outside any text input: the `"Clear this lesson?"` popup appears at `z-[70]` on top of the modal, and pressing `Enter` immediately clears the lesson behind the modal.
- **Suggested fix:** Check a single `anyModalOpen` boolean covering every modal, drawer, and the side panel before handling `Backspace`, `Delete`, `←`, `→`, or `T`.

#### 3. Clicking outside the Backspace confirmation popup doesn't dismiss it, and its `left` coordinate can clip off narrow screens

- **Severity:** Should fix
- **Evidence:** `src/App.tsx:319-320, 725-752`. `confirmClear` has no outside-click listener (so clicking empty desk space leaves the popup hanging until you click another cell or press Esc), and `left: Math.min(r.left, window.innerWidth - 280)` can go negative if `window.innerWidth < 280` (needs `Math.max(8, ...)`).
- **Suggested fix:** Close `confirmClear` on outside `mousedown` and clamp `left` with `Math.max(8, Math.min(r.left, window.innerWidth - 272))`.

---

### Clear Lessons

#### 4. "This term" clears today's term instead of the term being viewed when looking at an earlier term

- **Severity:** Must fix
- **Evidence:** `src/components/ClearLessonsModal.tsx:36-40`:
  ```ts
  const t = todayISO();
  const ref = viewMonday > t ? viewMonday : t;
  ```
  **Steps to reproduce:** On a date in Term 2, flip the binder back to a week in Term 1, open `☰ → Clear lessons…`, and click **This term**. Because `viewMonday < todayISO()`, `ref` switches to today, so **This term** targets **Term 2** instead of Term 1 (inconsistent with **This week** and **This month**, which both use `viewMonday`). If today is after the last day of the school year, **This term** is disabled even when viewing a valid term week.
- **Suggested fix:** Derive `term` directly from `viewMonday` (finding the term containing `viewMonday` or overlapping `viewMonday..addDays(viewMonday, 4)`).

#### 5. Sequence tags (`1/3`, `2/3`) are cleared even when "Unit and sequence tags" is unchecked

- **Severity:** Must fix
- **Evidence:** `src/engine/clearLessons.ts:59` executes `delete p.seqFrom;` unconditionally instead of inside `if (o.units)`, contradicting the checkbox label `"Unit and sequence tags (U2 L3, 1/3)"` (`ClearLessonsModal.tsx:147`).
- **Suggested fix:** Move `delete p.seqFrom;` inside `if (o.units)`.

#### 6. Reopening Clear Lessons remembers the last preset (such as "Whole year") and stale custom dates

- **Severity:** Should fix
- **Evidence:** `src/App.tsx:698` keeps `<ClearLessonsModal>` mounted when `open={false}` (unlike `<ClassViewModal key={tool === 'class' ? 'open' : 'closed'}>` right below it!). If a teacher clears `"Whole year"` or checks `"Unit and sequence tags"`, closes the modal, navigates to a different week, and later reopens `☰ → Clear lessons…`, the modal still opens on `"Whole year"` with the old checkboxes and old custom `from`/`to` dates.
- **Suggested fix:** Reset `preset` to `'week'`, `courseId` to `''`, `units`/`notes` to `false`, and `from`/`to` to the current `viewMonday` whenever `open` becomes `true` (or remount via `key`).

#### 7. Preview count omits tag-only lessons when lessons with text are also present, and inverted custom ranges show a misleading warning

- **Severity:** Should fix
- **Evidence:**
  - `src/components/ClearLessonsModal.tsx:69-73`: `!plan.lessons && plan.keys.length ? ...` only mentions tag-only lessons when `plan.lessons === 0`. If a range has 3 lessons with text plus 4 unit-tagged empty lessons (with `Unit and sequence tags` checked), the preview says `"This clears 3 lessons"` while actually clearing 7 cells.
  - `src/engine/clearLessons.ts:44-46` and `ClearLessonsModal.tsx:163-166`: If a custom range is inverted within the same week (e.g. `From: Thu 3 Dec`, `To: Tue 1 Dec`) with Weekly notes checked, `mondayOf(from) <= to`, so the modal displays a red `"This clears N notes between 3 Dec and 1 Dec"` warning (even though the Clear button is disabled) instead of `"Start date must be on or before end date."`
- **Suggested fix:** Report tag-only cells whenever `plan.keys.length > plan.lessons`, guard `if (o.from > o.to)` at the top of `planClear()`, and show a plain date-order error when `range[0] > range[1]`.

---

### Saved Versions

#### 8. Restoring a saved version keeps its old `updatedAt` timestamp and uses backwards red/green colours for lesson counts

- **Severity:** Must fix
- **Evidence:**
  - `src/components/SavedVersionsModal.tsx:51-53` passes the historical workspace directly to `replaceWorkspace(ws)` (`usePlannerStore.ts:641-655`), which does **not** stamp `updatedAt: new Date().toISOString()`. With a linked sync file, the restored copy looks *older* than the pre-restore state on another computer or on reload/reconnect, allowing `pickNewerCopy()` (`localFileSync.ts:248-257`) to silently revert the restore!
  - `src/components/SavedVersionsModal.tsx:114-118`: `diff = v.summary.lessons - current.lessons` colours `diff > 0` (`"more than now"`, i.e. restoring recovers lessons) **red** (`text-red-600`) and `diff < 0` (`"fewer than now"`, i.e. restoring loses lessons) **green** (`text-green-700`).
- **Suggested fix:** Update `updatedAt` to now inside `replaceWorkspace()` (when restoring a version) so the restore counts as the newest intentional edit; swap the colour classes so losing lessons (`diff < 0`) is highlighted in red/amber and recovering lessons (`diff > 0`) is green.

#### 9. Saved Versions modal does not warn that Restore replaces ALL binders (all school years), and has a singular/plural typo

- **Severity:** Should fix
- **Evidence:** `src/services/savedVersions.ts:31, 69` saves the entire `PlannerWorkspace` (every school-year binder), while `summarise()` only counts the active binder. Clicking **Restore… → Restore this** never warns a teacher with multiple school years that older/other binders will also revert. Also `SavedVersionsModal.tsx:46` prints `"1 lessons planned · 1 notes"` when counts equal 1.
- **Suggested fix:** Add a short line in the confirmation area (`"Replaces your whole workspace (all binders). Your current copy is saved first."`) and pluralize `lesson`/`lessons` and `note`/`notes` properly.

---

### Class View

#### 10. Clicking a lesson in Class View on a phone jumps to the right week but the wrong weekday

- **Severity:** Should fix
- **Evidence:** `src/App.tsx:717-721` (`onOpenLesson`) calls `goToWeek(wk)` and `setSelectedCell({ date, periodId })` but never calls `setPhoneDayIndex(...)` (unlike `openSearchHit` at `App.tsx:236-239`, which updates `phoneDayIndex`). On a phone in Portrait view, tapping a Thursday lesson in Class View opens Monday (or whichever weekday was last viewed) of that week.
- **Suggested fix:** Compute the weekday index from `schedule.weeks[wk].days.findIndex((d) => d.iso === date)` and call `setPhoneDayIndex(di)` inside `onOpenLesson`.

#### 11. Class View breaks on narrow phone screens and mis-initializes when a non-class slot (duty/meeting) is selected

- **Severity:** Should fix
- **Evidence:**
  - `src/components/ClassViewModal.tsx:144`: The unit progress sidebar has `hidden md:flex`, so **unit progress is completely hidden on phones** (`< 768 px`).
  - `src/components/ClassViewModal.tsx:172`: Each row uses a fixed `grid-cols-[110px_48px_64px_minmax(0,1fr)]` (`258 px` of metadata + gaps + padding), leaving only ~`90 px` for lesson text on a `390 px` phone!
  - `src/components/ClassViewModal.tsx:39`: Initializes `courseId` to `initialCourseId` without verifying it is in `classes` (`category === 'class'`). If a duty or meeting cell was selected when opening Class view, `courseId` is set to that duty's ID (absent from the `<select>` options), causing a mismatch between the dropdown and the list.
- **Suggested fix:** Fall back to `classes[0]?.id` if `initialCourseId` is not in `classes`; show a compact unit-progress strip above the list on mobile; and stack/compact the row grid on `< 640 px` screens.

---

### Today Tab & Keyboard Shortcuts

#### 12. Today tab disappears below `1024 px` (tablets/split-screen) and `T` fires inside open v1.7.0 modals

- **Severity:** Should fix
- **Evidence:**
  - `src/components/BinderSpread.tsx:118`: `<div className="binder-tabs hidden lg:flex">` hides the Today tab (and month tabs) on viewports `< 1024 px`, and `PhoneAgendaView.tsx` has no quick Today button (teachers must open `☰ → Today`).
  - `src/App.tsx:327`: The `T` / `←` / `→` shortcut guard checks `!shelfOpen && !wizardOpen && !exportOpen && !activeEdit` but omits `!tool && !setupOpen && !fileSyncOpen && !calendarImportOpen && !remindersOpen && !unitPlanner && !panelOpen`. Pressing `T` while viewing **Class view** or **Saved versions** flips the binder behind the modal.
  - Note: `locateToday()` (`src/engine/cycleEngine.ts:320-335`) handles weekends (jumps to coming Monday), holidays inside the year (lands on that week/day), before-year (first teaching week), and after-year (final week) cleanly.
- **Suggested fix:** Keep a compact Today button visible on Phone view (e.g. in the top bar of `PhoneAgendaView`) and narrow desktops, and guard `T` / `←` / `→` whenever any modal/drawer is open.

#### 13. Redo tooltip promises `Ctrl+Y` on Windows/Linux, but the shortcut handler ignores `Ctrl+Y`

- **Severity:** Should fix
- **Evidence:** `src/App.tsx:563` sets the Redo button title to ``Redo (${isMac ? '⌘⇧Z' : 'Ctrl+Y'})``, but `src/App.tsx:287-290` only listens for `e.key.toLowerCase() === 'z'` (with `e.shiftKey` for Redo) and never handles `Ctrl+Y`.
- **Suggested fix:** Add `(e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'y')` to the Redo handler (or update the tooltip to `Ctrl+Shift+Z` to match `SidePanel.tsx:227`).

## Questions for the Builder

- On **Class view**, should unit progress (`L3 of 8`) count lessons with dates `≤ today` (calendar progress, as currently written) or lessons that have actual text planned?
- When clearing a single lesson via **Backspace** or the **Trash** button, should it keep the lesson's unit tag (`U2 L3`) intact, matching `Clear lessons` when `"Unit and sequence tags"` is unchecked?
