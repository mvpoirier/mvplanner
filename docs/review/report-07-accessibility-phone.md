# Review Report: Accessibility and Phone Review (Brief 07)

- **Reviewer:** Gemini (Antigravity)
- **Effort:** High
- **Date:** 2026-12-05
- **Brief:** `docs/review/brief-07-accessibility-phone.md`
- **Version checked:** `v1.16.0` (commit `23be97e`, `main`) — reviewed against the current code per `QUEUE.md`.
- **Tools used:** Source & CSS audit (`src/index.css`, `src/App.tsx`, `src/hooks/useModal.ts`, `src/components/TimetableTable.tsx`, `BinderSpread.tsx`, `BinderToolbar.tsx`, `BinderTitle.tsx`, `NotesHeading.tsx`, `SidePanel.tsx`, `SearchBox.tsx`, `PhoneAgendaView.tsx`, `AnnotationDock.tsx`, `ClassViewModal.tsx`, `ClassroomToolsModal.tsx`, `GroupsSeatingTab.tsx`, `SelectTab.tsx`, `TimerTool.tsx`, `RemindersDrawer.tsx`, `EditScheduleModal.tsx`, `UnitTag.tsx`, `PageTurn.tsx`, `src/services/sounds.ts`, `src/presets/cycles.ts`) + Python WCAG 2.1 relative-luminance contrast calculator across all class swatches, ink colours, sticky notes, title styles, and UI labels.
- **Note on browser / screen reader tools:** Outbound network access is disabled and `node_modules` are not installed in this environment, so I could not run live VoiceOver/NVDA, axe/Lighthouse, or 200% browser zoom tests (see **Could Not Check**). Every finding below is backed by exact code/CSS evidence and WCAG 2.1 calculations.

## Summary

- **Must fix:** 3
- **Should fix:** 8
- **Ideas:** 2

---

## Findings (Grouped by Task)

### Task 1: Keyboard only

#### 1. Lesson cells in both the Binder and Phone Agenda View cannot be reached, selected, or opened with a keyboard (Must fix — WCAG 2.1.1 Keyboard, Level A)
- **Evidence:**
  - `src/components/TimetableTable.tsx:239–270`: Every timetable cell is a plain `<td onClick={...} onDoubleClick={...}>` with **no `tabIndex`**, **no `onKeyDown` handler** (Enter/Space to start editing, arrow keys to move between cells), and no focusable trigger for empty or untagged lessons. Only filled cells have a `.cell-trash` `<button>` (`:401`) and unit-tagged cells have a `UnitTag` (`tabIndex={0}`); neither opens the lesson for editing.
  - `src/components/TimetableTable.tsx:527–550`: Weekly sticky notes are plain `<div onDoubleClick={...}>` with no `tabIndex` or keyboard trigger to edit an existing note (only `+ stick a note` and the `✕` remove button are focusable).
  - `src/components/PhoneAgendaView.tsx:165–204`: Every lesson card in Phone Agenda View is a plain `<div onClick={...}>` with no `<button>`, `role="button"`, `tabIndex={0}`, or `Enter`/`Space` handler.
- **Impact:** A keyboard-only user cannot move to a lesson in the binder or phone agenda and edit it at all without opening Class View (`C`) as a workaround.
- **Suggested fix:** Make lesson cells keyboard-focusable (roving `tabIndex` on `<td role="gridcell">` or a focusable inner button) with `Enter` / `Space` to open inline editing (and `Escape` returning focus to the cell, plus arrow keys to move across days/periods). In `PhoneAgendaView`, render each lesson card as a `<button type="button">` (or give it `role="button"`, `tabIndex={0}`, and `Enter`/`Space` handling). Give weekly notes an explicit keyboard-accessible Edit trigger or `tabIndex={0}` + `Enter`.

#### 2. Several popups and global shortcuts break keyboard containment (`⌘Z`, `⌘K`, `confirmClear`, `NotesHeading`, `SequencePrompt`) (Should fix — WCAG 2.1.1 Keyboard, 2.4.3 Focus Order, Level A)
- **Evidence:**
  - `src/App.tsx:357–364`: `⌘Z`/`Ctrl+Z`/`Ctrl+Y` runs before `if (isModalOpen() || activeEdit) return;`, silently undoing binder lessons behind open modals (also reported in Report 04).
  - `src/components/SearchBox.tsx:36–44`: `⌘K`/`Ctrl+K` does not check `isModalOpen()`, pulling keyboard focus out of an open modal into the binder search box behind the backdrop.
  - `src/App.tsx:868–896` (`confirmClear`), `src/components/NotesHeading.tsx:59`, `src/components/BinderTitle.tsx:158`, `src/components/SequencePrompt.tsx:32`: all render `role="dialog"` / `role="alertdialog"` without `useModal`, so `Tab` escapes them. In `NotesHeading`, pressing `T`/`C`/`P`/`←`/`→` fires binder shortcuts while the menu is open.
- **Suggested fix:** Guard `⌘Z` and `⌘K` with `isModalOpen()`, and attach `useModal` to `confirmClear`, `NotesHeading`, `BinderTitle`, and `SequencePrompt`.

#### 3. Missing visible focus rings on custom-styled interactive controls (Should fix — WCAG 2.4.7 Focus Visible, Level AA)
- **Evidence:**
  - `src/index.css:1357–1358` (`.binder-toolbar-btn`), `:943` (`.binder-tab:focus-visible`), and `:1065` (`.binder-title-btn:focus-visible`) define custom focus styles, but there is **no global `:focus-visible` rule** in `src/index.css`.
  - `.binder-title-btn:focus-visible` (`:1065`) uses `#93c5fd` (very pale sky blue, contrast `1.7:1` against `#fcfcfa` paper!).
  - `.binder-toolbar-btn:focus-visible` (`:1358`) relies only on a subtle border/background colour shift (same as hover) with no ring.
  - `.sticky-textarea` (`:505`) and `.inline-cell-editor` (`:836`) set `outline: none;` without a focus ring on the sticky note container.
  - `.sticky-remove` (`:489–499`) has `opacity: 0` and only turns `opacity: 1` on `.sticky-note:hover`—**not on `.sticky-remove:focus-visible`**! So tabbing to "Remove note" focuses an invisible `0`-opacity button. (Contrast with `.cell-trash:focus-visible` at `:1418` and `.seq-remove:focus-visible` at `:1278`, which properly reveal on keyboard focus.)
- **Suggested fix:** Add a high-contrast global `button:focus-visible, [tabindex="0"]:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }`, add `.sticky-remove:focus-visible { opacity: 1; }`, and darken `.binder-title-btn:focus-visible` from `#93c5fd` to `#1d4ed8`.

---

### Task 2: Screen reader

#### 4. Several icon-only buttons and state toggles lack accessible names or state ARIA (Should fix — WCAG 4.1.2 Name, Role, Value, Level A)
- **Evidence:**
  - `src/components/SidePanel.tsx:284–301`: Undo and Redo icon buttons have `title="..."` only and **no `aria-label`** (unlike `App.tsx:641, 651`, which have `aria-label="Undo"` / `"Redo"`).
  - `src/components/SidePanel.tsx:351–358` and `:371–378`: `←` and `→` week-stepper buttons have **no `aria-label` or `title`**, so screen readers announce "leftwards arrow" / "rightwards arrow" instead of "Previous week" / "Next week".
  - `src/components/SidePanel.tsx:433–444`: Binder cover colour swatch buttons have `title={c.label}` only—no `aria-label` and no `aria-pressed={coverTheme === c.id}`.
  - `src/components/SidePanel.tsx:235–248`: The `☰` corner menu button lacks `aria-expanded={open}`.
  - `src/components/TimerTool.tsx:190`: Delete saved timer preset button (`<Trash2 />`) has `title=...` only, **no `aria-label`**.
  - `src/components/PhoneAgendaView.tsx:72–95`: Day-selector buttons (`Mon`–`Fri`) have no `aria-pressed={di === safeIdx}` or `aria-current="date"`, and `BinderSpread.tsx:133–143` monthly tabs have no `aria-current="page"` / `aria-pressed` to announce the active month.
  - `src/components/SearchBox.tsx:71–103`: The search `<input>` has `role="listbox"` results below it, but lacks `role="combobox"`, `aria-expanded={showList}`, `aria-controls`, and `aria-activedescendant` so screen readers don't announce arrow-key selection changes.
- **What passed in Task 2:**
  - Toasts (`src/App.tsx:974`) use `role="status"` (implicit `aria-live="polite"`), and the save-error / recovery banner (`src/App.tsx:926`) uses `role="alert"` (implicit `aria-live="assertive"`). **One caveat (WCAG 4.1.3 Status Messages):** because both `<div>`s are conditionally mounted (`{toastMessage && <div role="status">...}`), some screen readers (especially NVDA/VoiceOver on initial mount of a live region) miss the first announcement unless the live-region container stays mounted in the DOM and its text content updates inside it.
  - `SidePanel.tsx:265` properly uses `inert={!open}` when closed, and all major dialogs carry `role="dialog"`, `aria-modal="true"`, and `aria-labelledby` or `aria-label`.
- **Suggested fix:** Add `aria-label` and state attributes (`aria-expanded`, `aria-pressed`, `aria-current`) to the controls listed above, keep the `role="status"` toast container permanently mounted (empty when idle), and wire `aria-expanded`/`aria-activedescendant` on `SearchBox`.

---

### Task 3: Readability & colour contrast

#### 5. Red ink (`#c02323`), Linen title styles, Today date headers, and custom dark class colours fail WCAG AA contrast (4.5:1) (Must fix — WCAG 1.4.3 Contrast (Minimum), Level AA)
- **Evidence (computed with WCAG 2.1 relative-luminance formula):**
  1. **Red ink (`.ink-red: #c02323`, 10 px normal text) fails 4.5:1 on 5 class/banner backgrounds and 3 sticky note colours:**
     - On `#a4c1f4` (class swatch blue): **3.28:1** (FAIL) — links `#1d4ed8` also fail at **3.67:1**!
     - On `#fabe8f` (AM banner orange): **3.66:1** (FAIL) — links `#1d4ed8` also fail at **4.09:1**!
     - On `#d9d1e9` (lavender swatch): **4.06:1** (FAIL)
     - On `#d1d5db` (AM default grey): **4.06:1** (FAIL)
     - On `#f4cccc` (rose swatch): **4.09:1** (FAIL)
     - On pink sticky (`#f8c9dc`): **4.10:1** (FAIL); purple sticky (`#e9d5ff`): **4.40:1** (FAIL); orange sticky (`#fed7aa`): **4.43:1** (FAIL).
     *(Note: Black `#111827` and Blue `#1648a8` pass 4.5:1 on every default class swatch and sticky note.)*
  2. **Today column headers (`.is-today` `#c2410c`) fail 4.5:1 on all three header tints (`src/index.css:651–684`):**
     - On `.tt-hdr-date` (`#c9d5c5`): **3.40:1** (FAIL)
     - On `.tt-hdr-day` (`#e6d8b9`): **3.67:1** (FAIL)
     - On `.tt-hdr-top` (`#e8eaed`): **4.30:1** (FAIL)
  3. **Warm Linen title style (`#7f6f59` in `BinderTitle.tsx:21, 29, 88–98`) fails 4.5:1 in Banner (top gradient) and Emboss:**
     - `Banner` top (`color-mix(#7f6f59 80%, #fff)` ≈ `#998c7a` with `#ffffff` text): **3.29:1** (FAIL for small/medium sizes)
     - `Emboss` (`#7f6f59` on `color-mix(#7f6f59 12%, #f3f4f6)` ≈ `#e5e4e3`): **3.83:1** (FAIL)
     *(All dark cover swatches—NIST Blue, Charcoal, Forest, Burgundy—and Butter Yellow pass ≥ 5.7:1 in every title style.)*
  4. **User-picked dark class colours break contrast in Phone Agenda View, Class View dropdown, and lesson notes:**
     - `EditScheduleModal.tsx:315` lets a teacher pick *any* colour via `<input type="color">` without updating `course.textColor`.
     - `PhoneAgendaView.tsx:173` hardcodes `text-slate-900` on the card header (ignoring `slot.course.textColor`), and `ClassViewModal.tsx:207–208` hardcodes `text-slate-900` over `style={{ background: course?.color }}`. Even in `TimetableTable.tsx:378`, `.ink-pencil` (`#111827`) is hardcoded over dark user-chosen class backgrounds.
  5. **Minor low-contrast UI hints:**
     - `.binder-search-kbd` (`#94a3b8` on `#ffffff`, `src/index.css:572`) and `confirmClear` `Cancel Esc` hint (`text-slate-400` on `#ffffff`, `App.tsx:892`): **2.56:1** (FAIL).
     - `.sync-tip-row-dim` (`#64748b` on `#0f172a`, `src/index.css:611`): **3.75:1** (FAIL).
     - `.sticky-add` (`#64748b` on `#f7f6f2`, `src/index.css:529`): **4.40:1** (borderline FAIL).
- **Suggested fix:**
  - Darken `.ink-red` from `#c02323` to `#991b1b` (raises contrast on `#a4c1f4` from 3.28 to 4.92 and passes on every swatch and sticky note!).
  - Darken `--today-ink` from `#c2410c` to `#9a3412` (passes 4.5:1 on `.tt-hdr-top`, `.tt-hdr-day`, and `.tt-hdr-date`!).
  - Darken Linen title swatch in `BinderTitle.tsx` from `#7f6f59` to `#655744` (Banner top and Emboss both pass ≥ 4.6:1).
  - Auto-compute `textColor` (light vs dark) whenever a teacher picks a custom colour in `EditScheduleModal`, and apply `slot.course.textColor` in `PhoneAgendaView.tsx:173` and `ClassViewModal.tsx:207`.
  - Darken `.binder-search-kbd` / `text-slate-400` hints to `#475569` (slate-600) and `.sync-tip-row-dim` on dark tooltip backgrounds to `#94a3b8`.

#### 6. Hard-locked viewport height (`100vh`) and tiny `px` font sizes break 200% zoom and larger system fonts (Should fix — WCAG 1.4.4 Resize Text, Level AA)
- **Evidence:**
  - `src/index.css:44–53`: `.desk-stage.desk-fullscreen { height: 100vh; overflow: hidden; }` and `.binder-shell { height: calc(100vh - 24px); max-height: 880px; }`, combined with `.tt-table td { overflow: hidden; }` (`:644`) and `.slot-inner { max-height: 100%; overflow: hidden; }` (`:825–828`).
  - All timetable typography uses fixed `px` sizes (`8px`–`11px`: `.note-line` `10px`, `.tt-time-sub` `8.5px`, `.unit-tag` `8.5px`, `.seq-pill` `8px`).
- **Impact:** At 200% browser zoom (effectively `735 × 478` CSS px on a `1470 × 956` MacBook Air), the 2-page binder cannot scroll vertically (`overflow: hidden`), every row shrinks to ~45 px, and lesson notes are clipped off inside `overflow: hidden` cells with no scrollbars; increasing the OS/browser default root font size has zero effect on `px`-sized lesson text.
- **Suggested fix:** Allow vertical scrolling below a comfortable min-height (e.g. `@media (max-height: 620px) { .desk-stage.desk-fullscreen { height: auto; overflow: auto; } .binder-shell { min-height: 640px; } }`), and move core readable text sizes toward `rem` or a larger base where possible.

---

### Task 4: Phone (about 390 px, portrait and landscape)

#### 7. Mobile tap targets fall below 24×24 px (and 44×44 px recommended) and several modals overflow horizontally at 390 px (Should fix — WCAG 2.5.8 Target Size (Minimum), Level AA; WCAG 1.4.10 Reflow, Level AA)
- **Evidence:**
  - **Tiny tap targets:**
    - `BinderToolbar.tsx` / `src/index.css:1346–1347`: toolbar buttons are `26×26 px` (acceptable for mouse, tight for touch in landscape binder view).
    - `App.tsx:638–655` / `src/index.css:1226–1227`: Undo/Redo buttons beside the sync chip are `24×20 px` (**below 24 px height** — fails WCAG 2.5.8!), and `.sync-chip` is `height: 20px` (`:595`).
    - `TimetableTable.tsx:401–415` / `src/index.css:1406–1407`: `.cell-trash` is `18×18 px`, `.seq-remove` is `15×15 px` (`:1265–1266`), and `SidePanel.tsx:438` cover swatches are `20×20 px` (`w-5 h-5`) with `6 px` gap (`26 px` spacing passes 2.5.8 spacing exception, but tight on touch).
    - `PhoneAgendaView.tsx:47–67`: `‹` / `›` week buttons are `32×32 px` (`w-8 h-8`)—pass 2.5.8 (≥ 24 px), though 40–44 px is more comfortable on a phone.
  - **Horizontal overflow / cramping at 390 px:**
    - `AnnotationDock.tsx:119`: `min-w-[330px]` inside a padded `.phone-frame` (`390 - 24 - 16 - 24 = 326 px` inner width) causes slight sideways overflow on 390 px (and clear overflow at 360–375 px).
    - `ClassViewModal.tsx:295`: `grid-cols-[110px_48px_64px_minmax(0,1fr)_32px]` leaves only ~24 px for lesson text at 390 px (also in Report 04).
    - `GroupsSeatingTab.tsx:277` and `SelectTab.tsx:464`: `grid-cols-[230px_1fr]` and `TimerTool.tsx:205`: `grid-cols-2` have no responsive single-column mobile layout (also in Reports 04 & 09).
    - `PhoneAgendaView.tsx:42, 99` + `src/index.css:1002–1012`: `.phone-frame` adds an `8 px` simulated phone bezel (`border: 8px solid #1e293b; border-radius: 32px`) and `max-h-[560px] overflow-y-auto` even on a real phone, wasting horizontal space and trapping scroll inside a nested box in landscape mode (390 px tall!).
- **What passed in Task 4:** `SidePanel.tsx:266` (`w-[292px] max-w-[calc(100vw-24px)]`) and `RemindersDrawer.tsx:53` (`w-full max-w-md`) fit 390 px portrait and landscape cleanly with no sideways scroll.
- **Suggested fix:** Increase `.undo-btn` and `.sync-chip` height to at least `24px` (or `28px` on coarse pointers), drop the simulated `.phone-frame` border and `max-h-[560px]` when on a real phone (`@media (pointer: coarse)` / `max-width: 640px`), remove `min-w-[330px]` from `AnnotationDock`, and add `grid-cols-1 md:...` breakpoints to Class View, Tools, and Timer.

---

### Task 5: Motion and sound

#### 8. Timer has no Mute / Sound-off control, and turning off "Alarm when time's up" still plays a chime (Must fix — Brief Task 5 / User Control)
- **Evidence:** `src/components/TimerTool.tsx:30–36, 245–247` and `src/services/sounds.ts:35–56`:
  - **Can the sounds be told apart?** **Yes** — `sounds.ts` creates three clearly distinct Web Audio patterns:
    - Warning (`playChime`, `:35–39`): **2 rising notes** (880 Hz → 1175 Hz).
    - New stage (`playStageChime`, `:42–47`): **3 rising notes** (660 Hz → 880 Hz → 1320 Hz).
    - Time's up (`playAlarm`, `:50–56`): **12 rapid high beeps** (988 Hz pairs over ~3 s).
    - Visual toasts (`TimerTool.tsx:37`) and Mac desktop notifications (`:39`) accompany every sound, which is great for deaf/hard-of-hearing users.
  - **Can the timer sounds be turned off?** **No!** Unchecking `⏰ Alarm when time's up` (`:246`) only switches the end sound from `playAlarm()` to `playChime()` (`:32–33`)—it still plays audio! Warnings (`:35`) and stage changes (`:34`) **always** chime with no mute switch anywhere in Timer (unlike `SelectTab`, which has a `Sound` toggle). Also, `Test sound` (`:255`) only previews the 2-note warning chime, not the 3-note stage chime or alarm.
- **Suggested fix:** Add a `Sound` (on/off) toggle to `TimerConfig` (and in `Controls` for quick muting during a running test) that silences all timer Web Audio calls while keeping visual toasts and full-screen "Time's up" intact.

#### 9. Select wheel/board animations and sync pulse ignore `prefers-reduced-motion` (Should fix — WCAG 2.3.3 Animation from Interactions, Level AAA / best practice)
- **Evidence:**
  - **What passed:** `PageTurn.tsx:34–36, 58` checks `window.matchMedia('(prefers-reduced-motion: reduce)').matches` and skips the 3D page-turn sheet cleanly, and `src/index.css:1378` disables `.select-tile-reveal` under `@media (prefers-reduced-motion: reduce)`.
  - **What still animates with reduced motion on:**
    - `SelectTab.tsx:214–223` (Wheel spin `requestAnimationFrame` multi-turn rotation) and `:248–256` (Board rapid light-hopping) run full animations even when `prefers-reduced-motion: reduce` is enabled.
    - `src/index.css:617` (`.sync-chip-busy .sync-chip-dot { animation: sync-pulse 1.2s infinite; }`) and `SidePanel.tsx:216` (`animate-pulse`) and `:266` (`transition-all duration-200`) have no `@media (prefers-reduced-motion: reduce)` override.
- **Suggested fix:** Add a `@media (prefers-reduced-motion: reduce)` block in `src/index.css` turning off `sync-pulse`, `.sticky-note`, and drawer transitions, and check `matchMedia('(prefers-reduced-motion: reduce)').matches` in `SelectTab` to reveal the picked name directly without spinning/flashing.

---

### Task 6: Automated checker (axe / Lighthouse) & code-level static equivalents

- **Live axe/Lighthouse run:** Could not be run against the live app (see **Could Not Check** below).
- **Additional static axe-rule findings not covered in Tasks 1–5:**
  1. **No `<h1>` landmark heading on the page (Should fix — axe `page-has-heading-one` / WCAG 1.3.1 Info and Relationships):** Searching `src/` shows modals use `<h2>`, and `BinderTitle.tsx:140–154` renders the binder's title inside a `<button>` with no `<h1>` anywhere in the DOM. Adding an `<h1>` (either wrapping the binder title or as an `sr-only` heading) gives screen-reader users a top-level landmark.
  2. **Corner page-turn divs have click handlers without button semantics (Idea — axe `clickable-element` / WCAG 4.1.2):** `BinderSpread.tsx:167–171` and `:238–242` attach `onClick` to `<div className="corner-curl ...">` with `title="Previous week"` / `"Next week"`. Keyboard users already have `←`/`→` and `SidePanel`, so either mark these `aria-hidden="true"` (since they are mouse corner-curl affordances) or turn them into `<button type="button" aria-label="Previous week">`.
  3. **Custom `<input type="radio">` / `role="radiogroup"` keyboard arrow navigation (Idea — WAI-ARIA APG):** `SidePanel.tsx:450` (Binding), `RemindersDrawer.tsx:123` (Minutes before), `NotesHeading.tsx:106` (Note tilt), and `SelectTab.tsx:376, 392, 410` use `role="radiogroup"` + `<button role="radio">`, which respond to `Tab` + `Enter`/`Space` rather than roving arrow keys. Using native `<input type="radio">` (or `aria-pressed` toggle buttons inside a `role="group"`) matches standard keyboard expectations automatically and passes axe cleanly.

---

## Could Not Check

- **Live browser DevTools, real phone, VoiceOver/NVDA, 200% visual zoom, and live axe/Lighthouse audit:** Outbound network access is blocked and `node_modules` are not installed in this environment, so I could not open `https://mvpoirier.github.io/mvplanner/` or run `npm run dev` with Playwright/axe-core or test on a physical phone with VoiceOver. Everything above is verified from `v1.16.0` source code, CSS, and computed WCAG 2.1 contrast ratios.

## Questions for the Builder

1. **Keyboard navigation on the timetable grid:** Would Mike prefer full spreadsheet-style arrow-key navigation across cells (roving `tabIndex` + `Enter` to edit) or a simpler tabbable cell button per lesson?
2. **Phone view frame:** Is `.phone-frame` (the 8 px dark bezel and `560 px` max height) only meant for desktop previewing, or was it intended on real phones too? Stripping the bezel and height cap on real phones would reclaim 16 px of width and prevent nested scrolling in landscape.
