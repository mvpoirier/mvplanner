# Report 29: Recheck of the Review Fixes in v1.30.2 to v1.30.4

- **Brief:** [brief-29-review-fixes-recheck-v1304.md](brief-29-review-fixes-recheck-v1304.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-14
- **Version reviewed:** v1.30.5 (live `https://mvpoirier.github.io/mvplanner/` and `main` @ `39baec4`)

## What I Checked

Live Playwright checks in headless Chromium on `https://mvpoirier.github.io/mvplanner/` (`v1.30.5`) plus full source audit of the `v1.30.2`–`v1.30.4` fixes across `src/engine/events.ts`, `src/components/TimetableTable.tsx`, `src/components/EventBits.tsx`, `src/components/phone/PhoneLessonSheet.tsx`, `src/components/phone/PhoneDayView.tsx`, `src/hooks/useLocalFileSync.ts`, `src/services/localFileSync.ts`, `src/components/privacy.css`, `src/services/deviceNames.ts`, `src/components/ClassroomToolsModal.tsx`, `src/store/usePlannerStore.ts`, `src/engine/clearLessons.ts`, `src/services/savedVersions.ts`, `src/engine/scheduleChanges.ts`, `src/components/EditScheduleModal.tsx`, `src/index.css`, `src/themes/themes.css`, `src/themes/render.ts`, `src/components/NowMarker.tsx`, `src/components/RemindersDrawer.tsx`, `src/engine/todayAgenda.ts`, `src/components/tools/RandomTab.tsx`, and `src/components/SetupWizardModal.tsx`.

| Brief Task | Outcome | Notes |
|---|---|---|
| 1. Move plan to next lesson (`v1.30.2`) | **Failed / Partial** | Engine `hasTask` check exists, but all 3 UI buttons still omit `hasTask`, and task-only last-slot bump duplicates existing plan (Findings 1–2) |
| 2. Sync conflict "Keep this device's copy" (`v1.30.2`) | **Passed (code-verified)** | `useLocalFileSync.ts:738-741` saves `theirs` via `saveVersion(theirs, 'before-restore', passphrase())` before `writeNow()` |
| 3. Privacy Mode tooltips (`v1.30.2`) | **Failed / Partial** | Break tooltips fixed (`TimetableTable.tsx:288`), but `.ev-replaced` itself still leaks titles on hover (Finding 3) |
| 4. Absent names pruned & on delete (`v1.30.2`) | **Failed / Partial** | Single `deleteBinder` and Tools open prune work; `forgetTimetableNames` was swapped into `openFreshDemo` instead of `deleteAllBinders` (Finding 4) |
| 5. Sync file path `/Users/<name>/` → `~/` (`v1.30.2`) | **Partial (regression)** | `shortSyncPath` stores `~/...` and `cloudPlaceName` handles Google/iCloud/OneDrive/Dropbox, but `signIfNeeded` compares raw vs short path every open (Finding 7) |
| 6. Clear lessons, Edit schedule, Saved versions (`v1.30.2`) | **Failed / Partial** | Edit schedule cycle-day warning fixed; Clear lessons still wipes Lunch notes; Saved versions double-counts notes as tasks and miscounts break/lunch notes (Findings 5–6) |
| 7. Dark themes & 200% zoom (`v1.30.3`) | **Passed** | Board cards (`index.css:1761-1763`), Terminal Today tab (`themes.css:273`), dark late dates/week number (`index.css:1818-1820`), 200% zoom (`index.css:50-53`); tiny leftover on `.note-pinned-since.late` (Finding 9) |
| 8. Now marker & Wide column (`v1.30.3`) | **Mostly passed** | Desktop Replace Now marker, `@media print` hide, `.pt-now-chip` ellipsis, Wide column `@media (max-width: 900px)` stacking all fixed; Phone Day view still hides Now marker on Replace events (Finding 8) |
| 9. Small fixes (`v1.30.4`) | **Passed** | Reminders count (`i.tasks?.length \|\| i.force`), doubled time stripped, `.toLocaleString()` in Range, `soundRef.current` mid-flip mute, SetupWizard step 1 reset all confirmed |

## Could Not Check

- Two-profile File System Access API sync conflict with a real linked local file (Task 2) — headless Chromium cannot drive OS file pickers; verified in `useLocalFileSync.ts:738-741` instead.
- Native macOS desktop app sync file launch (Task 5) — running on a Linux VM without macOS; audited in `localFileSync.ts` and `useLocalFileSync.ts` instead.

## Findings

### 1. Task 1 NOT FIXED in the UI: a replaced lesson with only a linked to-do still shows NO "Move plan to next lesson" button anywhere

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/components/TimetableTable.tsx:520`, `src/components/EventBits.tsx:308`, `src/components/phone/PhoneLessonSheet.tsx:138`
- **Evidence:** Although `moveReplacedLesson` (`src/engine/events.ts:334`) checks `hasTask`, all three UI entry points still gate the move button strictly on `!!(plan?.text.trim() || plan?.unit)`. Verified live on `v1.30.5`: a replaced lesson (`2026-12-16__P4`) carrying only a linked to-do (`badge_before = 1`) showed `inline_move = 0` and `menu_move = 0`, so a teacher cannot trigger the engine fix from desktop or phone.
- **Suggested fix:** Include linked tasks (`hasTask` / `tasks.some((t) => !t.doneAt && t.dueKey === key)`) in all three UI guards (`canMove` in `TimetableTable.tsx`, context menu item in `EventBits.tsx`, and sheet button in `PhoneLessonSheet.tsx`).

### 2. Task 1 engine bug: moving a task-only replaced lesson into the class's last slot duplicates the existing lesson plan into both "Not placed" and the cell

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/engine/events.ts:346-362`
- **Evidence:** When `!hasPlan && hasTask` and `next` is the class's final slot which already has a lesson plan `there`, line 353 records `droppedPlan = there`, while lines 357-362 only overwrite `plans[next.key]` inside `if (hasPlan)`. That leaves `there` in `plans[next.key]` *and* appends a duplicate copy of `there` to `notPlaced` (and toasts `"Not placed"`).
- **Suggested fix:** Only bump/drop `there` into `notPlaced` when `hasPlan` is true (a task-only move only remaps tasks onto `next.key` and should not displace `next.key`'s existing plan).

### 3. Task 3 NOT FULLY FIXED: Privacy Mode still leaks Replace-event titles on hover via `.ev-replaced`

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/components/privacy.css:11`, `src/components/EventBits.tsx:55`
- **Evidence:** Break/lunch cell `title` attributes (`TimetableTable.tsx:288`) are fixed, and `.ev-chip` / `.lesson-task-badge` have `pointer-events: none` (`privacy.css:7, 10`). However, `privacy.css:11` sets `pointer-events: none` only on `.ev-replaced > *` (children), not `.ev-replaced` itself, while `EventBits.tsx:55` puts `title="${eventLabel(ev)} (click to edit the event)"` directly on `.ev-replaced`. Verified live on `v1.30.5` in Privacy Mode: `.ev-replaced` still has `pointerEvents: "auto"` and keeps its full `title` attribute.
- **Suggested fix:** Add `.privacy-on .ev-replaced { pointer-events: none; }` in `src/components/privacy.css` (and/or omit `title` on `.ev-replaced` when `privacy` is enabled).

### 4. Task 4 CRITICAL SWAP: `forgetTimetableNames` was put in `openFreshDemo` instead of `deleteAllBinders`, wiping live timetables' student names on "fresh demo" and leaking names on "Delete all"

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:730-749`, `src/components/ClassroomToolsModal.tsx:125`
- **Evidence:** `openFreshDemo` (`usePlannerStore.ts:733`) calls `forgetTimetableNames(Object.keys(ws.binders).filter((id) => id !== DEMO_BINDER_ID))` even though `openFreshDemo` keeps all other binders and only resets the demo! Meanwhile `deleteAllBinders` (lines 740-749), which deletes all non-demo binders, never calls `forgetTimetableNames`, leaving their `mvplanner.absent.*` and `mvplanner.picked.*` student names in `localStorage`. Separately, `pruneOldAbsent(todayISO())` (`ClassroomToolsModal.tsx:125`) only runs when Tools is opened rather than at app startup (verified live: old `2020-01-01` key survived reload until Tools opened, then pruned cleanly).
- **Suggested fix:** Move `forgetTimetableNames(Object.keys(ws.binders).filter((id) => id !== DEMO_BINDER_ID))` from `openFreshDemo` into `deleteAllBinders` (have `openFreshDemo` forget `[DEMO_BINDER_ID]`), and run `pruneOldAbsent(todayISO())` once on app startup.

### 5. Task 6 NOT FIXED for Lunch notes: Clear lessons still deletes notes typed into Lunch cells

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/engine/clearLessons.ts:32-33`, `src/presets/nist2026_2027.ts:21`
- **Evidence:** `planClear` (`clearLessons.ts:33`) skips rows with `!row.acceptsCourses`, assuming break and lunch rows have `acceptsCourses: false`. In `NIST_PERIODS` (and the Demo Timetable), however, `LUNCH` has `kind: 'divider', acceptsCourses: true` (so lunch duties can be assigned). As a result, Clear lessons leaves `BREAK1`/`BREAK2` notes alone (`acceptsCourses: false`) while deleting any note written in a `LUNCH` cell.
- **Suggested fix:** Check `row.kind === 'divider'` (or `row.kind === 'divider'` when no duty course is assigned, depending on intent — see Questions for the Builder).

### 6. Task 6 NOT FIXED in Saved versions: notes are double-counted as tasks, and break/lunch notes are miscounted

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/services/savedVersions.ts:40-60`
- **Evidence:** Reproduced live on `v1.30.5`: after clearing the week's 12 lessons on the Demo Timetable (which holds 4 open notes + 6 open to-dos = 10 items), Saved versions displayed **`1 timetable · 0 lessons planned · 4 notes · 0 units · 10 tasks · 3 events`**. Line 59 counts `(b.tasks ?? []).filter((t) => !t.doneAt).length` without `!t.note`, double-counting every open note as a task. In addition, `isLessonRow` (`savedVersions.ts:40-43`) checks `acceptsCourses`, so `LUNCH` notes are still counted as `lessons`, while `BREAK1`/`BREAK2` notes are excluded from `notes` altogether (contradicting `CHANGELOG.md` `v1.30.2`).
- **Suggested fix:** Exclude `t.note` from the `tasks` count (`!t.note && !t.doneAt`), use `row.kind !== 'divider'` for `isLessonRow`, and include divider-row notes in `notes` (or keep them distinct).

### 7. Task 5 regression: Mac sync `signIfNeeded` compares raw `/Users/<name>/...` against shortened `~/...`, rewriting the sync file on every launch

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/hooks/useLocalFileSync.ts:278`, `src/services/localFileSync.ts:316-324`
- **Evidence:** `shortSyncPath` stores `~/...` in `linkedApps.mac.path` (and `cloudPlaceName` lines 357-374 keeps Google Drive, iCloud Drive, OneDrive, and Dropbox naming). However, `signIfNeeded` at `useLocalFileSync.ts:278` checks `linksRef.current.mac?.path !== handle.path` against the raw unshortened path `/Users/<name>/...`, which is always unequal to `~/...` and re-signs/rewrites the sync file on every Mac app launch or reconnect.
- **Suggested fix:** Compare `linksRef.current.mac?.path !== shortSyncPath(handle.path)` at line 278.

### 8. Task 8 Phone gap: Phone Day view still hides the Now marker on Replace events

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/phone/PhoneDayView.tsx:313` (contrast desktop fix in `src/components/TimetableTable.tsx:687`)
- **Evidence:** `PhoneDayView.tsx:313` still guards the overlay with `{!slot.exceptionKind && overlay(row.period.id, false)}`, whereas desktop `TimetableTable.tsx:687` was updated so Replace events show the Now marker.
- **Suggested fix:** Render the Now overlay on Replace events in `PhoneDayView.tsx:313` as well (only hiding it when the entire day is a holiday or no-school day, matching desktop).

### 9. Task 7 minor dark-theme leftover: `.note-pinned-since.late` still uses light-theme red `#b91c1c`

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/index.css:1488, 1818-1819`
- **Evidence:** `index.css:1818-1819` updates `.task-due.late` and `.lesson-task-badge.late` to `var(--th-ink-red)` under `html[data-th-dark="1"]`, whereas `.note-pinned-since.late` at line 1488 still uses `#b91c1c`.
- **Suggested fix:** Add `html[data-th-dark="1"] .note-pinned-since.late` to that rule (or delete `.note-pinned-since.late` if unused after the `v1.30` Notes merge).

## Questions for the Builder

- For Clear lessons (Finding 5): if a teacher assigns a duty class to a `LUNCH` divider row and types text in it, should Clear lessons skip all divider rows or only empty-class divider rows?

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
| 8 | | |
| 9 | | |
