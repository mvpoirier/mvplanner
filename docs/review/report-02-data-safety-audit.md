# Report 02: Data Safety Audit (Clear Lessons and Saved Versions)

- **Brief:** [brief-02-data-safety-audit.md](brief-02-data-safety-audit.md)
- **Reviewer model:** Gemini (Antigravity)
- **Effort / thinking level:** High
- **Date:** 2026-11-28
- **Version reviewed:** v1.7.0 (commit `6bc0210` on `main`)

## What I Checked

Read in full and traced every data-mutation, persistence, undo, backup, and sync path across:
- `src/engine/clearLessons.ts` and `src/engine/__tests__/clearLessons.test.ts`
- `src/services/savedVersions.ts`
- `src/components/ClearLessonsModal.tsx` and `src/components/SavedVersionsModal.tsx`
- `src/App.tsx` (Backspace shortcut, `confirmClear`, `ensureDailyVersion`, modal wiring)
- `src/components/TimetableTable.tsx` and `src/components/FloatingEditBar.tsx`
- `src/store/usePlannerStore.ts` (`persistNow`, `updateCellPlan`, `updateActiveBinder`, `replaceWorkspace`, `undo`, `redo`)
- `src/services/localFileSync.ts` and `src/hooks/useLocalFileSync.ts` (`saveNow`, `reconcile`, `pickNewerCopy`, tab-focus sync)

## Could Not Check

- **Running `npm ci && npm test`:** `node_modules/` is not installed in this VM and outbound access to the npm registry is blocked by the sandbox, so Vitest could not be executed. `src/engine/__tests__/clearLessons.test.ts` (all 57 lines) was audited directly to identify test coverage gaps (Task 7).

## Task-by-Task Audit Summary

1. **Date ranges in Clear lessons:** `planClear()` uses inclusive ISO comparison (`date < o.from || date > o.to`), which handles term/year boundaries and days off/cycle days safely for lessons — **but** (a) `"This term"` in `ClearLessonsModal.tsx:36-40` picks today's term instead of the viewed term when browsing an earlier term; (b) `planClear()` schedules weekly notes for deletion even on an **inverted** custom range (`from > to`) within the same week (`clearLessons.ts:44-46`); (c) `"This month"` (`ClearLessonsModal.tsx:45`) uses `viewMonday`'s month, so on a month-crossing week (e.g. Mon 30 Nov – Fri 4 Dec) it selects November rather than December.
2. **"One class only", tags, and weekly notes:** `courseId` scoping correctly verifies `resolveSlot(binder, day, period).courseId === o.courseId` (`clearLessons.ts:29-33`) and disables weekly notes (`!o.courseId` at `:43`), so other classes and weekly notes cannot be touched when one class is selected. **Bug:** `applyClear()` unconditionally deletes `seqFrom` even when `"Unit and sequence tags"` is unchecked (`clearLessons.ts:59`), and single-lesson Backspace/Trash clear deletes `unit` tags (`usePlannerStore.ts:332`).
3. **Undo & page reloads:** `updateActiveBinder()` pushes a snapshot of `workspace.binders` onto `past` (`MAX_HISTORY = 40`), so Undo restores cleared lessons, units, and weekly notes cleanly even after edits in between. However, `past`/`future` live only in memory (lost on page reload), and `ClearLessonsModal.tsx:79-81` silently ignores a failed `before-clear` backup — if storage failed and the page reloads, there is no way back. Also `replaceWorkspace()` clears `past`/`future` (`usePlannerStore.ts:650-651`).
4. **Saved versions:** Copies are created daily (on app load + 15 min timer), manually, `before-clear`, and `before-restore`. **Issues:** (a) `prune()` caps the **combined** list at `30` entries, so frequent manual/clear/restore saves push out the promised 30 days of daily backups; (b) `SavedVersionsModal.tsx:62-70` (`download`) and `:141-145` (`Save a version now`) have no `try/catch` for IndexedDB/crypto failures; (c) `readVersion()` does not validate `isValidWorkspace(ws)` or handle older encrypted versions if the user changed/removed their passphrase; (d) `persistNow()` (`usePlannerStore.ts:125-127`) swallows IndexedDB failures with only `console.error`.
5. **Interaction with linked sync file:**
   - **Clear lessons:** `updateActiveBinder()` stamps a fresh `updatedAt` and increments `dirtyRevision`, so after 800 ms `saveNow()` checks `lastModified` (detecting external changes as a conflict rather than blindly overwriting) and writes the cleared workspace. Safe!
   - **Restore saved version:** **CRITICAL BUG (Finding 1)** — `replaceWorkspace(ws)` does **NOT** update `ws.updatedAt`, leaving a historical timestamp from days/weeks ago. That breaks `pickNewerCopy()` on reconnect/reload and across devices, allowing an older pre-restore file (or another computer) to silently revert the restore!
6. **Backspace shortcut safety:** Confirmed it checks `!inField && !activeEdit && !tool` (`App.tsx:286, 294`), so it cannot fire inside `<input>`, `<textarea>`, `<select>`, or while the inline lesson editor is open — **but** it does NOT check `contenteditable` or any of the other 9 modals/drawers (`shelfOpen`, `wizardOpen`, `setupOpen`, `exportOpen`, `fileSyncOpen`, `calendarImportOpen`, `remindersOpen`, `unitPlanner`, `panelOpen`), so Backspace + Enter inside another modal can clear a lesson behind it!
7. **Test gaps:** Listed in Finding 9 below.

## Findings

### 1. Restoring a Saved Version keeps its old `updatedAt` stamp, so linked sync files can silently revert the restore

- **Severity:** Must fix
- **Evidence:** `src/components/SavedVersionsModal.tsx:51-53` calls `replaceWorkspace(ws)` with the historical workspace object, and `src/store/usePlannerStore.ts:641-655` stores `workspace: next` **without** refreshing `next.updatedAt` (`new Date().toISOString()`).
  - If the user reloads or reconnects before the 800 ms debounced sync write completes (or while offline), `reconcile()` (`src/hooks/useLocalFileSync.ts:179-184`) runs `pickNewerCopy(local, snap.workspace)` (`src/services/localFileSync.ts:248-257`). Because the restored workspace carries a timestamp from days ago, the pre-restore sync file has a newer `updatedAt` and **silently overwrites the restore**.
  - Even after the restore writes to the sync file, a second computer returning from sleep/offline with its pre-restore copy has a newer `updatedAt` and wins `reconcile()`, silently wiping out the restore.
- **Suggested fix:** When restoring from Saved versions, stamp `updatedAt: new Date().toISOString()` onto the restored workspace before calling `replaceWorkspace()` (while leaving `applyFileWorkspace()` untouched so incoming sync files keep their real timestamp).

### 2. Single-lesson Clear (Backspace and toolbar Trash) silently deletes Unit tags

- **Severity:** Must fix
- **Evidence:** `src/store/usePlannerStore.ts:332-333`:
  ```ts
  if (updated.text.trim() === '' && !updated.circled && !updated.star && !updated.strike && !updated.seq) {
    delete nextPlans[key];
  }
  ```
  Both Backspace clear (`src/App.tsx:299, 739`) and toolbar Trash clear (`src/components/FloatingEditBar.tsx:158`) call `updateCellPlan(date, periodId, { text: '' })`. Because `!updated.unit` and `!updated.seqFrom` are omitted from line 332, clearing a lesson's text silently deletes its `U2 L3` unit tag and sequence link.
- **Suggested fix:** Add `&& !updated.unit && !updated.seqFrom` to the deletion guard in `usePlannerStore.ts:332`.

### 3. `ClearLessonsModal` "This term" clears today's term instead of the viewed term when browsing an earlier term

- **Severity:** Must fix
- **Evidence:** `src/components/ClearLessonsModal.tsx:36-40`: `const ref = viewMonday > t ? viewMonday : t;`. When today (`t`) is in Term 2 and the teacher is viewing a week in Term 1, `ref` evaluates to `t` (Term 2). Clicking **This term** therefore clears **Term 2** instead of Term 1. After the end of the academic year (`t > last term end`), `term` becomes `null` and **This term** is disabled even while viewing a valid term week.
- **Suggested fix:** Look up the term from `viewMonday` (matching the term that contains `viewMonday` or overlaps `viewMonday..addDays(viewMonday, 4)`), matching **This week** and **This month**.

### 4. `applyClear()` deletes sequence links (`seqFrom`) even when "Unit and sequence tags" is unchecked

- **Severity:** Must fix
- **Evidence:** `src/engine/clearLessons.ts:58-60` runs `delete p.seqFrom;` unconditionally outside `if (o.units)`, contradicting `ClearLessonsModal.tsx:147` (`"Unit and sequence tags (U2 L3, 1/3)"`).
- **Suggested fix:** Move `delete p.seqFrom;` inside `if (o.units)` and only delete `cellPlans[key]` when `!p.unit && !p.seqFrom`.

### 5. Backspace to clear can trigger behind other open modals and drawers

- **Severity:** Must fix
- **Evidence:** `src/App.tsx:294` checks only `!inField && !activeEdit && !tool`. If a lesson is selected and the teacher opens **Export Studio**, **Binder Shelf**, **Setup Wizard**, **Holidays & Recurring Rules**, **Calendar Import**, **Reminders**, **File Sync**, **Unit Planner**, or the **Side Panel**, pressing `Backspace` pops up `confirmClear` at `z-[70]` on top of the modal, and pressing `Enter` clears the underlying lesson.
- **Suggested fix:** Gate the Backspace handler (and `T` / `←` / `→`) on a single `anyModalOpen` flag covering all modals, drawers, and the side panel, plus `!target.isContentEditable`.

### 6. IndexedDB storage failures are silently swallowed (workspace saves, `before-clear` backups, and manual/download errors in Saved Versions)

- **Severity:** Must fix
- **Evidence:**
  - `src/store/usePlannerStore.ts:112-128`: `persistNow()` catches IndexedDB errors (`QuotaExceededError` or blocked storage in private windows) with only `console.error(...)`; `localSaveStatus` remains stuck on `'saving'` forever and the teacher is never warned that edits are not being saved to disk.
  - `src/components/ClearLessonsModal.tsx:77-81`: If `saveVersion(..., 'before-clear', ...)` fails, it silently continues clearing without telling the teacher that no backup copy was made (despite line 169 promising `"a copy is kept in Saved versions first"`).
  - `src/components/SavedVersionsModal.tsx:62-70, 141-145`: `download()` and `Save a version now` have no `try/catch`, producing unhandled promise rejections if storage or decryption fails.
- **Suggested fix:** Surface a visible toast/banner whenever `persistNow()` fails; warn the user before proceeding (or inside the toast) if `before-clear` backup fails; and wrap `download()` and `Save a version now` in `try/catch` with clear error toasts.

### 7. `prune()` evicts 30-day daily backups when safety/manual copies accumulate, and `readVersion()` skips schema validation & passphrase-change handling

- **Severity:** Should fix
- **Evidence:**
  - `src/services/savedVersions.ts:41-53`: `prune()` slices the combined list to `MAX_VERSIONS = 30`. Making 15 `before-clear` / `manual` / `before-restore` saves pushes out half of the 30 daily copies promised in `SavedVersionsModal.tsx:86` (`"one copy a day for the last 30 days on this device, plus a copy before you clear lessons or restore"`).
  - `src/services/savedVersions.ts:90-96`: `readVersion()` does not run `isValidWorkspace(ws)` or populate defaults for fields added in newer versions (e.g. if restoring a workspace from an older schema or missing `uiPreferences`). Also, if the teacher previously enabled local passphrase lock (encrypting old saved versions) and later disabled it (`lockPassphrase === null`), `readVersion()` throws `"This version is locked. Unlock MVPlanner first."` — impossible to follow when MVPlanner is already unlocked!
- **Suggested fix:** Cap daily versions at 30 days separately from safety copies (e.g. keep up to 30 `daily` + up to 20 recent `manual`/`before-clear`/`before-restore`), validate `isValidWorkspace()` in `readVersion()` with safe defaults for optional fields, and prompt for the old passphrase (or re-encrypt/decrypt saved versions when lock status changes).

### 8. `planClear()` schedules weekly notes for deletion on inverted same-week ranges (`from > to`)

- **Severity:** Should fix
- **Evidence:** `src/engine/clearLessons.ts:43-51`. If `o.from = '2026-12-03'` (Thu) and `o.to = '2026-12-01'` (Tue), `mondayOf(o.from)` is `'2026-11-30'`, which satisfies `monday >= firstMonday && monday <= o.to`. Although `ClearLessonsModal.tsx:176` disables the Clear button when `range[0] > range[1]`, `planClear()` itself returns a non-empty `noteWeeks` array and line 166 renders a red warning `"This clears N notes between 3 Dec and 1 Dec"`.
- **Suggested fix:** Return an empty `ClearPlan` immediately at the top of `planClear()` whenever `!o.from || !o.to || o.from > o.to`.

### 9. Unit test coverage gaps (`src/engine/__tests__/clearLessons.test.ts`, Task 7)

- **Severity:** Should fix
- **Evidence:** `src/engine/__tests__/clearLessons.test.ts` currently contains only 3 tests (basic single-day range clear, single-class filter, and basic `prune` count).
- **Suggested fix:** Add unit tests (in words, per brief) covering:
  1. Inverted custom date ranges (`from > to`), both across weeks and within the same week with `notes: true`.
  2. `units: false` preserving both `plan.unit` **and** `plan.seqFrom`, while `units: true` removes both and prunes unused `binder.units` without pruning units still used outside the cleared range.
  3. `notes: true` clearing weekly notes across full weeks and month-crossing weeks, and leaving all weekly notes untouched when `courseId` is set.
  4. Lessons falling on holiday / blocked / cohort-override days and on term/year boundary dates (`startDate`, `endDate`, `term.start`, `term.end`).
  5. `prune()` keeping 30 daily copies without letting `manual` / `before-clear` / `before-restore` copies evict them.
  6. `updateCellPlan(..., { text: '' })` keeping `plan.unit` intact on single-lesson clear.
  7. Restoring a saved version stamping a fresh `updatedAt` so `pickNewerCopy()` prefers the restore over an older pre-restore sync file.

## Questions for the Builder

- When a teacher enables, changes, or disables the local AES-GCM passphrase lock (`enableLocalLock` / `disableLocalLock`), should existing Saved versions in IndexedDB be re-encrypted/decrypted automatically so older copies remain restorable?
- Should restoring a Saved version also allow restoring only the **active binder** (leaving archived previous school years untouched), or is full-workspace restore preferred with a clearer warning?
