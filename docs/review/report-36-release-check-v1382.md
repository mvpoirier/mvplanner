# Report 36: Release Check of v1.38.2

- **Brief:** none. A check of today's releases, asked for in Mike's Workflow HQ project (29 Dec 2026).
- **Model:** Claude Opus 5.6 · **Effort:** not shown in the session · **Date:** 2026-12-29
- **Version reviewed:** `main` at v1.38.2 (PR #165)
- **Not independent:** Claude wrote this code.

**In short:** Class View now keeps what is typed, in every way I tried to lose it. The finding to fix first: **Edit Schedule** still turns a free-period note into the new class's lesson.

## What I Checked

- The whole v1.38.2 diff.
- The built app in Chromium: words typed in Class View survive closing at once; a lesson left open in an old tab no longer overwrites newer words from another tab; the caret stays put when typing in the middle; a half-typed note is saved on a reload, once only, also after choosing Stay.
- Three small scratch tests of the store and the schedule engine (findings 1 to 3).

## Could Not Check

- The lock screen messages in a browser, a real sync file, the Mac app, Safari and a phone.
- I did not run the full `npm test`.

## Findings

### 1. Edit Schedule still turns a free-period note into the new class's lesson

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `planScheduleChange` in `src/engine/scheduleChanges.ts`
- **Evidence:** A note typed in a free period (Day A, Period 3), then Period 3 given to PHY12 in Edit Schedule. The slot shows the note as PHY12's lesson, and nothing is reported as unplaced. v1.38.2 fixed the same thing for days off with `freeNotes`, but this path does not pass it.
- **Suggested fix:** treat notes from free periods the same way here as in the day-off path, or tell the teacher which notes moved.

### 2. A damaged Not Placed item is deleted without a word, even when its text is readable

- **Severity:** Should fix, rare
- **Confidence:** Certain
- **Where:** `repairBinder` in `src/store/usePlannerStore.ts`
- **Evidence:** A Not Placed lesson with the text "Good lesson" and no `wasKey` was removed when the binder was repaired. So was one with a unit but no text. Damaged lessons in the timetable are repaired instead.
- **Suggested fix:** keep any item that still has text or a unit, filling in what is missing, and count what had to be dropped in the repair message.

### 3. Emptying a lesson in Class View loses its ink colour

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** Class View, saving on every key
- **Evidence:** Delete all the words of a red lesson, then type again: it comes back in pencil, and `seqFrom` is lost too. The binder already did this; Class View does since it saves on every key.
- **Suggested fix:** keep the colour until the box is left empty.


## Questions for the Builder

None.

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | Confirmed | Fixed in v1.38.3: the note goes to *Not placed* and is counted in the summary, as with days off |
| 2 | Confirmed | Fixed in v1.38.3: an item with words or a unit is kept and what is missing is filled in. Only items with neither are dropped, so there is nothing to report |
| 3 | Confirmed | Fixed in v1.38.3 in Class View, the binder and on the phone: the ink stays until you leave the lesson |

Checked by Claude Opus 5.6 against v1.38.2, 29 Dec 2026. Fixes are built and tested, and go live after Mike's go.
