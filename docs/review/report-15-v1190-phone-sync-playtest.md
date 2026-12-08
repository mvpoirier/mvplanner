# Report 15: Phone Sync Playtest (v1.19.0)

- **Brief:** [brief-15-v1190-phone-sync-playtest.md](brief-15-v1190-phone-sync-playtest.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-06
- **Version reviewed:** Live site at https://mvpoirier.github.io/mvplanner/ (**v1.21.1**) + source on `main` (`f954d1c`)

## What I Checked

- **Emulated mobile browsers in Headless Chrome (Playwright)** at `390 × 844` (touch enabled) and `820 × 1180` on https://mvpoirier.github.io/mvplanner/ (v1.21.1), zero console/page errors:
  - **Android phone (Chrome 134, Pixel 7 UA)** with an in-memory mocked File System Access handle: tested unlinked setup instructions, opening an existing file signed by `web` + `mac`, verifying `signIfNeeded()` writes the `phone` signature back, checking `Linked: web browser + Mac app + phone`, checking the Synced pill under `More → Sync file`, and triggering a focus-check conflict.
  - **iPhone (Safari 17.6 UA, no File System Access API):** inspected the Sync File drawer and fallback wording.
  - **Android Firefox (Firefox 132 Mobile UA, no File System Access API):** inspected fallback `Open sync file` and `Save to sync file` drawer and source flow (`FileSyncDrawer.tsx:63–87`).
  - **Android tablet (`SM-X710`, no `"Mobile"` in UA, `820 × 1180`):** verified `isPhoneDevice()` treats it as a desktop web browser.
- **Source audit:** `src/services/localFileSync.ts`, `src/services/syncLinkInfo.ts`, `src/hooks/useLocalFileSync.ts`, `src/components/FileSyncDrawer.tsx`, `src/components/SyncStatusChip.tsx`, `src/services/backup.ts`, and `v1.18.0:src/services/localFileSync.ts`.

## Could Not Check

- **Real Android phone with Chrome + Google Drive app + native Mac app (Tasks 1–3, emulated only):** No physical Android device, Google Drive app, or macOS desktop app is available in this VM. Could not verify real Android document-provider file picker menus, whether Chrome's `readwrite` permission persists across closing/reopening Chrome on Android, or real Google Drive propagation latency. Tasks 1–3 below are **emulated only** plus code read.

## Task-by-Task Summary

1. **Phone set-up (emulated only):** Unlinked Android Chrome instructions clearly walk through ☰ → Drive → `MVPlanner/mvplanner-workspace.json` and Google account selection (updated in v1.21.1). Real Android picker behaviour and post-restart permission persistence could not be verified.
2. **Round trip (emulated only):** Opening a file signed by `web` + `mac` immediately loads the workspace and calls `signIfNeeded()`, writing `savedBy: { app: 'phone', browser: 'Chrome', ... }` and preserving `linkedApps.mac` (with `path`) and `linkedApps.web` intact.
3. **Conflicts (emulated only):** The conflict card inside Sync File is properly worded for a phone (*"This phone and the sync file differ"* / *"Keep this phone's"*), and `resolveConflict('file' | 'mine')` preserves data safely (saving a `before-restore` version first when choosing the file's copy). **Bug:** the conflict toasts still tell phone users `"This computer ... Click 'Conflict' (bottom right)"` where no bottom-right pill exists on a phone (Finding 2).
4. **Badges:** `Linked: web browser + Mac app + phone` and the three icons (`globe`, `laptop`, `phone`) with only the last saver bright render accurately in both the drawer and `More → Sync file` pill; missing apps show `not linked yet`. Android tablets (`Android` without `Mobile`) are treated as `web` browser (sensible). Gaps: iPhone gets misleading Chrome-sync instructions (Finding 1), `browserName()` mislabels iOS Chrome/Firefox/Edge as `Safari` (Finding 5), and a phone-only drawer omits the tip for linking a computer web browser (Finding 6).
5. **Older Mac app (`< v1.19.0`):** Checked `v1.18.0:src/services/localFileSync.ts:250–285`: `takeSavedBy` only preserves `linkedApps.mac` and `linkedApps.web`, so saving from a pre-v1.19.0 Mac app strips the `phone` badge until the phone opens/re-signs the file; **no timetable data is affected**.
6. **Fallback (Firefox / Samsung Internet / iPhone):** `Open sync file` parses JSON (including passphrase-locked files), asks `"Replace all timetables with ...?"`, saves a `before-restore` copy in Saved versions first, and calls `replaceWorkspace(asRestored(...))`. **Bugs:** `Save to sync file` writes an unsigned backup that strips `linkedApps` (including `mac.path`, which can trigger v1.21.1's false `"Is this the right file?"` warning on other devices — Finding 3), and fallback text still says `"Opening a copy replaces what's in this browser"` on a phone (Finding 2).
7. **Wording and layout:** Drawer and `More → Sync file` pill fit cleanly on a 390 px screen with zero overflow, though `FileSyncDrawer` stays white in dark themes (Midnight) and a couple of residual `"the website"` labels remain (Findings 4 and 7).

## Findings

### 1. iPhone users are told "Automatic file sync needs Chrome on this phone — Open MVPlanner in Chrome"

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/FileSyncDrawer.tsx:119, 140–147, 178`, `src/services/localFileSync.ts:243–247`
- **Evidence:** Reproduced live with iPhone Safari UA (`05_iphone_unsupported.png`). `isPhoneDevice()` returns `true` for `/iPhone|iPod/`, so `status === 'unsupported' && phone` displays:
  > *"Automatic file sync needs Chrome on this phone. This browser can't keep a file linked. Open MVPlanner in Chrome (and update Chrome if it's old) to sync automatically."*
  On iOS, Apple requires Chrome, Edge, and Firefox to use WebKit, which does **not** support the File System Access API (`showOpenFilePicker` / `showSaveFilePicker`). Telling an iPhone user to switch to or update Chrome sends them on a dead end.
- **Suggested fix:** Distinguish iOS (`isIOSPhone = /iPhone|iPod/.test(ua)`) from Android in `FileSyncDrawer.tsx`. On iPhone, explain honestly that iPhones can't keep a sync file linked automatically in any browser yet, and offer the manual **Open sync file** / **Save to sync file** buttons (mentioning the Files app / iCloud Drive / Google Drive).

### 2. Conflict and sync toasts still say "This computer", "This browser", and "Click 'Conflict' (bottom right)" on a phone

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/hooks/useLocalFileSync.ts:313, 419, 499`, `src/components/SyncStatusChip.tsx:48, 59–60`, `src/components/FileSyncDrawer.tsx:186, 198`
- **Evidence:** Reproduced live on emulated Android Chrome (`04_phone_conflict.png`): when a conflict fires on the phone, the toast reads:
  > `"Your sync file now holds an older copy. Click “Conflict” (bottom right) to choose which copy to keep."`
  In the v1.20.0 phone view there is **no** `"Conflict"` pill at the bottom right — the red sync dot is in the **top header** (and the Synced pill is inside `More → Sync file`). Similarly:
  - `useLocalFileSync.ts:313`: `"This computer and your sync file both have changes. Click “Conflict” (bottom right)..."`
  - `useLocalFileSync.ts:499`: `"This browser has newer changes than that file..."`
  - `FileSyncDrawer.tsx:186, 198` (phone fallback): `"What's in this browser now..."` and `"Opening a copy replaces what's in this browser..."` (even though the phone button is labelled **Open sync file**, not *Open a copy*).
  - `SyncStatusChip.tsx:48, 60`: `"Changed on another computer"` and `"Click to set up a sync file in iCloud, OneDrive or Dropbox."` (omits Google Drive).
- **Suggested fix:** Use `isPhoneDevice()` in `useLocalFileSync.ts` to say `"This phone"` and `"Tap the red sync dot at the top"` (instead of `Click “Conflict” (bottom right)`), use `this ${here}` / `"Opening a sync file"` in `FileSyncDrawer.tsx:186,198`, and say `"Changed on another device"` + include Google Drive in `SyncStatusChip.tsx:48,60`.

### 3. Fallback "Save to sync file" drops `linkedApps` (including `mac.path`), which can trigger a false "Is this the right file?" warning

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/FileSyncDrawer.tsx:63`, `src/services/backup.ts:30–34`, `src/hooks/useLocalFileSync.ts:169–184`
- **Evidence:** When a phone browser without File System Access API clicks **Save to sync file**, `FileSyncDrawer.tsx:63` calls `downloadBackup(SYNC_FILE_SUGGESTED_NAME)`, which writes the raw in-memory `workspace` with **no** `savedBy` and **no** `linkedApps` (because `takeSavedBy` stripped them when opening). Replacing `mvplanner-workspace.json` in Google Drive with that downloaded file erases `linkedApps.mac` (and `web`/`phone`), so when the computer web browser next reads the file, `macSeenRef.current` is set but `snap.linkedApps.mac?.path` is missing — triggering v1.21.1's `"Your Mac app has never saved this sync file. It may be in another Google account"` warning.
- **Suggested fix:** Keep the last-opened file's `linkedApps` in memory/IndexedDB for manual fallback mode (or stamp `savedBy` for the phone and preserve any prior `linkedApps` when downloading via **Save to sync file**).

### 4. Residual "website" wording contradicts v1.19.0's rename to "web browser"

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/services/localFileSync.ts:270` (`describeSaver`), `src/components/FileSyncDrawer.tsx:509`, `src/components/SyncStatusChip.tsx:71`
- **Evidence:**
  - `localFileSync.ts:270` still returns `'the website'` (shown in the Mac app's folder-choice list at `FileSyncDrawer.tsx:246` as `"Last saved ... by the website (Chrome)"`).
  - `FileSyncDrawer.tsx:509` says `"To share it with the website (Chrome or Edge)"`.
  - `SyncStatusChip.tsx:71` builds aria-label `by the ${lastRow.label}`, which reads `"by the Phone (Chrome)"` and `"by the Web browser (Chrome)"` (capitalised after `"the"`).
- **Suggested fix:** Change `'the website'` to `'the web browser'` in `describeSaver` and `FileSyncDrawer.tsx:509`, and lowercase `Phone` / `Web browser` in `SyncStatusChip.tsx:71` (or reuse `describeSaver`).

### 5. `browserName()` misidentifies iOS Chrome, Firefox, and Edge as "Safari"

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/services/localFileSync.ts:232–240`
- **Evidence:** On iOS, Chrome uses `CriOS/`, Firefox uses `FxiOS/`, and Edge uses `EdgiOS/`, all followed by `Safari/`. None match `/Chrome\//`, `/Firefox\//`, or `/Edg[A]?\//`, so all three fall through to `'Safari'`.
- **Suggested fix:** Check `/Edg[A]?\// || /EdgiOS\//`, `/FxiOS\//`, and `/CriOS\//` before `/Safari\//`.

### 6. Phone-linked Sync File panel shows "Web browser · not linked yet" with no setup tip

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/components/FileSyncDrawer.tsx:507–511`
- **Evidence:** Line 507 guards the web-browser linking tip with `view.missing.includes('web') && !phone && sync.desktopMode`. When a teacher links the phone first (or phone + Mac without the web browser), the drawer lists `Web browser · not linked yet` but omits the tip explaining how to open the same file in Chrome or Edge on a computer.
- **Suggested fix:** Change the guard to `view.missing.includes('web') && (sync.desktopMode || phone)`.

### 7. Sync File drawer stays bright white in dark themes (e.g. Midnight)

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/components/FileSyncDrawer.tsx:111`
- **Evidence:** The drawer hardcodes `bg-white text-slate-900` (`border-slate-200`, `bg-slate-50`), matching the other utility modals, so opening it from Midnight theme shows a bright white sheet over a dark phone screen.
- **Suggested fix:** Fine as a consistent utility drawer if intentional, or adopt theme surface/text tokens for dark themes.

## Questions for the Builder

1. **Real Android Chrome test:** Because headless Chrome cannot run Android's Google Drive document provider, a quick smoke test on Mike's physical Android phone (Tasks 1–2: file picker steps, Drive propagation time, and whether edit permission survives closing Chrome) is still worthwhile.

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | Confirmed / Rejected / Needs Mike | |
| 2 | Confirmed / Rejected / Needs Mike | |
| 3 | Confirmed / Rejected / Needs Mike | |
| 4 | Confirmed / Rejected / Needs Mike | |
| 5 | Confirmed / Rejected / Needs Mike | |
| 6 | Confirmed / Rejected / Needs Mike | |
| 7 | Confirmed / Rejected / Needs Mike | |
