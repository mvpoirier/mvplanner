# Review Queue

Statuses: Open → In progress (model) → Done (PR #n) → Checked (by builder)

The builder writes the briefs and adds rows here. Reviewers take the next Open brief from the top (see `REVIEWER.md`). Briefs are numbered in sequence and never renumbered. New briefs start from `TEMPLATE-brief.md`; reports follow `TEMPLATE-report.md`. **Suggested reviewer** says "any" or the capability needed (for example "needs a browser"), not a model.

| # | Brief | Status | Suggested reviewer | Effort | Notes |
|---|---|---|---|---|---|
| 01 | [brief-01-v170-playtest.md](brief-01-v170-playtest.md) | Checked (PR #17) | needs a browser | High | Code read only (reviewer had no browser): 2 Must fix, 9 Should fix, now fixed (v1.7.2, v1.11.0). See [check](check-01-03-v170.md) |
| 02 | [brief-02-data-safety-audit.md](brief-02-data-safety-audit.md) | Checked (PR #18) | any | High | Restore can be undone by sync; single clear drops unit tags. 1 rejected. See [check](check-01-03-v170.md) |
| 03 | [brief-03-proofread.md](brief-03-proofread.md) | Checked (PR #19) | any | Medium | README out of date; tooltip and wording fixes confirmed. See [check](check-01-03-v170.md) |
| 04 | [brief-04-v1110-playtest.md](brief-04-v1110-playtest.md) | Open | needs a browser | High | Hands-on playtest of v1.8.0–v1.11.0 (brief 01 was a code read only) |
| 05 | [brief-05-data-safety-sync.md](brief-05-data-safety-sync.md) | Open | any | High | Saving, undo, sync file and privacy after the v1.11.0 rewrite |
| 06 | [brief-06-print-export.md](brief-06-print-export.md) | Open | needs a browser with print preview | High | Every print and export, incl. the ID card |
| 07 | [brief-07-accessibility-phone.md](brief-07-accessibility-phone.md) | In progress (Gemini (Antigravity)) | needs a browser | High | Keyboard, screen reader, contrast and phone use |
| 08 | [brief-08-mac-startup-sync-link.md](brief-08-mac-startup-sync-link.md) | Open | needs the Mac app and a Chromium browser | High | Startup check, and the Mac app and website sharing one sync file (v1.12.0–v1.15.3) |
| 09 | [brief-09-tools-groups-select.md](brief-09-tools-groups-select.md) | Open | needs a browser | High | Saved groups and seating plans, Select (Quick, Wheel, Board) (v1.13.0–v1.15.4) |
| 10 | [brief-10-proofread-v1150.md](brief-10-proofread-v1150.md) | Open | any | Medium | Wording from v1.12.0 on, and the README |

Briefs 04 to 07 were written for v1.11.0: review the live version and note anything that has changed since.

## Reports Without a Brief

| Report | Status | Version | Notes |
|---|---|---|---|
| [report-04-bug-hunt.md](report-04-bug-hunt.md) | Checked (PR #21) | v1.7.2 | 3 findings, all fixed in v1.15.5. See [check](check-04-bugs-and-suggestions.md) |
| [report-suggestions-2026-12-02.md](report-suggestions-2026-12-02.md) | Checked (PR #29) | v1.10.0 | 6 findings, all fixed in v1.15.5. See [check](check-04-bugs-and-suggestions.md) |
