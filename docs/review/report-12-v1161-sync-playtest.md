# Report 12: Hands-on Browser Playtest of Sync, Restore and Bump (v1.16.1)

- **Brief:** [brief-12-v1161-sync-playtest.md](brief-12-v1161-sync-playtest.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-07
- **Version reviewed:** Live site https://mvpoirier.github.io/mvplanner/ at **v1.21.1** (cross-checked against `main` source files in `src/`)

## What I Checked

Ran a live hands-on browser playtest against **https://mvpoirier.github.io/mvplanner/** (**v1.21.1**) in desktop Google Chrome (1440 × 900) via Playwright across multiple isolated browser contexts ("profiles") sharing a real `mvplanner-workspace.json` file on disk, plus a separate context without `showSaveFilePicker`/`showOpenFilePicker` to test the Safari/Firefox fallback. Zero console or page errors occurred across the entire run.

All eight tasks from Brief 12 were exercised end-to-end:

1. **Two computers (Task 1):** Linked Profile A (`Create a new sync file`) and Profile B (`Open existing sync file`) to one shared `.json` file on disk. Edited a lesson in Profile A and switched focus to Profile B → Profile B loaded the newer edit automatically (`"Loaded newer changes from your sync file."`). Closed Profile B, edited Profile A, reopened Profile B with permission reset to `prompt`, edited Profile B offline, and clicked the **Reconnect** pill → **Conflict** appeared with toast `"This computer and your sync file both have changes. Click “Conflict” (bottom right) to choose which copy to keep."` **Save now** was hidden while in conflict. Tested both resolution buttons: **"Keep this browser's"** wrote Profile B's copy and Profile A picked it up on focus; **"Use the file's copy"** loaded Profile A's copy and saved a `"Before a restore"` copy first. *(Wording issue in Finding 4.)*
2. **Older file on disk (Task 2):** Replaced the shared sync file on disk with an earlier backup copy and bumped its file modified time (simulating a cloud rollback). Focusing Profile A did **not** quietly roll back: the newer lesson stayed on screen, the pill switched to **Conflict**, and the toast said `"Your sync file now holds an older copy. Click “Conflict” (bottom right) to choose which copy to keep."` *(Wording issue in Finding 4.)*
3. **Fresh browser with untouched Demo (Task 3):** Opened the existing sync file in a brand-new Chrome profile holding an untouched Demo Timetable. The synced edits loaded straight away (`Synced`, toast `"Opened mvplanner-workspace.json — changes now save there automatically."`), with no conflict and no prompt to keep the demo.
4. **Open existing older file with newer local edits + Saved versions (Task 4):** Made a newer local edit in a third profile (Profile C), then used **Open existing sync file** to pick the older backup. Profile C did not overwrite local edits; it entered **Conflict** with toast `"This browser has newer changes than that file. Choose which copy to keep."` Clicking **"Use the file's copy"** loaded the file and recorded a `"Before a restore"` entry in **Saved versions** (`☰ → Sync & backup → Saved versions…`), which restored Profile C's local edits cleanly when tested.
5. **Restores and deleting a cloned timetable (Task 5):**
   - **Saved versions → Restore…:** asked first (`Replace all` / `Cancel`), saved a `"Before a restore"` copy first, and restored the chosen version.
   - **Binder Shelf → Restore from JSON Backup:** asked first (`"Replace all timetables with this backup (1 timetable)? What you have now is kept in Saved versions first."` with `Replace all` / `Cancel`) and saved a `"Before a restore"` copy first.
   - **Fallback browser (`Open a copy` without File System Access API):** showed the manual Sync File panel (`Automatic file sync needs Chrome or Edge`), asked first (`"Replace all timetables with restore-test.json?"`), and saved a `"Before a restore"` copy first.
   - **Clone & Delete on the shelf:** cloned Demo Timetable and clicked the trash icon on the clone → asked first with inline **Delete** / **Cancel** buttons, and `Ctrl+Z` undid the deletion. *(Missing toast noted in Finding 6.)*
6. **Passphrase lock (Task 6):** Turned Passphrase lock ON in Profile A → sync file on disk was immediately rewritten encrypted (`AES-GCM` / `PBKDF2-SHA256`). Switching to Profile B turned the pill red (**Sync problem**) with the locked-file message. Tested entering a **wrong** passphrase in Profile B first (**Finding 1**: the error box vanished completely!). Then removed the wrong lock and entered the **same** passphrase → Profile B immediately unlocked and returned to `Synced` without conflict, and picked up a subsequent locked edit from Profile A on focus. Turned the lock OFF in Profile A → file on disk was rewritten unencrypted; switching to Profile B showed the unlock warning toast (**Finding 3**: points to non-existent `☰ → Timetables`). Removing the lock in Profile B left both profiles cleanly `Synced` on the unencrypted file.
7. **Bump at the end of the year (Task 7):** Cloned Demo Timetable (to avoid the Demo week overlay on non-current weeks), jumped to Week 44/44, filled the last two `Y11 CHEM` lessons (Thu 15 Jun P4 and Fri 16 Jun P4), and ran **Extras ▾ → Move all lessons from here** on the penultimate lesson. The penultimate lesson moved to the final slot, the toast reported that the last lesson was in Class View under `"Not placed"`, and `Ctrl+Z` cleanly restored both lessons and cleared `"Not placed"`. *(Two issues found in Class View: **Finding 2** and **Finding 5**, plus **Finding 7**.)*
8. **Wording in panels and messages (Task 8):** Captured screenshots and full text of the ☰ menu, Sync File drawer (unlinked, linked, conflict, error, fallback), Saved versions modal, Multi-Year Binder Shelf modal, Extras/Bump menu, Class View, and toasts. All wording issues are listed in Findings 1 and 3–7 below.

## Could Not Check

- **Native OS file-picker dialog and browser restart permission persistence:** Headless Chrome cannot interact with OS-native file pickers, so `showSaveFilePicker`/`showOpenFilePicker` and IndexedDB handle persistence were bridged to a real temp file on disk in Playwright. The real `"Allow on every visit"` Chrome prompt and real OneDrive/Dropbox/iCloud/Google Drive desktop sync clients were not tested.
- **Native Safari / Firefox browsers:** Neither browser is installed in this Linux environment. The fallback `"Open a copy"` flow (Task 5) was exercised in Chrome with `showSaveFilePicker`/`showOpenFilePicker` deleted, which triggers the exact same `status === 'unsupported'` UI path.

## Findings

### 1. Wrong passphrase on a locked sync file hides the entire error box in Sync File

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/services/localFileSync.ts:400` (`parseSyncFileText`), `src/hooks/useLocalFileSync.ts:109-117` (`describeError`), and `src/components/FileSyncDrawer.tsx:560-569`.
  - **Steps to reproduce:**
    1. Link Profile A and Profile B to the same sync file.
    2. In Profile A, open **☰ → Active Binder** and enable the passphrase lock (e.g. `test-pass-123`).
    3. Switch to Profile B → pill turns red **Sync problem**; Sync File shows `"This sync file is passphrase-locked. Turn on the same passphrase lock in this browser to open it."`
    4. In Profile B, open **☰ → Active Binder** and enable the passphrase lock with a **wrong** passphrase (even a one-letter typo, e.g. `wrong-pass-999`).
    5. Close the shelf. The pill stays red **Sync problem**. Open **Sync File**.
- **Evidence:** Live playtest on v1.21.1: the red error box at the bottom of the Sync File drawer disappears completely — neither an error message nor the `"Unlink and choose the file again"` button is rendered. All the teacher sees is a red warning triangle next to `"Saved to your sync file"` with no explanation of why sync failed. Cause: `crypto.subtle.decrypt()` rejects with a Web Crypto `DOMException` (`OperationError`) whose `.message` is `""` (empty string). `describeError` returns `err.message` (`""`), and `FileSyncDrawer.tsx:560` checks `{sync.error && status !== 'conflict' && ...}`, so the empty string suppresses the whole alert block.
- **Suggested fix:** Wrap `decryptJSON` in `parseSyncFileText` (the same way `readVersion` already does in `src/services/savedVersions.ts:122-126`) and throw a clear plain-language message such as `"That passphrase didn't unlock this sync file. Remove the lock in ☰ → Active Binder and enter the same passphrase used on your other computer."` Also ensure `describeError` falls back to `'Sync file error.'` whenever `err.message` is empty.

### 2. Class View auto-scrolls past the "Not placed" card, hiding a bumped lesson off the top of the screen

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/ClassViewModal.tsx:108-112` and `262-284`.
  - **Steps to reproduce:**
    1. Clone Demo Timetable (or open a real timetable) and go to the last week of the year (Week 44/44).
    2. Fill the last two lessons of a class (e.g. `Y11 CHEM`, Thu 15 Jun P4 and Fri 16 Jun P4).
    3. Double-click the penultimate lesson → **Extras ▾ → Move all lessons from here**.
    4. Follow the toast (`"The last Y11 CHEM lesson of the year had no room, so it is in Class View under “Not placed”."`) and open **☰ → Class View…**, selecting `Y11 CHEM`.
- **Evidence:** Live playtest on v1.21.1: `ClassViewModal` immediately runs `listRef.current.scrollTop = el.offsetTop - 8` on open (`[data-current="true"]`), scrolling `WEEK 1 · AUG 16–20, 2027` (or the current week during the school year) to the very top of the viewport. Because the orange **Not placed** box sits *inside* `listRef` above the weeks, it is completely scrolled out of sight above the top edge! A teacher following the toast sees only the weekly rows and has no visible cue that `"Not placed"` is waiting above the scroll fold.
- **Suggested fix:** Render the orange **Not placed** card above the scrollable `listRef` container (so it stays visible until resolved), or skip the auto-scroll to `[data-current="true"]` whenever `unplaced.length > 0`.

### 3. Passphrase unlock toast points to a menu item that doesn't exist ("☰ → Timetables"), and the locked-file error omits where to turn the lock on

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/hooks/useLocalFileSync.ts:192`, `src/services/localFileSync.ts:381`, and `src/components/SidePanel.tsx:315-338`.
  - **Steps to reproduce:**
    1. Turn on Passphrase lock in Profile A, switch to Profile B, and open **Sync File**.
    2. Turn on the same lock in Profile B, then remove the lock in Profile A and switch back to Profile B.
- **Evidence:** Live playtest on v1.21.1:
  - When Profile A unlocks the file, Profile B's toast reads: `"Your sync file was unlocked on another computer, but this one still has the passphrase lock on, so it will lock the file again when it saves. To keep it unlocked, remove the lock here too (☰ → Timetables)."` There is no item called **Timetables** in the ☰ menu — the button at the top is labelled **ACTIVE BINDER** (showing the active timetable's name, e.g. `Demo Timetable`), which opens **Multi-Year Binder Shelf & Local Privacy**.
  - When Profile A locks the file, Profile B's red box reads: `"This sync file is passphrase-locked. Turn on the same passphrase lock in this browser to open it."` — without saying where the passphrase lock setting is found.
- **Suggested fix:** Point both messages to the actual menu label (`☰ → Active Binder`, or rename the menu label to match) so a teacher can find the passphrase lock on the first try in both directions.

### 4. Sync File drawer still shows "Saved to your sync file" (with a green checkmark during a conflict!) while paused on Conflict or Error

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/FileSyncDrawer.tsx:397-426` and `540-558`.
  - **Steps to reproduce:** Trigger any conflict (Tasks 1, 2, or 4) or a sync error (Task 6) and open the **Sync File** drawer.
- **Evidence:** Live playtest on v1.21.1:
  - During a **Conflict**, the top card shows a **green checkmark** next to **"Saved to your sync file"** (`FileSyncDrawer.tsx:400` only switches the icon when `status === 'error'`, not `'conflict'`), right above the yellow warning box `"This browser and the sync file differ"`.
  - During an **Error** (`Sync problem`), the top card shows a red triangle next to **"Saved to your sync file"**, which contradicts the error below.
  - In Tasks 2 and 4 (where the file on disk is strictly *older* than this browser, not a two-way edit), the yellow box still says `"Both this browser and the sync file have changes the other doesn't"` and does not show the last-edited time or lesson count of either copy to help the teacher be sure which button to press.
- **Suggested fix:** Change the top status icon and heading when `status === 'conflict'` (amber triangle + `"Sync paused — choose which copy to keep"`) and `status === 'error'` (red triangle + `"Sync problem"`). In the conflict card, show a one-line summary for each copy (last edited time and lesson count) so teachers don't have to guess which copy is newer.

### 5. Class View's "Not placed" heading always says "after a schedule change", even when the lesson was bumped

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/ClassViewModal.tsx:265`.
  - **Steps to reproduce:** Bump the penultimate lesson of the year with **Move all lessons from here** (Task 7), open **Class View**, and scroll to the top.
- **Evidence:** Live playtest on v1.21.1: the orange banner reads `"Not placed · 1 lesson that no longer fit after a schedule change"`, even though no schedule change happened — the teacher used Bump.
- **Suggested fix:** Broaden the heading to cover both causes, e.g. `"Not placed · 1 lesson with no room left in the year"` (or `"after a bump or schedule change"`).

### 6. Binder Shelf shows literal backticks (`` `.json` ``) and technical crypto jargon, and deleting a timetable shows no Undo toast

- **Severity:** Should fix (literal backticks; crypto jargon already logged in Report 10 as 10.1 for Group D) / Idea (delete toast)
- **Confidence:** Certain
- **Where:** `src/components/BinderShelfModal.tsx:289`, `329`, and `src/store/usePlannerStore.ts:636-650`.
  - **Steps to reproduce:** Open **☰ → Active Binder** (`Multi-Year Binder Shelf & Local Privacy`), clone Demo Timetable, and delete the clone.
- **Evidence:** Live playtest on v1.21.1:
  - Under **Restore from JSON Backup**, the subtitle renders raw markdown backticks on screen: ``Opens MVPlanner `.json` backups, with or without a passphrase``.
  - Under **Passphrase lock for this browser**, `"Encrypts your IndexedDB workspace on this browser with Web Crypto AES-256-GCM (useful on shared classroom computers)."` is still live (already confirmed as 10.1 in `check-04-10-v1160.md` for Group D).
  - Deleting a cloned timetable asks first cleanly (inline red **Delete** / **Cancel**) and is undoable via `Ctrl+Z`, but `deleteBinder` does not call `showToast`, so no confirmation or Undo button appears (the earlier `"Cloned …"` toast stayed on screen instead).
- **Suggested fix:** Remove the backticks in `BinderShelfModal.tsx:329` (`Opens MVPlanner .json backups, with or without a passphrase`), keep 10.1's plain-language rewrite in Group D, and have `deleteBinder` show a toast such as ``Deleted "${target.title}". Press ${modKey()}Z to undo.`` so the Undo button appears.

### 7. Bump toast still hardcodes `⌘Z` on non-Mac browsers and mixes `Class View` / `Class view` casing

- **Severity:** Idea *(already tracked in Report 10 / `check-04-10-v1160.md` 10.3 & 10.11 for Group D; confirmed still live in v1.21.1)*
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:520-521`, `src/components/ClassViewModal.tsx:202`, and `src/components/SidePanel.tsx`.
- **Evidence:** Live playtest on Linux Chrome (v1.21.1): the Bump toast says `…so it is in Class View under “Not placed”. ⌘Z to undo.` (hardcoded `⌘Z` instead of `Ctrl+Z`, though the clickable `Undo` button is present). Meanwhile the ☰ menu says `Class View…` and the modal heading says `Class view`.
- **Suggested fix:** Use `modKey()` in `bumpCourseForward` (matching `YourDataModal.tsx` and `App.tsx`) and align `Class View` casing when Group D lands.

## Questions for the Builder

1. In Task 5, deleting a single timetable from the shelf (`deleteBinder`) is undoable with `⌘Z` / `Ctrl+Z`, while **Delete all timetables** also writes a `"Before Delete all"` snapshot to **Saved versions**. Should deleting a single timetable also save a `"Before delete"` copy in Saved versions (in case a teacher closes the tab before realizing they deleted the wrong year)?
2. For Finding 4 (conflict box), would you want to store a small `conflictReason` (`'both-changed' | 'file-older'`) so Tasks 2 and 4 can tell the teacher plainly *"The sync file is older than this browser"* instead of *"Both this browser and the sync file have changes the other doesn't"*?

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
