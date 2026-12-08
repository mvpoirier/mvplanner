# Brief 20: Binder Layout Playtest (v1.24.0)

**Effort:** High · **Suggested reviewer:** needs a browser with print preview · **Version to review:** v1.24.0 or later (live at https://mvpoirier.github.io/mvplanner/)

## Goal

v1.24.0 redesigned the binder pages: a slim period column, no period column on the right page, one header row with Day pills, a new today outline, and the title, sync pill and ⚙ Settings moved. Check that nothing became harder to read, find or print, on every theme and timetable shape a teacher might have.

## Context

- `CHANGELOG.md` **[1.22.0]** (Periods & times styles) and **[1.24.0]**, and the binder part of `README.md`.
- In the app: the binder view, the theme editor's **Periods & times** (Slim / Wide period column), **⚙ Settings**, the sync pill, and **Print / Export** (P).
- `docs/review/check-04-10-v1160.md` finding 6.1 (print clipping with 5 or 6 periods) is known and still open: say whether the new layout makes it better or worse, but don't re-report it.

## Tasks

1. **Reading the page:** with the Demo Timetable and a clone, check period names and times (including a second bell schedule's end time), Day A/B/C pills, the week number and progress bar, and today's outline, on at least four themes (two light, two dark).
2. **Different timetables:** 4, 6 and 8 periods; long period names; a 6- or 10-day cycle; breaks, lunch and duties; events and break notes from v1.23.0. Does anything overlap, cut off or misalign between the left and right page?
3. **Slim and Wide:** switch the period column both ways. Does everything still line up, and does the choice stick after a reload and through a .json backup?
4. **Finding things:** can a teacher still find the menu (now ⚙ Settings), the sync pill, undo and redo, search and the toolbar buttons? Note anything that moved somewhere unexpected.
5. **Print:** binder print in A4 and Letter, light print and as on screen, with 4, 5 and 6 periods. Do both pages match the screen layout, and do Thursday and Friday line up with Monday to Wednesday?
6. **Window sizes:** a small laptop (1280 × 720), a large screen, 200% zoom and a tablet width.

## Out of Scope

- The phone view (brief 16 covered it).
- Findings already in `check-04-10-v1160.md`, `check-11-13-v1211.md` or `check-12-16-v1240.md`, unless the new layout makes them worse.
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A desktop browser with print preview. Screenshots help the builder check each finding.

## Output

`docs/review/report-20-v1240-binder-layout-playtest.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All six tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/20-v1240-binder-layout-playtest` and the queue row says **Done (PR #n)**.
