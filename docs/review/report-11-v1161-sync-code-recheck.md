# Report 11: Independent Code Re-check of the v1.16.1 Sync and Data Safety Fixes

- **Brief:** [brief-11-v1161-sync-code-recheck.md](brief-11-v1161-sync-code-recheck.md)
- **Reviewer model:** Gemini (Antigravity) — independent (non-Claude)
- **Effort / thinking level:** High
- **Date:** 2026-12-05
- **Version reviewed:** v1.17.0 on `main` (auditing v1.16.1 commit `a315219` / PR #58)

## What I Checked

- Inspected the full PR #58 diff (`git show a315219`) and read `docs/review/check-04-10-v1160.md`, `src/hooks/useLocalFileSync.ts`, `src/services/localFileSync.ts`, `src/presets/demoBinder.ts`, `src/store/usePlannerStore.ts`, `src/engine/smartBumpEngine.ts`, `src/services/savedVersions.ts`, `src/components/BinderShelfModal.tsx`, `src/components/FileSyncDrawer.tsx`, `src/components/YourDataModal.tsx`, and all unit tests under `src/engine/__tests__/`.
- Audited every test file for unfixed-date dependencies (`createDemoBinder()`, `createInitialWorkspace()`, hardcoded ISO dates).

## Could Not Check

- Could not execute `npm ci && npm test` because `node_modules` is not preinstalled in this VM and outbound network access to `registry.npmjs.org` is blocked. All test logic and assertions were audited directly by reading the TypeScript test files.

## Task 1: Status of Every v1.16.1 Fix

| Ref | Status | Evidence (file & line) |
|---|---|---|
| **5.1** | **Partly closed** | Fixed on tab return (`src/hooks/useLocalFileSync.ts:374–386`), **but still open on app reopen / Reconnect** via `reconcileDecision()` (`src/services/localFileSync.ts:408`) — see Finding 1. |
| **5.2** | **Mostly closed** | `src/hooks/useLocalFileSync.ts:449–469` checks `pickNewerCopy` and calls `keepCopyFirst()`. Two gaps: `readSyncFile` throws before `adoptHandle` on locked files (Finding 3), and `keepCopyFirst()` runs even for an untouched demo (Finding 5). |
| **5.3 / 8.4** | **Closed** | `src/presets/demoBinder.ts:187` sets `updatedAt: undefined`; `pickNewerCopy` treats `undefined` as `0`, so any stamped sync file wins. |
| **5.4** | **Closed** | `src/components/BinderShelfModal.tsx:85, 104, 110–122, 371–394` and `src/components/FileSyncDrawer.tsx:62–79, 129–146` ask with `"Replace all"` / `"Cancel"` and abort if `saveVersion(..., 'before-restore', ...)` fails. |
| **5.4b** | **Closed** | `src/components/BinderShelfModal.tsx:52, 232–255` shows inline `Delete` / `Cancel` confirmation. |
| **5.5** | **Closed** | `src/engine/smartBumpEngine.ts:27, 133, 158` + `src/store/usePlannerStore.ts:397–416` move the overflow lesson into `binder.unplaced`, announce it in the toast, and undo cleanly with `⌘Z` / `Ctrl+Z`. |
| **5.6** | **Partly closed** | `usePlannerStore.ts:336, 347` keep `updatedAt` unchanged; `useLocalFileSync.ts:155–162` warns once when unlocked elsewhere; `405–411` re-reads on lock change when `status === 'error'`. Two edge cases remain (Finding 3). |
| **5.7** | **Closed** | `src/services/savedVersions.ts:110` checks `v.reason === 'daily' && v.day === today`. |
| **5.9** | **Closed** | `src/components/YourDataModal.tsx:68` adds `&& own.length > 0` to `canDelete`. |
| **8.1** | **Mostly closed** | `src/services/localFileSync.ts:366–370` + `useLocalFileSync.ts:244, 270, 365, 626` stop silent re-creation when deleted/moved. iCloud "Optimise Mac Storage" `.icloud` placeholders still trigger false `NotFoundError` (Finding 4). |
| **8.2** | **Closed** | `src/hooks/useLocalFileSync.ts:230` re-checks `getSyncFileLastModified(handle) !== knownModifiedRef.current` before signing. |
| **8.3** | **Closed** | `src/hooks/useLocalFileSync.ts:629–631` sets `activeRef.current = true` and calls `await signIfNeeded()` after `resolveConflict('file')`. |
| **8.7** | **Closed** | `src/components/FileSyncDrawer.tsx:400` hides `"Save now"` when `status === 'conflict' || status === 'error'`. |
| **H1** | **Closed** | `src/engine/__tests__/store.test.ts:43–45` empties `cellPlans` and `weeklyNotes` on the demo binder in `beforeEach`. |

## Task 3: Test Audit

- **New tests that would fail without their fix (6):**
  - `store.test.ts:187` (5.3 / 8.4: untouched demo `updatedAt === undefined` loses to real sync file)
  - `store.test.ts:195` (5.7: `ensureDailyVersion` creates a daily copy even when `before-clear` exists today)
  - `store.test.ts:202` (5.5: bump pushes last lesson into `unplaced`, Undo restores it)
  - `store.test.ts:165` (5.6: `enableLocalLock` / `disableLocalLock` preserve `updatedAt`)
  - `localFileSync.test.ts:158` (8.1: `assertSyncFileExists` throws `NotFoundError` for missing `path` handles)
  - `localFileSync.test.ts:164` (5.6: `readSyncFile` sets `encrypted: true / false`)
- **Fixes with no automated test (9):**
  - **5.1** (tab-return older-file conflict in `useLocalFileSync.ts:378–383`)
  - **5.2** (`openExistingFile` conflict + `keepCopyFirst`)
  - **5.4 & 5.4b** (`BinderShelfModal` & `FileSyncDrawer` `"Replace all"` / delete confirms and `saveVersion`-failure abort)
  - **5.6** (`noteSnap` unlocked-elsewhere warning toast & `lockPassphrase` re-read `useEffect`)
  - **5.9** (`YourDataModal` `canDelete` when only demo exists)
  - **8.2 & 8.3** (`signIfNeeded` `lastModified` re-check & `resolveConflict('file')` signing)
  - **8.7** (`FileSyncDrawer` hiding `"Save now"` in conflict/error)
  - *(Note: `useLocalFileSync.ts` currently has no hook-level tests at all.)*

## Task 4: Other Tests That Could Fail on a Future Date

- **`src/engine/__tests__/clearLessons.test.ts:9, 48`:** Calls `createInitialWorkspace()` with no fixed date and asserts `expect(keys.length).toBeGreaterThan(2)` (line 18) on the demo week chosen from today's clock. Passes today only because `createDemoBinder()` has `exceptions: []`; if school holidays are ever added to `createDemoBinder()`, running the test during a holiday week will fail just like H1.
- **`src/engine/__tests__/store.test.ts:35, 86–89`:** Still hardcodes `KEY = '2026-12-07__P1'` and `'2026-12-07'` while creating the demo binder from today's year (`createInitialWorkspace()`). Passes today because `updateCellPlan`/`pinCellToWeeklyNotes` don't validate against `binder.startDate..endDate`, but will drift outside the demo's school year after August 2027.
- **`src/engine/__tests__/printHtml.test.ts:7`:** Calls `buildPrintSpreadHTML(createDemoBinder(), 11, 11, ...)` with no fixed date; safe while every school year has >= 12 weeks, but non-deterministic.
- **`src/engine/__tests__/themes.test.ts:195, 208, 220, 258` & `weekTitle.test.ts:9`:** Call `createDemoBinder()` / `createInitialWorkspace()` without a fixed date; currently safe, though passing a fixed `today` (e.g. `'2026-11-26'`) makes the entire test suite deterministic.

## Findings

### 1. App reopen / Reconnect (`reconcileDecision`) still silently overwrites newer local work with an older sync file (5.1 incomplete)

- **Severity:** Must fix
- **Evidence:** `src/services/localFileSync.ts:398–411` and `src/hooks/useLocalFileSync.ts:275–289`.
  Suppose this browser and the sync file last matched at `T2` (`base = T2`, `local.updatedAt = T2`), and a cloud sync app later rolls the file back to an older version `T1 < T2`. On tab focus (`useLocalFileSync.ts:378`), `pickNewerCopy` returns `'local'` and opens Conflict — good. However, if the teacher **reopens the browser or clicks Reconnect**, `reconcile()` calls `reconcileDecision(local=T2, file=T1, base=T2)`:
  - `localChanged = (T2 !== T2) = false`
  - `fileChanged = (T1 !== T2) = true`
  - Line 408: `if (fileChanged) return 'file';`
  `reconcile()` then calls `applyFileWorkspace(snap.workspace)` (`useLocalFileSync.ts:286`) with **no conflict prompt and no `before-restore` Saved version**, silently rolling the teacher's lessons back to the older copy!
- **Suggested fix:** In `reconcileDecision()` (`src/services/localFileSync.ts:408`), when `fileChanged && !localChanged`, check `newer`: if `newer === 'local'` (the file changed to an *older* timestamp than this browser), return `'conflict'` instead of `'file'`, and add a unit test in `localFileSync.test.ts` for `(local=T2, file=T1, base=T2) -> 'conflict'`.

### 2. A few seconds of clock skew between two computers triggers false `"older copy"` conflicts (Task 2 bullet 2)

- **Severity:** Should fix
- **Evidence:** `src/store/usePlannerStore.ts` stamps every edit with raw `new Date().toISOString()`, and `src/hooks/useLocalFileSync.ts:378` enters Conflict whenever `pickNewerCopy(local, snap.workspace) === 'local'`. If Computer A's clock is even 5 seconds ahead of Computer B's clock:
  1. Computer A edits at real time `10:00:00` → stamps `10:00:05Z`.
  2. Computer B loads `10:00:05Z`, then edits 2 seconds later (real time `10:00:02`) → Computer B stamps **`10:00:02Z`** (moving `updatedAt` *backwards*!).
  3. Computer A returns to its tab → sees `10:00:02Z < 10:00:05Z` → shows the alarming `"Your sync file now holds an older copy"` conflict even though Computer B's edit is genuinely newer.
- **Suggested fix:** Make workspace timestamps monotonic when saving an edit in `usePlannerStore` (`new Date(Math.max(Date.now(), Date.parse(prev.updatedAt ?? '') + 1)).toISOString()`). That guarantees any computer that loaded A's edit always stamps strictly newer than A's timestamp, even if its clock is seconds or minutes behind.

### 3. Passphrase-lock auto-re-read fails after `openExistingFile`/`linkFile` on a locked file, and locking on a second `'idle'` computer triggers a false conflict (5.6 gaps)

- **Severity:** Should fix
- **Evidence:**
  - `src/hooks/useLocalFileSync.ts:449–454` (`openExistingFile`) and `514–516` (`linkFile`): `readSyncFile(handle, passphrase())` runs **before** `adoptHandle(handle)`. If the file is passphrase-locked, `readSyncFile` throws `SyncFileLockedError`, `fail(err)` sets `status = 'error'`, and `handleRef.current` remains `null`. When the teacher follows the error message and turns on the passphrase lock, the new effect at line 410 (`if (statusRef.current === 'error' && handleRef.current ...)`) does nothing because `handleRef.current` is `null` — the teacher has to pick the file again.
  - `src/hooks/useLocalFileSync.ts:246–250` (`saveNow`): If Computer A turns on the passphrase lock while Computer B is still in `'idle'` (not yet in `'error'`), and Computer B then turns on the same passphrase lock, `enableLocalLock` increments `dirtyRevision`, triggering `saveNow()`. Line 246 sees `current !== knownModifiedRef.current` and enters **Conflict** unconditionally, even though `snap.workspace.updatedAt === local.updatedAt` (identical lessons, both now locked with the same passphrase!).
- **Suggested fix:** In `openExistingFile` and `linkFile`, store `handleRef.current` (or call `adoptHandle`) before `readSyncFile` when the error is `SyncFileLockedError` so enabling the lock opens the file automatically. In `saveNow()`, if `current !== knownModifiedRef.current` and `readSyncFile` succeeds with `pickNewerCopy(local, snap.workspace) === 'same'`, update `knownModifiedRef.current` and write cleanly instead of raising a false conflict.

### 4. Mac app `assertSyncFileExists()` misreports iCloud "Optimise Mac Storage" evicted files as deleted (Task 2 bullet 5)

- **Severity:** Should fix
- **Evidence:** `src/services/localFileSync.ts:74–81, 366–370`. When macOS iCloud Drive evicts a file under "Optimise Mac Storage", `/.../mvplanner-workspace.json` is replaced on disk by the hidden stub `/.../.mvplanner-workspace.json.icloud`. `fs.stat(path)` throws `ENOENT`, `lastModified()` returns `0`, and `assertSyncFileExists()` throws `NotFoundError` (`"The sync file was moved or deleted. Link it again."`), misleading the teacher into thinking their file vanished.
- **Suggested fix:** When `fs.stat(path)` returns `ENOENT` in the Mac app, check whether `${dir}/.${fileName}.icloud` exists: if so, throw a clear message (`"iCloud Drive moved this file to the cloud to save space. Right-click the MVPlanner folder in Finder and choose Keep Downloaded."`) instead of `"moved or deleted"`.

### 5. `keepCopyFirst()` burns a non-daily Saved version slot even for an untouched Demo Timetable (Task 2 bullet 3)

- **Severity:** Should fix
- **Evidence:** `src/hooks/useLocalFileSync.ts:174–177, 453, 529` and `src/services/savedVersions.ts:13, 62–78`. Opening or linking an existing sync file on a fresh browser or Mac calls `keepCopyFirst()` (`saveVersion(st.workspace, 'before-restore', ...)`), even when `st.workspace.updatedAt === undefined` (an untouched Demo Timetable with zero teacher edits). Because all non-daily reasons (`manual`, `before-clear`, `before-restore`, `before-schedule`, `before-delete`) share a single `MAX_OTHER_VERSIONS = 10` bucket, redundant `'before-restore'` snapshots can push out manual or pre-schedule-change backups.
- **Suggested fix:** Skip `keepCopyFirst()` when `!st.workspace.updatedAt` (untouched demo), and consider protecting `'manual'` versions with their own cap (or raising `MAX_OTHER_VERSIONS`) so automatic `'before-restore'` copies can't evict a teacher's manual save.

### 6. Add hook-level tests for `useLocalFileSync` and pin fixed dates in `clearLessons.test.ts`, `store.test.ts`, and `printHtml.test.ts`

- **Severity:** Idea
- **Evidence:** Nine of the v1.16.1 fixes live in `useLocalFileSync.ts` or modal components and have zero automated tests (see Task 3 above); three test files still call `createDemoBinder()` / `createInitialWorkspace()` without a fixed date (see Task 4).
- **Suggested fix:** Add unit tests covering the `reconcileDecision` rollback case (Finding 1), `useLocalFileSync` tab-return/conflict/passphrase flows, and pass a fixed `today` string to `createDemoBinder('2026-11-26')` in the remaining tests.

## Questions for the Builder

None.
