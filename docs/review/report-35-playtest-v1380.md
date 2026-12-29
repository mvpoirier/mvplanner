# Report 35: Playtest of To Plan and Last Year's Lessons

- **Brief:** [brief-35-playtest-v1380.md](brief-35-playtest-v1380.md)
- **Model:** Claude Opus 5.6 · **Effort:** Medium · **Date:** 2026-12-29
- **Version reviewed:** v1.38.1, `main` at `8be0bb5` (v1.38.0 plus the small fixes of 29 December)
- **Not independent:** Claude wrote this code.

**In short:** both features work and lost no lessons here, and the pages showed no errors. The one to fix first is on the phone: the *lessons from last year to check* bar sits on top of an open lesson, and its *Remove all* button can empty the lesson you are looking at (finding 1).

## What I Checked

The built site in Chromium, on Bangkok time, with two made-up timetables a year apart. Sizes: 1470, 1440, 1280, 1024, 768 and 720 px wide (720 is about 200% zoom on a laptop), and phone emulation at 360 and 430 px. The exports were compared by running the export code on the same timetable with and without the marks.

## Could Not Check

A real phone or tablet, Safari, a real screen reader, a real printer and the Excel app.

## Task by Task

| Task | Result |
|---|---|
| 1. To plan, the list | Right for 1, 2 and 4 weeks, by day and by class, around holidays, before the year and at its end. One detail: finding 6 |
| 2. To plan, opening | Fine in binder and grid views: the lesson opens ready to type and leaves the list once it has words. Phone: finding 7 |
| 3. Last year, the window | Fine for renamed classes, an archived timetable, a copy of the same year, no other timetable and few empty lessons. Finding 8 |
| 4. Last year, checking lessons | Keep, ✕, *Keep this week*, *Keep all*, *Remove all* and Undo all work. The bar and buttons: findings 1, 2, 3, 9 and 10 |
| 5. Class View | Fine. *Last year* tags and *Not placed* are clear |
| 6. Print and export | Fine. Print, Excel, CSV, calendar, Markdown, web page and class pacing came out the same with and without the marks |
| 7. Themes and sizes | Readable in the default look, Midnight, Terminal and High Contrast. The window fits at 360 px. Finding 3 |
| 8. Keyboard and screen reader | Windows and buttons can be reached and have names. Finding 4. A screen reader itself was not tried |
| 9. Privacy mode | Plan text is hidden. Finding 5 |
| 10. Wording | Plain and clear, apart from finding 8 |

## Findings

### 1. On a phone, the "to check" bar covers the open lesson, and its Remove all can empty that lesson

- **Severity:** Should fix (first)
- **Confidence:** Certain
- **Where:** the bar in `src/components/LastYear.tsx`; the phone's lesson sheet
- **Evidence:** at 360 and 430 px, bring lessons across, then open one. The bar lies over the sheet's ink, Bump, Unit, Notes and Clear buttons. Pressing the bar's *Remove all* there emptied the lesson that was open. Undo brings it back.

  ![The bar over an open lesson](shots/35/phone-bar-over-lesson.png)
- **Suggested fix:** hide the bar while a lesson sheet is open.

### 2. The message after bringing lessons across covers the bar's buttons

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** the message box and the bar in `src/components/LastYear.tsx`
- **Evidence:** for up to about 9 seconds the message covers *Remove all* at 1280 px, partly at 1440 px, and all three buttons at 1024, 768 and 720 px.

  ![The message over the bar](shots/35/message-over-bar-1024.png)
- **Suggested fix:** show the message above the bar.

### 3. The ✕ is still cut off on narrow screens

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/lastYear.css`, `.ly-tag` (no wrapping)
- **Evidence:** at 768 px (Monday column) and at 200% zoom the ✕ beside *Keep* is cut off, so v1.38.1's fix doesn't cover these sizes.

  ![Cut-off buttons at 768 px](shots/35/tablet-buttons-cut.png)
- **Suggested fix:** in narrow columns, drop the *Last year* label or let the row wrap.

### 4. After Keep or ✕ by keyboard, you start again from the top of the page

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** the Keep and ✕ buttons on a lesson
- **Evidence:** Tab to *Keep* and press Enter. The button goes and focus drops to the page itself, so the next Tab begins at the top. Checking 86 lessons this way isn't practical.
- **Suggested fix:** move focus to the next lesson's *Keep*, or to the lesson itself.

### 5. In Privacy mode, Keep and ✕ still show and work

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/privacy.css` hides `.cell-trash` but not `.ly-tag`
- **Evidence:** with Privacy mode on, ✕ removed a lesson whose words were hidden. The bar and the other plan buttons are off.
- **Suggested fix:** hide `.ly-tag` the same way.

### 6. After school, today still uses up a day of To plan

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/engine/toPlan.ts` (`left--`)
- **Evidence:** on Friday at 18:00, *Next school week* lists Monday to Thursday only.
- **Suggested fix:** don't count today once its lessons are over.

### 7. On a phone, a few steps need an extra tap or leave you in the wrong place

- **Severity:** Idea
- **Confidence:** Certain in emulation
- **Where:** the phone's To plan, lesson sheet and More tab
- **Evidence:** a lesson opened from To plan shows its sheet, but the cursor isn't in the text box. After bringing lessons across you stay on More, with only the message to see.
- **Suggested fix:** put the cursor in the text box, and go to the week of the first lesson brought.

### 8. The window says last year had no such class when the class only had no written lessons

- **Severity:** Should fix (small)
- **Confidence:** Certain
- **Where:** `src/components/LastYear.tsx`; `sourceBinders` in `src/engine/lastYear.ts` leaves out classes with no lessons
- **Evidence:** *School 2025-2026 has no class called Y11 CHEM*, though it does. Also, with nothing to bring, the greyed-out button reads *Bring 0 across*.
- **Suggested fix:** *School 2025-2026 has no written lessons for Y11 CHEM*, and a button without the 0.

### 9. Remove all and Keep all also act on Not placed, without saying so

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** the bar in `src/components/LastYear.tsx`
- **Evidence:** the bar counted 86 lessons to check, and *Remove all* also took the 6 in *Not placed*. Its message doesn't mention them. Both buttons act on every class. Undo restores everything.
- **Suggested fix:** *86 lessons from last year to check, and 6 not placed*.

### 10. Lessons with only a unit tag are skipped without a word

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `emptyLessons` in `src/engine/lastYear.ts`
- **Evidence:** a lesson with a unit tag and no words gets no lesson from last year, but To plan still lists it as unplanned. Leaving it alone is safe. The window just doesn't say why there is a gap.
- **Suggested fix:** one line in the window: *Lessons with a unit are left as they are.*

## Questions for the Builder

None.

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | Confirmed | Fixed in v1.38.2 |
| 2 | Confirmed | Fixed in v1.38.2 |
| 3 | Confirmed | Fixed in v1.38.2: very narrow columns show ✓ and ✕ |
| 4 | Confirmed | Fixed in v1.38.2 |
| 5 | Confirmed | Fixed in v1.38.2 |
| 6 | Confirmed | Fixed in v1.38.2 |
| 7 | Confirmed | Fixed in v1.38.2 |
| 8 | Confirmed | Fixed in v1.38.2 |
| 9 | Confirmed | Fixed in v1.38.2 |
| 10 | Confirmed | Fixed in v1.38.2 |

Checked by Claude Opus 5.6 against v1.38.1, 29 Dec 2026. Fixes are built and tested, and go live after Mike's go.
