# Brief 04: v1.11.0 Hands-on Playtest

**Effort:** High · **Suggested reviewer:** needs a browser · **Version to review:** v1.11.0 (live at https://mvpoirier.github.io/mvplanner/)

## Goal

Use everything added in v1.8.0 to v1.11.0 the way a teacher would, in a real browser, and report anything broken, confusing or able to lose lesson text. Brief 01 was only a code read (the reviewer had no browser), so this is the first hands-on playtest since v1.7.0.

## Context

- `CHANGELOG.md`, sections **[1.8.0]** to **[1.11.0]**: what each feature should do.
- `README.md`: the whole app, including the keyboard shortcuts.
- The live site above. Use the made-up Demo Timetable or the setup wizard. Never type real student or staff names.
- Code, if you want it: `src/App.tsx` (shortcuts, windows), `src/components/BinderToolbar.tsx`, `ClassroomToolsModal.tsx` and `TimerTool.tsx` (Tools), `ClassViewModal.tsx`, `EditScheduleModal.tsx`, `YourDataModal.tsx`, `ExportStudioModal.tsx` (ID card), `src/hooks/useModal.ts` (how every window behaves).

## Tasks

1. **Toolbar and shortcuts:** use Tools (T), Class View (C), Reminders (R), Print (P or ⌘P/Ctrl+P), Edit schedule (S), Today (D) and ← →. Check that the shortcuts do nothing while a window or the ☰ menu is open, or while you type in a field.
2. **Windows:** open each window from the toolbar, from the menu and with its shortcut. Check that Esc closes it straight away, that Tab stays inside it, and that the cursor goes back where it was afterwards.
3. **Tools:** class lists (with absent ticks), random groups ("groups of N" and "N groups"), groups and seating (📌 locks, your own table sizes), random picker (Keep and Remove), and the timer (stages, warnings, sounds, the pill, full screen).
4. **Class View:** type in rows, Tab to the next lesson, ↗ to open a lesson in the binder. Check the "Not placed" list after an Edit schedule.
5. **Edit schedule:** change the timetable from a date (swap classes, add or rename a class, change the cycle). Check the preview, that each class's lessons move in order, that earlier weeks don't change, and that Undo and the saved version both work.
6. **Undo:** type a long note in one lesson, then press ⌘Z/Ctrl+Z once. The whole note should go, and ⌘⇧Z or Ctrl+Y should bring it back. Try undo after Clear lessons and after a bump.
7. **Your data and Saved versions:** back up, use Return to Demo mode and Delete all on a throwaway browser profile, restore a saved version and download one. The Demo Timetable must always stay.
8. **Phone width (about 390 px):** the agenda view, ‹ › week arrows, lesson formatting (bold, lists, links), Class View and Tools.

## Out of Scope

- Print and export layout (brief 06), sync and storage internals (brief 05), a full accessibility audit (brief 07).
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A desktop browser (Chrome or Edge, plus a second one if you can), with phone-width emulation. No sign-in is needed.

## Output

`docs/review/report-04-v1110-playtest.md`, following `docs/review/TEMPLATE-report.md`. Group findings by task. Give exact steps to reproduce for every bug.

## Done When

- All eight tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/04-v1110-playtest` and the queue row says **Done (PR #n)**.
