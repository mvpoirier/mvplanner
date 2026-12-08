# Brief 18: Periods & Times Playtest (v1.22.0)

**Effort:** High · **Suggested reviewer:** needs a browser with print preview (and a phone or phone emulation) · **Version to review:** v1.22.0 or later (live at https://mvpoirier.github.io/mvplanner/). **Start only when the ☰ menu shows v1.22.0 or later.**

## Goal

v1.22.0 lets each theme style the period column, bell times, breaks and a *Now* marker, adds eight quick picks and three new themes (Digital Clock, Departure Board, Clockwork), and adds a clock format (13:45 / 1:45 / 1:45 pm) to Edit schedule. Find anything that shows the wrong time or lesson as "now", breaks the layout, can't be switched off, or differs between the website, Mac app, phone view and print.

## Context

- `CHANGELOG.md` **[1.22.0]** and the *Periods & times* and *Edit schedule* lines of `README.md` (read these first).
- `src/periods/` (look.ts, format.ts, render.ts, NowMarker.tsx, usePeriodLook.ts), `src/components/PeriodsEditor.tsx`, `src/components/TimetableTable.tsx`, `src/components/phone/PhoneDayView.tsx`, `src/services/exporters/printSpread.ts`, `src/services/exporters/idCard.ts`, the Clock row in `src/components/EditScheduleModal.tsx`.
- In the app: ☰ → Look → Themes… → Edit → **Periods & times**; ☰ → Edit schedule → Clock. The Now marker only shows on today's date during a lesson: change the computer's clock, or use browser devtools to fake the time, to test it.

## Tasks

1. **Quick picks:** apply each of the eight. Does each match its preview tile? Does changing any setting afterwards keep the rest? Do Save, Reset to original, Export and Import keep the period look?
2. **Every switch:** turn each option on and off (label style, names, start/end/late/length, leading zero, colours incl. per-period custom, row heights, break style/times/icons/countdown, every Now marker option). Can everything be switched off cleanly? Does any text overlap or get cut off at small window sizes or with long period labels?
3. **Now marker accuracy:** at the start, middle and last minute of a lesson, in a break, before school, after school and on a non-school day. Are minutes left, *ends at*, the mm:ss countdown, amber in the last 5 minutes and *Next up* right? Does it move to the next lesson without a reload?
4. **Clock format:** 13:45, 1:45 and 1:45 pm on the timetable, phone Day view, lesson sheet, print and ID card. Is noon / midnight right? Does each timetable keep its own setting, and does it sync?
5. **Print:** print each quick pick and the three new themes with Light print, As on screen and Default look. Are dark screens printed on paper? Do rows by length still fit the page? No Now marker on paper?
6. **Phone view:** each quick pick on the Day and Week views. Does the time column fit, do names follow the setting, does the marker match the desktop?
7. **Plain Default:** with the original Default theme, is anything changed beyond the Quiet classic look described in the changelog?

## Out of Scope

- Break notes and events (a separate feature), sync itself, and themes features from v1.17.0 already covered by brief 13, unless this release breaks them.
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A browser with devtools (to fake the time) and print preview; phone emulation (for example Pixel 7) or a real phone. `npm ci && npm test` for a code read.

## Output

`docs/review/report-18-v1220-periods-playtest.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All seven tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/18-v1220-periods-playtest` and the queue row says **Done (PR #n)**.
