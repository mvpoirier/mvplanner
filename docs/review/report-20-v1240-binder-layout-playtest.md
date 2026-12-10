# Report 20: Binder Layout Playtest

- **Brief:** [brief-20-v1240-binder-layout-playtest.md](brief-20-v1240-binder-layout-playtest.md)
- **Model:** Claude Sonnet 5.5 · **Effort:** Medium (the brief suggests High; this is a partial pass, see Could Not Check) · **Date:** 2026-12-10
- **Version reviewed:** v1.29.0 (current `main`, run locally with `npm run dev`; the layout is the v1.24.0 one)

## What I Checked

- Playwright (Chromium) screenshots and layout measurements of the Demo Timetable in the default look, Slim period column, at 1280×720, 1920×1080, 1024×768, a tablet 820×1180 and 640×360 (the size of a 1280×720 screen at 200% zoom). I measured sideways overflow and cells whose text is taller than the cell, and looked at each screenshot.
- Today's outline, Day pills, the week number and progress bar, the period column with the late finish time, break and lunch rows, break notes, events and the right-hand page.

## Could Not Check

- Task 3 (Wide column, reload and .json backup), task 5 (print in A4 and Letter), and task 2 with 4, 6 and 8 periods, long names or a 6- or 10-day cycle. I did not change the demo timetable.
- Task 1 on four themes: only the default look was seen, no dark theme.
- Finding things (task 4) beyond what is visible in the screenshots.

## Findings

### 1. Between about 820 and 1100 px wide the toolbar icons overlap the search box

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** binder view at 1024×768 and 820×1180 (not at 1280).
- **Evidence:** the search box is drawn under the eight toolbar icons: at 1024 the "Search lessons, notes, dates…" text and the Ctrl+K badge are covered, at 820 only "Search" and part of "K" show. The icons also sit on top of the sync pill's row. Screenshots `lay-1024x768.png` and `lay-820x1180.png` (not committed; steps above reproduce them).
- **Suggested fix:** Let the search box shrink to an icon, or wrap the toolbar to a second row, below about 1100 px.

### 2. The slim period column cuts break names, break times and the last time

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** 1024×768 and 820×1180: left page, BREAK 1, BREAK 2 and LUNCH rows and the last row.
- **Evidence:** "BREAK 1" shows as "BRE…" or "BR…", the break times are cut ("10:05–10:2", "11:40–12:3"), the late finish "(10:10)" loses its first bracket ("10:10)") at 820, and the last row's end time (16:30) sits under the page-curl corner so it reads "1·:30". At 1280 all of these are fine.
- **Suggested fix:** Give the slim column a minimum width in pixels (or drop the break times first when narrow) and keep the page curl clear of the last row.

### 3. At 200% zoom on a 1280×720 screen (640×360 px) the title and day names are cut

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** 640×360.
- **Evidence:** the title shows "DEMO T…", the day names read "Mon 7…" and "Wed 9…", cells are narrow with wrapped text and the ring holes overlap the right page. The page scrolls (`main.desk-stage` is 711 px tall for 360 px), so nothing is lost, but it is hard to read.
- **Suggested fix:** Below about 700 px, switch to the phone layout or stack the two pages, as the tablet width almost does.

## Things That Worked

- 1280×720 and 1920×1080 look right: period names and times, Day A to E pills, the week number with its progress bar, today's outline around Thursday, the break countdown ("19 min left" on the duty row), events, break notes and the Assembly hatch all line up, and the left and right pages have the same row heights.
- No sideways page scroll at any size tried, and no cell clipped text at 1280, 1920, 1024 or 820.

## Questions for the Builder

- Is the 5-day binder expected to be used below about 1100 px wide (a tablet)? If so, findings 1 and 2 matter more.

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
