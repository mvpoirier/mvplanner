# Report 05: Data Safety and Sync Audit (v1.16.0)

- **Brief:** [brief-05-data-safety-sync.md](brief-05-data-safety-sync.md)
- **Reviewer model:** Gemini (Antigravity)
- **Effort / thinking level:** High
- **Date:** 2026-12-05
- **Version reviewed:** v1.16.0 (`main`, commit `23be97e`; covers all changes since v1.11.0, including the v1.15.5 fixes D1 and D2)

## What I Checked

Full line-by-line code audit of:
- `src/store/usePlannerStore.ts` (`commit`, `editGroup`, `persistNow`, `saveError`, `hydrate`, `normaliseWorkspace`, `enableLocalLock`/`disableLocalLock`, `replaceWorkspace`, `undo`/`redo`)
- `src/hooks/useLocalFileSync.ts` and `src/services/localFileSync.ts` (`reconcile`, `reconcileDecision`, `pickNewerCopy`, `saveNow`, `openExistingFile`, `linkFile`, `resolveConflict`, `signIfNeeded`, tab-focus check)
- `src/services/savedVersions.ts`, `src/services/backup.ts`, `src/store/cryptoLock.ts`
- `src/components/SavedVersionsModal.tsx`, `src/components/BinderShelfModal.tsx`, `src/components/YourDataModal.tsx`, `src/components/FileSyncDrawer.tsx`
- `src/engine/clearLessons.ts`, `src/engine/scheduleChanges.ts`, `src/engine/smartBumpEngine.ts`
- `src/presets/demoBinder.ts`, `index.html`, and an automated grep across all of `src/` for `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `import()`, and `http(s)://` URLs.

Also verified that v1.15.5 fixes D1 (`backupToRestore` + `asRestored` in `BinderShelfModal.tsx` and `FileSyncDrawer.tsx`) and D2 (`enableLocalLock`/`disableLocalLock` bumping `dirtyRevision` and `updatedAt`) are present on `main`.

## Could Not Check

- `npm ci && npm test` and live two-profile Chromium sync testing could not be run in this review environment because `node_modules` is not preinstalled and outbound network access to `registry.npmjs.org` and `mvpoirier.github.io` is blocked. Every sync, storage, undo, and edge-case scenario was traced directly in the v1.16.0 TypeScript source.

## Task-by-Task Summary

1. **Undo:** `commit()` (`usePlannerStore.ts:201–218`) correctly groups consecutive text-only edits in a single cell (`text:${key}`) into one undo step, breaks the group when switching cells (`setSelectedCell` / different key) or changing ink/formatting (`textOnly === false`), and keeps `MAX_HISTORY = 40` binder snapshots (after 40 steps the oldest snapshot is dropped from `past`). `uiPreferences` (`setPrefs`, `:232`) intentionally skip undo (`history: false`). `replaceWorkspace()` clears `past` and `future` (Finding 4). `updateWeeklyNote()` (`:419`) has no `editGroup`, so if called per keystroke it uses multiple steps; checked `BinderSpread` / `AnnotationDock` — weekly notes commit on save/blur or button click, whereas `BinderShelfModal` delete/restore paths lack confirmation/pre-restore copies.
2. **Saving in the browser:** `persistNow()` catches IndexedDB errors, sets `saveError`, and displays a toast; `hydrate()` sets `persistBlocked = true` on read failure and saves unreadable data under `RECOVERY_IDB_KEY` (`mvplanner_workspace_unreadable`) before unblocking writes. However, an untouched fresh Demo Timetable has `updatedAt: new Date().toISOString()` (`demoBinder.ts:186`), which can make the demo look newer than a real sync file (Finding 3).
3. **Sync file:** Found **two Must-fix silent-overwrite paths** (Findings 1 and 2) plus passphrase-mismatch hazards (Finding 6) and a Mac-app deleted-file bug (also detailed in Report 08).
4. **Saved versions and backups:** `prune()` keeps 30 daily + 10 other copies, locked copies show clear error messages when unlocked or opened with a different passphrase, and **Delete all** (`YourDataModal.tsx`) backs up, saves `'before-delete'`, unlinks sync first, and is undoable. Found a daily-backup skip bug (`savedVersions.ts:110`, Finding 7) and missing pre-restore backup + confirm in JSON backup restore (`BinderShelfModal.tsx`, `FileSyncDrawer.tsx`, Finding 4).
5. **Clear lessons, bumps, Edit schedule, units:** Backwards date ranges return 0 changes (`clearLessons.ts:27`), clearing text keeps unit tags (`nextCellPlan`), and holidays/blocks are skipped by `listValidCourseSlots`. However, **Bump Forward silently drops the last lesson of the year** (`smartBumpEngine.ts:127–130` + `usePlannerStore.ts:392`, Finding 5) and `scheduleChanges.ts:156` mislabels displaced free-period notes under the incoming course's id (Finding 8).
6. **Privacy:** **Pass.** Zero `fetch()`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, analytics, or external fonts in `index.html` or `src/`. All `import()` calls are local chunks (`xlsx` and 5 lazy modals). The only external URLs in `src/` are user-clicked links to `github.com/mvpoirier/mvplanner/releases` and `mvpoirier.github.io/`. `demoBinder.ts` uses entirely made-up class lists.

## Findings

### 1. Tab-focus sync check silently overwrites a NEWER local workspace with an OLDER file on disk

- **Severity:** Must fix
- **Evidence:** `src/hooks/useLocalFileSync.ts:346–352`. When the tab regains focus and `hasUnsavedChanges()` is false, the handler checks:
  `if (snap.workspace && pickNewerCopy(usePlannerStore.getState().workspace, snap.workspace) !== 'same') { applyFileWorkspace(snap.workspace); ... }`
  If `pickNewerCopy` returns `'local'` (meaning the local workspace is strictly **newer** than the file on disk — e.g. a cloud client synced an older copy or restored a stale file after our last write), `!== 'same'` is still `true`, so `applyFileWorkspace(snap.workspace)` **silently overwrites our newer local workspace with the older file** and clears Undo (`past: []`).
- **Suggested fix:** Check `=== 'file'` to auto-load newer file changes, and if `pickNewerCopy(...) === 'local'` while `lastModified` changed on disk, enter the conflict state (asking the teacher which copy to keep) instead of silently rolling back local work.

### 2. Website "Open existing sync file" silently overwrites newer local edits with no confirmation, undo, or Saved Version

- **Severity:** Must fix
- **Evidence:** `src/hooks/useLocalFileSync.ts:397–421` (`openExistingFile`). Unlike the Mac app's `linkFile()` (`:465–472`), which checks `pickNewerCopy(local, snap.workspace) === 'local'` and enters conflict before replacing local work, `openExistingFile()` unconditionally calls `applyFileWorkspace(snap.workspace)` (`:411`). `replaceWorkspace()` clears `past: []`, and no `'before-restore'` Saved Version is written first. If a teacher edits on the website and then links an older sync file, their local edits are permanently lost.
- **Suggested fix:** Match the Mac app's safety check in `openExistingFile()`: save a `'before-restore'` Saved Version first (or enter conflict when local has newer edits than the chosen file).

### 3. Untouched Demo Timetable carries `updatedAt: now()`, so it can appear newer than a real sync file

- **Severity:** Must fix
- **Evidence:** `src/presets/demoBinder.ts:186` sets `updatedAt: new Date().toISOString()` inside `createInitialWorkspace()`. When IndexedDB is empty on a fresh browser or Mac app (`usePlannerStore.ts:284–286`), `hydrate()` keeps that fresh timestamp (unlike the error/recovery branches at `:281, :308` which explicitly strip `updatedAt: undefined`). When the user then links an existing sync file in the Mac app (`linkFile()`, `useLocalFileSync.ts:465`), `pickNewerCopy(local, file)` sees the empty Demo Timetable as **newer** than the teacher's real sync file and opens a conflict whose primary blue button is **"Keep this Mac's"** — one misclick overwrites the teacher's real sync file with the Demo Timetable.
- **Suggested fix:** Omit `updatedAt` (set `updatedAt: undefined`) in `createInitialWorkspace()`, so an unedited Demo Timetable never outranks a real workspace in `pickNewerCopy()` or `reconcileDecision()`.

### 4. Restoring a `.json` backup from Binder Shelf or Safari/Firefox Sync Drawer wipes Undo without saving a `before-restore` version or asking to confirm

- **Severity:** Must fix
- **Evidence:** `src/components/BinderShelfModal.tsx:80–84, 96–105` (`handleImportJson`, `handleDecryptImport`) and `src/components/FileSyncDrawer.tsx:56–65` (`openCopy`). All three call `replaceWorkspace(...)` directly (which clears `past: []` and replaces every school year) without calling `saveVersion(workspace, 'before-restore', lockPassphrase)` and without any confirmation step (unlike `SavedVersionsModal.tsx:55, 136`, which does both). Similarly, clicking a binder's trash button in `BinderShelfModal.tsx:218` deletes an entire school year immediately with no confirmation.
- **Suggested fix:** Before calling `replaceWorkspace()` in `BinderShelfModal` and `FileSyncDrawer.openCopy`, call `saveVersion(workspace, 'before-restore', lockPassphrase)` and show a clear "Replace all timetables?" confirmation. Add a quick confirmation before deleting a binder from the shelf.

### 5. Smart Bump Forward silently drops the last lesson of the year when it overflows

- **Severity:** Must fix
- **Evidence:** `src/engine/smartBumpEngine.ts:127–130` computes `droppedPlan` when a ripple bump (`'term'`, or `'blank'` with no empty slot remaining) pushes a planned lesson past the end of the year, and returns it in `BumpResult`. However, `usePlannerStore.ts:390–405` (`bumpCourseForward`) completely ignores `result.droppedPlan`: the lesson is not added to `binder.unplaced` and the toast does not warn that a lesson was dropped.
- **Suggested fix:** Either move `result.droppedPlan` into `binder.unplaced` (so it appears in Class View's "Not placed" list) or refuse/warn loudly in the toast when a lesson is pushed off the end of the year.

### 6. Turning the passphrase lock on or off on one computer causes a spurious conflict / silent overwrite or silent re-encryption on the second computer

- **Severity:** Should fix
- **Evidence:**
  - *Lock turned ON on Computer A only:* Computer B hits `SyncFileLockedError` (`localFileSync.ts:311–316`) telling the user to *"Turn on the same passphrase lock in this browser"*. Following that instruction calls `enableLocalLock()` (`usePlannerStore.ts:334–338`), which stamps `workspace.updatedAt = new Date().toISOString()` — making Computer B's stale local copy **newer** than Computer A's sync file! On reconnect, Computer B either triggers a conflict or (if `base` is null) overwrites Computer A's newer encrypted file.
  - *Lock turned OFF on Computer A only:* Computer B (still locked) reads Computer A's plain JSON file without error (`parseSyncFileText` skips decryption when `!isEncryptedEnvelope(data)`), and then on Computer B's next save (or `signIfNeeded()`), Computer B silently **re-encrypts** the sync file with its old passphrase, locking Computer A out again.
- **Suggested fix:** When `enableLocalLock()` is called while sync is in a locked-file error state, do not bump `workspace.updatedAt` ahead of the remote file (re-read and reconcile first). When a locked browser reads an unencrypted sync file, warn the user that the sync file was unlocked on another device instead of silently re-encrypting it.

### 7. `ensureDailyVersion()` skips today's daily backup if any non-daily saved version exists from today

- **Severity:** Should fix
- **Evidence:** `src/services/savedVersions.ts:107–113`: `if (list.some((v) => v.day === today)) return false;` checks any version from `today`, regardless of `v.reason`. If a teacher clears lessons or edits the schedule earlier in the day (creating a `'before-clear'` or `'before-schedule'` copy in the 10-slot `other` bucket), `ensureDailyVersion()` never creates a `'daily'` copy for today. Ten later actions can then prune that `'other'` copy, leaving today with no saved version at all.
- **Suggested fix:** Change line 110 to `list.some((v) => v.reason === 'daily' && v.day === today)`.

### 8. `planScheduleChange()` misattributes displaced non-course notes to the incoming course and strands notes on blocked days

- **Severity:** Should fix
- **Evidence:** `src/engine/scheduleChanges.ts:155–156`: if a teacher wrote a note in a free/prep slot and a schedule change moves course `id` into that slot, `toUnplaced(id, existing, target.key)` files the displaced free-period note under the incoming course's `id`. Also, because `slotsFrom()` (`:71–73`) uses `listValidCourseSlots()` which skips blocked/holiday slots, any note written before a day became blocked stays stranded at its old key rather than lifting with its class.
- **Suggested fix:** Tag displaced notes from non-matching slots with their original slot/course (or keep a general unplaced bucket) and note/preserve existing content on blocked days during schedule changes.

### 9. Pressing Enter in "Delete all timetables" runs even when there are no own timetables to delete

- **Severity:** Idea
- **Evidence:** `src/components/YourDataModal.tsx:68, 137, 160`. The Delete button checks `disabled={!canDelete || own.length === 0}`, but the input's `onKeyDown` at `:137` checks only `canDelete`, so typing `DELETE` and pressing Enter when only the Demo Timetable exists still runs `run()` (unlinking the sync file and resetting the demo).
- **Suggested fix:** Include `own.length > 0` in `canDelete`.

## Questions for the Builder

- For `openExistingFile()` on the website (`useLocalFileSync.ts:410`), the comment notes *"Explicitly opening a file means 'use what's in it' — e.g. setting up a second computer."* Should it still save a `'before-restore'` Saved Version and warn if the browser has real (non-demo) local edits newer than the file?
