# Review Report: Proofread v1.12 to v1.15 and the README (Brief 10)

- **Reviewer:** Gemini (Antigravity)
- **Effort:** Medium
- **Date:** 2026-12-05
- **Brief:** `docs/review/brief-10-proofread-v1150.md`
- **Version checked:** `v1.16.0` (commit `23be97e`, `main`) — includes v1.12.0–v1.15.5 plus the v1.16.0 wording additions.
- **What I checked:**
  - `README.md` (full file)
  - `CHANGELOG.md` (`Roadmap` and `[1.12.0]`–`[1.16.0]`)
  - `src/components/StartupCheckModal.tsx`, `FileSyncDrawer.tsx`, `SyncStatusChip.tsx`, `ClassroomToolsModal.tsx`, `GroupsSeatingTab.tsx`, `SelectTab.tsx`, `SidePanel.tsx`
  - Plus cross-repo grep for all shortcut labels (`⌘`, `Ctrl`, `Cmd`, `Shift`, `modKey`, `redoKeys`, `withShift`), `Sync File`/`sync file`, `Class View`/`Class view`, and leftover jargon (`AES`, `IndexedDB`, `Web Crypto`, `teaching wks`) across `src/` (`BinderShelfModal.tsx`, `UnitTag.tsx`, `UnitPlannerModal.tsx`, `FloatingEditBar.tsx`, `SearchBox.tsx`, `AnnotationDock.tsx`, `RemindersDrawer.tsx`, `EditScheduleModal.tsx`, `ClassViewModal.tsx`, `usePlannerStore.ts`, `demoBinder.ts`, `startupChecks.ts`).
  - `docs/review/check-01-03-v170.md` (item C3 and open wording questions 4 & 5).

## Summary

- **Must fix:** 3
- **Should fix:** 13
- **Ideas:** 4

---

## Task 1: On-Screen Text (Spelling, Grammar, Consistency)

#### 1. Leftover crypto jargon still on screen in Binder Shelf (Must fix)
- **File:** `src/components/BinderShelfModal.tsx:254`
- **Current text:** `Encrypts your IndexedDB workspace on this browser with Web Crypto AES-256-GCM`
- **Suggested text:** `Locks your timetables on this browser with a passphrase.`
- **Why:** `CHANGELOG.md` [1.11.0] noted "no 'AES-GCM' jargon on screen", but this line in the Binder Shelf was missed.

#### 2. Startup check subtitle still says "Checking…" after checking finishes with problems (Should fix)
- **File:** `src/components/StartupCheckModal.tsx:297`
- **Current text:** `Checking your Mac settings before you start` (shown when `sum.done && !sum.allOk`)
- **Suggested text:** `A few settings need a look before you start`
- **Why:** Once every row has finished checking, saying "Checking…" contradicts the amber summary banner right below it (`"N things need a look."`).

#### 3. Inconsistent naming: "Sync File" vs "Sync file" vs "Sync" (Should fix)
- **Files:**
  - `src/components/FileSyncDrawer.tsx:78, 365, 366` → `Sync File`
  - `src/components/FileSyncDrawer.tsx:73` (`aria-label`), `src/engine/startupChecks.ts:188` → `Sync file`
  - `src/engine/startupChecks.ts:208` → `Open Sync`
  - `src/components/SidePanel.tsx:206, 207` → `Set up sync file`, `Reconnect sync file`
- **Suggested text:** Pick one house style and use it everywhere—either **`Sync file`** (matching sentence-case headings like `Edit schedule`, `Clear lessons`, `Saved versions`) or **`Sync File`** (matching Title Case headings like `Class View`). Change `Open Sync` (`startupChecks.ts:208`) to `Open sync file` (or `Open Sync File`).

#### 4. Inconsistent naming: "Class View" vs "Class view" (Should fix)
- **Files:**
  - `src/components/BinderToolbar.tsx:16`, `src/components/SidePanel.tsx:513` → `Class View`
  - `src/components/ClassViewModal.tsx:202` → `Class view`
  - `src/components/EditScheduleModal.tsx:163, 345, 466` → `Class view`
- **Suggested text:** Use **`Class View`** everywhere (`CHANGELOG.md` [1.10.0] explicitly standardized on `Class View`), so update `ClassViewModal.tsx:202` and `EditScheduleModal.tsx:163, 345, 466` to `Class View`.

#### 5. Mac app sync drawer says "this tab" when there are no tabs (Should fix)
- **File:** `src/components/FileSyncDrawer.tsx:359`
- **Current text:** `Changes save automatically. When you come back to this tab, newer changes from your other computers are loaded.`
- **Suggested text:** `Changes save automatically. When you come back to MVPlanner, newer changes from your other computers are loaded.` (or swap `this tab` → `this app` when `sync.desktopMode` is true).

#### 6. Google Drive omitted from two sync-file hints (Should fix)
- **Files:**
  - `src/components/SyncStatusChip.tsx:52` — Current: `Click to set up a sync file in iCloud, OneDrive or Dropbox.` → Suggested: `Click to set up a sync file in iCloud, OneDrive, Dropbox or Google Drive.`
  - `src/components/FileSyncDrawer.tsx:229–230` — Current: `(e.g. OneDrive, Dropbox or iCloud Drive)` → Suggested: `(e.g. OneDrive, Dropbox, iCloud Drive or Google Drive)`
- **Why:** Both `FileSyncDrawer.tsx:80` and `README.md:47` support and list Google Drive.

#### 7. Grammar typo: "a MVPlanner tab" → "an MVPlanner tab" (Should fix)
- **File:** `src/components/RemindersDrawer.tsx:106`
- **Current text:** `On the website they only arrive while a MVPlanner tab is open; the Mac app reminds you even in the background.`
- **Suggested text:** `On the website they only arrive while an MVPlanner tab is open; the Mac app reminds you even in the background.`

#### 8. Leftover abbreviation "teaching wks" in Binder Shelf (Should fix)
- **File:** `src/components/BinderShelfModal.tsx:182`
- **Current text:** `teaching wks`
- **Suggested text:** `teaching weeks` (matching `SidePanel.tsx:279`, which was fixed in v1.11.0 per `check-01-03` C14).

#### 9. Stale help text in Demo Timetable notes (Should fix)
- **File:** `src/presets/demoBinder.ts:48–49`
- **Current text:**
  - Line 48: `**Unit ▾** in the editor plans a whole unit`
  - Line 49: `**☰ → Export** prints duplex binder pages`
- **Suggested text:**
  - Line 48: `**Extras ▾ → Plan a unit** in the editor plans a whole unit`
  - Line 49: `**Print / Export** (or press **P**) prints duplex binder pages`
- **Why:** `Unit ▾` moved under `Extras ▾` in v1.7.0, and the menu item is `Print & export → Export / Duplex Print Studio` (with a direct toolbar button `P`).

#### 10. Mixed casing in `☰` menu (`SidePanel.tsx`) and placeholder note in Tools tab bar (Ideas)
- **File:** `src/components/SidePanel.tsx:309–727` (open Question 4 from `check-01-03-v170.md`):
  - Currently mixes Title Case (`Active Binder`, `Jump to Week`, `Binder Cover`, `Note Font`, `Class View…`, `New Year Setup Wizard`, `Holidays & Recurring Rules`, `Import School Calendar`, `Export / Duplex Print Studio`) with sentence case (`View mode`, `Show title`, `Edit schedule…`, `Clear lessons…`, `Print & export`, `Sync & backup`, `Saved versions…`, `Back up (.json)`, `Return to Demo mode…`, `Delete all timetables…`, `Startup check…`). Picking one consistent casing (sentence case is friendliest, or Title Case across all menu buttons) will make the menu look noticeably cleaner.
- **File:** `src/components/SidePanel.tsx:677`:
  - Current: `<MenuSection id="app" title="App" hint="reminders, Mac app">`
  - Suggested: Show `hint={desktopApp.isApp ? 'reminders, startup check' : desktopApp.installState === 'available' ? 'reminders, Mac app' : 'reminders'}` so Windows/Linux browser users don't see "Mac app" when it isn't offered.
- **File:** `src/components/ClassroomToolsModal.tsx:261`:
  - Current: `<span className="ml-auto pb-2 text-[11px] text-slate-500">more tools later</span>`
  - Suggested: Remove once the 5 tools feel complete (reads like a temporary placeholder note).

---

## Task 2: Tooltips and Shortcut Labels (`⌘` vs `Ctrl`)

#### 11. Hardcoded `⌘Z` in seven toast messages shown on Windows too (Should fix)
- **Files:**
  - `src/store/usePlannerStore.ts:401` — Current: `` `Moved to the next ${code} lesson. ⌘Z to undo.` `` → Suggested: `` `Moved to the next ${code} lesson. ${modKey()}Z to undo.` ``
  - `src/store/usePlannerStore.ts:402` — Current: `` `Moved ${result.movedCount} ... ⌘Z to undo.` `` → Suggested: `` `Moved ${result.movedCount} ... ${modKey()}Z to undo.` ``
  - `src/components/UnitTag.tsx:161` — Current: `` `${label} updated. ⌘Z to undo.` `` → Suggested: `` `${label} updated. ${modKey()}Z to undo.` ``
  - `src/components/UnitTag.tsx:211` — Current: `` `Lesson moved to Unit ${to.number}. ⌘Z to undo.` `` → Suggested: `` `Lesson moved to Unit ${to.number}. ${modKey()}Z to undo.` ``
  - `src/components/UnitTag.tsx:278` — Current: `` `Unit tag removed from this lesson. ⌘Z to undo.` `` → Suggested: `` `Unit tag removed from this lesson. ${modKey()}Z to undo.` ``
  - `src/components/UnitTag.tsx:285` — Current: `` `${label} removed from ...; notes kept. ⌘Z to undo.` `` → Suggested: `` `${label} removed from ...; notes kept. ${modKey()}Z to undo.` ``
  - `src/components/UnitPlannerModal.tsx:78` — Current: `` `Unit ${unit.number} added to ... ⌘Z to undo.` `` → Suggested: `` `Unit ${unit.number} added to ... ${modKey()}Z to undo.` ``

#### 12. SidePanel & AnnotationDock Undo/Redo tooltips hardcode `Ctrl/Cmd+Shift+Z` instead of `modKey()` / `redoKeys()` (Should fix)
- **Files:**
  - `src/components/SidePanel.tsx:289` — Current: `title="Undo (Ctrl/Cmd+Z)"` → Suggested: `` title={`Undo (${modKey()}Z)`} ``
  - `src/components/SidePanel.tsx:298` — Current: `title="Redo (Ctrl/Cmd+Shift+Z)"` → Suggested: `` title={`Redo (${redoKeys()})`} ``
  - `src/components/AnnotationDock.tsx:253` — Current: `title="Undo (Ctrl/Cmd+Z)"` → Suggested: `` title={`Undo (${modKey()}Z)`} ``
  - `src/components/AnnotationDock.tsx:263` — Current: `title="Redo (Ctrl/Cmd+Shift+Z)"` → Suggested: `` title={`Redo (${redoKeys()})`} ``
- **Why:** `App.tsx:642, 652` already use `modKey()` and `redoKeys()` (showing `⌘Z`/`⌘⇧Z` on Mac and `Ctrl+Z`/`Ctrl+Y` on Windows). Matching them removes stale `Ctrl/Cmd` phrasing and shows `Ctrl+Y` on Windows.

#### 13. Windows tooltips in `FloatingEditBar` mix `Ctrl+` with Mac symbols `↵` and `⌫` (Should fix)
- **File:** `src/components/FloatingEditBar.tsx:370, 380`
- **Current text:**
  - Line 370: `` title={`Done: keeps your changes (Esc or ${mod}↵)`} `` → prints `Ctrl+↵` on Windows
  - Line 380: `` title={`Clear this lesson (${mod}⌫). Undo brings it back.`} `` → prints `Ctrl+⌫` on Windows
- **Suggested text:** Add `enterKey()` (`isMac() ? '↵' : 'Enter'`) and `backspaceKey()` (`isMac() ? '⌫' : 'Backspace'`) in `src/platform/keys.ts`, producing `⌘↵` / `⌘⌫` on Mac and `Ctrl+Enter` / `Ctrl+Backspace` on Windows.

#### 14. Minor `Ctrl K` vs `Ctrl+K` and Demo `⌘K` (Should fix)
- **File:** `src/components/SearchBox.tsx:98`
  - Current: `{isMac() ? '⌘K' : 'Ctrl K'}` → Suggested: `{isMac() ? '⌘K' : 'Ctrl+K'}` (consistent with `Ctrl+P`, `Ctrl+Z`, `Ctrl+Y`, `Ctrl+Shift+X`).
- **File:** `src/presets/demoBinder.ts:42`
  - Current: `'Press **⌘K** to search every note in the year.'` → Suggested: `'Press **⌘K** (or **Ctrl+K** on Windows) to search every note in the year.'`

---

## Task 3: README Features List vs App at v1.16.0

#### 15. `README.md` version number is four releases behind (Must fix)
- **File:** `README.md:72`
- **Current text:** `Current version: **1.12.2** (shown at the bottom of the ☰ menu).`
- **Suggested text:** `Current version: **1.16.0** (shown at the bottom of the ☰ menu).`

#### 16. `README.md` still lists removed `circle, star` markers and wrong export count (`6-format` vs `7 Formats`) (Must fix — carried over from `check-01-03` C3)
- **File:** `README.md:3`
  - Current: `and a 6-format duplex print & archive studio.`
  - Suggested: `and a 7-format print & export studio.`
- **File:** `README.md:30`
  - Current: `- **Lesson editor**: Ink (black/blue/red), Style (bold ⌘B, italic ⌘I, strikethrough ⌘⇧X, highlight ⌘⇧H, circle, star), bulleted/numbered lists, links, Unit and Bump menus. Esc or ⌘↵ closes; Tab / ⇧Tab saves and jumps to the next / previous lesson.`
  - Suggested: `- **Lesson editor**: Ink (black/blue/red), Style (bold ⌘B/Ctrl+B, italic ⌘I/Ctrl+I, strikethrough ⌘⇧X/Ctrl+Shift+X, highlight ⌘⇧H/Ctrl+Shift+H, link ⌘K/Ctrl+K), bulleted/numbered lists, and the **Extras ▾** menu (Unit planner, 1/3 sequences, and Bump). Esc or ⌘↵/Ctrl+Enter closes; Tab / Shift+Tab saves and jumps to the next / previous lesson.`
- **File:** `README.md:34`
  - Current: `or press ⌫.`
  - Suggested: `or press ⌫ / Backspace.`

#### 17. Out-of-date, duplicated, and missing items in `README.md` Features (Should fix)
- **File:** `README.md:9`
  - Current: `## Features (Milestones 1 & 2)` → Suggested: `## Features`
- **File:** `README.md:11` (missing Binding styles & Binder Title customisation):
  - Current: `5 binder cover swatches, Handwritten/Sans note font toggle, 3D page-flip animations`
  - Suggested: `5 binder cover swatches, 3 binding styles (Notebook, 2-ring, 3-ring), customisable title (label tape, banner, plain or embossed), Handwritten/Sans note font toggle, 3D page-flip animations`
- **File:** `README.md:15` vs `README.md:31` (duplicate Bump bullet with old option names):
  - Line 15 says ``(`Stop at next blank/buffer` or `Ripple full term`)`` (old names) while line 31 lists the actual 3 options (`text to the next lesson (default), text to the next blank lesson, or move all lessons from here`).
  - Suggested: Merge line 15 and line 31 into one bullet using the current three option names, and keep the Undo/Redo sentence (`⌘Z / ⌘⇧Z on a Mac, Ctrl+Z / Ctrl+Y on Windows; typing in one lesson is one undo step, and "… to undo" messages include an Undo button`).
- **File:** `README.md:44`
  - Current: `lessons that no longer fit go to "Not placed" in Class view.` → Suggested: `… in Class View.`
- **File:** `README.md:41` (230-word wall-of-text Tools bullet — Idea):
  - Break **Tools (T)** into five short indented sub-bullets (`Class lists`, `Groups`, `Seating plan`, `Select`, `Timer`) so teachers can scan it in seconds.

---

## Task 4: Jargon a Teacher Wouldn't Know

| File & Line | Current text | Suggested plain version |
|---|---|---|
| `src/components/BinderShelfModal.tsx:254` | `Encrypts your IndexedDB workspace on this browser with Web Crypto AES-256-GCM` | `Locks your timetables on this browser with a passphrase.` |
| `src/hooks/useLocalFileSync.ts:104` | `The sync file isn't valid JSON — it may be damaged.` | `That file isn't a valid MVPlanner sync file — it may be damaged.` |
| `README.md:11` | `Pixel-locked Mon–Wed verso and Thu–Fri + NOTES recto pages` | `Side-by-side Mon–Wed (left) and Thu–Fri + Notes (right) pages` |
| `README.md:13` | `zero personal PII` | `no real student or staff names` |
| `README.md:15` | `Course-scoped shift forward` | `Moves one class's lessons forward` |
| `README.md:16` | `5-Step Bespoke Yearly Setup Wizard` | `5-Step Yearly Setup Wizard` |
| `README.md:17` | `Auto-saves offline in the browser (IndexedDB), with an optional passphrase lock (AES-256-GCM)` | `Auto-saves offline in your browser, with an optional passphrase lock` *(keep `IndexedDB` and `AES-256-GCM` in a short Technical note under `## Development`)* |
| `README.md:25` | `Full Workspace JSON Archive (optional AES-GCM encryption)` | `Full Workspace Backup (.json, optional passphrase lock)` |
| `README.md:27` | `RFC 5545 Calendar Feed (.ics)` | `Calendar File (.ics) for Google, Apple or Outlook Calendar` |
| `README.md:47` | `Chrome/Edge only (File System Access API)` | `Chrome and Edge (other browsers get manual download/open buttons)` *(keep `File System Access API` under `## Development`)* |
| `README.md:74` & `CHANGELOG.md:8–9` | `unsigned macOS (.dmg) and Android (.apk) apps … using the narrow drive.file / drive.appdata scopes` | `macOS and Android apps you can download directly from GitHub (no app stores), plus optional Google Drive sync that only accesses MVPlanner's own file (never the rest of your Drive)` |

---

## Task 5: CHANGELOG Entries (v1.12.0–v1.16.0) Unclear to a Teacher

Overall the v1.12–v1.16 changelog is unusually clear and teacher-friendly! Only these five lines could trip up a non-technical reader:

1. **`CHANGELOG.md:37` (`[1.15.3]`):**
   - Current: `an app that finds the file without its signature signs it straight away (the planner is written back unchanged).`
   - Why unclear: "signature" / "signs it" sounds like cryptographic signing or signing in to an account.
   - Suggested: `each app now records itself in the sync file as soon as it opens it, without changing your timetable.`
2. **`CHANGELOG.md:43` (`[1.15.2]`):**
   - Current: `so the website shows the place the Mac app signed into the file`
   - Why unclear: "signed into" reads like logging in to an account in a no-sign-in app.
   - Suggested: `so the website shows the folder location the Mac app saved into the file`
3. **`CHANGELOG.md:76` (`[1.12.2]`):**
   - Current: `Excel library updated (SheetJS 0.18.5 → 0.20.3), which fixes two known security issues in reading spreadsheet files (CVE-2023-30533 and CVE-2024-22363). Excel export and import work as before. The library file is now stored in vendor/, because the fixed versions aren't published on npm.`
   - Why unclear: `SheetJS`, `CVE-…`, `vendor/`, and `npm` are developer details.
   - Suggested: `Security fix for reading Excel files (updated the built-in spreadsheet reader). Excel export and import work as before.` *(Keep the library/CVE note in parentheses only if Mike wants it for the release record.)*
4. **`CHANGELOG.md:78` (`[1.12.2]`):**
   - Current: `New test: an exported Excel workbook reads back with the same cells and imports again.`
   - Why unclear: Internal automated test note rather than a user-visible change (fine to omit or fold into a brief "Verified that exported Excel files import back identically" note).
5. **`CHANGELOG.md:16` (`[1.16.0]`):**
   - Current: `It asks first, clears the text and keeps the unit tag, the same as ⌫.`
   - Suggested: `It asks first, clears the text and keeps the unit tag, the same as Backspace / ⌫.`

---

## Could Not Check

- **Live visual layout of wrapped labels in a browser:** Outbound network access is blocked and `node_modules` are not installed, so I checked all text directly in source files (`README.md`, `CHANGELOG.md`, `src/`).

## Questions for the Builder

1. **Menu casing (`check-01-03` Question 4):** Should `☰` menu items standardize on **sentence case** (`Edit schedule…`, `Import school calendar…`, `New year setup wizard`) or **Title Case** (`Edit Schedule…`, `Clear Lessons…`, `Saved Versions…`)?
2. **Sync naming:** Should the panel heading and docs standardize on **`Sync file`** (sentence case) or **`Sync File`** (Title Case)?
