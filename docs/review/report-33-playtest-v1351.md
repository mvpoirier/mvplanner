# Report 33: Playtest of v1.34.4 to v1.35.1

- **Brief:** [brief-33-playtest-v1351.md](brief-33-playtest-v1351.md)
- **Model:** Claude Opus 5.6 · **Effort:** Medium · **Date:** 2026-12-24
- **Version reviewed:** v1.35.1 (`main` @ `a4b6b7a`, built and run locally)
- **Not independent:** Claude also built these features.

**In short:** no Must fix. 14 Should fix and 3 Ideas. Most of what was built works; the gaps are in cloning (dates and old units), what the exports leave out, and where the backup card sits.

## What I Checked

The production build in Chromium (Playwright), clock in Bangkok, with a made-up timetable copied from the demo (a winter break, events, notes from before and after the year, one planned unit, a schedule change on 1 March). Desktop at 1470 × 956, 1280 × 800, 1280 × 640 and 900 × 800; Pixel 7 emulation at 320, 360, 390 and 430 px. I downloaded the Excel, calendar, web page and Markdown files, and turned the whole-year print into a PDF (91 pages) and looked at eight of its pages. Date rules, calendar files, pasting and exports were also run directly on test data. All 364 unit tests pass.

| Task | Result |
|---|---|
| 1. Exports | **Findings 3, 4, 5, 6 and 15.** Fine: a replaced lesson shows the event in the calendar file; events and notes on break rows are there; notes from before and after the year are at the end of the whole-year print, CSV, Markdown and web page, and not in a one-week export or on blank pages. |
| 2. Calendar import | **Findings 7, 8 and 16.** Fine: weekly, fortnightly, monthly ("2nd Monday", both ways of writing it), last day of the month, daily and yearly repeats; days taken out, moved or cancelled; times given in UTC; ending at midnight; the message naming repeats it can't follow. The tick-all box ticks and clears every date. |
| 3. Edit schedule | **Finding 9.** Fine: the preview names the later change with its date, and Undo puts the timetable back exactly as it was. |
| 4. Print quick picks | **Findings 6, 10 and 17.** Fine: each pick chooses the right weeks on nine dates (before the year, first day, weekends, in a holiday, after the year). Binder pages first open on this week, other formats on the whole year. |
| 5. Clone | **Findings 1, 2 and 11.** Fine: with the box unticked no student names, seating or groups come along; ticked, they do. No lessons, notes, events, holidays or schedule changes come along. |
| 6. Backup reminder | **Finding 12.** Fine: it appears with ten or more plans and no sync file; Download, Link Sync File, Later (quiet for a week, also after a reload), Don't Remind Me and the switch in Settings all work. |
| 7. Review 30 fixes | 10 of the 11 hold (**finding 13** is about the new Undo button in fix 6). Phone: event names on the Week tab are blurred and gone from labels; archive message says "Tap Undo". Desktop: the list scrolls while dragging, last place works, Esc cancels; Undo and Redo grey out and show ⌘ on a Mac; Seating, Groups and Class lists open in Privacy Mode; pasting onto fewer lessons kept the order in all 7 cases tried. The archive day, the interrupted touch drag and the README were checked by reading only. |
| 8. Phone headings | **Finding 14.** Fine in teaching weeks at 360, 390 and 430 px. |

## Could Not Check

- Files really exported from Google, Apple or Outlook Calendar: I wrote test files in their styles.
- The Excel file in Excel itself: I checked that the notes sections and events are inside it, and read the rows through the CSV, which the same code builds.
- A real phone, Safari, a printer, the installed Mac app and a linked sync file.

## Findings

### 1. A cloned year starts on the wrong weekday

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** Timetables → Clone → Make New Year; `src/engine/cloneBinder.ts`, `nextYearOf`
- **Evidence:** the year is raised by one and the day and month stay the same, so weekdays slip. A timetable that starts on Monday 17 Aug 2026 becomes one that starts on **Tuesday** 17 Aug 2027: Monday of week 1 is blank, Tuesday is Day A and the last day is a Sunday. On a five-day cycle every class is then on the wrong weekday from the first week. The shelf's Clone never shows the dates, and Edit schedule says the first day can't be changed. The wizard has the same dates but lets you correct them in step 2.
- **Suggested fix:** move the dates by 364 days, as `createNistBinderForYear` already does ("a whole number of weeks so weekdays still line up"). Also show the three dates in the Clone box so they can be changed.

### 2. Last year's planned units come along when you clone

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/cloneBinder.ts` (`units` stays in `...rest`)
- **Evidence:** I cloned a timetable with one unit, "U5 Waves". In the new, empty year Class View lists "U5 · Waves · 2 lessons · starts —", and the unit planner's rule suggests U6 as the first unit. The Clone box says lessons stay behind.
- **Suggested fix:** start the new year with `units: {}`.

### 3. The Markdown copy leaves out events that sit on a lesson

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/services/exporters/archiveExporter.ts`, `generateMarkdownArchive` (`label` is the class code, or the events only if there is no class)
- **Evidence:** "Visitor, Lab 2" on Thursday P1 (keeping the Y10 PHY lesson) is on the page, in print, the calendar file, the CSV and the web page, but nowhere in the Markdown file.
- **Suggested fix:** list the class and then its events, as the web page does. "(Override: Whole day trip)" after "(Whole day trip)" also says the same thing twice.

### 4. The calendar file leaves out the place of a Replace event when there is no class under it

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/services/exporters/icsExporter.ts`, the `place` line
- **Evidence:** a whole-day Replace event at "Zoo" makes nine calendar entries. Only the three on top of a class have the place; AM, both breaks, lunch, a free period and ECA have none. `slot.events` does not hold the Replace event, and `replacedBy` is used only when a class is cancelled.
- **Suggested fix:** use `slot.replacedBy?.place` first, then the room or the other events' place. One entry for a whole-day event would also be easier to read than nine.

### 5. In print, a replaced lesson's text is squeezed side by side at the top

- **Severity:** Should fix
- **Confidence:** Certain (seen in the PDF)
- **Where:** `src/services/exporters/printSpread.ts`, `.slot-center` and the `pt-evrep` block
- **Evidence:** on screen the event's name is centred with "Lesson cancelled · Y12 PHY · Zoo" under it. On paper the two are next to each other at the top of the box: "Whole day tripZoo" runs together, and "Assembly" breaks onto two lines beside "Lesson cancelled".
- **Suggested fix:** give `.pt-evrep` `flex-direction: column`, and centre it in the box (`height: 100%` has no effect inside these table cells).

### 6. The extra notes pages are not counted, and the first is on the back of a sheet with the wrong margin

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/ExportStudioModal.tsx` (page counts), `src/services/exporters/printSpread.ts` (`extra-notes` is always `recto`)
- **Evidence:** a whole-year print said "89 A4 pages" in the window and the message, and made 91. Page 90, "Notes Before the Year", is the back of a sheet, so its wide punch margin should be on the right; it is on the left, and the holes would go through the 10 mm side.
- **Suggested fix:** add "plus notes pages" to both counts. Start each extra section on a front page, or give left and right pages their own margins with `@page :left` and `@page :right`.

### 7. Import marks a different event as "Already in" when the dates match

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/services/calendarImport.ts`, `buildPreview`
- **Evidence:** with Winter Break (28 Dec to 8 Jan) in the timetable, a file's "Teacher training" on the same dates shows "Already in" and is left unticked. Likewise a "National Holiday" on the day of a "Sports Day" banner, so a no-school day could be missed. The rule accepts matching dates **or** a matching title. The other way round, an imported event that you later edited is offered as New again, because only `exceptions` are searched, not `events`.
- **Suggested fix:** call it "Already in" only when the title matches, or both are no-school days on the same dates. Otherwise keep it New, perhaps with "same day as Sports Day". Look in `events` too.

### 8. An all-day event that gives its length instead of an end date comes in as one day

- **Severity:** Should fix
- **Confidence:** Certain for the code; how common such files are is a guess
- **Where:** `src/services/calendarImport.ts`, `readIcs` (only `DTEND` is read)
- **Evidence:** "Half Term" with `DTSTART;VALUE=DATE:20261012` and `DURATION:P5D` is previewed as Monday 12 October only. The calendar standard allows either form. With no warning, the cycle would run on through four days off.
- **Suggested fix:** when there is no `DTEND`, work the end out from `DURATION`.

### 9. The schedule preview doesn't warn about events that lose their cycle day when a later change goes

- **Severity:** Should fix
- **Confidence:** Certain (run on test data)
- **Where:** `src/engine/scheduleChanges.ts`, `orphanedEvents` (only worked out when `cycleChanged`)
- **Evidence:** a change on 1 March moves to a six-day cycle, and "Day F club" repeats on Day F. An earlier change on 11 January that keeps A–E replaces the March one, so Day F never happens again. The preview names the March change but not the club, because the cycle is the same as it was on 11 January.
- **Suggested fix:** compare the event's days with every letter still in use in the new timetable, whether or not the cycle changed on that date.

### 10. Binder pages open on this week only the first time

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/ExportStudioModal.tsx`, `range` (the window stays loaded after it closes)
- **Evidence:** choose Whole Year, close the window and press P again: binder pages open on Whole Year, 89 pages. It stays that way until a reload or a change of timetable. The chosen weeks are also kept as numbers, so "This Week" chosen on Friday is last week on Monday.
- **Suggested fix:** clear `range` each time the window opens.

### 11. In the setup wizard, the Clone Previous Year list opens out of sight

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/SetupWizardModal.tsx`, the `cloneMenuOpen` list
- **Evidence:** at 1470 × 956 only the top edge of the list shows above the footer. You have to scroll inside the window to find the timetables and the student names box. The box is also **under** the timetables, and clicking a timetable starts the clone at once, so it is easy to miss. A tick stays on after you close the wizard, so the next clone would bring names again.
- **Suggested fix:** show the list in the page like the shelf's Clone box: the names box first, then the timetables. Clear the tick when the wizard opens.

### 12. The backup card covers lessons you may want to write in

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/BackupReminder.tsx`
- **Evidence:** at 1470 × 956 it sits over the bottom left of the binder: all of Monday's ECA and part of Monday's and Tuesday's P4 and Tuesday's ECA. At 900 px wide it covers most of P4 and ECA for Monday and Tuesday and part of Wednesday. On a 390 px phone it takes 162 px of the Day tab, over the lessons, though never the tabs at the bottom. It stays until you answer it.
- **Suggested fix:** a slim bar above the binder that pushes the page down, or a small line by the "Not synced" button that opens the card. Leave room at the end of the phone list so the last lesson can scroll clear of it.

### 13. The message's Undo button takes back your latest change, not the one it names

- **Severity:** Should fix (nothing is lost for good: Redo brings it back)
- **Confidence:** Certain
- **Where:** `src/App.tsx`, the message's Undo button
- **Evidence:** I deleted a note, typed "NEW LESSON" in Tuesday P4 straight away, and pressed Undo on the message, which still said "Mark circuits test deleted". The new lesson went and the note stayed deleted. The message lasts about three seconds, so it takes quick work.
- **Suggested fix:** hide the message's Undo button (or the message) as soon as another change is saved.

### 14. Phone headings are still cut off in holidays, and at 320 px

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/phone/PhoneApp.tsx`, `header`; `src/components/phone/phone.css`, `.ph-htitle`
- **Evidence:** in the winter break the Week tab reads "Non-Teaching Week · Wint…" at 320 to 430 px, and the Day tab "Winter Break · Non-Teaching Week ·…" up to 390 px, naming the break twice. At 320 px a teaching day reads "Day D (D19) ·…", so the week number is missing. Also at 320 px, a break with a long event runs to the edge of the screen.
- **Suggested fix:** in a holiday use the break's name alone ("Winter Break"), on both tabs. At 320 px drop "(D19)" or put "Week 19/42" in the second line.

### 15. Small gaps in the Excel and CSV files

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/services/exporters/xlsxExporter.ts`, `buildFinalSheetRows`
- **Evidence:** a plan you wrote in a lesson that an event then replaced is left out (the calendar and Markdown files keep it). Notes in a week's NOTES column keep their `**` marks, while the new sections at the end show the words plainly.
- **Suggested fix:** add the plan under "[Whole day trip]", and use `exportText` for the weekly notes too.

### 16. The tick-all box also ticks dates that are already in

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/components/CalendarImportModal.tsx`
- **Evidence:** the file opened with 13 of 14 dates ticked and the top box empty. One press ticked all 14, including the "Already in" one, which would then be added twice; clearing everything took a second press. The box looks the same for "some" as for "none".
- **Suggested fix:** let it tick only New dates, and show a dash when some are ticked.

### 17. The week and paper boxes still show for a full backup, and the week boxes for the ID card

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/components/ExportStudioModal.tsx`
- **Evidence:** the new quick picks are hidden for these two formats, but From week and To week stay and do nothing. On Full backup this could suggest that only those weeks are saved.
- **Suggested fix:** hide them in the same cases as the quick picks.

## Questions for the Builder

- An event or a note on a no-school day (for example a staff meeting in the winter break) doesn't show on the page, in print, or in the calendar, CSV and Markdown files; only the web page copy has it. The code says one-off events "show on any day". Is hiding them meant? If so, the event window could say so when you pick such a day.

## Builder's Check (Filled In by the Builder)

Checked 2026-12-24 by Claude (Opus 5.6) by reading the v1.35.1 code. All 17 were fixed in v1.35.2 (Mike's choice).

| # | Verdict | Reason |
|---|---|---|
| 1 | Confirmed | `nextYearOf` keeps the day and month; `createNistBinderForYear` moves by 364 days. |
| 2 | Confirmed | `units` is copied through `...rest`. |
| 3 | Confirmed | The label is the class code or the events, never both. |
| 4 | Confirmed | `resolveSlot` keeps a Replace event out of `events`, and `replacedBy` is only read for a cancelled class. |
| 5 | Confirmed | `.slot-center` is a flex row with no column direction. |
| 6 | Confirmed | The counts ignore the extra section, and it is always `recto` although page 90 is a back. |
| 7 | Confirmed | Matching dates alone count as a duplicate, and `events` is not searched. |
| 8 | Confirmed | `DURATION` is never read. |
| 9 | Confirmed | `orphanedEvents` is empty unless the cycle changes on that date. |
| 10 | Confirmed | `range` is never cleared. |
| 11 | Confirmed | By reading; the wizard list and its tick are as described. |
| 12 | Confirmed | Seen in the builder's own screenshot too. |
| 13 | Confirmed | The button runs a plain `undo()`. |
| 14 | Confirmed | `formatWeekHeading` gives "Non-Teaching Week · …" after the break's name. |
| 15 | Confirmed | A replaced lesson's row holds only the event, and week notes skip `exportText`. |
| 16 | Confirmed | It ticks every row inside the year. |
| 17 | Confirmed | Only the quick picks are hidden. |

The question: hiding events and notes on no-school days was not a deliberate choice. Mike chose to show them, from v1.35.2.
