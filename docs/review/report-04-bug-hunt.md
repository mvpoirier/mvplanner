# Report 04: Focused Bug Hunt (Export Studio & Sync/Restore v1.7.2)

- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-11-30
- **Scope:** Unbriefed bug hunt requested and approved by Mike (chat-first, keepers only), cross-checked against `docs/review/check-01-03-v170.md` and `CHANGELOG.md` through v1.7.2 (`2504e64`, zero overlap).

## What I Checked

- `src/App.tsx` and `src/components/ExportStudioModal.tsx` (multi-year binder switching + Export & Print Studio state)
- `src/store/usePlannerStore.ts`, `src/hooks/useLocalFileSync.ts`, `src/services/localFileSync.ts`, and `src/components/FileSyncDrawer.tsx` (passphrase lock + linked sync file behavior)
- `src/components/BinderShelfModal.tsx`, `src/components/FileSyncDrawer.tsx`, and `src/components/SavedVersionsModal.tsx` (v1.7.2 `asRestored()` coverage across restore paths)

## Findings

### F1: Export & Print Studio keeps stale course and week-range state after switching or creating a binder (empty Pacing Sheet & truncated/wrong week exports)

- **Severity:** Must fix
- **Where:** `src/App.tsx:657-662`, `src/components/ExportStudioModal.tsx:46-60, 84-103, 215-241, 295-305`
- **Evidence:** `App.tsx:657-662` renders `<ExportStudioModal ... binder={activeBinder} schedule={schedule} />` permanently without `key={activeBinder.id}` (it returns `null` only inside the component at line 67). `ExportStudioModal.tsx:46-52` initializes `toIdx` (`useState(Math.max(0, schedule.weeks.length - 1))`) and `pacingCourse` (`useState(...)`) **only once on initial mount**, with no `useEffect` resetting them when `binder` or `schedule` changes.
  - **Reproduction:** Start on Demo Timetable (44 weeks, `PHY10` first), then create a new year in Setup Wizard (e.g. NIST 2026–2027: 46 weeks, `13 PHY` first) or switch binders in Binder Shelf.
  - **Pacing Sheet failure:** The `<select>` displays `13 PHY`, hiding that React state `pacingCourse` is still `'PHY10'`. Exporting outputs an **empty pacing sheet (0 slots)** (`Exported PHY10 pacing sheet (0 slots).`).
  - **Truncated / out-of-range weeks:** `toIdx` stays at `43`, silently dropping the last 2 weeks of a 46-week binder across PDF, Excel, CSV, ICS, HTML, and Markdown exports. Going 46 → 44 leaves `toIdx = 45` (out of bounds).
- **Suggested fix:** Mount `<ExportStudioModal key={activeBinder.id} ... />` in `src/App.tsx:657` **and** add a `useEffect` in `ExportStudioModal.tsx` (triggered when `open`, `schedule.weeks.length`, or `classCourses` changes) that clamps `fromIdx`/`toIdx` to `[0, Math.max(0, schedule.weeks.length - 1)]` and resets `pacingCourse` whenever it is no longer in `classCourses`.

---

### F2: Enabling or removing the local passphrase lock never updates the linked sync file

- **Severity:** Must fix
- **Where:** `src/store/usePlannerStore.ts:231-244`, `src/hooks/useLocalFileSync.ts:172-197, 238-243`, `src/services/localFileSync.ts:202-216`, `src/components/FileSyncDrawer.tsx:300-303`
- **Evidence:** `enableLocalLock` (`usePlannerStore.ts:231-237`) and `disableLocalLock` (`usePlannerStore.ts:239-244`) rewrite IndexedDB and update `lockPassphrase`, but neither updates `workspace.updatedAt` nor increments `dirtyRevision` (and `useLocalFileSync.ts:239-243` only schedules a sync-file write when `dirtyRevision` changes).
  - **Removing the lock breaks sync on reload:** Link a sync file, enable passphrase lock, make any edit (sync file on disk is now encrypted), then click **Remove Passphrase Lock** and reload without another edit. Startup `reconcile()` calls `readSyncFile(handle, null)`, hits `SyncFileLockedError`, and puts sync into a broken error state even though the teacher removed the lock.
  - **Enabling the lock leaves cloud sync file in plaintext:** With a linked sync file active, enabling the lock displays `"Encrypted"` and tells the user *"the sync file is encrypted with the same passphrase"*, yet the `.json` file in OneDrive/iCloud/Dropbox stays unencrypted on disk until a future edit triggers `dirtyRevision`.
- **Suggested fix:** In both `enableLocalLock` and `disableLocalLock` (`src/store/usePlannerStore.ts:231-244`), clear any pending `persistTimer`, stamp `workspace = { ...ws, updatedAt: new Date().toISOString() }`, persist it, and update state with `{ workspace, lockPassphrase: ..., dirtyRevision: get().dirtyRevision + 1 }` so `useLocalFileSync` immediately rewrites the linked sync file.

---

### F3: Restoring a JSON backup from Binder Shelf (or File Sync) missed the v1.7.2 `asRestored()` fix — linked sync files still silently revert the restore

- **Severity:** Must fix
- **Where:** `src/components/BinderShelfModal.tsx:67-100` (lines 76–77 and 91–92), `src/components/FileSyncDrawer.tsx:57-66` (line 61), `src/services/localFileSync.ts:196-199, 248-257`
- **Evidence:** v1.7.2 wrapped restored workspaces with `asRestored(ws)` only in `SavedVersionsModal.tsx:53`. Both `BinderShelfModal.tsx:76-77, 91-92` (`handleImportJson` / `handleDecryptImport`) and `FileSyncDrawer.tsx:61` still pass imported backups verbatim with their **old `updatedAt`**.
  - **Reproduction:** With a linked sync file updated today (in `needs-permission` state on a fresh browser session, or on a second computer), restore an older `.json` backup via **Binder Shelf → Restore from JSON Backup**. Clicking **Reconnect** (or opening MVPlanner on the second computer) runs `pickNewerCopy(local, snap.workspace)`, sees the backup's older `updatedAt`, and silently reverts the workspace to the pre-restore copy.
  - Additionally, `BinderShelfModal.tsx:76` only checks `parsed?.schemaVersion === 1 && parsed?.binders` instead of `isValidWorkspace(parsed)` (`localFileSync.ts:196-199`), allowing `binders: {}` or a missing `activeBinderId`.
- **Suggested fix:** Wrap imported workspaces with `asRestored(...)` in `BinderShelfModal.tsx:77,92` and `FileSyncDrawer.tsx:61`, and validate both plain and decrypted imports with `isValidWorkspace(...)` before calling `replaceWorkspace`.

## What I Couldn't Do

- Read-only code audit only; no changes made to `src/`.
