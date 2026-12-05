# Report 08: Mac App Startup Check and Shared Sync File (v1.16.0)

- **Brief:** [brief-08-mac-startup-sync-link.md](brief-08-mac-startup-sync-link.md)
- **Reviewer model:** Gemini (Antigravity)
- **Effort / thinking level:** High
- **Date:** 2026-12-05
- **Version reviewed:** v1.16.0 (`main`, commit `23be97e`; covers v1.12.0–v1.15.5)

## What I Checked

Full code read of:
- `src/engine/startupChecks.ts` and `src/components/StartupCheckModal.tsx` (all 8 checks, `Allow all`, 3-second auto-close, `Check at every launch`)
- `src/platform/desktop.ts` (`findCloudFolders`, `syncPathIn`, `DesktopApi`)
- `src/services/localFileSync.ts`, `src/services/syncLinkInfo.ts`, `src/hooks/useLocalFileSync.ts` (`pathTarget`, `findSyncFiles`, `signIfNeeded`, `takeSavedBy`, `signLinkedApps`, `reconcile`, `linkFile`, `openExistingFile`, `resolveConflict`)
- `src/components/FileSyncDrawer.tsx` and `src/components/SyncStatusChip.tsx` (badges, tooltips, help text in both apps)
- `src/presets/demoBinder.ts` (startup Demo Timetable `updatedAt`)

## Could Not Check

- Running the installed Claude Desktop Mac app on macOS and linking a live cloud folder side by side with Chrome/Edge (this review runs in a Linux VM with no macOS / Claude Desktop host). As the brief specifies, all 6 tasks were audited as a full source-code trace instead.

## Task-by-Task Summary

1. **Startup check (8 checks):**
   - *Notifications:* passes on `'granted'`; `'prompt'` → `Allow`; `'denied'` → `Open Permissions`; `'unavailable'` → warn.
   - *Full file access:* passes on `'granted'`; `'prompt'` → `Allow` (also reconnects sync if `needs-permission`); `'denied'` → `Open Permissions`.
   - *Menu bar:* passes on `'granted'` OR if user turned menu bar off in Reminders (`!prefs.menuBar`); `'prompt'` → `Allow` (warn).
   - *Sync file:* `'idle'`/`'saving'` → ok (shows `prettySyncPath` + `lastSavedBy`); `'needs-permission'` → `Allow` (`reconnect-sync`); `'conflict'` → `Choose` (`open-sync`); `'error'` → `Open Sync`; `'unlinked'` → `Link`.
   - *Saved on this Mac:* ok when `!saveError` and `lastBackupAt !== undefined`; bad when `saveError` is set (no fix button, directs to ☰ → Sync & backup).
   - *School year:* ok when active binder isn't archived and `startDate <= today <= endDate`; warn (`Open shelf`) when archived or outside dates.
   - *Reminders:* ok when enabled and not paused today (`Change`); warn when off (`Change`) or paused today (`Resume`).
   - *Demo binder:* ok when `DEMO_BINDER_ID` is in `workspace.binders`; warn (`Put back`) otherwise.
   - `Allow all` requests only missing `'prompt'` permissions and calls `sync.reconnect()`, but its count includes `reconnect-sync` separately (Finding 5). Auto-close closes after 3 s (`AUTO_CLOSE_S = 3`) whenever `allOk && !touched.current` (including manual runs from ☰ → App, Finding 6). `Check at every launch` persists cleanly in `localStorage` (`mvplanner-startup-check`).
2. **Linking one file from both apps:** `syncLinkView()` (`syncLinkInfo.ts:51–83`) derives `linked: !!mac && !!web`, `onlyApp`, `rows` (sorted newest first, `(last)` on `lastSavedBy.app`), and `macPath` (giving the website the Mac's cloud folder name once the Mac app signs the file). Works cleanly when both sign; see Finding 3 for signing skipped after `resolveConflict('file')`.
3. **Which copy wins:** `reconcileDecision()` handles offline edits on both sides (`conflict`). However, three bugs remain: `useLocalFileSync.ts:348` (tab-focus check uses `!== 'same'` and can roll back newer local work — also in Report 05), `openExistingFile()` (`:411`) doesn't check for newer local edits on the website, and a fresh Demo Timetable has `updatedAt: now()` (`demoBinder.ts:186`) which triggers a spurious conflict on first Mac-app link (Finding 4 / Report 05).
4. **Signing the file (v1.15.3):** `signIfNeeded()` (`useLocalFileSync.ts:203–209`) writes the planner back unchanged when the current app's signature is missing or its Mac path changed. **However, `signIfNeeded()` calls `writeNow()` directly without re-checking `lastModified`** (Finding 2).
5. **Odd cases (moved, renamed, deleted, locked, older file):**
   - *Deleted/moved in Mac app:* `pathTarget()` swallows `ENOENT` into `0` / `''`, causing silent recreation on startup or a broken conflict state with `conflictFileWorkspace: null` while open (Finding 1).
   - *Renamed in Mac app:* same `ENOENT` path at the old path; browser handles track rename via OS handle or throw `NotFoundError`.
   - *Passphrase-locked:* `findSyncFiles()` (`localFileSync.ts:455`) recognizes `EncryptedEnvelope` files and labels them `· passphrase-locked`, though `savedBy` is unavailable while locked (`null`, expected for privacy).
   - *Older file (pre-v1.12 / pre-v1.15.2):* `takeSavedBy()` handles missing `savedBy`/`linkedApps` cleanly and upgrades `savedBy` into `linkedApps` (`:272–274`).
6. **Sync File panel help text:** Clear, friendly, and accurate for teachers overall; two minor wording/UI glitches noted in Findings 7 and 8.

## Findings

### 1. Deleting or moving the sync file in the Mac app causes silent recreation on launch or a broken Conflict dialog where "Use the file's copy" overwrites instead

- **Severity:** Must fix
- **Evidence:** `src/services/localFileSync.ts:74–89` (`pathTarget`) catches `ENOENT` and returns `0` for `lastModified()` and `''` for `readText()`.
  - *If the file is moved/deleted while the Mac app is closed:* `reconcile()` reads `''` → `snap.workspace = null` → `reconcileDecision` returns `'local'` → `writeNow()` silently creates a brand-new orphan file at the old path with zero notice to the user (unlike the website's clear `NotFoundError` message: `"The sync file was moved or deleted. Link it again."`).
  - *If the file is moved/deleted while the Mac app is open:* on the next edit, `saveNow()` (`useLocalFileSync.ts:221–226`) sees `current (0) !== knownModifiedRef.current`, reads `snap.workspace = null`, and calls `enterConflict(null, 0)`. In `FileSyncDrawer.tsx:395`, clicking **"Use the file's copy"** calls `resolveConflict('file')` (`useLocalFileSync.ts:568–574`), where `if (keep === 'file' && state.conflictFileWorkspace)` is **false**, so it falls through to `else { await writeNow(); }` — silently recreating the file with local data when the teacher explicitly clicked "Use the file's copy"!
- **Suggested fix:** Distinguish "creating a brand-new sync file on first `linkFile()`" from "an already-linked file disappeared (`ENOENT`)". When an already-linked path returns `ENOENT`, fail with the same clear error as the browser (`"The sync file was moved or deleted. Link it again."`) rather than returning `0` / `''` and entering a broken conflict. Also guard `resolveConflict('file')` so it never falls through to `writeNow()` if `conflictFileWorkspace` is `null`.

### 2. `signIfNeeded()` calls `writeNow()` directly without re-checking `lastModified`, creating a silent overwrite race

- **Severity:** Must fix
- **Evidence:** `src/hooks/useLocalFileSync.ts:203–209` (`signIfNeeded`) calls `await writeNow()` directly (bypassing the `getSyncFileLastModified` guard in `saveNow()`). In `reconcile()` (`:264`, `:271`) and `openExistingFile()` (`:414`) and `linkFile()` (`:478`), if the other app (or cloud sync daemon) delivers a newer version of the file between `readSyncFile()` and `signIfNeeded()`, `writeNow()` silently overwrites the newer file with the older snapshot just read.
- **Suggested fix:** Before writing inside `signIfNeeded()`, check `await getSyncFileLastModified(handle) === knownModifiedRef.current`; if the file changed in the meantime, re-read and reconcile instead of blindly overwriting.

### 3. Choosing "Use the file's copy" in a conflict skips `signIfNeeded()`, leaving the file unsigned

- **Severity:** Should fix
- **Evidence:** `src/hooks/useLocalFileSync.ts:568–572` (`resolveConflict('file')`). When a teacher links a file for the first time and hits a conflict (for example, `linkFile()` on the Mac app when local had newer edits) and clicks **"Use the file's copy"**, `resolveConflict('file')` applies the file workspace and sets `status: 'idle'` without calling `signIfNeeded()`. The badge stays amber (`"Only the website uses this file"`) instead of green (`"Linked: Mac app + website"`) until the teacher makes an edit or clicks Save now.
- **Suggested fix:** Call `await signIfNeeded()` after `applyFileWorkspace` in `resolveConflict('file')` (using the safe `lastModified` check from Finding 2).

### 4. Fresh Mac app install linking an existing website sync file hits a false conflict because Demo Timetable has `updatedAt: now()`

- **Severity:** Must fix
- **Evidence:** `src/presets/demoBinder.ts:186` + `src/hooks/useLocalFileSync.ts:465–472`. (Also reported in Report 05 Finding 3.) On a brand-new Mac app install, `createInitialWorkspace()` stamps the untouched Demo Timetable with `updatedAt = now()`. Linking the website's existing sync file immediately compares `demo.updatedAt > file.updatedAt`, enters conflict, and offers **"Keep this Mac's"** as the primary blue button — risking overwriting the website's real timetable with the Demo Timetable.
- **Suggested fix:** Leave `updatedAt` undefined on the untouched initial Demo Timetable in `createInitialWorkspace()`.

### 5. Startup check's `Allow all (N)` double-counts `Full file access` + `Sync file`

- **Severity:** Should fix
- **Evidence:** `src/engine/startupChecks.ts:299` sets `allowable` to rows whose `fix` is in `PERMISSION_FIXES` (`allow-notifications`, `allow-files`, `allow-menu-bar`) **or** `'reconnect-sync'`. After a Mac app update when all 3 macOS permissions need re-allowing AND the sync file is waiting for file access (`needs-permission`), the button displays **`Allow all (4)`** even though `allowAll()` only asks for 3 permissions (`StartupCheckModal.tsx:272–277`) and automatically reconnects sync once file access is granted.
- **Suggested fix:** Count only unique permissions to request (or exclude `'reconnect-sync'` from the `Allow all (N)` count when `'allow-files'` is already in the list).

### 6. Opening Startup Check manually from `☰ → App → Startup check` auto-closes after 3 seconds when all checks pass

- **Severity:** Should fix
- **Evidence:** `src/components/StartupCheckModal.tsx:194–205`. The 3-second auto-close timer runs whenever `open && sum.allOk && !touched.current`, with no distinction between automatic launch open and manual open from `☰ → App → Startup check`. A teacher who opens Startup Check deliberately to verify when the website last saved or check their backup timestamp has the window disappear 3 seconds later unless they click inside it.
- **Suggested fix:** Pass an `autoClose?: boolean` prop (true on launch, false when opened manually from the ☰ menu) so manual checks stay open until the teacher closes them.

### 7. `Save now` button in `FileSyncDrawer` appears active during `conflict` and `error` states but silently does nothing when clicked

- **Severity:** Should fix
- **Evidence:** `src/components/FileSyncDrawer.tsx:69, 370`. `linked` is `true` for `'conflict'` and `'error'`, so the **"Save now"** button renders and looks clickable. However, `saveNow(true)` (`useLocalFileSync.ts:213`) returns immediately when `!activeRef.current` (which both `enterConflict` and `fail` set to `false`), so clicking **"Save now"** silently does nothing.
- **Suggested fix:** Hide or disable **"Save now"** while `status === 'conflict'` or `status === 'error'` (during `'error'`, the drawer already shows `"Unlink and choose the file again"` below).

### 8. `findSyncFiles()` stops scanning after 40 `.json` files in a large cloud folder and only scans 1 level deep

- **Severity:** Idea
- **Evidence:** `src/services/localFileSync.ts:421–452`. `MAX_SCAN_FILES = 40` slices `jsonFiles.slice(0, 40)` in arbitrary directory order before checking `isValidWorkspace`, so a teacher with 40+ unrelated `.json` files in a top-level Google Drive / OneDrive folder might miss `MVPlanner/mvplanner-workspace.json` unless `MVPlanner/` is prioritized first.
- **Suggested fix:** Always check `${root}/MVPlanner/${SYNC_FILE_SUGGESTED_NAME}` (and the `MVPlanner/` subfolder) first before scanning other subfolders, so unrelated `.json` files in a cloud folder can never crowd out the real sync file.

## Questions for the Builder

- In `StartupCheckModal.tsx:137`, the backup timestamp is re-checked 2 seconds after open (`window.setTimeout(() => void loadBackup(), 2000)`). On a slower Mac where hydration + `ensureDailyVersion` takes longer than 2 seconds, could `StartupCheckModal` subscribe to a store flag or re-check once `ensureDailyVersion` resolves instead of a fixed 2 s timer?
