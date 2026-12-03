# Review Queue

Statuses: Open → In progress (model) → Done (PR #n) → Checked (by builder)

The builder writes the briefs and adds rows here. Reviewers take the next Open brief from the top (see `REVIEWER.md`). Briefs are numbered in sequence and never renumbered. New briefs start from `TEMPLATE-brief.md`; reports follow `TEMPLATE-report.md`. **Suggested reviewer** says "any" or the capability needed (for example "needs a browser"), not a model.

| # | Brief | Status | Suggested reviewer | Effort | Notes |
|---|---|---|---|---|---|
| 01 | [brief-01-v170-playtest.md](brief-01-v170-playtest.md) | Checked (PR #17) | needs a browser | High | Code read only (reviewer had no browser): 2 Must fix, 9 Should fix. See [check](check-01-03-v170.md) |
| 02 | [brief-02-data-safety-audit.md](brief-02-data-safety-audit.md) | Checked (PR #18) | any | High | Restore can be undone by sync; single clear drops unit tags. 1 rejected. See [check](check-01-03-v170.md) |
| 03 | [brief-03-proofread.md](brief-03-proofread.md) | Checked (PR #19) | any | Medium | README out of date; tooltip and wording fixes confirmed. See [check](check-01-03-v170.md) |
| 04 | [brief-04-v1110-playtest.md](brief-04-v1110-playtest.md) | Open | needs a browser | High | Hands-on playtest of v1.8.0–v1.11.0 (brief 01 was a code read only) |
| 05 | [brief-05-data-safety-sync.md](brief-05-data-safety-sync.md) | Open | any | High | Saving, undo, sync file and privacy after the v1.11.0 rewrite |
| 06 | [brief-06-print-export.md](brief-06-print-export.md) | Open | needs a browser with print preview | High | Every print and export, incl. the ID card |
| 07 | [brief-07-accessibility-phone.md](brief-07-accessibility-phone.md) | Open | needs a browser | High | Keyboard, screen reader, contrast and phone use |
