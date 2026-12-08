# Brief 19: Break Notes and Events Playtest (v1.23.0)

**Effort:** High · **Suggested reviewer:** needs a browser (and a phone or phone emulation) · **Version to review:** v1.23.0 or later (live at https://mvpoirier.github.io/mvplanner/). **Start only when the ☰ menu shows v1.23.0 or later.**

## Goal

v1.23.0 lets you type notes into break and lunch rows and adds Events: one-off or repeating, on any period, break, the whole day or a clock time, which either keep the lesson (a chip) or replace it (the class doesn't happen). Old event banners and recurring weekday rules now show as Events. Find anything that loses a lesson plan or a note, puts an event on the wrong day or row, sends the wrong reminder, or differs between the website, Mac app, phone view and print.

## Context

- `CHANGELOG.md` **[1.23.0]** and the *Events* and *Break notes* lines of `README.md` (read these first).
- `src/engine/events.ts` (repeat rules, rows, legacy banners and rules, saving, moving a replaced lesson), `src/engine/cycleEngine.ts` (`resolveSlot`), `src/engine/todayAgenda.ts` (reminders), `src/components/EventEditor.tsx`, `src/components/EventBits.tsx`, `src/components/TimetableTable.tsx`, `src/components/phone/PhoneDayView.tsx`, `src/components/phone/PhoneLessonSheet.tsx`, `src/services/exporters/printSpread.ts`, tests in `src/engine/__tests__/events.test.ts`.
- In the app: double-click a break; right-click a lesson or break → 📅 Add event here…; toolbar 📅 (key E); ☰ → Events; phone → More → Events. The Demo Timetable has examples.

## Tasks

1. **Break notes:** write, edit and clear notes on breaks and lunch, with and without a duty there, with 🔔 on and off. Do Enter, Esc and clicking away behave? Do notes survive undo/redo, sync, a backup restore and a page reload? Are long notes readable on hover?
2. **Repeats:** make one event of each kind (Once over several days, Pick dates, Weekly every 1 and every 2 weeks, Cycle day). Check a few weeks either side, holidays, a skipped letter and a schedule change (☰ → Edit schedule). Is every day right? Does "Delete just this day" remove only that day?
3. **Where in the day:** periods, breaks, several rows, Whole day (Keep and Replace) and At a time (including a time in a break and one before or after school).
4. **Replace:** on a lesson with a plan, a free period, a duty on a break and a unit lesson. Is the plan kept? Does ↪ Move plan to next lesson go to the right lesson and shift the rest without losing anything? Does Bump skip the replaced slot? Does ⌘Z undo each step?
5. **Old banners and weekday rules:** in a timetable made by an older version (or the NIST preset), are they listed in 📅 Events once, shown on the timetable once, and turned into a normal event when edited or deleted? Does an older copy of the app still show ones you haven't edited?
6. **Reminders:** break notes with 🔔, events with Always remind me, events at a clock time and a cancelled class. Right-click → 🔕 No reminder here still works?
7. **Phone, print and search:** the phone Day view (break rows always shown), lesson sheet (Add event here, Move plan, Remind me), Week view dots, and the event editor full-screen on a phone. Print a week with events and break notes in each print look. Does search find event titles and break notes?
8. **Themes:** a dark theme (Midnight or Chalkboard) and one with striped breaks: are chips, hatched cells and break notes readable?

## Out of Scope

- Period and time styles (brief 18), sync itself and Tasks, unless this release breaks them.
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A browser with devtools (to fake the date and time), print preview, and phone emulation (for example Pixel 7) or a real phone. `npm ci && npm test` for a code read.

## Output

`docs/review/report-19-v1230-events-playtest.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All eight tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/19-v1230-events-playtest` and the queue row says **Done (PR #n)**.
