# Review Queue

Statuses: Waiting (version) → Open → In progress (model) → Done (PR #n) → Checked (by builder). A **Waiting** brief is for a version that isn't live yet: reviewers skip it until the builder sets it to Open.

The builder writes the briefs and adds rows here. Reviewers take the next Open brief from the top (see `REVIEWER.md`). Briefs are numbered in sequence and never renumbered. New briefs start from `TEMPLATE-brief.md`; reports follow `TEMPLATE-report.md`. **Suggested reviewer** says "any" or the capability needed (for example "needs a browser"), not a model.

| # | Brief | Status | Suggested reviewer | Effort | Run with | Notes |
|---|---|---|---|---|---|---|
| 01 | [brief-01-v170-playtest.md](brief-01-v170-playtest.md) | Checked (PR #17) | needs a browser | High | Neon High · Opus 5.5 High | Code read only (reviewer had no browser): 2 Must fix, 9 Should fix, now fixed (v1.7.2, v1.11.0). See [check](check-01-03-v170.md) |
| 02 | [brief-02-data-safety-audit.md](brief-02-data-safety-audit.md) | Checked (PR #18) | any | High | Neon High · Opus 5.5 High | Restore can be undone by sync; single clear drops unit tags. 1 rejected. See [check](check-01-03-v170.md) |
| 03 | [brief-03-proofread.md](brief-03-proofread.md) | Checked (PR #19) | any | Medium | Neon Medium · Sonnet 5.5 Medium | README out of date; tooltip and wording fixes confirmed. See [check](check-01-03-v170.md) |
| 04 | [brief-04-v1110-playtest.md](brief-04-v1110-playtest.md) | Checked (PR #53) | needs a browser | High | Neon High · Opus 5.5 High | Code read at v1.16.0 (no browser): ⌘K/Tab escaping pop-ups, timer chimes, old phone editor, phone grids. See [check](check-04-10-v1160.md) |
| 05 | [brief-05-data-safety-sync.md](brief-05-data-safety-sync.md) | Checked (PR #49) | any | High | Neon High · Opus 5.5 High | 5 Must fix: older sync file can win, unguarded restores, demo looks newer, bump drops last lesson. Fix group A. See [check](check-04-10-v1160.md) |
| 06 | [brief-06-print-export.md](brief-06-print-export.md) | Checked (PR #51) | needs a browser with print preview | High | Neon High · Opus 5.5 High | 11 confirmed: print clips 5–6 periods, unit tags missing, ID card cut line, Excel ids. Fix group C. See [check](check-04-10-v1160.md) |
| 07 | [brief-07-accessibility-phone.md](brief-07-accessibility-phone.md) | Checked (PR #54) | needs a browser | High | Neon High · Opus 5.5 High | Code read: lessons not keyboard-reachable, contrast, names, zoom, tap targets, timer can't be muted. Fix groups B and E. See [check](check-04-10-v1160.md) |
| 08 | [brief-08-mac-startup-sync-link.md](brief-08-mac-startup-sync-link.md) | Checked (PR #50) | needs the Mac app and a Chromium browser | High | Neon High · Opus 5.5 High | Code read: deleted file re-created, sign race, Save now in conflict, startup-check polish. Fix groups A and D. See [check](check-04-10-v1160.md) |
| 09 | [brief-09-tools-groups-select.md](brief-09-tools-groups-select.md) | Checked (PR #52) | needs a browser | High | Neon High · Opus 5.5 High | Update renames saved plan, Reset in Select, Show big scrolling, phone layout; 1 rejected. Fix group B. See [check](check-04-10-v1160.md) |
| 10 | [brief-10-proofread-v1150.md](brief-10-proofread-v1150.md) | Checked (PR #55) | any | Medium | Neon Medium · Sonnet 5.5 Medium | README 4 versions behind, AES jargon on screen, ⌘ on Windows, casing; released CHANGELOG left as is. Fix group D. See [check](check-04-10-v1160.md) |
| 11 | [brief-11-v1161-sync-code-recheck.md](brief-11-v1161-sync-code-recheck.md) | Checked (PR #63) | Non-Claude preferred | High | Neon High | 1 Must fix: reopen/Reconnect can load an older (rolled-back) sync file silently; 3 Should fix. Fix group F. See [check](check-11-13-v1211.md) |
| 12 | [brief-12-v1161-sync-playtest.md](brief-12-v1161-sync-playtest.md) | Checked (PR #75) | needs a browser (Chrome or Edge, two profiles) | High | Neon High · Opus 5.5 High | First hands-on run: all v1.16.1 fixes work; wrong-passphrase error hidden, wrong menu name, conflict panel wording. Group I. See [check](check-12-16-v1240.md) |
| 13 | [brief-13-v1170-themes-playtest.md](brief-13-v1170-themes-playtest.md) | Checked (PR #64) | needs a browser with print preview | High | Neon High · Opus 5.5 High | 3 Must fix (dark-theme lesson editor, dark print headers, New theme overwrites yours), 10 Should fix, 1 rejected (phone fixed in v1.20.0). Fix group G. See [check](check-11-13-v1211.md) |
| 14 | [brief-14-v1180-tasks-playtest.md](brief-14-v1180-tasks-playtest.md) | Checked (PR #72) | needs a browser | High | Neon High · Opus 5.5 High | 2 Must fix: task badges don't follow bumps or class, clone keeps last year's tasks; 7 more. Group H. See [check](check-12-16-v1240.md) |
| 15 | [brief-15-v1190-phone-sync-playtest.md](brief-15-v1190-phone-sync-playtest.md) | Checked (PR #73) | needs a browser (ideally an Android phone with Chrome and Google Drive) | High | Neon High · Opus 5.5 High | iPhone told to use Chrome, phone wording, manual save drops app list, browser names. Group I. See [check](check-12-16-v1240.md) |
| 16 | [brief-16-v1200-phone-view-playtest.md](brief-16-v1200-phone-view-playtest.md) | Checked (PR #74) | needs a browser (ideally an Android phone with MVPlanner on the home screen) | High | Neon High · Opus 5.5 High | Clear pop-up off screen, cut labels, phone Class View and Edit schedule, tap targets; 1 fixed by v1.23.0. Groups E and J. See [check](check-12-16-v1240.md) |
| 17 | [brief-17-v1210-random-tools-playtest.md](brief-17-v1210-random-tools-playtest.md) | Done (PR #94) | needs a browser (and a phone or phone emulation) | High | Neon High · Opus 5.5 High | Random tab (dice, range, coin, names), renamed Tools tabs and synced saved timers; the builder sets it to Open when v1.21.0 is live |
| 18 | [brief-18-v1220-periods-playtest.md](brief-18-v1220-periods-playtest.md) | Open | needs a browser with print preview (and a phone or phone emulation) | High | Neon High · Opus 5.5 High | Periods & times styles, quick picks, Now marker, 3 new themes, clock format |
| 19 | [brief-19-v1230-events-playtest.md](brief-19-v1230-events-playtest.md) | Done (PR #96) | needs a browser (and a phone or phone emulation) | High | Neon High · Opus 5.5 High | Break notes, Events (repeats, keep/replace, move plan), old banners and weekday rules as Events, reminders, phone and print; start only when ☰ shows v1.23.0 |
| 20 | [brief-20-v1240-binder-layout-playtest.md](brief-20-v1240-binder-layout-playtest.md) | Open | needs a browser with print preview | High | Neon High · Opus 5.5 High | New binder layout (slim period column, Day pills, ⚙ Settings) on screen and in print |
| 21 | [brief-21-tasks-events-data-audit.md](brief-21-tasks-events-data-audit.md) | Open | Non-Claude preferred | High | Neon High | Tasks, pins, break notes and events through sync, backups, restore, clone, undo and schedule changes |
| 22 | [brief-22-v1290-menu-copy-toolbar-playtest.md](brief-22-v1290-menu-copy-toolbar-playtest.md) | Open | needs a browser (desktop and phone) | High | Neon High · Opus 5.5 High | v1.29.0: lesson menu, copy and paste, drag, customisable toolbar, themed windows and the phone lesson editor |

Briefs 04 to 07 were written for v1.11.0 and reviewed at v1.16.0. All of 04–10 were code reads (the reviewer had no browser), so a hands-on playtest is still to do.

## Reports Without a Brief

| Report | Status | Version | Notes |
|---|---|---|---|
| [report-04-bug-hunt.md](report-04-bug-hunt.md) | Checked (PR #21) | v1.7.2 | 3 findings, all fixed in v1.15.5. See [check](check-04-bugs-and-suggestions.md) |
| [report-suggestions-2026-12-02.md](report-suggestions-2026-12-02.md) | Checked (PR #29) | v1.10.0 | 6 findings, all fixed in v1.15.5. See [check](check-04-bugs-and-suggestions.md) |
