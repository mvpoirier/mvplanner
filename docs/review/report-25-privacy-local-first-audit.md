# Report 25: Privacy and Local-First Audit

- **Brief:** [brief-25-privacy-local-first-audit.md](brief-25-privacy-local-first-audit.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-11
- **Version reviewed:** `mvplanner` v1.29.1 + unreleased print patch (`ca1f013`) built bundle served locally via Python `http.server`, and `src/` on `main`

## What I Checked

- **Runtime network audit** (`playtest_mvp25.py` against local Chromium at 1440×900): recorded every request across load, typing lesson/break/sticky/task/event/student canaries, Tools, Exports, Passphrase Lock, and Privacy Mode. Result: **7 requests**, **`0` non-origin requests** (`non_origin: []`), zero analytics or external pings.
- **Static URL & storage audit (`src/`, `index.html`, built `assets/`):** inspected `src/themes/fonts.ts:113`, `src/components/SidePanel.tsx:821,830`, `src/engine/richText.ts`, `src/store/cryptoLock.ts:1-99`, `src/services/localFileSync.ts:1-100,296-395`, `src/services/syncLinkInfo.ts:1-110`, `src/services/backup.ts:1-52`, `src/services/savedVersions.ts:1-100`, `src/store/usePlannerStore.ts:1-300`, `src/components/FileSyncDrawer.tsx`, `src/components/ClassroomToolsModal.tsx`, `src/components/PrivacyMode.tsx:1-192`, `src/components/privacy.css:1-159`, `src/components/TimetableTable.tsx:279-289`, `src/components/phone/PhoneApp.tsx`, `src/components/phone/PhoneWeekView.tsx:1-100`.
- **Storage & Passphrase Lock check** (Chromium live IDB + `localStorage` + `.json` backup inspection): verified `keyval-store` keys (`mvplanner_workspace_v1`, `mvplanner-saved-versions`, sync keys, recovery key), enabled Passphrase Lock, verified both IndexedDB `mvplanner_workspace_v1` and downloaded encrypted `MVPlanner-backup-2026-12-11.json` expose only AES-GCM envelope keys (`mvplannerEncrypted`, `version`, `alg`, `kdf`, `iterations`, `salt`, `iv`, `ciphertext`), zero stored passphrase, and zero plaintext canary strings.
- **Privacy Mode ON (desktop 1440×900 & phone 390×844):** inspected `priv_desktop.png`, `priv_events.png`, `priv_phone.png`, live computed CSS filters/selection/pointer-events, blocked modals (`Class View`, `Events`, `Reminders`, `Print / Export` returning `"Plans are hidden. Press H or the eye button to show them."`), blocked right-click toast, Search blurring, and DOM `title` attributes across `.spread-wrapper > .paper-sheet` and `.ph-nav` tabs (`Week`, `Tasks`, `Notes`, `More`).
- **Exporters & Preset/Demo PII check:** audited `archiveExporter.ts`, `icsExporter.ts:1-114`, `idCard.ts:1-264`, `pacingSheet.ts:1-194`, `printSpread.ts:96-365`, `xlsxExporter.ts:1-114`, and read `src/presets/demoBinder.ts`, `src/presets/nist2026_2027.ts`, `src/presets/schoolYears.ts`, `src/presets/cycles.ts`.

## Could Not Check

- **Live Google Drive OAuth & two-profile macOS File System Access sync:** offline sandbox has no Google account sign-in or real macOS Finder/CloudStorage folder picker, so `linkedApps.mac.path` persistence in `savedBy` and `FileSyncDrawer` was verified from source (`localFileSync.ts`, `syncLinkInfo.ts`, `FileSyncDrawer.tsx`) rather than triggered live.
- **Individual non-print tabs inside `ExportStudioModal` (`.xlsx` / `.csv` / `.ics` runtime downloads):** the live quick helper clicked while `ExportStudioModal` was on its default Print tab (`A4 Portrait`, `US Letter`, `Open Print Preview`); exporter code was reviewed statically (`icsExporter.ts`, `xlsxExporter.ts`, `archiveExporter.ts`).

## Findings

### 1. Break/Lunch cell `title` tooltips leak private break notes and events under Privacy Mode

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TimetableTable.tsx:279-289` and `src/components/privacy.css`
- **Evidence:** While Privacy Mode is ON (`privacy-on`), `priv_desktop.png` blurs `.tt-break-note` (`blur(5px)`) and `.ev-chip`, and `privacy.css` sets `pointer-events: none` on those inner spans. However, live DOM inspection on `.spread-wrapper > .paper-sheet .tt-divider-row td` while `privacy-on` is active shows the table cells keep `pointer-events: auto` and plain-text `title` attributes (`"Double-click a break: quick note"`, `"👪 Parents’ meeting · Library"`), so hovering over a Break or Lunch cell pops up a browser tooltip reading the hidden break note or event title and room.
- **Suggested fix:** Omit the `title` attribute (or replace it with a generic label) on `.tt-divider-row td` whenever Privacy Mode is hidden (`privacy.hidden`), or apply `pointer-events: none` / clear tooltips across divider cells under `.privacy-on`.

### 2. Dated `mvplanner.absent.*` student attendance keys accumulate in `localStorage` without pruning

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/ClassroomToolsModal.tsx:46-47`
- **Evidence:** Marking a student absent in Tools → Classes / Seating writes a date-suffixed key directly to `localStorage`: in the Playwright test, `localStorage` gained `"mvplanner.absent.demo-timetable.PHY10.2026-12-11": "[\"Zara Canary\"]"` alongside `"mvplanner.picked.demo-timetable.PHY10": "[\"Sam Canary\"]"`. Because each calendar date gets a new key and neither `ClassroomToolsModal` nor binder deletion prunes prior dates, student names stay stored across past days indefinitely in `localStorage`.
- **Suggested fix:** Prune `mvplanner.absent.*` entries for past dates automatically (keep only today's date, or store absent names in a single dated structure that overwrites prior days), and remove any `mvplanner.absent.<binderId>.*` / `mvplanner.picked.<binderId>.*` keys when a timetable is deleted or wiped.

### 3. Sync metadata persists full `linkedApps.mac.path` (which can include macOS username or cloud email)

- **Severity:** Should fix
- **Confidence:** Likely
- **Where:** `src/services/localFileSync.ts:318,339-344`, `src/services/syncLinkInfo.ts:61`, `src/components/FileSyncDrawer.tsx:72,84`
- **Evidence:** When unlinked, downloaded JSON backups omit `linkedApps` (`has_linkedApps: false`). However, by inspection of `localFileSync.ts:318` and `syncLinkInfo.ts:61`, linking a desktop sync file writes the full `linkedApps.mac.path` string into `savedBy` / `linkedApps`, `localStorage` (`mvplanner-manual-sync-links`), and IndexedDB (`mvplanner-sync-mac-seen`). On macOS cloud folders this path commonly includes `/Users/<username>/Library/CloudStorage/GoogleDrive-<email>/...`, so exporting or sharing a synced file carries the local username and account email inside metadata.
- **Suggested fix:** Store only the file/parent folder display name (or strip `/Users/<name>/.../CloudStorage/GoogleDrive-<email>/` prefixes before writing `linkedApps.mac.path` into synced metadata), and document in `README.md` / Sync info that device labels remain in the sync file metadata.

### 4. Phone `Week` grid stays unblurred on course codes while `Tasks` / `Notes` containers blur cleanly

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/components/phone/PhoneWeekView.tsx:2,94-100` (`mvp25_out.json:256-279`)
- **Evidence:** On phone (390×844) with Privacy Mode ON, `Day` card notes, day summary, break notes (`blur(7px)`, `user-select: none`, `pointer-events: none`), `More` search results, and `Tasks`/`Notes` panels (`blur(7px)`, `user-select: none`) all blur cleanly, with zero `PHONE_CANARY` strings in `[title]`. The `Week` tab only displays course codes (`Y10 PHY`, `Y11 CHEM`) and note dots with no note text (`PhoneWeekView.tsx:2`). Notice `.ph-panel` itself kept `pointer-events: auto` on the outer panel box (`mvp25_out.json:268`) while blurred (`blur(7px)`).
- **Suggested fix:** Check that interactive checkboxes/buttons inside blurred `.ph-panel` (`Tasks`/`Notes` on phone) cannot be accidentally tapped while blurred (`pointer-events: none` on `.privacy-on .ph-panel` or its inner list). Also see Report 24 #7 regarding `Back up (.json)` remaining enabled under Privacy Mode ON.

## Questions for the Builder

1. Is keeping `.ph-panel` (`Tasks` and `Notes` on phone) interactive while blurred intentional, or should `pointer-events: none` also apply to blurred list rows inside `.ph-panel` when Privacy Mode is ON?
2. Should `linkedApps.mac.path` in the sync file header be shortened to folder + filename only so `/Users/<name>` or cloud email paths never ride along inside the synced JSON?

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
