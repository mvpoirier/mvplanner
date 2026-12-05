# Brief 14: Tasks and Pinned Notes Playtest (v1.18.0)

**Effort:** High · **Suggested reviewer:** needs a browser · **Version to review:** v1.18.0 or later (live at https://mvpoirier.github.io/mvplanner/). **Start only when the ☰ menu shows v1.18.0 or later.**

## Goal

v1.18.0 adds class to-do lists to the Notes panel: tasks with categories, a Done archive, pinned notes, a full-screen Board, task badges on lessons and due-date reminders. Find anything that loses a task, shows it in the wrong place or is confusing for a teacher.

## Context

- `CHANGELOG.md` **[1.18.0]** and the Tasks part of `README.md` (read these first: they list exactly what was built).
- The Notes panel on the right page (Notes | Tasks), its filter and add form, the Board, and Reminders (R).
- The source files named in the v1.18.0 pull request.

## Tasks

1. **Add, edit, finish, archive, restore and delete** tasks in each category. Check the filter, the order, and what Undo does after each step.
2. **Pinned notes:** pin and unpin, across weeks and timetables.
3. **Lesson badges:** a task linked to a lesson shows on that lesson, moves with it when the lesson is bumped or the schedule is edited, and goes when the lesson is cleared or the task is done.
4. **Due dates and reminders:** a task due today or overdue, a task due on a holiday or weekend, and reminders on the website and (if you have it) the Mac app.
5. **Board:** full screen, many tasks, long text, no tasks, readable from the back of a room.
6. **Saving:** tasks and pins come back after a reload, in a .json backup and restore, through the sync file on a second browser profile, and in Saved versions. Clear lessons and Delete all timetables: what happens to tasks?
7. **Keyboard, phone and themes:** Tab and Enter through the panel and Board, a phone-sized screen, and two different themes.

## Out of Scope

- Findings already in `check-04-10-v1160.md`, unless Tasks makes them worse.
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A desktop browser with phone emulation, ideally Chrome or Edge with two profiles for task 6.

## Output

`docs/review/report-14-v1180-tasks-playtest.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All seven tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/14-v1180-tasks-playtest` and the queue row says **Done (PR #n)**.
