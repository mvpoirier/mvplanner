# Report 32: Can Saved Plans Still Be Lost?

- **Brief:** [brief-32-plan-loss-audit.md](brief-32-plan-loss-audit.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-25
- **Version reviewed:** v1.37.0 (`main`, commit `6c0dca9`; brief was written for v1.35.1)

## What I Checked

Code audit of persistence, multi-tab sync, passphrase locking, linked sync files, Saved versions, backups, recovery, offline updates and existing automated tests:

- `CHANGELOG.md` (1.34.2 and later entries)
- `src/store/usePlannerStore.ts` (`IDB_KEY`, `RECOVERY_IDB_KEY`, `normaliseWorkspace`, `storedToken`, `keepOtherTabsCopy`, `lockThisTab`, `loadStored`, `persistNow`, `schedulePersist`, `flushPersist`, `hydrate`, `checkOtherTabs`, `unlockWithPassphrase`, `enableLocalLock`, `disableLocalLock`, `replaceWorkspace`, and window/BroadcastChannel listeners)
- `src/store/cryptoLock.ts` (`encryptJSON`, `decryptJSON`, `isEncryptedEnvelope`)
- `src/hooks/useLocalFileSync.ts` (`writeNow`, `signIfNeeded`, `saveNow`, `reconcile`, startup `useEffect`, visibility/focus `check`, `openHandle`, `linkFile`, `resolveConflict`)
- `src/services/localFileSync.ts` (`wrapBrowserHandle`, `pathTarget`, `readSyncFile`, `writeSyncFile`, `reconcileDecision`, `fileUnchangedSince`, `pickNewerCopy`)
- `src/services/savedVersions.ts` (`saveVersion`, `listVersions`, `readVersion`, `asRestored`)
- `src/services/backup.ts` (`backupPayload`, `downloadRecoveredData`, `backupToRestore`)
- `src/services/offlineCopy.ts`, `src/components/UpdateBar.tsx`, `src/App.tsx` (hydrate, lock screen, `finishEditingCell`, `saveBeforeReload`, `visibilitychange`/`pagehide`, `saveError`/`recovery` alert banner)
- `src/components/BinderShelfModal.tsx`, `src/components/FileSyncDrawer.tsx`, `src/components/SavedVersionsModal.tsx`, `src/components/ClearLessonsModal.tsx`, `src/components/YourDataModal.tsx`, `src/components/EditScheduleModal.tsx`
- `src/engine/tasks.ts` (`mergeOldNotes`, `todosToNotes`)
- `src/engine/__tests__/store.test.ts`, `src/engine/__tests__/localFileSync.test.ts`, `src/engine/__tests__/clearAndRestore.test.ts`

## Could Not Check

- **Live multi-tab desktop browser (Chrome/Edge) and Mac app testing:** Not run in this remote environment (`node_modules` is not installed and there is no live multi-tab desktop browser with File System Access API cloud folders). All findings below come directly from tracing the source code and tests.
- **Running `npm test`:** Not run because `node_modules` is not installed in the checkout.

## Task Summary

| Task | Result | Short summary |
|---|---|---|
| 1. Loading and locking | **Fine** | Only one code path writes `mvplanner_workspace_v1` (`persistNow` at `src/store/usePlannerStore.ts:344`), and its `ready()` guard blocks all writes before `hydrate()` finishes, while `locked` is true, or while `persistBlocked` is true (see details below). |
| 2. Several tabs | **Finding** | `persistNow` only checks `IDB_KEY` when `otherTabSaved` was set by `checkOtherTabs`, so tabs without `BroadcastChannel`, sleeping/backgrounded tabs closed via `pagehide`, or tabs saving at the same moment (or during PBKDF2 encryption) can overwrite a newer copy with no copy sent to Saved versions (Findings 1, 10). Concurrent `saveVersion` calls across tabs can also drop a saved version (Finding 1). |
| 3. The lock across tabs | **Finding** | Three critical gaps: an unlocked tab whose `otherTabSaved` is false overwrites a newly locked workspace with plaintext and unlocks the first tab too (Finding 1); a dirty tab locked by another tab silently drops its unsaved edits with no notice (Finding 3); a dirty tab still holding the old passphrase after another tab removed the lock re-encrypts storage and locks the first tab out (Finding 4). Also `enableLocalLock`/`disableLocalLock` claim success even if saving fails (Finding 6). |
| 4. Sync file | **Finding** | Startup recovery (`updatedAt: undefined`) combined with an existing `mvplanner-sync-base` makes `reconcileDecision` return `'local'`, **silently overwriting the linked sync file with the empty Demo Timetable** (Finding 2). Two tabs sharing one sync file hit false conflicts on tab switch (Finding 7). Clock-behind restores via `asRestored` can stamp older than the sync file (Finding 8). |
| 5. Failures | **Finding** | Partially damaged data (`schemaVersion: 1` with a broken binder) throws outside `hydrate()`'s `try/catch`, hanging on "Loading MVPlanner…" forever (Finding 5). Storage full during recovery still shows a broken "Download the kept data" banner (Finding 9). Damaged encrypted data looks identical to a wrong passphrase with no recovery path (Finding 9). Closing a tab during debounce/encryption/storage-full gives no `beforeunload` warning (Finding 10). |
| 6. Tests | **Finding** | Eleven high-risk scenarios have no automated test coverage (see Task 6 list below). |

### Task 1 Trace: Every Path That Writes `mvplanner_workspace_v1`

A full-repo search (`IDB_KEY`, `mvplanner_workspace_v1`, `idbSet`) confirms there is **only one** write to `mvplanner_workspace_v1`:

- `src/store/usePlannerStore.ts:344` (`await idbSet(IDB_KEY, data)`) inside `persistNow()`.

Callers of `persistNow()`:
1. `schedulePersist()` (`usePlannerStore.ts:360–367`, 250 ms timer) — called only from `commit()` (`line 388`, all workspace-mutating actions + `undo`/`redo`) and `replaceWorkspace()` (`line 862`).
2. `flushPersist()` (`usePlannerStore.ts:430–436`) — called from `enableLocalLock()` (`line 535`), `disableLocalLock()` (`line 546`), and `src/App.tsx` (`finishEditingCell` line 215, `saveBeforeReload` line 222, `visibilitychange` hidden line 328, `pagehide` line 331).

Why it cannot write before loading finishes or while locked:
- `persistNow()` checks `ready()` (`get().hydrated && !get().locked && !persistBlocked`) at entry (`line 328`) **and again** after `await encryptJSON(...)` right before `idbSet` (`line 343`).
- `hydrated` starts `false` (`line 410`) and is only set `true` once `hydrate()` finishes (`lines 448, 452, 457, 462→311, 476`). While `hydrated` is `false`, `App.tsx:655` renders only the loading screen.
- When `hydrate()` finds an `EncryptedEnvelope`, it sets `locked: true` (`line 457`) and leaves `dirtyRevision === savedRev === 0`. When another tab locks storage, `lockThisTab()` sets `locked: true` and `savedRev = get().dirtyRevision` (`lines 295–296`). While `locked` is `true`, `App.tsx:663` renders only the lock screen.
- `persistNow()` and `checkOtherTabs()` are serialised on `saveQueue` (`lines 356, 511`), so an older queued write cannot finish after a newer lock or save within the same tab.

*(Note: this guards **pre-hydration** and **already-locked** tabs properly. The cross-tab locking failures when a tab was open and unlocked before another tab locked storage are covered in Findings 1, 3 and 4.)*

## Findings

### 1. A tab that hasn't seen a BroadcastChannel message overwrites another tab's newer (or newly locked) plans without saving a copy

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:269–290, 334–348, 906–914`; `src/services/savedVersions.ts:125`
- **Evidence:** In `persistNow()`, `keepOtherTabsCopy()` only runs inside `if (otherTabSaved)` (`usePlannerStore.ts:334–340`). `otherTabSaved` is only ever set to `true` by `checkOtherTabs()` (`lines 493, 502`), which only runs on a `BroadcastChannel` `'message'` event, `pageshow`, `focus`, or `visibilitychange` (to `visible`). Four real paths bypass `keepOtherTabsCopy()`:
  1. **Browsers without `BroadcastChannel`** (`tabs === null`, `line 236`): two side-by-side windows, or a background tab with an unsaved edit closed via its `×` button (`pagehide` → `flushPersist`, no `focus`/`visible`), never set `otherTabSaved`, so `idbSet(IDB_KEY, data)` silently overwrites the other tab's copy with nothing saved to Saved versions.
  2. **Simultaneous saves or slow encryption across two/three tabs (even with `BroadcastChannel`):** Tab 1 and Tab 2 both start `persistNow()` before Tab 1's `tabs.postMessage` arrives in Tab 2, or Tab 1 writes while Tab 2 is inside `await encryptJSON(...)` (`line 342`, PBKDF2 with 150,000 iterations takes ~50–200 ms). Because `keepOtherTabsCopy()` ran *before* `encryptJSON` (or was skipped), Tab 2 overwrites Tab 1's save without reading it.
  3. **Sleeping / frozen tab:** A tab that missed a `BroadcastChannel` message while suspended (acknowledged by the comment at `line 905`) and is then closed via `pagehide` → `flushPersist` has `otherTabSaved === false` and overwrites `IDB_KEY` directly.
  4. **Passphrase lock defeated across tabs:** In any of cases 1–3, if Tab 1 turned on the passphrase lock (`enableLocalLock`) while Tab 2 still had `lockPassphrase: null` and an unsaved edit, Tab 2 skips `keepOtherTabsCopy()` and writes **plaintext** over Tab 1's encrypted envelope (`line 344`). Tab 2 then posts its token (`line 347`); Tab 1 (idle, `dirtyRevision === savedRev`) runs `checkOtherTabs()`, sees plaintext at `IDB_KEY`, and calls `loadStored(ws, stored, null)` (`line 508`) — **silently turning the passphrase lock off in Tab 1 too and leaving all plans unencrypted.**
  5. **Three-tab `saveVersion` race:** Even when two tabs *do* call `keepOtherTabsCopy()` near the same time, `saveVersion()` (`savedVersions.ts:125`) does a non-atomic `await idbSet(KEY, prune([v, ...(await listVersions())]))`, so the second tab's write can overwrite the first tab's Saved version entry.
- **Suggested fix:** Remove the `if (otherTabSaved)` gate so `persistNow()` **always** reads and checks `IDB_KEY` against `myToken` before writing — and do the check **after** `encryptJSON` (or wrap the entire check → `saveVersion` → `idbSet(IDB_KEY)` sequence in `navigator.locks.request('mvplanner-save', ...)` when available, with a single-transaction IndexedDB compare-and-swap fallback when Web Locks isn't available). Also serialise `saveVersion()` under the same cross-tab lock (or an IndexedDB readwrite transaction) so concurrent tabs can't overwrite each other's Saved versions.

### 2. Unreadable or missing browser data at startup silently overwrites the linked sync file with the empty Demo Timetable

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/services/localFileSync.ts:489–504` (`reconcileDecision`), `src/store/usePlannerStore.ts:448, 476` (`hydrate`), `src/hooks/useLocalFileSync.ts:340–362` (`reconcile`)
- **Evidence:** When `hydrate()` finds unreadable data in `mvplanner_workspace_v1` (`usePlannerStore.ts:465–476`) — or cannot read `IDB_KEY` (`line 448`) — it opens the Demo Timetable with `updatedAt: undefined`, with the comment: *"A linked sync file must win over the demo that opens instead."* Immediately after `hydrated` becomes `true`, `useLocalFileSync`'s startup effect calls `reconcile()` (`useLocalFileSync.ts:413`):
  1. Suppose the teacher's real timetable (`updatedAt: T1`) synced yesterday, so `mvplanner-sync-base` holds `'T1'` and the linked sync file still holds `T1`.
  2. `reconcile()` calls `reconcileDecision(local, file, base)` (`useLocalFileSync.ts:341`) with `local.updatedAt === undefined`, `file.updatedAt === T1`, `base === T1`.
  3. Inside `reconcileDecision` (`localFileSync.ts:494–502`):
     - `newer = pickNewerCopy(local, file)` → `'file'` (because `local.updatedAt` is `undefined`).
     - `localChanged = ('' !== T1)` → **`true`**.
     - `fileChanged = (T1 !== T1)` → **`false`**.
     - Line 502 runs `if (localChanged) return 'local';` — **without** checking whether `local` is an untouched demo or older than `file` (unlike line 501, which checks `newer === 'local'` for `fileChanged`).
  4. `reconcile()` (`useLocalFileSync.ts:361–362`) receives `'local'` and immediately runs `await writeNow()`, **overwriting the teacher's linked sync file with the blank Demo Timetable.** (If another computer had edited the sync file to `T2`, `localChanged && fileChanged` enters `'conflict'` instead of loading the sync file.)
  5. The same overwrite happens if `mvplanner_workspace_v1` is missing/cleared while `mvplanner-linked-file-handle` and `mvplanner-sync-base` still exist.
- **Suggested fix:** In `reconcileDecision()`, if `!local.updatedAt` (or `isUntouchedDemo(local)`) and `file` exists, always return `'file'` regardless of `base`. More generally, when only `localChanged` is true but `newer === 'file'` (local is older than the file), return `'conflict'` (or `'file'` if local has no `updatedAt`), never silently `'local'`.

### 3. Turning the passphrase lock on (or changing the passphrase) in one tab silently destroys unsaved edits in another tab

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:273–297` (`keepOtherTabsCopy`, `lockThisTab`)
- **Evidence:** Suppose Tab 1 and Tab 2 are both open. Tab 2 has unsaved edits (`dirtyRevision !== savedRev`, e.g. within the 250 ms debounce, during typing, or after a storage failure). Tab 1 turns on the passphrase lock (`enableLocalLock`) or switches to a new passphrase. When Tab 2 runs `persistNow()` → `keepOtherTabsCopy()`:
  - `isEncryptedEnvelope(stored)` is `true`, and decrypting with Tab 2's passphrase (`null` or the old passphrase) fails, so `theirs` is `null` (`lines 273–278`).
  - Lines 279–283 call `lockThisTab(stored)` and return `false`.
  - `lockThisTab()` (`lines 292–297`) immediately replaces `workspace` in memory with `createInitialWorkspace()`, wipes `past`/`future`, sets `savedRev = dirtyRevision`, and shows the lock screen.
  - Tab 2's unsaved edits are **permanently discarded** without being saved to Saved versions and without telling the teacher they were lost.
- **Suggested fix:** Never write Tab 2's unsaved edits unencrypted to storage, but before `lockThisTab()` clears `workspace`, hold Tab 2's unsaved workspace in memory (e.g. a `pendingUnsaved` field) and display a clear message on the lock screen telling the teacher that this tab had unsaved changes when another tab locked MVPlanner. Once the teacher unlocks with the new passphrase, save that held copy into Saved versions (encrypted with the new passphrase) and show a toast saying where to find it.

### 4. Turning the passphrase lock off in one tab while another tab has unsaved edits re-locks storage and locks the first tab out

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:270–290, 334–348, 496–508`
- **Evidence:** Suppose Tab 1 and Tab 2 are both open and unlocked with passphrase `'pw'`. Tab 2 has an unsaved edit (`dirtyRevision !== savedRev`).
  1. Tab 1 clicks **Remove Passphrase Lock** (`disableLocalLock()`), writing plaintext to `IDB_KEY` and broadcasting.
  2. Tab 2 receives the broadcast (`otherTabSaved = true`), then runs `persistNow()`:
     - `keepOtherTabsCopy('pw')` (`lines 270–288`) sees that `stored` is plaintext, normalises it, and saves Tab 1's copy to Saved versions **encrypted with `'pw'`** (`line 286`), even though the teacher just removed `'pw'`.
     - Lines 341–344 still read Tab 2's stale `lockPassphrase` (`'pw'`), encrypt Tab 2's workspace, write an `EncryptedEnvelope` back to `IDB_KEY`, and broadcast.
  3. Tab 1 (now idle with `lockPassphrase: null`) receives Tab 2's broadcast, runs `checkOtherTabs()`, sees an `EncryptedEnvelope` at `IDB_KEY`, and calls `lockThisTab(stored)` (`line 504`) — locking Tab 1 immediately after the teacher removed the lock.
  4. When the teacher unlocks and removes the lock again, the Saved version of Tab 1's copy created in step 2 remains encrypted with `'pw'`, so it cannot be opened without re-enabling the lock with `'pw'`.
- **Suggested fix:** When `keepOtherTabsCopy()` finds a **plaintext** workspace in `IDB_KEY` while this tab still holds a non-null `lockPassphrase` (and `storedToken(stored) !== myToken`, meaning another tab deliberately removed the lock), clear this tab's `lockPassphrase` to `null` (and save the other tab's copy unencrypted to Saved versions, or inform the teacher) instead of silently re-encrypting storage with the removed passphrase.

### 5. Partially corrupted stored data throws outside `hydrate()`'s `try/catch` and leaves MVPlanner stuck on "Loading MVPlanner…" forever

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:172–199, 442–464`; `src/engine/tasks.ts:191–192`
- **Evidence:** In `hydrate()`, only `await idbGet(IDB_KEY)` is inside `try/catch` (`usePlannerStore.ts:442–450`). Line 460 (`const ws = normaliseWorkspace(stored)`) and line 462 (`loadStored(ws, stored, null)`) run **outside** `try/catch`. `normaliseWorkspace()` only checks `ws.schemaVersion === 1`, `typeof ws.binders === 'object'`, and `Object.keys(ws.binders).length > 0`, before calling `withMergedNotes(out)` → `mergeOldNotes(b, today)` (`src/engine/tasks.ts:192`), which directly accesses `binder.notesMerged`, and `loadStored` calls `todayNav(active)` → `resolveSchedule(active)`. If `stored` has `schemaVersion: 1` with a corrupted/null binder entry or missing required fields (`periods`, `startDate`, `cellPlans`), `normaliseWorkspace` or `loadStored` throws an unhandled rejection. `hydrated` stays `false` forever, `RECOVERY_IDB_KEY` is never written, and `App.tsx:655` permanently shows `"Loading MVPlanner…"` with no way to download the data or open a backup.
- **Suggested fix:** Wrap `normaliseWorkspace(stored)` and `loadStored(...)` in `try/catch` inside `hydrate()`, falling through to the `RECOVERY_IDB_KEY` recovery path whenever normalisation or initial schedule resolution throws (and similarly validate individual binders inside `normaliseWorkspace()`).

### 6. Turning the passphrase lock on or off claims success even when saving to IndexedDB fails (leaving plans unlocked on disk)

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:528–548` (`enableLocalLock`, `disableLocalLock`); `src/components/BinderShelfModal.tsx:336–378`
- **Evidence:** `enableLocalLock(passphrase)` (`usePlannerStore.ts:528–537`) sets `lockPassphrase: passphrase` in memory *before* calling `await get().flushPersist()`, and never checks whether the save succeeded (`get().saveError` or `savedRev`). If `flushPersist()` fails (storage full, blocked storage, or `persistBlocked`), `persistNow()` catches the error, leaves `mvplanner_workspace_v1` **unencrypted** on disk, and shows a failure toast — and then line 536 immediately overwrites that toast with `"Passphrase lock turned on for this browser."`, while `BinderShelfModal.tsx:343` shows the green **Encrypted** badge. The teacher thinks their plans are locked on a shared computer when the stored copy is still plaintext. `disableLocalLock()` has the mirror problem: if saving fails, it still sets `lockPassphrase: null` and shows `"Passphrase lock removed."` while storage remains encrypted.
- **Suggested fix:** In `enableLocalLock` and `disableLocalLock`, verify that `flushPersist()` actually saved (no `saveError` and `savedRev === targetRev`) before showing the success toast; if it failed, roll back `lockPassphrase` to its previous value so the UI badge and subsequent saves stay truthful about what is on disk.

### 7. Two tabs sharing one linked sync file trigger false conflicts against their own identical copy on tab switch

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:304–305` (`loadStored`); `src/hooks/useLocalFileSync.ts:433–481` (`check`), `250–269` (`writeNow`), `524–552` (`openHandle`), `736–758` (`resolveConflict`)
- **Evidence:**
  1. When Tab 1 edits (`T1`), saves to IndexedDB (250 ms), and writes `T1` to the sync file (`lastModified` → `M1`), Tab 2 receives the BroadcastChannel update and runs `loadStored(V1)` (`usePlannerStore.ts:305`), which increments Tab 2's `dirtyRevision` (`0 → 1`) while Tab 2's `syncedRevRef.current` stays `0`, `syncedStampRef.current` stays `T0`, and `knownModifiedRef.current` stays `M0`.
  2. When the teacher switches to Tab 2 (before Tab 2's 800 ms debounce timer fires, or after background timer throttling), `useLocalFileSync`'s `visibilitychange`/`focus` `check()` (`lines 434–473`) runs:
     - `current !== knownModifiedRef.current` (`M1 !== M0`), so it reads the sync file (`snap.workspace.updatedAt === T1`).
     - `fileUnchangedSince(snap.workspace, syncedStampRef.current)` is `false` (`T1 !== T0`).
     - Line 450 checks `if (hasUnsavedChanges())` — which is `true` because `loadStored` bumped `dirtyRevision` — and immediately calls `enterConflict(snap.workspace, snap.lastModified)`!
     - Unlike `saveNow()` (`line 303`), `check()` never checks whether `snap.workspace` already matches `usePlannerStore.getState().workspace.updatedAt` (`T1 === T1`). Tab 2 freezes into a false Conflict against its own identical copy and stops syncing until manually resolved.
  3. Because `loadStored` bumps `dirtyRevision` in every open tab, Tab 1 and Tab 2 also race to call `writeSyncFile` (`createWritable()`) on the same file ~250 ms apart; in Chromium, overlapping `createWritable()` calls can fail with `NoModificationAllowedError`, putting one tab into sync `error` state. (In the Mac app, `pathTarget.writeText` at `src/services/localFileSync.ts:94` also uses a fixed temp name `${path}.saving`, which would collide if two writers ever ran at once.)
  4. In `openHandle` (`line 533`) and `resolveConflict('file')` (`line 744`), `activeRef.current = true` is set without `busyRef.current = true` before `await signIfNeeded()` / `await writeNow()`, allowing a `focus` check or debounced `saveNow()` to overlap with signing/writing.
- **Suggested fix:** In `useLocalFileSync.ts`'s `check()` (right after `noteSnap(snap)`), add the same check `saveNow()` already has: if `snap.workspace` matches the current store's `workspace.updatedAt` (and encryption state), update `knownModifiedRef`, `syncedRevRef`, and `noteSynced` and return cleanly instead of entering conflict. Consider using a unique temp suffix in `pathTarget.writeText` and guarding `openHandle`/`resolveConflict` with `busyRef`.

### 8. Restoring a Saved version or `.json` backup on a computer whose clock is behind can stamp older than the sync file

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/services/savedVersions.ts:157–159` (`asRestored`); `src/services/backup.ts:50–53` (`backupToRestore`); `src/components/SavedVersionsModal.tsx:56`; `src/components/FileSyncDrawer.tsx:106`
- **Evidence:** Normal edits use `editStamp(state.workspace.updatedAt)` (`usePlannerStore.ts:259–263`) so a computer whose clock runs behind another's never stamps an edit older than the copy it was made on. However, `asRestored(ws, now)` (`savedVersions.ts:157–159`) and `backupToRestore(data, now)` (`backup.ts:50–53`) stamp raw `now.toISOString()` without comparing against the current workspace's `updatedAt`. If Computer A's clock is even a few seconds behind Computer B's last save, restoring a backup or saved version produces an `updatedAt` *older* than the sync file's timestamp — triggering a false "older copy" conflict on Computer B, or letting the pre-restore sync file silently overwrite the restore if opened without a `base` (e.g. `openHandle` / `linkFile`).
- **Suggested fix:** Pass the current workspace's `updatedAt` into `asRestored` / `backupToRestore` (or compute `editStamp(state.workspace.updatedAt, next.updatedAt)` inside `replaceWorkspace` when restoring) so a restore is guaranteed strictly newer than what it replaced.

### 9. Startup recovery and lock-screen edge cases can mislead the teacher or leave damaged encrypted data unrecoverable

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:465–476` (`hydrate`), `515–526` (`unlockWithPassphrase`); `src/App.tsx:663–709, 1222–1269`; `src/services/backup.ts:39–44`
- **Evidence:**
  1. **Storage full during recovery:** When `idbGet(IDB_KEY)` returns unreadable data and `await idbSet(RECOVERY_IDB_KEY, ...)` fails (`usePlannerStore.ts:471–474`), `persistBlocked` stays `true` (good: the original unreadable data in `IDB_KEY` is not overwritten). However, line 476 still sets `recovery: { at }`, so `App.tsx:1227–1247` tells the teacher *"They were kept aside, not deleted"* and shows **Download the kept data**, which calls `downloadRecoveredData()` (`backup.ts:39–44`) — reading `RECOVERY_IDB_KEY`, which either doesn't exist (button does nothing silently) or holds an unrelated older copy.
  2. **Damaged encrypted data on the lock screen:** If `mvplanner_workspace_v1` holds an `EncryptedEnvelope` whose `salt`/`iv`/`ciphertext` was damaged or whose decrypted payload fails `normaliseWorkspace()`, `unlockWithPassphrase()` (`usePlannerStore.ts:515–526`) returns `false` and `App.tsx:688, 700` shows *"Incorrect passphrase. Try again."* indefinitely, with no way on the lock screen to distinguish damaged data from a wrong passphrase, download the raw envelope, or recover from a backup/sync file.
- **Suggested fix:** If `idbSet(RECOVERY_IDB_KEY, ...)` fails, keep the unreadable `stored` value in memory so **Download the kept data** downloads it directly from memory (and adjust the message when storage refused the copy). In `unlockWithPassphrase()`, distinguish a decryption failure (`OperationError`) from invalid decrypted workspace data (`normaliseWorkspace` returning `null`), and offer a recovery download on the lock screen if data fails validation.

### 10. Closing a tab mid-save (debounce, PBKDF2 encryption, or full storage) gives no warning, and changing a passphrase briefly writes plaintext to the sync file

- **Severity:** Should fix
- **Confidence:** Likely
- **Where:** `src/App.tsx:325–339`; `src/components/BinderShelfModal.tsx:226–231, 349–378`; `src/store/usePlannerStore.ts:539–548, 806`
- **Evidence:**
  1. **No `beforeunload` guard for unsaved edits:** `App.tsx:326–339` flushes saves on `visibilitychange` and `pagehide`, which cannot `await` async IndexedDB transactions or Web Crypto PBKDF2 encryption (150,000 iterations). If a teacher closes the tab immediately after editing (especially with the passphrase lock on, or while `saveError` is active), the browser can terminate the tab before the save completes and drop the newest edits silently (older saved plans in `IDB_KEY` remain intact because IDB writes are atomic).
  2. **Two-step passphrase change leaks plaintext to the sync file:** Because `BinderShelfModal.tsx:349–378` has no "Change passphrase" action, changing a passphrase requires clicking **Remove Passphrase Lock** (`disableLocalLock`) and then typing a new passphrase and clicking **Enable Lock**. `disableLocalLock()` immediately writes plaintext to IndexedDB and bumps `dirtyRevision`, so after 800 ms (before any teacher finishes typing a new passphrase) `useLocalFileSync` writes an **unencrypted plaintext copy** to the cloud-synced file (which cloud version history retains).
  3. **Misleading Saved versions toast when storage is full:** In `BinderShelfModal.tsx:226–231`, if `saveVersion(st.workspace, 'before-delete', ...)` fails (storage full), the error is swallowed and `deleteBinder()` (`usePlannerStore.ts:806`) still shows *"Deleted '…'. A copy is in Saved versions."* even though no copy was saved.
- **Suggested fix:** Add a `beforeunload` handler that prompts only when `dirtyRevision !== savedRev` or `saveError !== null`. Add a single-step **Change Passphrase** option in `BinderShelfModal` (encrypting directly under the new passphrase without writing plaintext in between). Only include *"A copy is in Saved versions."* in `deleteBinder`'s toast when `saveVersion` succeeded.

### 11. Earlier Saved versions stay unencrypted when the passphrase lock is turned on, and become unreadable after changing passphrases

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/services/savedVersions.ts:110–151`; `src/store/usePlannerStore.ts:528–548`
- **Evidence:** Enabling the passphrase lock encrypts `mvplanner_workspace_v1` and future Saved versions, but leaves up to 40 older Saved versions in `mvplanner-saved-versions` unencrypted in IndexedDB. Conversely, after changing from passphrase A to passphrase B, older encrypted Saved versions cannot be opened because `readVersion()` (`savedVersions.ts:137–151`) only tries the current `lockPassphrase`.
- **Suggested fix:** When enabling, removing or changing the passphrase lock, consider re-encrypting (or decrypting) existing Saved versions — or clearly note in the lock panel that older Saved versions keep the lock state they were saved with.

## Task 6: Important Cases Not Covered by Any Automatic Test

`src/engine/__tests__/store.test.ts` and `src/engine/__tests__/localFileSync.test.ts` cover basic hydration, single-tab lock persistence, and happy-path `checkOtherTabs` followed by `flushPersist`, but **none** of the following high-risk cases are tested:

1. **Dirty tab saving when `checkOtherTabs()` did NOT run first** (simulating no `BroadcastChannel`, a sleeping tab closed via `pagehide`, or simultaneous saves across two/three tabs) — both unlocked and when the other tab turned the passphrase lock on (Finding 1).
2. **Interleaved saves during async encryption (`encryptJSON`)** across two or three tabs, plus concurrent `saveVersion()` calls (Finding 1).
3. **Dirty tab when another tab turns the passphrase lock ON or changes passphrase** — verifying unsaved edits are preserved/surfaced rather than silently discarded, and plaintext never overwrites the encrypted envelope (Findings 1, 3).
4. **Dirty tab when another tab turns the passphrase lock OFF** — verifying the dirty tab does not re-encrypt `IDB_KEY` with the stale passphrase and lock the first tab out (Finding 4).
5. **`enableLocalLock` and `disableLocalLock` when IndexedDB throws (`QuotaExceededError`) or `persistBlocked` is true** — verifying the UI state and toast don't falsely claim the lock changed (Finding 6).
6. **`reconcileDecision` after startup recovery / IDB failure** (`local.updatedAt === undefined`, `file.updatedAt === T1`, `base === T1`) — verifying the untouched Demo Timetable never overwrites the linked sync file (Finding 2).
7. **Partially corrupted stored data in `hydrate()`** (`schemaVersion: 1` with a `null`/broken binder) — verifying `hydrate()` recovers instead of rejecting and sticking on `hydrated: false` (Finding 5).
8. **Storage full during `hydrate()` recovery** (`idbSet(RECOVERY_IDB_KEY)` throwing) — verifying `IDB_KEY` stays protected and the recovery download still works or warns accurately (Finding 9).
9. **The `useLocalFileSync` hook itself (zero automated tests exist for the hook):** two tabs sharing one sync file (`loadStored` bumping `dirtyRevision` then `focus` `check()`), concurrent `saveNow()`/`check()`/`openHandle()`/`resolveConflict()`, and passphrase lock toggled while linked (Finding 7).
10. **Restoring a Saved version or `.json` backup when the local clock is behind the sync file's timestamp** (`asRestored` / `backupToRestore`, Finding 8).
11. **Corrupted `EncryptedEnvelope` or invalid decrypted workspace in `unlockWithPassphrase()`** (Finding 9).

## Questions for the Builder

1. In Finding 3 (Tab 2 has unsaved edits when Tab 1 turns the passphrase lock on), would Mike prefer keeping Tab 2's unsaved copy in memory until Tab 2 is unlocked with the new passphrase (then saving it to Saved versions encrypted), or offering an immediate "Download unsaved edits" button on Tab 2's lock screen as well?
2. For Finding 1, is `navigator.locks` (with a plain single-transaction IndexedDB fallback for older browsers) acceptable in all targets (Chrome, Safari, Firefox, Android Chrome, and the Mac app)?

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
| 10 | | |
| 11 | | |
