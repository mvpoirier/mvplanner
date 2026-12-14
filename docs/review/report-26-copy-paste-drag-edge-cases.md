# Report 26: Copy, Paste and Drag Edge Cases

- **Brief:** [brief-26-copy-paste-drag-edge-cases.md](brief-26-copy-paste-drag-edge-cases.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-14
- **Version reviewed:** v1.30.5 (live `https://mvpoirier.github.io/mvplanner/` and `main` @ `39baec4`)

## What I Checked

- **Live Playwright playtest** on `https://mvpoirier.github.io/mvplanner/` (Demo Timetable) in headless Chromium at desktop width (`1440×900`) and Android phone touch emulation (`390×844`, `has_touch=True`).
- Tested single-lesson, single-day, and whole-week copy and paste (`Replace` vs `Add below`), copying days with blank earlier slots onto target days with fewer slots, copying with stars (`★`) and linked to-dos (`🔔`), pressing `Ctrl+Z` behind open modals (`PastePrompt` and `ClassViewModal`), drag-and-drop onto empty/occupied/task-only slots, OS clipboard fallback behavior, and touch long-press menus/toasts.
- **Source audit** of `src/engine/lessonClipboard.ts`, `src/components/LessonClipboard.tsx`, `src/components/TimetableTable.tsx`, `src/App.tsx`, `src/components/phone/PhoneDayView.tsx`, `src/components/phone/PhoneWeekView.tsx`, `src/components/phone/PhoneLessonSheet.tsx`, and `src/hooks/useLocalFileSync.ts`.

## Could Not Check

Two-profile File System Access API sync test with a real linked local file (headless Chromium cannot drive OS file pickers; sync and reload persistence were checked via IndexedDB reload and code review of `useLocalFileSync.ts`).

## Findings

### 1. Pasting a day or week drops a written lesson when an earlier slot of that class was blank and the target day/week has fewer slots

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/engine/lessonClipboard.ts:83-100` (`itemsFor`), `:136-142` (`planOnto`), `src/components/LessonClipboard.tsx:118-126`
- **Evidence:** Reproduced live on the Demo Timetable (`v1.30.5`): cleared Tue P1 and P3 (`Y8 SCI`), wrote `"Second SCI8 lesson only"` in Tue P4 (`Y8 SCI` 2nd lesson → `nth: 1`), copied Tue, and pasted onto Mon (where `Y8 SCI` meets once at P2 → `slots.length === 1`). Because `slots?.[item.nth]` evaluated to `undefined`, paste wrote nothing and falsely toasted: `"None of the copied classes meet on this day."` The same silent skip occurs on week paste whenever a target week has fewer writable slots for a class (e.g., due to a holiday or Replace event) and an earlier slot in the copied week was blank.
- **Suggested fix:** When `slots[item.nth]` is out of bounds on a day or week paste, fall back to the first unused writable target slot for that class (packing written lessons into available slots) instead of silently dropping them, and only show `"None of the copied classes meet..."` when the class has zero writable target slots.

### 2. `⌘Z` / `Ctrl+Z` (and Redo) fires behind open modals including `PastePrompt` and `ClassViewModal`

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/App.tsx:411-416` (executes before `if (isModalOpen() || activeEdit) return;` at line 425)
- **Evidence:** Reproduced live: (a) pasted onto occupied Thu P1 to open `PastePrompt` (`role="alertdialog"`), pressed `Ctrl+Z` — undid the previous edit *behind* the open dialog while `PastePrompt` stayed visible with stale pending writes; (b) opened `Class View` and pressed `Ctrl+Z` — toasted `"Undid last edit."` while the modal remained open (the same applies behind `EditScheduleModal`, `EventEditor`, `SetupWizardModal`, and `ClearLessonsModal` whenever focus is outside an input/textarea).
- **Suggested fix:** Guard `undo()` / `redo()` with `if (isModalOpen()) return;` (and cancel/close `PastePrompt` if the underlying binder changes).

### 3. Choosing `Replace` on paste silently keeps the old lesson's `★` star, `circled`, `strike`, `pinNote`, `unit`, linked tasks, and `reminderSkips` without saying so

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/lessonClipboard.ts:178-183` (`applyPaste`), `src/components/LessonClipboard.tsx:96-100`
- **Evidence:** Reproduced live: copied plain Mon P1 and pasted with **Replace** onto Thu P1 (which was starred `★` with a 🔔 linked to-do). The newly pasted text inherited the old `★` (`★ Double-click any lesson...`) and kept the task badge; the toast said only `"Lesson pasted. Ctrl+Z to undo."` If an old lesson had `strike: true` (crossed out), `circled: true`, or `pinNote: true`, replacing it crosses out or circles the newly pasted plan too. In addition, `Add below` keeps `old.ink` and ignores the copied `ink`.
- **Suggested fix:** On `Replace`, clear text-specific formatting flags (`star`, `circled`, `strike`, `pinNote`) alongside `seqFrom` (or copy them from the source lesson), keep `unit`/linked tasks/reminder slot settings, and mention kept unit tags or reminders in the Replace prompt or toast.

### 4. Touch/phone toasts still say `"right-click"` on Copy week and show `Ctrl+Z` / `⌘Z` after paste or drag

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/LessonClipboard.tsx:64, 93, 99, 153`
- **Evidence:** Reproduced live in Android touch emulation (`390×844`, `has_touch=True`): long-pressing a lesson and choosing `Copy the whole week` showed `"This week: 12 lessons copied. Turn to another week, right-click a lesson and choose Paste week here."` Line 64 uses case-sensitive `.replace(/Right-click/g, 'Hold')`, missing lowercase `"right-click"` on line 93. Lines 99 and 153 always append `${modKey()}Z to undo.` even on touch devices.
- **Suggested fix:** Replace `right-click` case-insensitively (preserving initial case), and omit or adapt `${modKey()}Z to undo.` on touch devices.

### 5. Drag-and-drop cannot start from a lesson that has only a linked to-do, mislabels swaps onto task-only slots as `"moved"`, and leaves `reminderSkips` and pinned-note `sourceCellKey` behind

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/lessonClipboard.ts:195-196` (`canMoveLesson`), `:203-216` (`moveLesson`), `src/components/TimetableTable.tsx:449`, `src/components/LessonClipboard.tsx:149-153`
- **Evidence:** `canMoveLesson` checks `hasWords(plan) || !!plan.unit` (ignoring linked tasks), so a slot with only a linked to-do cannot be dragged. `dropLesson` (line 149) checks `swapped` using only `text`/`unit`, so dragging onto an empty slot that holds a to-do silently moves that to-do back to `fromKey` via `remapTaskLessons` while toasting `"moved"` instead of `"swapped"`. Meanwhile `reminderSkips` (in `useReminderPrefs`) stay on the old cell key, and a pinned note's `sourceCellKey` in `binder.tasks` is not remapped.
- **Suggested fix:** Include linked tasks when deciding `canMoveLesson` and `swapped` (or mention when a linked to-do was moved back), remap `reminderSkips` on drag, and confirm whether pinned-note `sourceCellKey` should follow a moved lesson.

### 6. `⌘V` / `Ctrl+V` silently ignores MVPlanner's copied lesson/day/week if writing to the OS clipboard was blocked

- **Severity:** Should fix
- **Confidence:** Likely
- **Where:** `src/components/LessonClipboard.tsx:74, 111-115`
- **Evidence:** `remember()` ignores `navigator.clipboard.writeText(plain)` failures (`.catch(() => {})`). If clipboard write is denied/blocked and the OS clipboard still holds unrelated text, pressing `⌘V` / `Ctrl+V` sees `text !== plain.trim()` and constructs an external text clip instead of pasting `own` (whereas right-click → Paste still pastes `own`).
- **Suggested fix:** Track a boolean for whether `writeText` succeeded before letting differing OS clipboard text override `own`.

### 7. Phone view copy/paste gaps: no long-press menu on break rows or in Phone Week view, no Copy/Paste inside `PhoneLessonSheet`, and no touch drag

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/components/phone/PhoneDayView.tsx:171-200`, `src/components/phone/PhoneWeekView.tsx:107-124`, `src/components/phone/PhoneLessonSheet.tsx`
- **Evidence:** Verified live in `390×844` touch emulation and in source: long-press `CellMenu` works on Phone Day lessons and free slots, but break rows and Phone Week tiles have no long-press menu, `PhoneLessonSheet` has no Copy/Paste buttons, and there is no touch drag-and-drop.
- **Suggested fix:** Add Copy/Paste actions inside `PhoneLessonSheet` (and optionally long-press menus on break rows and Phone Week view) so phone teachers do not have to discover long-press only on Day lessons.

## Questions for the Builder

- On `Replace`, should `star`, `circled`, and `strike` be cleared along with `seqFrom`, or copied from the source lesson?
- Should pinned notes' `sourceCellKey` follow a dragged lesson when it moves to another slot of the same class?

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
| 6 | | |
| 7 | | |
