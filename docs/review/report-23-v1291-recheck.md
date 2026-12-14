# Report 23: Recheck of the Five v1.29.1 Fixes

- **Brief:** [brief-23-v1291-recheck.md](brief-23-v1291-recheck.md)
- **Model:** Gemini (Antigravity) · **Date:** 2026-12-11
- **Version reviewed:** Live v1.29.1 (`scratch/mvp_site/mvplanner/`, served over local `http.server`) and current `main` (`43ea6db`)

## What I Checked

- **Task 1 (Paste position & Copy day/week):** Playwright (Chromium 1440×900) on Demo Timetable (week of 7 Dec 2026): cleared Mon P1 (`Y10 PHY`), typed `SECOND` in Wed P3 (`Y10 PHY`), copied week, flipped to 14 Dec, pasted week (`Replace`), and inspected both DOM slots (`2026-12-14__P1`, `2026-12-16__P3`). Tested `Copy the whole day` on Tue (`Y8 SCI` in P3/P4) pasted onto Thu (`1` `Y8 SCI` slot) across empty P3, `Add below`, `Replace`, and `Ctrl+Z`, checking prompt and toast wording.
- **Task 2 (`NOW` marker on Thu/Fri & other looks/phone/print):** Playwright with `page.clock` across `Quiet classic`, `Clear & friendly`, and `Departure board` for Tue P1 (`09:15`), Thu P1 (`09:15`), Fri P2 Assembly Replace (`10:50`), and Fri P4 (`14:30`); Phone Day view (`390×844`, `has_touch=True`); and browser print (`emulate_media(media="print")`). Inspected 9 screenshots.
- **Task 3 (Narrow toolbar & period column):** Playwright at `820×850`, `900×850`, `1024×850`, and `1100×850` in `Quiet classic` (Slim column) and at `820×850` / `900×850` in `Clear & friendly` + `Wide` period column: measured search/toolbar overlap, time-column vs day-cell `<tr>` heights, search magnifier click + `Control+K` + `Escape`, and inspected 4 screenshots.
- **Task 4 (Timed Replace `"At 10:40"` + `"Always remind me"`):** Playwright with `page.clock` and a `window.Notification` mock for a timed Replace event (`10:40`), timed Keep event (`11:20`), and untimed P4 Replace event (`14:05`), with `Meetings & events` switched off in Reminders, advancing clock 6 min into the 10-minute lead window and reading both `NEXT REMINDER` and fired notifications.
- **Task 5 (Random range `0` to `5,000,000` & Keep/Remove reset):** Playwright in `Tools → Random → Range`: typed `0` and `5000000`, checked amber warning and button/status labels (`1` screenshot), then ran 4 picks on `Keep numbers` (`1..10`) -> switched to `Remove numbers` -> picked 1 -> switched back to `Keep numbers`.

## Could Not Check

- `npm ci` / `npm test` could not run (`node_modules` absent and `registry.npmjs.org` unreachable offline).
- Real macOS desktop notification banners and speaker chime (browser notification path tested with a `window.Notification` stub); Print / Export studio PDF output is deferred to Brief 24.

## Findings

### 1. Replaced lessons (`Assembly` on Fri P2) show no Now marker in any look

- **Severity:** Should fix
- **Confidence:** Certain (reproduced across `Quiet classic`, `Clear & friendly`, and `Departure board`)
- **Where:** [`TimetableTable.tsx`](../../src/components/TimetableTable.tsx#L689-L699) and [`cycleEngine.ts`](../../src/engine/cycleEngine.ts#L71)
- **Evidence:** At Friday `10:50` during the Demo Timetable's P2 `Assembly` Replace event (`slot.replacedBy` sets `slot.exceptionKind = 'blocked'`), `chips` and `hl` were empty (`[]`) in `Quiet classic`, `Clear & friendly`, and `Departure board` (`Fri P2` showed only the hatched Replace box, with no `NOW` pill, outline, progress bar, or `BELL IN …`). Line 689 gates `<NowOverlay>` on `!slot.exceptionKind`.
- **Suggested fix:** Allow `NowOverlay` on active Replace slots (`(!slot.exceptionKind || !!slot.replacedBy)`) so a cancelled/assembly slot happening now is still highlighted.

### 2. Reminders drawer `"NEXT REMINDER"` preview ignores `"Always remind me"` (`force`) and lesson tasks

- **Severity:** Should fix
- **Confidence:** Certain (reproduced with timed Replace `10:40`, timed Keep `11:20`, and untimed P4 Replace `14:05`)
- **Where:** [`RemindersDrawer.tsx`](../../src/components/RemindersDrawer.tsx#L44-L45) vs [`todayAgenda.ts`](../../src/engine/todayAgenda.ts#L154)
- **Evidence:** When `Meetings & events` is unchecked in Reminders and an event has `🔔 Always remind me` checked, the `10:31` notification still fires on schedule (`In 9 min · P2 📅 Drill Briefing 1040 10:40 at 10:40`), confirming fix 19 #1. However, inside the Reminders drawer at `10:25`, `NEXT REMINDER` showed `11:30 · LUNCH DUTY LIBRARY at 11:40` (and `Nothing else today` before `Untimed P4 Replace`), because `RemindersDrawer.tsx:45` checks only `prefs.kinds[i.kind]` and omits `!i.tasks?.length && !i.force`.
- **Suggested fix:** Share the same eligibility predicate as `dueReminders` (`(i.tasks?.length || i.force || prefs.kinds[i.kind]) && !prefs.skips.includes(i.cellKey)`).

### 3. Random range limits render without commas (`1000000`) while the warning uses `1,000,000`

- **Severity:** Should fix
- **Confidence:** Certain (verified in DOM and screenshot)
- **Where:** [`RandomTab.tsx`](../../src/components/RandomTab.tsx#L430-L433) and [`RandomTab.tsx`](../../src/components/RandomTab.tsx#L486-L487)
- **Evidence:** Typing `0` and `5000000` shows the amber warning `"The largest range is -1,000,000 to 1,000,000, so bigger numbers are cut to that."`, but the two `Ends` buttons read `"Include 0 and 1000000"` and `"Leave 0 and 1000000 out"`, and the status lines read `"0 picked · 1000001 left"` / `"1000001 numbers in the draw (0 to 1000000)"`. Also note the `To` input continues showing `"5000000"` until blurred/clamped in state, though the draw bounds themselves are properly cut to `1000000`.
- **Suggested fix:** Format `lo`, `hi`, `rangeSize(bounds)`, and `left` with `.toLocaleString()`.

### 4. Wide period column truncates break times (`BREAK 1 1…`, `LUNCH 11:…`) at `820–900 px`, and clips `NOW` chip on Friday AM

- **Severity:** Minor
- **Confidence:** Certain (seen in `820×850` and `900×850` screenshots)
- **Where:** [`render.ts`](../../src/periods/render.ts#L405-L407) (`slim`-only stacking rule)
- **Evidence:** In `Quiet classic` (`slim`), `BREAK 1` (`10:05–10:25`), `LUNCH` (`11:40–12:30`), `BREAK 2` (`13:45–14:05`), and `ECA` (`15:30–16:30`) stack cleanly with zero clipping across `820–1100 px`. When switched to `Clear & friendly` with the `Wide` period column at `820 px` and `900 px`, `table[data-pt-col="wide"]` keeps `.pt-bname` and `.pt-btimes` on one line inside an `overflow: hidden` cell, cutting break labels to `BREAK 1 1…`, `LUNCH 11:…`, `BREAK 2…`. Additionally, at `820 px` with `Wide`, Friday `AM` narrows enough that `NOW · 20 min left` clips on the left (`OW · 20 min left`).
- **Suggested fix:** Wrap or stack `.pt-btimes` below `.pt-bname` on narrow widths even in `wide` mode (or use `.pt-btimes { display: block }`), and consider `NOW · 20m` or tightening horizontal chip margin on narrow day columns.

### 5. Browser `File → Print` (`@media print` on screen spread) does not hide `NowOverlay`

- **Severity:** Minor
- **Confidence:** Certain (`visibleNowChips: 2` under `emulate_media(media="print")`)
- **Where:** [`NowMarker.tsx`](../../src/periods/NowMarker.tsx#L114-L140)
- **Evidence:** While `Ctrl+P`/`P` opens MVPlanner's own Print / Export studio cleanly, running `emulate_media(media="print")` on the live spread left `.pt-now` and `.pt-now-chip` (`NOW · 50 min left`) visible because `NOW_CSS` has no `@media print { .pt-now, .pt-label-now, .pt-break-chip, .pt-next-chip { display: none !important; } }` rule.
- **Suggested fix:** Add a small `@media print` block to `NOW_CSS` in `NowMarker.tsx`.

### 6. Timed event reminder repeats the clock time (`"10:40 at 10:40"`)

- **Severity:** Idea
- **Confidence:** Certain (observed in both notification body and `NEXT REMINDER`)
- **Where:** [`events.ts`](../../src/engine/events.ts) (`eventLabel`) + [`todayAgenda.ts`](../../src/engine/todayAgenda.ts#L168) (`reminderText`)
- **Evidence:** Notification text read `"In 9 min · P2 📅 Drill Briefing 1040 10:40 at 10:40"` because `eventLabel` includes the event time and `reminderText` appends `at ${i.start}`.
- **Suggested fix:** Omit the duplicate `at` time or omit `ev.at` from the reminder's event title when `ev.at === i.start`.

## Things That Worked

- **22 #1 (Paste position) — Fixed:** Copying a week with Mon P1 blank and Wed P3 `SECOND` pasted `Mon 14 Dec P1 = "Y10 PHY"` (empty) and `Wed 16 Dec P3 = "Y10 PHY\nSECOND"`. Copy day (`Tue` -> `Thu` with 1 `Y8 SCI` slot) showed the overwrite dialog (`"2 of these 2 lessons already have a plan"`), supported `Add below`, `Replace`, and `Ctrl+Z`, and reported skipped lessons (`"2 lessons pasted. 1 lesson had no matching class there. Ctrl+Z to undo."`).
- **18 #1 (Now marker Thu/Fri & phone) — Fixed on regular lessons:** `Quiet classic` highlights Tue P1 in the left label without duplicating a cell chip, shows `NOW · 50 min left` inside Thu P1 and Fri P4, `Clear & friendly` shows border/bar/chip on Tue P1, Thu P1, and Fri P4, `Departure board` shows `BELL IN 50 MIN`, and Phone Day view (`390×844`) shows `NOW · 50 min left` with `0` horizontal overflow (`scrollW === innerW === 390`).
- **20 #1 & #2 (Narrow toolbar & Slim period column) — Fixed:** At `820`, `900`, `1024`, `1100` px in Slim mode: `0` toolbar/search overlap, equal left/right row heights (`rowDiffs: []`), `0` horizontal overflow, full break & end times readable, magnifier click and `Ctrl+K` both focus search, and `Escape` closes it.
- **19 #1 (Timed Replace reminder) — Fixed for firing:** Timed Replace (`10:40`) with `Always remind me` fired within lead time (`10:31`), as did timed Keep (`11:20`) and untimed P4 Replace (`14:05`), even with `Meetings & events` unchecked.
- **17 #1 & #2 (Random range cap & mode-switch reset) — Fixed (barring comma formatting above):** Warning banner displays `"The largest range is -1,000,000 to 1,000,000, so bigger numbers are cut to that."`, and switching Keep -> Remove -> Keep starts a fresh draw (`"0 picked · 10 left"` -> `"1 picked · 9 left"` -> `"10 numbers in the draw (1 to 10)"`).

## Questions for the Builder

- Should active Replace events (`Fri P2 Assembly`) show the `NowOverlay` border/chip during their time slot (Finding 1)?

## Builder's Check (Filled In by the Builder)

| # | Verdict | Reason |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
| 6 | | |
