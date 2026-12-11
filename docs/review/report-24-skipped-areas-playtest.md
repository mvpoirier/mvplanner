# Report 24: Skipped Areas Playtest (v1.29.1)

- **Brief:** [brief-24-skipped-areas-playtest.md](brief-24-skipped-areas-playtest.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-11
- **Version reviewed:** `mvplanner` v1.29.1 (built static bundle served locally via Python `http.server`, plus source under `src/`)

## What I Checked

- **Print preview** (Chromium headless Playwright, 5 screenshots inspected): ID Card (`print_id_card.png`), Year Planner wide board (`print_wide_board.png`), Weekly Timetable under `Midnight` with `Light print` (`print_midnight_Light_print.png`) vs `As on screen` (`print_midnight_As_on_screen.png`), and an 8-period custom schedule (`print_8periods.png`).
- **Dark themes** (desktop Playwright screenshots + CSS audit in `src/index.css`, `src/themes/themes.css`, `src/themes/windows.css`, `src/themes/builtins.ts`): `Midnight` (`dark_Midnight_editor.png`, `dark_midnight_random.png`), `Chalkboard` (`dark_Chalkboard_editor.png`, `dark_chalkboard_board.png`), and `Retro Terminal` (`dark_Retro_Terminal_editor.png`).
- **Narrow / zoomed desktop & phone editor**: 200% zoom at 1280×720 (`toolbar_200pct_1280.png`), 820 px desktop width (`w820_overlaps: 0`), phone emulation (`has_touch=True, is_mobile=True`, `phone_editor_formatted.png`), and reopening `SetupWizardModal` after creating a binder (`src/App.tsx:953-957`, `src/components/SetupWizardModal.tsx:56-68,278-282`).
- **Toolbar customiser & Privacy Mode** (`toolbar_customiser.png`, `src/store/toolbarPrefs.ts:28-30`, `src/components/BinderToolbar.tsx`): verified `TOOLBAR_MAX = 8` (`TOOLBAR_MAX_CHOSEN = 7` chosen tools + locked `Settings & menu`), arrow & drag reordering, reload persistence, Reset, and Privacy Mode ON gating across `Print / Export`, `Class View`, `Events`, `Reminders`, `Edit schedule`, `Tasks board`, `Saved versions`, `Copy this week`, and `Full backup`.
- **Events by hand** (Playwright flows + `src/engine/events.ts:1-200`): creating/editing/skipping events and legacy migration paths (`fromException` / `fromRule` via `allEvents`, `occursOn`, `rowForTime`, `eventsInSlot`).
- **Sound & mute behaviour** (source audit in `src/services/sounds.ts:1-74`, `src/components/TimerTool.tsx:1-190,250-340`, `src/components/RandomTab.tsx:75-175,245-332,535-615`, `src/components/SelectTab.tsx:60-120,325-375`).
- Zero console errors across all automated Playwright scenarios.

## Could Not Check

- **Dark `EditScheduleModal` screenshot:** `dark_midnight_schedule.png` fired before the lazy-loaded `EditScheduleModal` dialog mounted, so its dark styling was not visually confirmed in a screenshot.
- **Physical speaker output:** Headless Linux Chromium has no physical audio hardware; sound gating was verified by reading the Web Audio handlers instead of listening by ear.
- **Two-profile OS File System Access sync:** Playwright cannot grant live OS directory picker handles to two separate browser profiles pointing at the same local file simultaneously.
- **Unit test suite (`npm ci` / `npm test`):** Offline environment without npm registry access.

## Findings

### 1. Tasks Board cards are unreadable in dark themes (Chalkboard / Midnight)

- **Severity:** Must fix
- **Confidence:** Certain
- **Where:** `src/index.css:1742-1748` and `src/themes/windows.css:195-198` (open `Tasks board` while using `Chalkboard` or `Midnight`)
- **Evidence:** In `dark_chalkboard_board.png`, `.tasks-board-col` uses a light `#f8fafc` column background and sets `--th-text: #1e293b` (`src/index.css:1742-1748`), while `src/themes/windows.css:195-198` paints `.task-row.task-card` with a dark tinted `var(--th-paper)` background and `color: var(--th-text)` — inheriting `#1e293b` dark charcoal text onto a dark chalkboard-green card background.
- **Suggested fix:** Keep `.tasks-board-col .task-row.task-card` on a light card background (to match the light board columns), or override `--th-paper` / card ink inside `.tasks-board-col` so text and surface always pair at high contrast.

### 2. Retro Terminal's `Today` binder tab renders green-on-green unreadable text

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/themes/themes.css:267,272` and `src/themes/builtins.ts:242,246` (switch to `Retro Terminal`)
- **Evidence:** In `dark_Retro_Terminal_editor.png`, the `Today` tab appears as an almost solid `#39ff14` bright-green block with invisible text. `src/themes/builtins.ts:246` sets `today: '#39ff14'`, and `src/themes/themes.css:267` sets `color: var(--th-tab-today-text)` on `.binder-tab-today`, but `src/themes/themes.css:272` applies `color: #39ff14 !important;` to every `.binder-tab`, overriding `--th-tab-today-text`.
- **Suggested fix:** Exclude `.binder-tab-today` from line 272 (e.g., `html[data-th-flair="terminal"] .binder-tab:not(.binder-tab-today)`) or set dark `#050805` ink explicitly on `.binder-tab-today` for Retro Terminal.

### 3. Toolbar overlaps Search and clips the `NOW` chip at 200% zoom on 1280×720

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** Desktop toolbar & period column at 200% zoom on a 1280×720 viewport (640 CSS px wide)
- **Evidence:** In `toolbar_200pct_1280.png`, the `Not synced` pill and the 8 toolbar icons overlap and cover the Search control; the `AM` row label collides with `8:00`/`8:45`; and `NOW · 44 min left` clips on the left (`W · 44 min left`). (`820 px` unzoomed passed with `w820_overlaps: 0`.)
- **Suggested fix:** Allow the top toolbar row to wrap cleanly or move the search/sync pills onto a second compact row below ~720 CSS px, and give the `NOW` chip right/left clearance inside the cell instead of negative horizontal overflow.

### 4. Low contrast on late-task dates and dark-theme corner week numbers

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/index.css:672`, `src/index.css:1617`, `src/index.css:1776` (`Midnight`, `Chalkboard`, `Retro Terminal`)
- **Evidence:** `dark_Chalkboard_editor.png` and `dark_Midnight_editor.png` show dark red `.task-due.late` (`#dc2626`) and `.lesson-task-badge.late` (`#b91c1c`) on dark backgrounds with low contrast. Meanwhile `html[data-themed] .tt-hdr-corner .wk-n { color: var(--th-title); }` (`src/index.css:672`) leaves the corner week number (`17`) very faint on dark themes whose `title` colour is dark (`Retro Terminal` uses `#000000` in `src/themes/builtins.ts:241`).
- **Suggested fix:** Route `.task-due.late` and `.lesson-task-badge.late` through `--th-ink-red` (or brighter red tokens under `html[data-th-dark="1"]`), and use `--th-head-top-text` or `--th-muted` for `.tt-hdr-corner .wk-n` when `--th-title` is dark.

### 5. `SetupWizardModal` reopens on Step 5 after creating a timetable

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/App.tsx:953-957` and `src/components/SetupWizardModal.tsx:56-68,278-282`
- **Evidence:** `App.tsx` keeps `SetupWizardModal` mounted (`wizardMounted`) after its first open, and `handleCreate()` never resets `step` back to `1`. Reopening the Setup Wizard to make another timetable opens immediately on Step 5 instead of Step 1.
- **Suggested fix:** Reset `step` (and wizard draft state) to `1` whenever `isOpen` transitions to `true` or at the end of `handleCreate()`.

### 6. Timer `Test sound` and Coin Flip can play sound while muted

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/components/TimerTool.tsx:309` and `src/components/RandomTab.tsx:556-560`
- **Evidence:** `TimerTool.tsx:309` invokes `{ unlockAudio(); playChime(); }` directly on `Test sound` without checking mute state. In `RandomTab.tsx:556-560`, `CoinMode` checks the stale React closure `if (sound) playTada();` inside a 900 ms `setTimeout` instead of `soundRef.current` used by the other modes, so muting during a flip still plays `playTada()`.
- **Suggested fix:** Check the mute flag before playing in `Test sound` (or disable/label it while muted), and switch `CoinMode`'s timeout callback to read `soundRef.current`.

### 7. `Full backup` still downloads lesson data silently while Privacy Mode is ON

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** Privacy Mode workspace backup flow (`Settings & menu` → `Back up (.json)` / `Full backup` while `Hide plans` is active)
- **Evidence:** In Playwright with Privacy Mode ON, `Print / Export`, `Class View`, `Events`, `Reminders`, `Edit schedule`, `Tasks board`, `Saved versions`, and `Copy this week` are all blocked with `Plans are hidden...`, whereas `Full backup` still silently downloads `mvplanner-workspace-2026-12-11.json` containing full lesson plans.
- **Suggested fix:** Clarify whether `Full backup` is meant to remain enabled as a non-visual file export or lock it behind the same Privacy Mode check / PIN prompt if Privacy Mode is expected to protect unattended devices too.

## Questions for the Builder

1. Should `Full backup (.json)` stay usable while Privacy Mode (`Hide plans`) is switched on, or is Privacy Mode purely for hiding plans on screen / printed spreads?
2. Should `Test sound` in Timer intentionally stay audible as a hardware volume check even when timer alerts are muted, or honour the mute switch?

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
