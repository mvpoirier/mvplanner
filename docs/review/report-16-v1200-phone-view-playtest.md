# Report 16: Phone View Playtest (v1.20.0)

- **Brief:** [brief-16-v1200-phone-view-playtest.md](brief-16-v1200-phone-view-playtest.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-06
- **Version reviewed:** Live site at https://mvpoirier.github.io/mvplanner/ (**v1.21.1** in `More` footer) + source on `main` (`f954d1c`)

## What I Checked

- **Emulated Android phone in Headless Chrome (Playwright)** at `390 × 844` (`has_touch=True`, `is_mobile=True`, Pixel 7 Chrome 134 UA) with clock mocked to Mon 7 Dec 2026 09:20 (inside P1 `08:50–10:05`), zero console/page errors:
  - **Task 1 (Day tab):** verified `NOW · 45 min left` outline and progress bar, one-line free/AM/ECA slots, formatted lesson notes (bold, star, circle, ink, strike), yellow summary strip, and touch-swipe left from Fri 11 Dec into Mon 14 Dec (next week).
  - **Task 2 (Lesson sheet):** opened regular lesson (`P1 · Y10 PHY`), free/AM slot, and Lunch duty; tested Bold formatting, `Clear this lesson?` menu, `+ Add a task due this lesson`, closing via ✕ and swiping the grab handle down (`> 60 px`), plus verified note persistence on Day card.
  - **Task 3 (Week tab):** verified 5-day grid, note dots (12), red task marks (3), red now line (1), tapping empty `BREAK 1` divider, and zero horizontal page overflow.
  - **Task 4 (Tasks & Notes tabs):** tested one-tap note editing, measured tap target sizes of `.note-pin`, `.note-trash`, `.task-check`, and `.task-trash`, checked hidden `.task-grip`.
  - **Task 5 (More tab):** opened every row (`Classroom tools`, `Class View`, `Reminders`, `Edit schedule`, `Print / Export`, `Theme`, `Sync file`, `Full menu`) and inspected layout screenshots and Close buttons.
  - **Task 6 (Themes):** applied and screenshotted 5 themes (`Default`, `Midnight`, `Chalkboard`, `Sunset`, `High Contrast`), checked `<meta name="theme-color">`, header, cards, tabs, and text contrast.
  - **Task 7 (Computer parity):** compared `PhoneApp` + `PhoneLessonSheet` against desktop `TimetableTable` + `FloatingEditBar`.
- **Source audit:** `src/components/phone/` (`PhoneApp.tsx`, `PhoneDayView.tsx`, `PhoneWeekView.tsx`, `PhoneLessonSheet.tsx`, `PhoneMore.tsx`, `phone.css`), `src/engine/phoneDay.ts`, `src/components/FloatingEditBar.tsx`, and `src/components/TimetableTable.tsx`.

## Could Not Check

- **Physical Android phone installed to home screen (emulated only):** Because headless Chrome has no physical OS soft keyboard or Android status bar, I could not test real virtual keyboard overlap over `.ph-sheet-text`, real OS status-bar tinting (only verified `<meta name="theme-color">` updates accurately), or real Android touch-selection persistence when tapping formatting buttons. Touch-only items below are marked **emulated only**.

## Task-by-Task Summary

1. **Day tab:** Works cleanly — `NOW · 45 min left` outline + progress bar are accurate, free/AM/ECA slots collapse to one line (`+`), rich formatting displays cleanly, and swiping left/right moves day-by-day and across weeks (`Fri 11 Dec` → `Mon 14 Dec`). Small polish: summary strip always opens Notes even if you tap the task count (Finding 8).
2. **Lesson sheet (emulated only for soft keyboard):** Regular, free, AM/ECA, and duty slots open and save cleanly; closing by Done, ✕, backdrop, or swiping the handle down keeps every edit. **Bugs:** the `Clear this lesson?` confirmation popup clips `103 px` off the right edge of a 390 px screen (Finding 1), and toolbar buttons use `onMouseDown` instead of `onPointerDown` (Finding 6).
3. **Week tab:** Grid, note dots, red task marks, and red `now` line are clear with zero horizontal overflow. **Bugs:** divider labels like `DUTY LIBRARY` clip on both left and right (`"UTY LIBRAR"`), and tapping empty `BREAK 1`/`BREAK 2` dividers opens `PhoneLessonSheet` even though the Day tab hides empty dividers (Finding 2).
4. **Tasks & Notes tabs (emulated only for touch feel):** One-tap editing works and pin/delete buttons stay visible. Dragging tasks is intentionally disabled on phone (`.task-grip { display: none }`), with no button alternative to reorder yet (Finding 9). Tap targets on `.note-pin` / `.note-trash` / `.task-trash` / `.task-check` are small (`20–27 px`), and the `Tasks` header `due this week` count disagrees with the `Due this week` filter on overdue/weekend tasks (Finding 5).
5. **More tab:** Every modal can be opened and closed via `✕` at 390 px (`Classroom tools`, `Reminders`, `Print / Export`, `Theme`, `Sync file`, `Full menu` all fit well). **Layout issues:** `Class View` crushes lesson notes into a ~60 px single-word strip with overlapping `↗` icons (Finding 3), and `Edit schedule` squeezes the cycle grid beside `PAINT WITH` so Days B–E are cut off (Finding 4).
6. **Themes:** `Default`, `Midnight` (`#161c2c`), `Chalkboard` (`#8e6a47`), `Sunset` (`#4b1d55`), and `High Contrast` (`#000000`) all update `<meta name="theme-color">`, header, cards, fonts, and tabs accurately and read well. Small contrast issue: `LUNCH` on the yellow `DUTY LIBRARY` bar in Sunset theme renders yellow-on-yellow (Finding 7).
7. **Same as the computer:** See Finding 9 for the full list of binder features not yet in the phone view.

## Findings

### 1. Lesson sheet "Clear this lesson?" popup clips 103 px off the right edge of a 390 px phone

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/phone/phone.css:525–537`, `src/components/phone/PhoneLessonSheet.tsx:303–331`
- **Evidence:** Reproduced live at `390 × 844` (screenshot `02_sheet_clear_menu.png`). `.ph-menu` sets `left: 0; min-width: 230px;`, and the trash button sits at `x = 263 px`, placing the popup at `left: 263, right: 493` (`103 px` beyond the 390 px viewport) and slicing `"Clear this lesson?"` and the red `"Clear"` button in half.
- **Suggested fix:** Add a right-aligned modifier (e.g. `.ph-menu.right { left: auto; right: 0; }`) for the Clear confirmation menu (and any action menu near the right edge), or centre it above the action row with `max-width: calc(100vw - 32px)`.

### 2. Week tab clips both ends of `DUTY LIBRARY` ("UTY LIBRAR") and lets you open empty break dividers

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/phone/PhoneWeekView.tsx:91–118`, `src/components/phone/phone.css:294–312, 551–553`
- **Evidence:** Reproduced live at `390 × 844` (screenshot `03_week_tab.png`):
  - Because `.ph-wc.div` is a `justify-content: center` flex container with `white-space: nowrap; overflow: hidden;`, long labels like `DUTY LIBRARY` overflow symmetrically on both sides, displaying `"UTY LIBRAR"` with no ellipsis.
  - Tapping an empty `BREAK 1` divider cell (`.ph-wc.div.empty`) opens `PhoneLessonSheet` titled `BREAK 1` and lets you type a note. Because `PhoneDayView.tsx:90` skips divider rows when `!slot.course`, any note written there is invisible on the Day tab.
- **Suggested fix:** Make `.ph-wc.div .course-tag` a `display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis;` (or allow 2-line wrap / slightly shorter font), and render empty divider cells in `PhoneWeekView` as non-interactive `<div className="ph-wc div empty" />` (matching `PhoneDayView`).

### 3. More → Class View crushes lesson notes into a ~60 px single-word column on a phone

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `More → Class View` (`src/components/ClassViewModal.tsx`), reproduced at `390 × 844` (screenshot `05_more_class_view.png`)
- **Evidence:** On a 390 px screen, the 3-column row (`Date` | `Period` | `Note`) leaves only ~60 px for the note column, wrapping text one word per line (`Type / 1/3 / at / the / start...`), while the `↗` jump button overlaps the first word (`Double-`, `Reminders`).
- **Suggested fix:** Below ~520 px, stack `Date · Period` and `↗` on a compact top line with the lesson note spanning the full width underneath.

### 4. More → Edit Schedule puts `PAINT WITH` beside the cycle grid on a phone, cutting off Days B–E

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `More → Edit schedule` (`src/components/ScheduleEditModal.tsx`), reproduced at `390 × 844` (screenshot `05_more_edit_schedule.png`)
- **Evidence:** The `PAINT WITH` class list takes ~55% of the 390 px modal width, leaving a narrow ~135 px window for the cycle grid that shows only `Day A` and a clipped sliver of `Day B`.
- **Suggested fix:** Below ~600 px, stack `PAINT WITH` as a horizontal wrap of compact class pills above the full-width cycle grid (the same mobile improvement v1.21.0 made for Seating, Groups, and Random).

### 5. Tasks & Notes tap targets are 20–27 px, and the Tasks header count disagrees with "Due this week"

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/phone/phone.css:340–351`, `src/components/phone/PhoneApp.tsx:125–128`, `src/components/TasksPanel.tsx:91–98`
- **Evidence:**
  - Measured at `390 × 844`: `.task-check` is `20 × 20 px`, `.task-trash` is `26 × 26 px`, and `.note-pin` / `.note-trash` are `27 × 27 px` — smaller than comfortable thumb targets (36–44 px).
  - `PhoneApp.tsx:126` computes `dueThisWeek` as `t.due >= week.mondayIso && t.due <= week.fridayIso` (Mon–Fri of the viewed week, excluding overdue and weekend tasks), whereas `TasksPanel.tsx:98`'s `Due this week` filter uses `t.due <= addDays(mondayOf(today), 6)` (overdue + Mon–Sun of today's week). On a week with overdue or Saturday/Sunday tasks, the header subtitle (`"X due this week"`) disagrees with the filtered list directly below it.
- **Suggested fix:** Increase hit padding on `.note-pin`, `.note-trash`, `.task-trash`, and `.task-check` inside `.ph-panel` to at least `36 × 36 px`, and share one `dueThisWeek` helper between `PhoneApp` and `TasksPanel`.

### 6. Lesson sheet toolbar uses `onMouseDown` instead of `onPointerDown` (emulated only)

- **Severity:** Should fix
- **Confidence:** Likely
- **Where:** `src/components/phone/PhoneLessonSheet.tsx:80, 155–171`
- **Evidence:** Line 80 types `keepFocus = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault()`, but lines 155–171 wire it only to `onMouseDown={keepFocus}`. On real touch screens, `touchstart` / `pointerdown` fires before `mousedown`, which can blur `.ph-sheet-text`, dismiss the virtual keyboard, or drop the highlighted text selection before `editActiveTextarea` runs. (Also note `.ph-sheet` hardcodes `background: #fff` in `phone.css:456`, so it opens bright white over dark themes like Midnight.)
- **Suggested fix:** Attach `onPointerDown={keepFocus}` (in addition to or instead of `onMouseDown`) on the Bold/Italic/Strike/Highlight/List toolbar buttons.

### 7. Sunset theme has low-contrast yellow-on-yellow `LUNCH` text on the duty divider

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/phone/PhoneDayView.tsx:89–108`, Sunset theme (`06_theme_sunset.png`)
- **Evidence:** In Sunset theme (screenshot `06_theme_sunset.png`), the yellow `LUNCH · DUTY LIBRARY` divider bar renders `LUNCH` in bright yellow on a pale yellow background, making `"LUNCH"` very hard to read.
- **Suggested fix:** Ensure `.ph-divider .course-tag` inherits the high-contrast foreground colour calculated by `classVars` (matching `DUTY LIBRARY` on the right side of the same bar).

### 8. Day summary strip always opens Notes even when tapping "X tasks due this week"

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/components/phone/PhoneApp.tsx:257–273`
- **Evidence:** The entire summary bar is a single `<button onClick={() => setTab(notes.length ? 'notes' : 'tasks')}>`. Whenever the week has at least one note (always true when a pinned note exists), tapping `"2 tasks due this week"` navigates to **Notes**, not **Tasks**.
- **Suggested fix:** Make the note preview and the `"X tasks due this week"` badge two side-by-side buttons routing to `notes` and `tasks` respectively.

### 9. Desktop binder features not yet available (or behaving differently) in Phone View (Task 7)

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `PhoneApp.tsx`, `PhoneDayView.tsx`, `PhoneLessonSheet.tsx`, `phone.css`
- **Evidence:** Compared the desktop binder (`TimetableTable.tsx` + `FloatingEditBar.tsx`) with Phone View:
  1. **Reordering tasks:** `.task-grip` is hidden on phone (`phone.css:349`) and HTML5 drag-and-drop does not work on touch, with no up/down buttons to reorder tasks on a phone.
  2. **Insert Link (`[text](url)`):** Available in desktop `FloatingEditBar` (`Style → Link`), not in `PhoneLessonSheet`.
  3. **Skip reminder for one lesson:** Desktop has right-click → *"No reminder for this lesson"* (the Demo P4 card on Monday even tells phone users *"Right-click a lesson → no reminder for it."*), which has no phone equivalent in `PhoneLessonSheet`.
  4. **Multi-lesson sequence (`1/3` auto-fill) & inline `UnitTag` editing:** Typing `1/3` in `PhoneLessonSheet` does not offer the desktop sequence fill-in banner; tapping a `UnitTag` on Day tab stops propagation (`PhoneDayView.tsx:177`) rather than opening the unit editor directly (teachers must open the lesson sheet and tap `🏷 Unit`).
  5. **Demo text on phone:** The Demo timetable notes say *"Double-click any lesson..."*, *"Hover a note..."*, *"Right-click a lesson..."*, and *"Drag ⋮⋮ to reorder..."* even on a phone (low priority, since it's demo data).
- **Suggested fix:** Adding up/down move buttons on Tasks (or touch drag) and a *"Skip reminder"* toggle inside `PhoneLessonSheet` would close the most noticeable phone-vs-computer gaps.

## Questions for the Builder

1. **Real Android phone check:** Could Mike do a 2-minute check on his physical Android phone (installed to the home screen) specifically for virtual-keyboard clearance in `PhoneLessonSheet` and whether Bold/Italic keep the text selection on touch?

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
| 8 | Confirmed / Rejected / Needs Mike | |
| 9 | Confirmed / Rejected / Needs Mike | |
