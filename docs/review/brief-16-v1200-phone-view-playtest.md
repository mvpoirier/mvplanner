# Brief 16: Phone View Playtest (v1.20.0)

**Effort:** High · **Suggested reviewer:** needs a browser (ideally a real Android phone with MVPlanner installed on the home screen) · **Version to review:** v1.20.0 or later (live at https://mvpoirier.github.io/mvplanner/). **Start only when More → the bottom of the page shows v1.20.0 or later.**

## Goal

v1.20.0 rebuilds the phone view as a full-screen app with five tabs (Day, Week, Tasks, Notes, More), a lesson editor that slides up from the bottom, and themes. Find anything that loses lesson data, is hard to tap or read on a phone, or does something different from the binder on a computer.

## Context

- `CHANGELOG.md` **[1.20.0]** and the *Phones* line of `README.md` (read these first: they list exactly what was built).
- `src/components/phone/` (`PhoneApp.tsx`, `PhoneDayView.tsx`, `PhoneWeekView.tsx`, `PhoneLessonSheet.tsx`, `PhoneMore.tsx`, `phone.css`, `touchEdit.ts`), `src/engine/phoneDay.ts`, and the `forceTab` prop of `WeeklyNotesPanel` in `src/components/TimetableTable.tsx`.
- In the app: open the site on a phone in portrait (or desktop Chrome emulating a phone, for example Pixel 7). Landscape still shows the binder.

## Tasks

1. **Day tab:** check the lesson happening now is outlined with the right minutes left, free and empty slots are one line, notes show their formatting (bold, lists, star, circle, ink, strike), and swiping left and right moves day by day and across weeks.
2. **Lesson sheet:** open lessons, free periods, a duty, an AM/ECA slot and a changed (cohort or blocked) lesson. Type with the phone keyboard and use every button (style, lists, star, circle, ink, Bump, Unit, → Notes, clear, undo, redo, add a task). Is anything lost when closing by Done, ✕, swiping the handle down or tapping outside? Does the keyboard hide the text box?
3. **Week tab:** are the grid, note dots, task marks and the red now line right? Do long class codes, breaks and holiday days fit? Does tapping a lesson open the right one?
4. **Tasks and Notes tabs:** add, edit (one tap), tick, delete, pin and unpin on a touch screen. Does dragging tasks work on a phone? Are the buttons big enough?
5. **More tab:** open every row (search, Classroom tools, Class View, Reminders, Edit schedule, Print / Export, Theme, Sync file, Phone layout, Full menu). Which windows don't fit or can't be closed on a phone?
6. **Themes:** pick at least four themes (including Midnight and a custom one). Are the header, status bar colour, cards, tabs and text readable in each?
7. **Same as the computer:** list anything the binder on a computer can do that the phone still can't, and anything that behaves differently.

## Out of Scope

- Sync itself (brief 15), unless the new phone view breaks it.
- Findings already in `check-04-10-v1160.md`, unless the new phone view makes them worse.
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A real Android phone is best (installed from Chrome's menu → Add to home screen). Without one, use desktop Chrome with phone emulation and touch, mark touch-only findings as "emulated only", and say what couldn't be checked. `npm ci && npm test` for a code read.

## Output

`docs/review/report-16-v1200-phone-view-playtest.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All seven tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/16-v1200-phone-view-playtest` and the queue row says **Done (PR #n)**.
