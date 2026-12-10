# Report 18: Periods & Times Playtest

- **Brief:** [brief-18-v1220-periods-playtest.md](brief-18-v1220-periods-playtest.md)
- **Model:** Claude Sonnet 5.5 · **Effort:** Medium (the brief suggests High; this is a partial pass, see Could Not Check) · **Date:** 2026-12-10
- **Version reviewed:** v1.29.0 (current `main`, run locally with `npm run dev`)

## What I Checked

- Code read: `src/periods/format.ts`, `src/periods/NowMarker.tsx`, `look.ts` (Now defaults), and the Now and label code in `TimetableTable.tsx` and `PhoneDayView.tsx`.
- Playwright (Chromium) with a faked clock on the demo timetable (default Quiet classic look), Tue 8 Dec and Thu 10 Dec 2026, at 07:30, 08:50, 09:49, 09:50, 10:15, 12:00, 12:59, 13:00, 14:10, 15:00, 16:29, 16:30 and 18:00 (desktop 1300×850), and at 09:49, 10:15 and 12:29 on a Pixel 7 profile.
- Read the clock-format code (`clockText`) for noon, midnight and leading zero.

## Could Not Check

- Task 1 and 2 (all eight quick picks and every switch), task 5 (print preview of each pick and the three new themes), task 4 on screen in the lesson sheet, print and ID card, and task 7 beyond the default look. Print preview is not available to me here and the pass was limited to the Now marker, which is the part most likely to show wrong data.
- Sync of the clock format between devices.

## Findings

### 1. The default look shows no Now marker when today is on the right-hand page

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** Demo timetable, Quiet classic (the default), fake time Thu 10 Dec 2026, 09:49:30. Compare Tue 8 Dec at the same time.
- **Evidence:** On Tuesday (left page) the period label gets `pt-now-hl` and the chip "16 min", as the changelog says. On Thursday (right page, which has no period column) the only Now elements are `pt-now pt-now-o-off`, so nothing visible except the dark today-column outline. The default sets outline off, progress off and `labelPlace: 'period'` (`look.ts` ~l.126), and the label code only runs for the page that has the label column (`TimetableTable.tsx` ~l.340–375, `labels`). The changelog says the default marks the lesson happening now, so in a 5-day binder Thursday and Friday get nothing.
- **Suggested fix:** When the Now label goes in the period label and today is on the page with no label column, draw the chip (and the outline) in the lesson cell instead, or turn the lesson outline on in Quiet classic.

## Things That Worked

- Now marker timing (desktop): P1 (08:50–10:05) is marked from 08:50:30 to 09:50:30 and the label counts down correctly (09:49:30 shows 16 min, which is the time left rounded up); the break chip shows "10 min left" at 10:15:30 and "30 min left" at 12:00:30 (lunch 11:40–12:30); the marker moves to P3 at 12:59:30 and 13:00:30 and to P4 and ECA later; after 16:30 and before 08:50 nothing is marked. No reload was needed.
- Phone Day view matches the desktop: "NOW · 16 min left" at 09:49:30, break chips at 10:15 and 12:29 ("1 min left").
- `clockText` handles noon (12:00 → 12:00 pm), midnight (0:00 → 12:00 am) and leading zero for 12-hour formats correctly by reading the code.

## Questions for the Builder

- Is the Quiet classic default meant to show nothing for a lesson in progress on the right-hand page (finding 1), or should it follow the lesson cell?

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
