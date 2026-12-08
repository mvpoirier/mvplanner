# Report 14: Tasks and Pinned Notes Playtest (v1.18.0)

- **Brief:** [brief-14-v1180-tasks-playtest.md](brief-14-v1180-tasks-playtest.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-06
- **Version reviewed:** Live site at https://mvpoirier.github.io/mvplanner/ (**v1.21.1** in ☰ menu) + source on `main` (`f954d1c`)

## What I Checked

- **Live browser playtest (Headless Chrome via Playwright)** on https://mvpoirier.github.io/mvplanner/ (v1.21.1) at desktop (`1440 × 900`) and emulated Android phone (`390 × 844`, Pixel 7 UA, touch enabled), zero console/page errors:
  - **Task 1 (CRUD, filters, Done archive, Undo):** added tasks in class (`Y10 PHY`), custom category (`Admin`), and `Other`; edited by double-click; ticked off (verified 4-second linger + toast + `Done 1` count); opened Done archive and restored with ↩ (`Done 0`); verified two-click `Clear archive…`.
  - **Task 2 (Pinned notes):** verified Demo pinned note shows `Pinned since 7 Dec · every week` on the current week and carries into later weeks; reviewed `pinNote` / `unpinNote` / `notesForWeek` in `src/engine/tasks.ts` and `WeeklyNotesPanel` in `src/components/TimetableTable.tsx`.
  - **Task 3 (Lesson badges):** verified Demo 🔔 badges on `Y11 CHEM` and `Y10 PHY`, tested bumping a lesson, and audited `bumpCourseForward`, `updateCellPlan`, `clearLessons.ts`, `TimetableTable.tsx:423–443`, and `todayAgenda.ts:83`.
  - **Task 4 (Due dates & reminders):** added a class task due on a Saturday (`2026-12-12`) and an `Admin` task due `Today`, and audited `AddTaskForm` (`TasksPanel.tsx:248–315`) and `todayAgenda.ts:83–125`.
  - **Task 5 (Board):** opened Board on desktop (`1440 × 900`) and phone (`390 × 844`) with long task text and empty columns (`Y12 PHY`), checked font sizes, wrapping, Close button, and theme behaviour.
  - **Task 6 (Saving & destructive actions):** verified tasks and pins survive full page reload; audited `.json` backup/restore, `Saved versions`, `Clear lessons…` (`src/engine/clearLessons.ts`), `cloneBinderToNewYear` (`src/store/usePlannerStore.ts:652–680`), and `deleteAllBinders` (`src/store/usePlannerStore.ts:691–700`).
  - **Task 7 (Keyboard, phone, themes):** audited keyboard focus/edit/delete paths in `TasksPanel.tsx` and `src/index.css`, tested Default vs Midnight themes, and inspected phone Tasks tab and Board screenshots.

## Could Not Check

- **Two-profile sync file round-trip (Task 6) and native Mac app reminders (Task 4):** headless Chrome in this environment cannot interact with OS native file pickers across two profiles and has no macOS desktop app. Verified by source read that `tasks`, `taskCategories`, and `pinnedNotes` live on `AcademicYearBinder`, so they are serialized identically in `.json` backups, Saved versions, and the sync file.

## Task-by-Task Summary

1. **Add, edit, finish, archive, restore, delete & Undo:** Works for text creation, double-click text edit, ticking, 4 s linger, Done archive restore (↩), two-click `Clear archive…`, and `Ctrl+Z` / `⌘Z` undo. Gaps: cannot edit due date or category after creation (Finding 4), hardcoded `⌘Z` on Windows/Linux (Finding 6), tick-again restore jumps task to top (Finding 9).
2. **Pinned notes:** Pinning, unpinning, editing, deleting, and week-to-week persistence (`since <= mondayIso`) work cleanly, and pins are scoped per timetable (`binder.pinnedNotes`). Gap: `cloneBinderToNewYear` carries last year's pinned notes into a cloned new year (Finding 2).
3. **Lesson badges:** Badges show on linked lessons, turn red when late, disappear when the task is ticked/deleted, and open Tasks filtered to that class on click. **Broken for bump / schedule edits:** badges do not move when a lesson is bumped or rescheduled, can appear on the wrong class if another class takes that slot, and do not clear when a lesson is cleared (Finding 1).
4. **Due dates & reminders:** Class tasks linked to a lesson (`dueKey`) override reminder skips and name the task in the notification (`todayAgenda.ts:111,123`). Gaps: picking a holiday/weekend/non-meeting date for a class still displays the 🔔 lesson-reminder hint even though no `dueKey` is attached (Finding 3); non-lesson tasks due today get no reminder (Finding 8).
5. **Board:** Columns wrap long text cleanly and `All` / `Due this week` / `Categories…` / `Done archive` / `+ Add` all work with zero horizontal page overflow. Gaps: `12 px` text is too small to read from the back of a classroom, Board ignores dark themes (`bg-white`), and the drag hint still shows on phones (Finding 7).
6. **Saving, Clear lessons & Delete all timetables:** Reload, `.json` backup/restore, and Saved versions keep tasks, categories, and pinned notes intact. `Clear lessons…` intentionally leaves tasks and pinned notes untouched. `Delete all timetables` removes all non-demo timetables (and their tasks/pins) and resets the Demo to its default tasks/pin. **Bug:** `Clone to a new year` copies last year's tasks and pinned notes (Finding 2).
7. **Keyboard, phone & themes:** Tasks tab adapts cleanly to phone (`zoom: 1.3`, visible trash icons, one-tap edit). Gaps: task text is not keyboard-editable, `.task-trash` stays invisible on keyboard focus (Finding 5), and Board ignores Midnight dark mode (Finding 7).

## Findings

### 1. Lesson task badges do not move on Bump or schedule edits, and can attach to the wrong class

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:495–524` (`bumpCourseForward`), `src/components/TimetableTable.tsx:423–443`, `src/engine/todayAgenda.ts:83`
- **Evidence:**
  - `bumpCourseForward()` runs `smartBumpForward()` and writes only `cellPlans` and `unplaced`; `binder.tasks` is never updated. Bumping a lesson that has a due task leaves `task.due` and `task.dueKey` pointing at the original (now empty) slot, so the 🔔 badge and reminder stay on the old date instead of moving with the lesson.
  - `TimetableTable.tsx:424` looks up `lessonTasks.get(cellKey(day.iso, period.id))` without checking `t.cat === slot.course.id`, and `todayAgenda.ts:83` similarly matches only `t.dueKey === cellKey`. If the schedule is edited so a different class occupies that day/period, the old class's task badge renders on the new class's cell (and clicking it filters Tasks to the *new* class `slot.course.id`, hiding the task!), and the reminder fires for the wrong class.
  - Clearing a lesson's text (`updateCellPlan(..., { text: '' })` or `Clear lessons…`) also leaves `task.dueKey` untouched, so the badge stays on the cleared slot until the task is done or deleted.
- **Suggested fix:**
  1. When `bumpCourseForward()` moves a lesson from `oldKey` to `newKey`, remap any open task of `courseId` whose `dueKey === oldKey` to `dueKey = newKey` and `due = newDate` (or clear `dueKey` if the last lesson was dropped to `unplaced`).
  2. Filter lesson badges and reminders so a task only appears on a slot if `t.cat === slot.course.id` (and hide/warn if the slot no longer holds that class after a schedule edit).
  3. Confirm with Mike whether clearing a single lesson's text should keep or unlink a task's `dueKey` (and match Brief 14's expectation if unlinking is wanted).

### 2. Cloning a timetable to a new year carries over last year's tasks and pinned notes

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:652–680` (`cloneBinderToNewYear`)
- **Evidence:** `cloneBinderToNewYear` starts from `structuredClone(src)` and explicitly resets `cellPlans: {}`, `weeklyNotes: {}`, `exceptions: []`, `recurringRules: []`, `scheduleChanges: []`, and `unplaced: []`, with toast `"Cloned ... (lesson notes cleared)."`, but omits `tasks` and `pinnedNotes`. As a result, a brand-new school year starts with last year's open and archived tasks (all showing red `· late` dates and stale `dueKey`s) and last year's pinned notes (whose `since` date is earlier than every week in the new year, so they appear on every week).
- **Suggested fix:** Set `tasks: []` and `pinnedNotes: []` inside `cloneBinderToNewYear` (keeping `taskCategories` is helpful since categories like *Admin* or *Marking* are reusable across years).

### 3. Misleading lesson-reminder hint when a class task is dated on a holiday, weekend, or non-meeting day

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx:255–258, 313–315` (`AddTaskForm`)
- **Evidence:** Reproduced live on v1.21.1: in `Add a task`, selecting `Y10 PHY` → `Pick a date…` → Saturday `2026-12-12` still shows `"🔔 Shows on that lesson and adds to its reminder."` because line 313 checks only `isClass && dueChoice !== 'none'`. On save, `lessonFor(binder, cat, '2026-12-12')` returns `undefined`, so no `dueKey` is saved and no lesson badge or reminder will fire.
- **Suggested fix:** Compute `const matchedLesson = dueChoice === 'date' && date && isClass ? lessonFor(binder, cat, date) : ...` live in `AddTaskForm`. Show the 🔔 hint only when a lesson is actually matched, and otherwise show a quiet note like `"No Y10 PHY lesson on that date — saved with a due date only."`

### 4. No way to edit a task's due date or class/category after creating it

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx:160–203` (`TaskRow`)
- **Evidence:** Double-clicking a task opens a text-only `<input className="task-edit">` that patches `{ text }`. Even though `updateTask()` in `src/engine/tasks.ts:102–118` already supports changing `cat`, `due`, and `dueKey` (and clearing `due` with `undefined`), there is no UI to add, change, or remove a due date on an existing task — teachers must delete and recreate the task. (Dragging a task to another class changes `cat` and clears `dueKey`, but leaves the old date with no way to relink it to a lesson.)
- **Suggested fix:** Add a small edit trigger (or expand inline editing) to let the teacher change the class/category and due date as well as the text.

### 5. Keyboard users cannot edit tasks, and focused Delete buttons stay invisible

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx:179–195` (`TaskRow`), `src/index.css:1585–1598`
- **Evidence:**
  - `.task-text` is a non-focusable `<span>` triggered only by `onDoubleClick` (desktop) or `onClick` (phone), so Tab/Enter cannot edit a task.
  - `.task-trash` has `opacity: 0` and only becomes `opacity: 1` on `.task-row:hover`. Tabbing to the delete button puts keyboard focus on an invisible button.
- **Suggested fix:** Add `.task-trash:focus-visible, .task-row:focus-within .task-trash { opacity: 1; }` in `src/index.css`, and either make `.task-text` keyboard-activatable or add a small focusable Edit button beside the trash icon (also helpful for reordering via keyboard or up/down arrows).

### 6. Task-done toast hardcodes `⌘Z` on Windows and Linux

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx:75` (`useTaskActions`)
- **Evidence:** Observed live in Linux Chrome (screenshot `03_board_default.png`): ticking a task shows `“Weekend test task (edited)” done. Tick it again or ⌘Z to undo; it’s in Done.`, right next to `Ctrl K` in the search box.
- **Suggested fix:** Use `modKey('Z')` from `src/platform/keys` (as `ClearLessonsModal.tsx` already does).

### 7. Tasks Board text is 12 px (hard to read at classroom distance), ignores dark themes, and shows drag hint on phones

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksBoard.tsx:44, 68`, `src/index.css:1692–1709`
- **Evidence:**
  - Live measurements on `1440 × 900`: `.tasks-board` and `.task-row .task-text` compute to `12px`, which is small if displayed full-screen to a class ("readable from the back of a room").
  - `TasksBoard.tsx:44` hardcodes `bg-white text-slate-700` and `src/index.css:1700–1708` hardcodes `#f8fafc` columns and `#fff` cards, so in Midnight theme the Board opens as a bright white modal over a dark binder.
  - On phone (`390 × 844`), `TasksBoard.tsx:68` still displays `"Drag cards to reorder or move them to another class."`, even though `.task-grip` is hidden and HTML5 drag-and-drop does not work on touch screens.
- **Suggested fix:** Increase Board card text to at least `14–15 px` (or add a "Show big" / larger-text mode like Classroom Tools), theme the Board container and columns with `--th-surface` / `--th-paper` / `--th-text`, and hide the drag hint on touch layouts.

### 8. Non-lesson tasks due today get no reminder

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/engine/todayAgenda.ts:83–115`
- **Evidence:** Reminders only inspect `binder.tasks` that have a `dueKey` matching a lesson slot. Tasks in custom categories (e.g. `Admin`) or `Other` set to `Due Today` have `dueKey: undefined`, so they never trigger a reminder.
- **Suggested fix:** Consider an optional start-of-day reminder (e.g. before the first period) listing non-lesson tasks due today or overdue.

### 9. Undoing a tick during the 4-second linger jumps the task to the top of its class

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx:66–71` (`useTaskActions`), `src/engine/tasks.ts:126–141` (`restoreTask`)
- **Evidence:** Ticking a task again within 4 seconds calls `restoreTask()`, which recalculates `order = min - 1` (moving the task to position 0 instead of where it was) and records a second undo entry.
- **Suggested fix:** Keep the task's existing `order` when un-ticking during the linger window (or simply clear `doneAt` without changing `order`).

## Questions for the Builder

1. **Clearing a lesson (`TimetableTable` trash can / `Clear lessons…`):** Should clearing a lesson's note text also unlink (`delete dueKey`) any task tied to that lesson, or should a task like *"Collect lab books"* stay attached to that scheduled class slot even if the lesson text is blank?
2. **Board on projector:** Is the Board intended mainly as a personal planning kanban for the teacher, or also projected for students? (If projected, a `Show big` toggle or 16–18 px card font would make it readable from the back of the room.)

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | Confirmed / Rejected / Needs Mike | |
| 2 | Confirmed / Rejected / Needs Mike | |
| 3 | Confirmed / Rejected / Needs Mike | |
| 4 | Confirmed / Rejected / Needs Mike | |
| 5 | Confirmed / Rejected / Needs Mike | |
| 6 | Confirmed / Rejected / Needs Mike | |
| 7 | Confirmed / Rejected / Needs Mike | |
| 8 | Confirmed / Rejected / Needs Mike | |
| 9 | Confirmed / Rejected / Needs Mike | |
