# Report 28: Notes (merged Notes and Tasks) Playtest

- **Brief:** [brief-28-notes-merge-playtest.md](brief-28-notes-merge-playtest.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-14
- **Version reviewed:** v1.30.5 (live `https://mvpoirier.github.io/mvplanner/` and `main` @ `39baec4`)

## What I Checked

- **Live Playwright playtest** on `https://mvpoirier.github.io/mvplanner/` at desktop (`1440×900`) and Android touch phone emulation (`390×844`, `has_touch=True`).
- Checked initial Demo Timetable Notes counts (`4 notes, 6 to-dos`, `Everything = 10`) and filter dropdown counts; adding, editing, and toggling notes/to-dos; dragging items inside a class group and between classes; right-clicking double-lesson days to add linked to-dos; importing and migrating `v1.29.x` backups (`pinnedNotes` + current-week notes shown, older weekly notes archived into `Archive 1`, zero duplicates across reloads and second import); Search (`⌘K` / `Ctrl+K`) on migrated notes; bottom bar pinning when the list scrolls; desktop and phone Privacy Mode blurring; `v1.30.5` Modern note class colour (`.has-cls`); and Phone Notes tab layout.
- **Source inspection** of `src/components/TasksPanel.tsx`, `src/components/TasksBoard.tsx`, `src/components/NotesHeading.tsx`, `src/engine/tasks.ts`, `src/engine/search.ts`, `src/engine/clearLessons.ts`, `src/components/EventBits.tsx`, `src/components/ClearLessonsModal.tsx`, `src/components/phone/PhoneApp.tsx`, and `src/components/privacy.css`.

## Could Not Check

Two-profile File System Access API live sync of a merged Notes binder across separate browser profiles (headless Chromium cannot drive OS file pickers; tested IndexedDB persistence across reloads and JSON backup import/migration instead).

## Findings

### 1. Dragging a to-do downwards within the same class in the Notes panel does nothing (and you cannot drop below the last item or into an empty class)

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx:859-868` (`dropBefore`)
- **Evidence:** Reproduced live on `Y10 PHY` (`['Second Y10 PHY task', 'Mark circuits test', 'Print worksheet 3.2']`): dragging item 0 onto item 1 left the order unchanged because `dropBefore` splices `id` out first (`['Mark circuits test', 'Print worksheet 3.2']`), finds target index `0`, and re-inserts at `0`. Dragging item 1 upwards onto item 0 worked. In addition, there is no drop zone below the last to-do in a class group, and in the flat list you cannot drag a to-do into a class that currently has zero to-dos.
- **Suggested fix:** Compare original vs target index (or check pointer top/bottom half of the target row) so dragging downwards inserts *after* the target (`index + 1`), and add a drop target at the end of each group.

### 2. Right-clicking the 2nd lesson of a class on a double-lesson day → "Add a to-do due this lesson" attaches the 🔔 badge to the 1st lesson instead

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/EventBits.tsx:292` (`requestTaskAdd(course!.id, day.iso)`), `src/components/TasksPanel.tsx:367-407`
- **Evidence:** Reproduced live on the Demo Timetable: Tuesday `2026-12-15` has `Y8 SCI` in both P3 and P4. Right-clicking `2026-12-15__P4` and choosing `Add a to-do due this lesson` created a to-do with `dueKey: "2026-12-15__P3"` (0 badges shown on P4) because `requestTaskAdd` drops `periodId` and `lessonFor()` always chooses the first slot of that day.
- **Suggested fix:** Pass `periodId` (or the full `dueKey`) through `requestTaskAdd` and keep it in `AddTaskForm` unless the user changes the due date or class.

### 3. Notes created outside the binder's school-year dates (e.g., summer prep or pre-year pinned notes) are invisible to Search

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/search.ts:122-135`
- **Evidence:** Reproduced live in the `v1.29` migration test: imported a pinned note with `since: "2026-07-01"` (before binder `startDate`). It migrated cleanly and displayed in Notes, but searching `"Summer prep note"` returned `NO RESULTS FOR “SUMMER PREP NOTE”`, whereas a note dated `2026-09-01` was found (`Wk 3 · Aug 31 – Sep 4, 2026`). `search.ts` finds notes only by calling `notesInWeek()` inside the `schedule.weeks` loop.
- **Suggested fix:** Also search notes whose dates fall outside `schedule.weeks` (and consider whether open to-dos should also be searchable or Search scope clarified).

### 4. `notesInWeek`, `planClear`, and `DoneArchive` slice UTC ISO strings (`.slice(0, 10)`), putting early-Monday local notes into the previous week in UTC+ time zones

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/tasks.ts:188, 431` (`notesInWeek`), `src/engine/clearLessons.ts:49` (`planClear`), `src/components/TasksPanel.tsx:681` (`DoneArchive`); also `src/components/ClearLessonsModal.tsx:45`
- **Evidence:** `addTask` and `completeTask` store `new Date().toISOString()` (UTC). In UTC+ time zones (such as UTC+7), a note written Monday at 06:30 local time has UTC date Sunday of the previous week, so Print, Excel, Archive export, Search, and Clear lessons assign it to the wrong week. Separately, `ClearLessonsModal.tsx:45` sets "This week" to Mon–Fri (`addDays(viewMonday, 4)`), missing notes written on Saturday or Sunday of that week.
- **Suggested fix:** Convert `createdAt` / `doneAt` to local `YYYY-MM-DD` (matching `localDay()` in `src/services/savedVersions.ts`) before bucketing by week or date, and extend "This week" note clearing through Sunday (`+6`).

### 5. Unticking `Tick box` inside `TaskEditor` does not switch the editor from single-line `<input>` to multi-line `<textarea>`

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx:313-325`
- **Evidence:** Reproduced live: double-clicked an existing to-do (`tagName === 'INPUT'`) and unticked `Tick box` to turn it into a note — the field remained a single-line `<input>`, preventing multi-line notes until saved and reopened, because line 313 tests `task.note` instead of `!tick` (contrast `AddTaskForm` at line 417, which tests `tick`).
- **Suggested fix:** Test `!tick` instead of `task.note` on line 313.

### 6. Dragging a dated to-do to another class (in Notes or Board) drops its `dueKey` even when the new class meets on that due date

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/tasks.ts:313` (`moveTask`)
- **Evidence:** `if (changedClass) delete next.dueKey;` always strips the lesson badge link on drag, unlike editing the class in `retargetTask` (`src/engine/tasks.ts:250`) which calls `lessonFor()` to relink it if the new class meets on `task.due`.
- **Suggested fix:** Recompute `dueKey = task.due && isClass ? lessonFor(binder, cat, task.due) : undefined` when moving a dated to-do to another class.

### 7. Phone Notes tab (`390×844`): `.tasks-bottom` overlaps the top ~5 px of `nav.ph-nav`

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/phone/phone.css`, `src/components/TasksPanel.tsx:903`
- **Evidence:** Measured live on `390×844`: `.tasks-bottom` ended at `bottom = 785.55 px` (`y = 697.98, h = 87.56`), overlapping `nav.ph-nav` starting at `top = 780.75 px` by ~4.8 px.
- **Suggested fix:** Add bottom padding or flex height allowance on the Phone Notes container so `.tasks-bottom` sits cleanly above `nav.ph-nav`.

## Questions for the Builder

- Should Search (`⌘K` / `Ctrl+K`) also match open to-dos, or stay scoped to lessons and notes?

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
| 6 | | |
| 7 | | |
