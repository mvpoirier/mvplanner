# Suggestions Report (2026-12-02): v1.8.0–v1.10.0 New Features

- **Brief:** None (empty queue; prompt asked for suggested fixes or ideas in a report)
- **Reviewer model:** Gemini (Antigravity)
- **Effort / thinking level:** High
- **Date:** 2026-12-02
- **Version reviewed:** v1.10.0 (`1988095` on `main`)

## What I Checked

Read-only code audit of the features shipped in v1.8.0–v1.10.0, cross-checked against `docs/review/check-01-03-v170.md` and open PR #21 (`docs/review/report-04-bug-hunt.md`) so nothing is duplicated:

- **Tools (Class lists, Groups & seating, Random picker, Timer):** `src/components/ClassroomToolsModal.tsx`, `src/components/TimerTool.tsx`, `src/store/timerStore.ts`, `src/engine/testTimer.ts`, `src/engine/classroomTools.ts`, `src/services/sounds.ts`
- **ID card timetable:** `src/components/IdCardPanel.tsx`, `src/services/exporters/idCard.ts`, `src/components/ExportStudioModal.tsx`, `src/presets/demoBinder.ts`, `src/presets/nist2026_2027.ts`
- **Class View inline editing, Edit schedule, Your data & hotkeys:** `src/components/ClassViewModal.tsx`, `src/components/EditScheduleModal.tsx`, `src/engine/scheduleChanges.ts`, `src/engine/cycleEngine.ts`, `src/components/YourDataModal.tsx`, `src/App.tsx`

## Could Not Check

- Live browser rendering, print output, Web Audio playback, and `npm test` (`node_modules` is not installed in this environment). All findings below were verified directly from source code.

## Findings

### 1. Tools modal class dropdown is stuck whenever any binder cell is selected (and locks onto duties/meetings)

- **Severity:** Must fix
- **Evidence:** `src/components/ClassroomToolsModal.tsx:73-76, 91-94, 238-250` and `src/App.tsx:757-768`.
  - `App.tsx:762-767` passes `initialCourseId` computed from the currently selected binder cell (`selectedCell`).
  - Inside `ClassroomToolsModal.tsx:91-94`:
    ```tsx
    const courseId =
      (initialCourseId && binder.courses[initialCourseId] ? initialCourseId : undefined) ??
      (prefs.courseId && binder.courses[prefs.courseId] ? prefs.courseId : classes[0]?.id ?? '');
    ```
  - Changing the class `<select>` (`ClassroomToolsModal.tsx:240`) calls `update({ courseId: e.target.value })`, which updates `prefs.courseId` — not `initialCourseId`. Because `initialCourseId` unconditionally overrides `prefs.courseId` on every render, the dropdown immediately snaps back to the selected cell's class.
  - In addition, line 92 checks `binder.courses[initialCourseId]` rather than `classes` (`category === 'class'`), so if the selected cell is a duty, meeting or advisory, `courseId` is locked to an ID that isn't in the `<select>` options at all.
  - **Steps to reproduce:** Click any lesson cell on the binder → open **Tools** (`T`) → try switching to a different class in **Class lists**, **Groups & seating**, or **Random picker**. The dropdown snaps right back and switching classes is impossible while a cell is selected.
- **Suggested fix:** Store the active class ID in local component state initialized once on mount (accepting `initialCourseId` only if it is in `classes`, then falling back to `prefs.courseId` if in `classes`, then `classes[0]?.id ?? ''`). On `<select>` change, update both local state and `prefs.courseId`.

---

### 2. ID card "Ink saver" style uses pastel class colours, yellow duties, and light greyscale directly as text on white, making cards unreadable

- **Severity:** Must fix
- **Evidence:** `src/services/exporters/idCard.ts:150-153` (compare contrast helper `luminance()` at `:57-64` and label check at `:128`); `src/presets/demoBinder.ts:19-25`; `src/presets/nist2026_2027.ts:28-40`.
  - In `idCard.ts:150-153`:
    ```ts
    const f = fillFor(course, courseIdx.get(course.id) ?? 0, opts);
    const style = ink
      ? `background:#fff;color:${f.bg === '#ffffff' ? '#111' : f.bg};box-shadow:inset 0 0 0 0.35mm ${f.bg}`
      : `background:${f.bg};color:${f.fg}`;
    ```
  - Only exact `#ffffff` is guarded. Both built-in presets use pale pastel fills and bright yellow duties:
    - **Demo Timetable:** `#d3eaf1` (`Y8 SCI`, ~1.25:1 on white), `#f3cccc` (`Y11 CHEM`, ~1.44:1), `#d9d2e9` (`Y12 PHY`, ~1.47:1), `#ffff00` (`DUTY LIBRARY`, ~1.07:1 — nearly invisible).
    - **NIST 2026–2027:** `#fff1cc` (`CMT`, ~1.11:1), `#fce4cd` (`9.6 SCI`, ~1.23:1), `#d3ebf1` (`9.7 SCI`, ~1.24:1), `#d9ead3` (`13B ADV`, ~1.25:1), `#ffff00` (`DUTY`, ~1.07:1).
    - **Greyscale** (`idCard.ts:75`) also produces light greys up to `#ebebeb` (~1.19:1 on white), and **Bold** meetings use `#facc15` (~1.55:1).
  - **Steps to reproduce:** On Demo or NIST, open **Print / Export → ID card timetable** and switch **Style** to **Ink saver** (leaving **Colours** on **My class colours**, or choosing **Greyscale**). The class codes and yellow duties become faint or invisible on the white card.
- **Suggested fix:** In `ink` mode, check `luminance(f.bg)` (already defined in `idCard.ts:57`): use dark ink (`#0f172a` or `course.textColor`, or a darkened shade of `f.bg`) whenever `luminance(f.bg) > 0.35`, and darken the inset border when `luminance(f.bg) > 0.7` so pale/yellow cells remain crisp on white paper.

---

### 3. ID card "Custom" size inputs disappear mid-typing, repeated clicks mutate width, and out-of-range values aren't clamped in preview/headers

- **Severity:** Should fix
- **Evidence:** `src/components/IdCardPanel.tsx:36, 38, 52-65`; `src/services/exporters/idCard.ts:100-101, 194`; `src/components/ExportStudioModal.tsx:102, 430`.
  - Custom mode has no state of its own; line 36 infers `sizeId` solely by checking whether `(opts.widthMm, opts.heightMm)` matches a preset (`75×45` or `86×54`).
  - Clearing the Width box (`""`) falls back via `|| 7.5` to `75 mm`; if Height is still `45 mm`, `(75, 45)` matches the `7.5 × 4.5 cm` preset and immediately unmounts both custom inputs mid-keystroke. Stepping Width down from `7.6` to `7.5` (to make a `7.5 × 5.0 cm` card) does the same.
  - Clicking **Custom** when already in Custom mode executes `else set({ widthMm: opts.widthMm + 1 })`, adding 1 mm to width on every click.
  - Typed values outside the `3–20 × 2–15 cm` range (e.g. `50` or `-5`) are not clamped in `IdCardPanel.tsx:60-62`, so preview `zoom` (`IdCardPanel.tsx:38`), the modal summary (`ExportStudioModal.tsx:430`), toast (`ExportStudioModal.tsx:102`), and printed sheet header (`idCard.ts:194`) show the unclamped dimensions (or compute a negative `zoom`), disagreeing with `buildIdCardHTML` (`idCard.ts:100-101`), which clamps cards to `30–200 mm × 20–150 mm`.
- **Suggested fix:** Keep an explicit `isCustom` boolean in `IdCardPanel` state (initialized from `sizeId === 'custom'`) so clicking **Custom** while active is a no-op and typing through a preset value doesn't unmount the fields. Hold string drafts while editing and clamp committed values to `30–200 mm` × `20–150 mm` (matching `buildIdCardHTML`).

---

### 4. Full-screen Timer (`TimerBig`) leaks shortcuts (including lesson delete) to the binder behind it, and `Esc` closes the Tools modal underneath too

- **Severity:** Should fix
- **Evidence:** `src/App.tsx:300, 339-352`; `src/components/TimerTool.tsx:291-308`; `src/components/ClassroomToolsModal.tsx:187-197`.
  - *(Note: builds on the still-open v1.7.0 shortcut item C4 in `check-01-03-v170.md`, with two new v1.10.0 regressions.)*
  - **Hotkeys fire behind Full Screen:** `App.tsx:339` computes `anyOpen`, and lines 300 and 348 guard `Backspace`/`Delete`/`Enter` and `←`/`→`/`D`, without checking `useTimerStore.getState().big`. When a teacher opens full-screen Timer (`z-[80]`) from the bottom `TimerPill` (`tool === null`), pressing `T`/`C`/`S`/`R`/`P` opens modals behind the clock, `D`/`←`/`→` changes weeks, and `Backspace` then `Enter` triggers `confirmClear` behind the clock and clears the selected lesson.
  - **`Esc` closes both Full Screen and Tools:** Both `ClassroomToolsModal.tsx:195` and `TimerTool.tsx:303` register capture-phase `window.addEventListener('keydown', onKey, true)`. When Full Screen is opened from inside Tools, `ClassroomToolsModal`'s listener was registered first and fires first on `Escape`, closing Tools before `TimerBig` closes Full Screen (`e.stopPropagation()` on `window` does not stop sibling listeners on the same target).
- **Suggested fix:** Check `useTimerStore.getState().big` in `App.tsx` (`anyOpen` at line 339, the Backspace/Delete block at line 300, and the arrow/`D` block at line 348). In `ClassroomToolsModal.tsx:190`, return early on `Escape` if `useTimerStore.getState().big` is true so `Esc` exits only Full Screen and returns to the Timer tab.

---

### 5. Clicking outside Class View while typing a lesson discards the unsaved edit

- **Severity:** Should fix
- **Evidence:** `src/components/ClassViewModal.tsx:182, 219-222, 295-297`; `src/App.tsx:739-742`.
  - The backdrop overlay at `ClassViewModal.tsx:182` uses `onMouseDown={onClose}` without calling `commit()`.
  - Because `mousedown` fires *before* the active `<textarea>`'s `blur` event, and `App.tsx:740` remounts/unmounts `ClassViewModal` via `key={tool === 'class' ? 'class-open' : 'class-closed'}` as soon as `onClose()` sets `tool` to `null`, neither `onBlur` (`line 295`) nor `commit()` runs. Everything typed in that cell is silently lost.
  - By contrast, the close `X` button (`line 219-221`) explicitly calls `commit(); onClose();`.
- **Suggested fix:** Change the backdrop handler at `ClassViewModal.tsx:182` to `onMouseDown={() => { commit(); onClose(); }}`.

---

### 6. Changing the cycle from the start of the year in Edit schedule silently ignores the chosen "Cycle day on <date>"

- **Severity:** Should fix
- **Evidence:** `src/engine/scheduleChanges.ts:84-102`; `src/components/EditScheduleModal.tsx:378-387`; `src/engine/cycleEngine.ts:114, 141-146`.
  - In `EditScheduleModal.tsx:378-387`, whenever the teacher switches to a different cycle (e.g. 10-day A–J → 6-day Day 1–6), a **"Cycle day on <date>"** selector (`startLetter`) is shown regardless of the start date.
  - However, in `scheduleChanges.ts:85-89`, when `edit.from <= binder.firstCycleDate && kept.length === 0`, the function writes `next.cycleLetters = [...edit.cycleLetters]` and `next.scheduleChanges = []`, completely discarding `edit.startLetter`. Because `resolveSchedule` (`cycleEngine.ts:114`) always starts `cycleCursor = 0`, the saved schedule always starts on the first letter of the cycle instead of the day the teacher picked.
- **Suggested fix:** Either keep the `ScheduleChange` entry (with `startLetter`) whenever `cycleChanged && edit.startLetter !== edit.cycleLetters[0]`, or hide the "Cycle day on <date>" selector when `from <= binder.firstCycleDate` if a full-year cycle must always start on its first letter.

---

### Note (related to open PR #21)

- `ExportStudioModal.tsx:60` initializes `idCard` options once on mount (`useState(() => idCardOptions(binder))`). Fixing open PR #21 F1 (adding `key={activeBinder.id}` to `<ExportStudioModal>` in `App.tsx:687`) will automatically fix stale ID card settings across binder switches as well.

## Questions for the Builder

- None.
