# Brief 22: Lesson Menu, Copy and Paste, Toolbar and Phone Editor Playtest (v1.29.0)

**Suggested reviewer:** needs a browser (desktop and phone emulation) · **Effort:** High · **Run with:** Neon High · Opus 5.5 High · **Branch:** `review/22-v1290-playtest` · **Output:** `docs/review/report-22-v1290-menu-copy-toolbar-playtest.md` · **Version to review:** v1.29.0 or later (live at https://mvpoirier.github.io/mvplanner/)

## Goal

v1.29.0 added a right-click menu on lessons, copy and paste and drag for lessons, a toolbar you can customise, windows that follow the theme, and a phone lesson editor that shows formatting as you type. Check that none of it can lose or scramble lesson text, and that it is easy to find and use.

## Context

- `CHANGELOG.md` **[1.29.0]** and the matching parts of `README.md`.
- `src/engine/lessonClipboard.ts` and `src/components/LessonClipboard.tsx`: copy, paste (Add below / Replace / Cancel) and drag.
- `src/components/EventBits.tsx` (`CellMenu`): the lesson menu. On a phone it opens with a long press (`src/components/phone/PhoneDayView.tsx`).
- `src/store/toolbarPrefs.ts`, `src/components/BinderToolbar.tsx`, `src/components/ToolbarCustomizer.tsx`: the toolbar (right-click it, or ⚙ Settings → Look → Customise toolbar…).
- `src/themes/windows.css`: windows and the Settings menu follow the theme.
- `src/components/phone/RichEditor.tsx` and `src/engine/richRuns.ts`: the phone lesson editor. It saves the same markup as before (`**bold**`, `*italic*`, `~~strike~~`, `==highlight==`).
- The builder tested with Playwright on a desktop size and in Pixel 7 emulation with a hardware keyboard only.

## Tasks

1. **Lesson menu.** Right-click lessons, free periods, breaks, duty rows, replaced lessons and days with a full or partial exception, on an archived timetable too. Does every item do what it says, and are the wrong ones hidden or greyed out? Try it with the keyboard.
2. **Copy and paste.** Copy a lesson, a day and a week, by menu and by Ctrl/⌘+C and V. Paste onto empty lessons, lessons with text, a different class, a week with holidays, a week with fewer lessons of a class, and another timetable. Check Add below, Replace, Cancel and Undo each time. Does a unit tag, star, ink, sequence ("1/3") or linked task end up anywhere surprising?
3. **Drag.** Drag lessons between slots of the same class, onto another class, onto a replaced or holiday slot, and across the two pages. Do tasks tied to the lesson follow? Does Undo restore both lessons?
4. **Phone editor.** In phone emulation (and on a real phone if you have one, with the on-screen keyboard): type, select and use B, I, S, H, the list buttons and Enter; paste text from another app; use Undo and Redo; reopen the lesson and compare with the binder view and a print preview. Look for lost text, stray symbols, a jumping caret, or formatting that does not read back.
5. **Customise toolbar.** Add, remove and reorder buttons by ticking, dragging and the arrows; try to add a ninth; Reset; reload. Press every one of the 17 buttons, with privacy mode on and off and on an archived timetable. Does anything overflow the row at narrow window widths or 200% zoom?
6. **Themed windows.** On at least Midnight, Chalkboard, Field Notes, High Contrast and one light tinted theme, open every window and the Settings menu. List text that is hard to read, white boxes left behind, and buttons whose state (on, off, disabled) is unclear.
7. **Privacy mode.** With plans hidden, check the Tasks tab, the Tasks board, the lesson menu, copy and paste shortcuts and every toolbar button. Can any plan, note or task still be read or copied?
8. **Names.** Note any place that still says "wizard", "studio", "JSON archive" or other jargon, and any new wording that is unclear for a teacher.

## Out of Scope

- Sync, backups and restore (brief 21).
- Print layout (brief 20), except checking that phone-edited lessons print with the right formatting.
- Changing any code.

## Tools Needed

A browser with phone emulation and the checks in `AGENTS.md`. A real Android phone helps for task 4; if you have none, do the rest and say so in the report.

## Output

The file named above, following `docs/review/TEMPLATE-report.md`. Screenshots, if any, in `docs/review/shots/22/`.

## Done When

- Every task above is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/22-v1290-playtest` and the queue row says **Done (PR #n)**.
