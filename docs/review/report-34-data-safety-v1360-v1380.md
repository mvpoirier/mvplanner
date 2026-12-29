# Report 34: Data Safety of v1.36.0 to v1.38.0

- **Brief:** [brief-34-data-safety-v1360-v1380.md](brief-34-data-safety-v1360-v1380.md)
- **Model:** Claude Opus 5.6 · **Effort:** Medium · **Date:** 2026-12-29
- **Version reviewed:** v1.38.1, `main` at `8be0bb5` (it holds v1.38.0 plus the small fixes of 29 December)
- **Not independent:** Claude wrote this code.

**In short:** the new features (days off, last year's lessons, offline copy) are safe: up to 14 random actions on each of 60 made-up timetables lost none of the teacher's own words. The losses found are around them. The important two are both in Class View: an open lesson there can put old words back over newer ones (finding 1), and words being typed there are lost if the page closes (finding 2).

## What I Checked

- **Code:** the engine files for last year's lessons, days off, schedule changes, bumping, units and sequences; the store's saving, locking and tab-sharing code; `ClassViewModal.tsx`; and the parts of `App.tsx` and `useLocalFileSync.ts` that save and load.
- **`npm test` and `npm run build`:** 429 of 429 tests pass and the build finishes.
- **A random test of my own (not committed):** 60 timetables, each with 120 of the teacher's lessons or unit tags and about 80% of last year's lessons, and up to 14 random actions each (some had nothing to act on and were skipped): bring across, days off added and removed (move or stay), blocked periods, the three bumps, moving a lesson, schedule changes, 1/3 sequences, unit tags, editing, *Keep* and *Remove all*. After every action the teacher's own words were counted.
- **The built site in Chromium** (1440 px, Bangkok time), with two tabs, reloads, the lock, and a small local web server that could go offline and change version.

## Could Not Check

- A real linked sync file, the Mac app, Safari, Firefox and a real phone. The sync part of finding 1 comes from reading the code.
- Storage that is really full.
- Pasting over and below was not in the random test.

## Task by Task

| Task | Result |
|---|---|
| 1. Last year, filling | Fine. Written lessons, notes and unit tags were never overwritten. Lessons that don't fit went to *Not placed* |
| 2. Last year, removing | Fine in every action tried. One very rare case: finding 4 |
| 3. The mark and other copies | Fine through a reload, a second tab and a full backup and restore (170 marks and 6 in *Not placed* before and after). *Saved versions* and the sync file store the same whole copy. Two texts with one code: finding 4 |
| 4. Days off | No plan lost with either choice. A note in a free period can end up on a class: finding 5 |
| 5. Offline copy | Fine. Words typed offline were kept, a new version loaded them, and **Update** kept the last words typed |
| 6. Damaged data, lock, two tabs | The lock on and off with an edit in the other tab: fine. Findings 1, 3 and 6 |
| 7. Left open overnight | Fine. The page moved to the new week when idle. It stayed put with a lesson or Class View open, and a half-typed note was still there. See finding 2 for what is not saved |
| 8. Undo | Fine. Bring, *Remove all*, *Keep all*, *Keep this week* and deleting from *Not placed* are one step each, and Undo put back exactly the same data, *Not placed* included. A day off is saved as one step (read in the code) |

## Findings

### 1. Class View puts old words back over newer ones, even when you typed nothing

- **Severity:** Must fix
- **Confidence:** Certain with two tabs; Likely with a sync file (read in the code)
- **Where:** `src/components/ClassViewModal.tsx`, `startEdit` and `commit` (`draft !== rawOf(editing)`)
- **Evidence:** a lesson clicked in Class View is copied into a draft. On closing, the draft is saved if it differs from the lesson **as it is now**, not as it was when opened. Steps:
  1. Lesson says *Original*. In tab 2, open Class View and click the lesson. Type nothing.
  2. In tab 1, change it to *Original + new words from the other copy*. It saves, and tab 2 loads it.
  3. In tab 2, press Esc. The stored lesson is *Original* again.

  The newer words are gone from both tabs, with no message, and *Saved versions* has no copy of them. `useLocalFileSync.ts` (`check`) loads a newer sync file when there are no unsaved changes, and an open draft doesn't count as one. So a laptop left with a Class View lesson open could undo what was written on another computer, then send the old words to the file. The binder and phone editors don't have this problem: they save as you type.
  This is older than v1.36.0.
- **Suggested fix:** save each keystroke, as the binder does (this fixes finding 2 as well). Or remember the words the draft started from: if the draft hasn't changed, save nothing; if both changed, keep both.

### 2. Words being typed in Class View are lost when the page closes, with no warning

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/components/ClassViewModal.tsx` (`draft`); `src/App.tsx`, the `beforeunload` and `pagehide` handlers
- **Evidence:** open Class View, click a lesson, type, then reload or close the tab. The browser doesn't ask and the words are gone. The *Your last words are saved when you close the tab* fix (v1.37.2) only knows about words already in the store. A note being typed with **+ Add** in the Notes panel goes the same way (no warning, no note).
- **Suggested fix:** save Class View as you type. For a new note, count an unsaved draft as an unsaved edit so that the browser asks, or keep the draft in local storage.

### 3. An edit held back by the lock in another tab is lost if that tab reloads before you unlock it

- **Severity:** Must fix by the brief's rule, but rare
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts`, `heldEdits` in `keepOtherTabsCopy` and `unlockWithPassphrase`
- **Evidence:** edit in tab 2 and turn the lock on in tab 1 before tab 2 has saved (about a quarter of a second). Tab 2 locks and keeps the edit in memory. Unlocking it there puts the copy in *Saved versions*, as intended. But after a reload of tab 2 the edit is gone: the browser didn't ask, the lock screen doesn't mention it and nothing is in *Saved versions*. **Update** takes the same path, because it only checks for a save error.
- **Suggested fix:** say on the lock screen that this tab holds unsaved changes, count held edits in `hasUnsavedEdits`, and don't reload for **Update** while there are any.

### 4. Two different texts can have the same code, so *Remove all* could take a lesson you edited

- **Severity:** Must fix by the brief's rule, but very unlikely
- **Confidence:** Certain
- **Where:** `src/engine/lastYear.ts`, `codeOf` and `isLastYear`
- **Evidence:** the code is the length plus a short hash, and small edits can match. *Test 2B* and *Test 3c* give the same code, and so do *Lab 1: density* and *Lab 3x density*. I tried 260,304 changes of two neighbouring characters in six short lesson titles, and 59 kept the code (about 1 in 4,400). Changing only digits, or only lower-case letters, never matched. The lesson then still looks like last year's and *Remove all* or ✕ takes it. Undo brings it back.
- **Suggested fix:** use a stronger code (for example two different hashes together), or clear the mark whenever a lesson's words are changed and keep the code as a second check.

### 5. A note in a free period can end up as another class's lesson after a day off

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/scheduleChanges.ts`, `moveLessonsWithClasses`; the question in `src/components/DayChangeDialog.tsx`
- **Evidence:** Demo classes, a note *Free note* on Tue 19 Jan P2, which is free. Add a day off on Thu 14 Jan. That period is now Y8 SCI and the note shows as its lesson. MVPlanner doesn't ask, because no class lesson moves. Remove the day off again and choose **Move Lessons**: the note moves to Mon 18 Jan P2, a Y8 SCI lesson, and not back to the free period. Nothing is lost, but the note is on the wrong day and class. When a class lesson lands on such a note, the note correctly goes to *Not placed*.
- **Suggested fix:** when a free period with a note becomes a class's lesson, count it in the question and send the note to *Not placed* (or the Notes list). The dialog should say what happens to notes in free periods: today it only mentions break notes, events and the Notes list.

### 6. Some damaged plans still give a blank page

- **Severity:** Should fix
- **Confidence:** Certain that the page is blank; how the data would get that way is unknown
- **Where:** `src/store/usePlannerStore.ts`, `isUsableBinder` and `normaliseWorkspace`
- **Evidence:** v1.37.1 says MVPlanner opens even when the saved plans are damaged. It does when a timetable has no periods or its days off are missing. It stays blank, with no way to download the data, when one lesson is empty (`null`) or has no `text`, when the classes are missing, when *Not placed* isn't a list, or when the look settings are missing. The plans are still in storage.
- **Suggested fix:** drop or repair single bad lessons, check these parts too, and add a page-level catch (a React error boundary) that offers the same download as the recovery message.

### 7. With two tabs open, the very last words can miss the save when the page closes at once

- **Severity:** Idea
- **Confidence:** Worth a look
- **Where:** `src/store/usePlannerStore.ts`, `persistNow(true)`
- **Evidence:** typing a word and reloading at once, with the browser's question answered instantly by the test: 3 of 8 were lost with two tabs open, and 0 of 8 with one tab. With the question answered after 0.6 seconds, as a person would, 0 of 8 were lost in both. It could matter where the browser doesn't ask, such as on a phone.
- **Suggested fix:** check whether a save already waiting in the queue holds up the closing one, and write the closing save without waiting for it.

## Questions for the Builder

- Edit schedule saves a *Saved versions* copy and then stores the timetable it worked out before that (`updateActiveBinder(() => plan.next)`). Could an edit from another tab or the sync file arrive in between? Holidays & overrides avoids this by working it out again at the moment of saving.
- *Remove all* also takes a lesson whose ink colour you changed but not its words, because only the words are compared. Is that intended?

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | Confirmed | Fixed in v1.38.2: Class View saves each keystroke. The note editor had the same fault and is fixed too |
| 2 | Confirmed | Fixed in v1.38.2: Class View as above; a note being typed is saved when the page closes, and the browser asks |
| 3 | Confirmed | Fixed in v1.38.2: lock screen message, the browser asks, and Update doesn't reload |
| 4 | Confirmed | Fixed in v1.38.2: a second code, and the mark goes when words change. Old marks still work |
| 5 | Confirmed | Fixed in v1.38.2 for Move Lessons: the note goes to Not placed and is counted in the question. Leave on Their Dates still leaves it |
| 6 | Confirmed | Fixed in v1.38.2: single lessons, Not placed and look settings are repaired; missing classes open the recovery message; anything else shows a page with a download |
| 7 | Confirmed | And more general: a closing page never finished the write. Fixed in v1.38.2 by finishing it at once: 0 of 8 lost with one tab and with two |

Answers: Edit schedule now works the change out again at the moment of saving. *Remove all* taking a lesson whose ink colour alone changed is intended: the words are still last year's.

Checked by Claude Opus 5.6 against v1.38.1, 29 Dec 2026. Fixes are built and tested, and go live after Mike's go.
