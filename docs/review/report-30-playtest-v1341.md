# Report 30: Playtest of v1.31 to v1.34 (Notes, Toolbar, Privacy)

- **Brief:** [brief-30-playtest-v1341.md](brief-30-playtest-v1341.md)
- **Model:** Claude Opus 5.6 · **Effort:** Low · **Date:** 2026-12-24
- **Version reviewed:** v1.34.3 (`main` @ `ea69384`, built and run locally). The brief names v1.34.1, but v1.34.2 and v1.34.3 were released the same day, so this covers the newer version. v1.34.4 came out while I was testing: it changes none of the files the findings point to, except the README's version line, so the findings still apply there (compared in the code, not run again).
- **Not independent:** Claude also built these features.

Findings already in the builder's "MVPlanner Audit and Polish Plan" (24 Dec), such as the search date that reads "Jul 1–1", are left out.

## What I Checked

The production build in Chromium (Playwright) with the Demo Timetable, clock set to Bangkok: desktop at 1470 × 956 and 1280 × 800, a short 1280 × 640 window, toolbar at 820, 900, 1000, 1100 and 1280 px, and Pixel 7 emulation with touch. The paste, clear and search rules were also run directly on test data.

| Task | Result |
|---|---|
| 1. Toolbar | **Findings 3 and 7.** All seven buttons open the right place, fit without overlap at every width tried, and have tooltips. The phone view has no toolbar, as designed. |
| 2. To-dos gone | **Finding 9** (README only). A word search found nothing left in the page, Tools, Class View, Edit schedule, Reminders, Events, Print / Export, the Settings menu, the right-click menu or the phone view. "Board" remains only as the Random picker's board and the Departure Board theme. The 🔔 left on lessons is the reminder mark. |
| 3. Notes cards | **Findings 2, 4, 5 and 6.** Fine: dragging with mouse and touch, between classes, to first place, and to last place when the list fits; order kept after a reload; class pill; ✕ menu; undo; Archive and Put back (returns to its old place). One-line cards are about 30 px tall, less than two lines of text, but the icons do not overlap. |
| 4. Privacy Mode | **Findings 1 and 8.** Fine: off on a fresh profile; blurs while Tools or the menu is open and returns; H while a menu is open pins it on; the eye button and H force it on; it survives a reload; pill wording matches Tools or the menu; Class View, Edit schedule, Print, Events and Reminders do not trigger it; Flat Grid is blurred too. |
| 5. Fixes to recheck | **Findings 2 and 10.** Fine: no lesson is lost when pasting onto fewer slots; no event title on hover on the desktop; Clear lessons leaves Break and Lunch notes and includes Saturday and Sunday notes; Ctrl+Z does nothing behind Tools, Class View, Edit schedule, Print, Events, Reminders or the menu; Search finds notes before and after the year. Fresh demo and names: fine by code reading only (`usePlannerStore.ts:844`). |
| 6. Wording | **Finding 11.** "Full backup (.json)", "From week / To week / Paper size" and "1 RESULT" are right. |

## Could Not Check

- The printed pages and exported files themselves: searched in the code only for to-do wording.
- A real phone, a real Mac (Mac labels were tested by making the browser report a Mac), Safari, and two profiles.
- Dark themes, which the builder's audit covers.

## Findings

### 1. Phone Week tab shows event names in Privacy Mode

- **Severity:** Must fix (privacy)
- **Confidence:** Certain
- **Where:** phone view → Week → eye button. `src/components/phone/PhoneWeekView.tsx` (the `ph-wreason` line, and `label`, which uses `slot.banners[0]`), `src/components/privacy.css`
- **Evidence:** with "Private · plans hidden" showing, "🎤 Assembly", "🔥 Fire drill 10:40" and "👪 Parents' meeting" stay readable in the grid, while the notes below are blurred. The Day tab hides the same events. The cancelled lesson's name (`ph-wreason`) is new in v1.34.3; the events in free periods and breaks use older code. The cells' `title` and `aria-label` also carry the names.
- **Suggested fix:** in Privacy Mode, blur or leave out `.ph-wreason` and any label that comes from an event rather than a class, and drop the event `title`. Keep class codes and duties. Add the phone Week tab to the privacy checks.

### 2. Archive shows the wrong day for notes archived early in the morning

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx:378`, `dueLabel(t.doneAt!.slice(0, 10))`
- **Evidence:** with the clock at 06:30 on Friday 25 December in Bangkok, archiving a note shows "archived Thu 24 Dec". The saved time is in UTC and is cut to its date, so anything archived before 07:00 shows the day before. v1.34.1 fixed the same fault for the week a note belongs to.
- **Suggested fix:** use `localDayOf(t.doneAt)`. Old notes moved by `mergeOldNotes` are stamped at midnight UTC, so check they do not slip a day in the Americas.

### 3. The toolbar's Undo and Redo never grey out

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/BinderToolbar.tsx`, the general button (no `disabled`); compare `src/App.tsx`, the corner Undo and Redo, which use `canUndo` and `canRedo`
- **Evidence:** on a fresh demo with nothing to undo, both buttons look active. Clicking Undo does nothing and shows no message. The small Undo and Redo at the bottom of the page do grey out.
- **Suggested fix:** pass `canUndo` and `canRedo` to the toolbar and disable the two buttons in the same way.

### 4. In a list that scrolls, a note cannot be dragged to a place that is out of view

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx`, `startDrag`
- **Evidence:** at 1280 × 640 with nine notes, I dragged the first note to the bottom edge and held it there for 1.5 seconds: the list did not scroll. Dropping it 60 px below the list put it two places from the end, not last, because the drop place is worked out from cards hidden below the edge. The blue line was out of sight too. This matters more since v1.34.3, where long lists scroll instead of squashing.
- **Suggested fix:** scroll the list while the pointer is near its top or bottom edge, and limit the drop place to what is visible.

### 5. Esc does not cancel a note drag

- **Severity:** Should fix
- **Confidence:** Certain for Esc; Likely for the touch case (read in the code, not reproduced)
- **Where:** `src/components/TasksPanel.tsx`, `startDrag`
- **Evidence:** pressing Esc while dragging "Report comments" still moved it on release. In the same code `pointercancel` runs the same function as `pointerup`, so a drag interrupted by the phone (a call, a system gesture) is saved as a move.
- **Suggested fix:** on Esc or `pointercancel`, clear the drag without calling `moveTask`.

### 6. Deleting a note gives no message, and archiving on a phone mentions Ctrl+Z

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TasksPanel.tsx:56` (archive message) and the Delete menu item in `NoteCard`
- **Evidence:** on the Pixel 7, archiving shows "…archived. Ctrl+Z undoes it; it's in the Archive." v1.32.1 removed that key hint from copy and paste messages on touch screens, but not here. Delete removes the note at once with no message. If you archive one note and then delete another, the "archived" message can still be on screen, which reads as if the deleted note was archived. Undo does bring it back.
- **Suggested fix:** show "Note deleted" with an undo hint, and leave the key out on touch screens (the `undoHint()` rule in `LessonClipboard.tsx`). On a phone, point to Undo in the ☰ menu.

### 7. On a Mac, the toolbar's Undo and Redo show Windows keys

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/BinderToolbar.tsx`, `TOOLBAR_BUTTONS.undo` and `.redo`; also shown in Customise toolbar
- **Evidence:** with the browser reporting a Mac, the tooltips read "Undo Ctrl+Z" and "Redo Ctrl+Y", while the corner buttons read "⌘Z" and "⌘⇧Z".
- **Suggested fix:** use `modKey()` and `redoKeys()` from `src/platform/keys.ts`.

### 8. Seating, Groups and Class lists buttons refuse to open in Privacy Mode, but Tools opens the same tabs

- **Severity:** Should fix
- **Confidence:** Certain that it happens; the builder should confirm which behaviour is meant
- **Where:** `src/App.tsx`, `toolbarAction`, the `showsPlans` list
- **Evidence:** with H on, the Seating plans button only says "Plans are hidden. Press H or the eye button to show them." Pressing T and choosing Seating opens the same plan with every name. These tabs show no lesson plans, and a seating plan on the projector is a main use of Privacy Mode.
- **Suggested fix:** take `seating`, `groups` and `classes` out of `showsPlans`, so they behave like Tools, Timer and Random pick.

### 9. README still mentions tasks and a menu item that has gone

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `README.md:19`, `:21`, `:26`
- **Evidence:** line 21 (Bump) says "a task tied to a lesson moves with it"; line 26 (Privacy mode) says "blur lesson plans, tasks, notes and events"; line 19 lists "Add a note" in the lesson menu, which the right-click menu no longer has.
- **Suggested fix:** remove the three mentions.

### 10. Pasting a week onto fewer lessons can put them in the wrong order

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/lessonClipboard.ts`, `planOnto`
- **Evidence:** run on the demo's real weeks: Y12 PHY has three lessons in 17–21 August, with the second and third written ("Lesson 2", "Lesson 3"), and two in 21–25 December. Pasting puts Lesson 2 on Wednesday P2 and Lesson 3 on Monday P4, so the later lesson comes first. Nothing is lost, so the v1.30.6 fix holds, but its note says "the next free one" and this is an earlier one.
- **Suggested fix:** when a class has fewer target slots than the copied positions need, fill its slots in order. Add this case to `lessonClipboard.test.ts`.

### 11. Some wording in Print / Export and the views is still technical

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/components/ExportStudioModal.tsx`, `src/components/FlatGridView.tsx:44`, `src/components/SidePanel.tsx`
- **Evidence:** "Aligned row-for-row across left & right pages with mirrored 18mm punch gutters."; "Downloaded the workspace backup, locked with your passphrase." where the unlocked one says "Full backup downloaded."; the page headed "Flat Bulk-Edit View" is "Flat Grid" in the menu; the menu says "ACTIVE BINDER" where the rest of the app says timetable.
- **Suggested fix:** "Rows line up across both pages, with room for the hole punch."; "Full backup downloaded, locked with your passphrase."; "Flat Grid"; "Timetable".

## Questions for the Builder

- The message shown when something is blocked says "Press H or the eye button to show them". If only an open menu is hiding plans, H pins them hidden instead. I could not trigger the message that way, because the open window covers the page. Is there a route where it can appear?

## Builder's Check (Filled In by the Builder)

Checked 2026-12-24 by Claude (Opus 5.6) by reading the v1.35.0 code. Mike chose to fix all 11 (24 Dec), including opening Seating, Groups and Class lists in Privacy Mode: all are in v1.35.1.

| # | Verdict | Reason |
|---|---|---|
| 1 | Confirmed | `ph-wreason` and labels from `slot.banners[0]` are not in `privacy.css`. |
| 2 | Confirmed | The UTC time is cut to its date. |
| 3 | Confirmed | No `disabled` on the toolbar buttons. |
| 4 | Confirmed | No scrolling in `startDrag`; hidden cards count for the drop place. |
| 5 | Confirmed | `pointercancel` runs the same function as `pointerup`, and there is no Esc handler. |
| 6 | Confirmed | The archive message always adds the key; Delete has no message. |
| 7 | Confirmed | The keys are fixed text in `TOOLBAR_BUTTONS`. |
| 8 | Confirmed | The three ids are in `showsPlans`. Mike chose to open them. |
| 9 | Confirmed | All three lines are still there. |
| 10 | Confirmed | The fallback takes the first unused slot, which can be earlier. |
| 11 | Confirmed | Wording only. |
