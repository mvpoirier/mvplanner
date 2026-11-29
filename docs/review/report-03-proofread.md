# Report 03: Proofread README, Changelog and In-App Text

- **Brief:** [brief-03-proofread.md](brief-03-proofread.md)
- **Reviewer model:** Gemini (Antigravity)
- **Effort / thinking level:** Medium
- **Date:** 2026-11-28
- **Version reviewed:** v1.7.0 (commit `6bc0210` on `main`)

## What I Checked

- `README.md` (lines 1–74)
- `CHANGELOG.md` (Roadmap, Unreleased, `[1.7.0]`, and `[1.6.0]` for continuity)
- All v1.7.0 in-app UI strings, labels, and tooltips in:
  - `src/components/FloatingEditBar.tsx`
  - `src/components/ClearLessonsModal.tsx`
  - `src/components/ClassViewModal.tsx`
  - `src/components/SavedVersionsModal.tsx`
  - `src/components/SidePanel.tsx`
  - `src/components/BinderSpread.tsx`
  - `src/components/BinderTitle.tsx`
  - `src/App.tsx`

## Could Not Check

- Live site https://mvpoirier.github.io/mvplanner/ in a browser (outbound network access is blocked in this VM); every user-visible string was checked directly from the v1.7.0 source files.

## Findings

### 1. `README.md` is missing all six v1.7.0 features and still describes the old v1.4.0 Lesson Editor toolbar

- **Severity:** Must fix
- **Evidence:**
  - `README.md:60` states `Current version: 1.7.0`, yet the Features section (`README.md:9-36`) never mentions the **Today tab** (`T`), **Clear lessons**, **Backspace to clear**, **Class view**, **Saved versions** (30-day automatic backups), or **Show title**.
  - `README.md:27` (Lesson editor) is directly outdated for v1.7.0:
    - **Current text:** `Lesson editor: Ink (black/blue/red), Style (bold ⌘B, italic ⌘I, strikethrough ⌘⇧X, highlight ⌘⇧H, circle, star), bulleted/numbered lists, links, Unit and Bump menus. Esc or ⌘↵ closes; Tab / ⇧Tab saves and jumps to the next / previous lesson. Formatting is stored as light markup (**bold**, ==highlight==, [text](url)…).`
    - **Suggested text:** `Lesson editor: Ink (black, blue or red), Style (bold ⌘B, italic ⌘I, strikethrough ⌘⇧X, highlight ⌘⇧H, link ⌘K), List (bulleted or numbered), Extras (Unit planner, 1/3 sequences and Bump), Done (✓, Esc or ⌘↵) and Clear (trash, ⌘⌫). Tab / ⇧Tab saves and moves to the next or previous lesson.`
  - `README.md:30` (Unit planner) still names the removed `Unit ▾` button:
    - **Current text:** `Unit planner (Unit ▾ → Plan a unit): tags a class's next lessons U2 L1…L8, skipping holidays, with optional titles; hover a tag for progress. Tags move with Bump.`
    - **Suggested text:** `Unit planner (Extras ▾ → Plan a unit from here…): tags a class's next lessons U2 L1…L8, skipping holidays, with optional titles; hover a tag for progress. Tags move with Bump.`
  - `README.md:11` still says `3D 2-Ring Physical Binder Spread` and omits the Today tab & binding options:
    - **Current text:** `3D 2-Ring Physical Binder Spread: Pixel-locked Mon–Wed verso and Thu–Fri + NOTES recto pages, 5 binder cover swatches, Handwritten/Sans note font toggle, 3D page-flip animations, right-edge monthly tabs, and clean Week X / Y remaining teaching-week headers (excluding non-teaching break weeks).`
    - **Suggested text:** `3D Physical Binder Spread: Mon–Wed left page and Thu–Fri + Notes right page, 2-ring, 3-ring or stitched notebook binding, 5 cover colours, customisable timetable title (with a Show title toggle), Handwritten or Clean Sans font, realistic page turns, right-edge Today (T) and monthly tabs, and Week X/Y teaching-week headers.`
  - `README.md:35` (`Search (⌘K / Ctrl+K)`):
    - **Current text:** `Search (⌘K / Ctrl+K): Find lesson notes, weekly notes, courses, events and holidays across the year and jump straight to that week.`
    - **Suggested text:** `Search (⌘K / Ctrl+K outside the editor): Find lesson notes, weekly notes, courses, events and holidays across the year and jump straight to that week. (While editing a lesson, ⌘K / Ctrl+K adds a link.)`
- **Suggested fix:** Update the four bullets above and add short bullets in `README.md` for **Clear lessons**, **Backspace to clear**, **Class view**, and **Saved versions**.

### 2. Redo button tooltip on Windows/Linux promises `Ctrl+Y`, which does not work

- **Severity:** Must fix
- **Evidence:** `src/App.tsx:563`:
  - **Current text:** ``title={`Redo (${navigator.platform.includes('Mac') ? '⌘⇧Z' : 'Ctrl+Y'})`}``
  - `src/App.tsx:287-290` only handles `Ctrl+Shift+Z` (`e.key.toLowerCase() === 'z'` with `e.shiftKey`), NOT `Ctrl+Y`, while `src/components/SidePanel.tsx:227` says `Redo (Ctrl/Cmd+Shift+Z)`.
  - **Suggested text:** Either wire `Ctrl+Y` in `App.tsx`, or change `App.tsx:563` to `Ctrl+Shift+Z` (and make `SidePanel.tsx:217, 227` match the same platform-aware shortcut text).

### 3. Singular/plural grammar error in Saved Versions summary (`"1 lessons planned · 1 notes"`)

- **Severity:** Should fix
- **Evidence:** `src/components/SavedVersionsModal.tsx:45-46`:
  - **Current text:** `` `${s.lessons} lessons planned · ${s.notes} notes · ${s.units} unit${s.units === 1 ? '' : 's'}` ``
  - **Suggested text:** `` `${s.lessons} lesson${s.lessons === 1 ? '' : 's'} planned · ${s.notes} note${s.notes === 1 ? '' : 's'} · ${s.units} unit${s.units === 1 ? '' : 's'}` ``

### 4. Inconsistent menu/button wording across v1.7.0 screens and Windows shortcut symbols

- **Severity:** Should fix
- **Evidence:**
  - `src/components/ClassViewModal.tsx:146`:
    - **Current text:** `No units planned for this class yet. Use Extras → Plan a unit in the lesson editor.`
    - **Suggested text:** `No units planned for this class yet. Open a lesson and choose Extras → Plan a unit from here…` (matches actual button text at `FloatingEditBar.tsx:325`).
  - `src/components/SidePanel.tsx:273` vs `src/components/BinderSpread.tsx:125`:
    - **Current text:** `Go to this week (shortcut: T)` vs `Go to today · Fri 29 Nov (Week 14) (T)`
    - **Suggested text:** Use consistent wording (`Go to today (T)`) on the Side Panel Today button too.
  - `src/components/FloatingEditBar.tsx:215, 230, 234, 370, 380` on non-Mac keyboards:
    - **Current text:** Combines `Ctrl+` with Mac glyphs (`Ctrl+⇧X`, `Ctrl+⇧H`, `Ctrl+↵`, `Ctrl+⌫`).
    - **Suggested text:** On Windows/Linux show `Ctrl+Shift+X`, `Ctrl+Shift+H`, `Ctrl+Enter`, `Ctrl+Backspace` (matching `Ctrl+Z` used in `App.tsx:301, 553`).
  - `src/components/SidePanel.tsx:207`:
    - **Current text:** `{schedule.summary.totalTeachingWeeks} Teaching Wks · {schedule.summary.totalInstructionalDays} Days`
    - **Suggested text:** `{schedule.summary.totalTeachingWeeks} Teaching Weeks · {schedule.summary.totalInstructionalDays} Days` (avoids the awkward `Wks` abbreviation).

### 5. Developer/technical jargon in `README.md` and in-app messages

- **Severity:** Should fix
- **Evidence:**
  - `README.md:9`:
    - **Current text:** `## Features (Milestones 1 & 2)`
    - **Suggested text:** `## Features`
  - `README.md:13`:
    - **Current text:** `built-in NIST 2026–2027 A–J Preset (38 teaching weeks, 178 instructional days, zero personal PII).`
    - **Suggested text:** `built-in NIST 2026–2027 A–J preset (38 teaching weeks, 178 teaching days, no personal details).`
  - `README.md:17`:
    - **Current text:** `Auto-saves offline to browser IndexedDB with optional Web Crypto AES-256-GCM Passphrase Lock and plain/encrypted JSON backups.`
    - **Suggested text:** `Saves automatically offline in your browser, with an optional passphrase lock and plain or encrypted backup files.`
  - `README.md:24`:
    - **Current text:** `RFC 5545 Calendar Feed (.ics) & Standalone Offline HTML / Markdown Archive`
    - **Suggested text:** `Calendar export (.ics) & offline web page / Markdown archive`
  - `README.md:36`:
    - **Current text:** `Chrome/Edge only (File System Access API); other browsers get manual download/open buttons.`
    - **Suggested text:** `Automatic in Chrome and Edge; other browsers use manual Download and Open buttons.`
  - `src/App.tsx:376`:
    - **Current text:** `Enter your AES-GCM passphrase to unlock this browser's binder`
    - **Suggested text:** `Enter your passphrase to unlock your planner`
  - `src/components/SavedVersionsModal.tsx:121`:
    - **Current text:** `Download this version as a .json file`
    - **Suggested text:** `Download a backup copy (.json)`
  - `CHANGELOG.md:17`:
    - **Current text:** `Backspace to clear: select a lesson and press ⌫ (or Delete), then ⌫ or ↵ to confirm, Esc to keep it.`
    - **Suggested text:** `Backspace to clear: select a lesson and press Backspace / Delete (⌫), then ⌫ or Enter (↵) to confirm, or Esc to keep it.` (Clearer across Mac — where `⌫` is labelled `delete` — and Windows.)

### 6. Capitalisation mix in `SidePanel.tsx` (Sentence case vs Title Case)

- **Severity:** Idea
- **Evidence:** `src/components/SidePanel.tsx:437-492` mixes Title Case on older items (`New Year Setup Wizard`, `Holidays & Recurring Rules`, `Import School Calendar`, `Export / Duplex Print Studio`) with sentence case on the new v1.7.0 items (`Class view…`, `Saved versions…`, `Clear lessons…`, `Show title`, `Set up sync file`, `Install as Mac app`).
- **Suggested fix:** Pick one style across the `☰` menu (sentence case is friendlier and already used across all v1.7.0 modals and `CHANGELOG.md`, or Title Case to match the older menu buttons).

## Questions for the Builder

- Should `README.md` keep the technical details (such as `IndexedDB`, `AES-256-GCM`, `RFC 5545`, `File System Access API`) under the `## Development` section while keeping the top `## Features` section in plain teacher-friendly language?
- In `SidePanel.tsx`, do you prefer standardising all menu buttons on sentence case (`New year setup wizard`, `Class view…`, `Saved versions…`, `Clear lessons…`) or Title Case?
