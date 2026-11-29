# Review Queue

Statuses: Open → In progress (model) → Done (PR #n) → Checked (by builder)

The builder writes the briefs and adds rows here. Reviewers take the next Open brief from the top (see `REVIEWER.md`). Briefs are numbered in sequence and never renumbered. New briefs start from `TEMPLATE-brief.md`; reports follow `TEMPLATE-report.md`. **Suggested reviewer** says "any" or the capability needed (for example "needs a browser"), not a model.

| # | Brief | Status | Suggested reviewer | Effort | Notes |
|---|---|---|---|---|---|
| 01 | [brief-01-v170-playtest.md](brief-01-v170-playtest.md) | Checked (PR #17) | needs a browser | High | Code read only (reviewer had no browser): 2 Must fix, 9 Should fix. See [check](check-01-03-v170.md) |
| 02 | [brief-02-data-safety-audit.md](brief-02-data-safety-audit.md) | Checked (PR #18) | any | High | Restore can be undone by sync; single clear drops unit tags. 1 rejected. See [check](check-01-03-v170.md) |
| 03 | [brief-03-proofread.md](brief-03-proofread.md) | Checked (PR #19) | any | Medium | README out of date; tooltip and wording fixes confirmed. See [check](check-01-03-v170.md) |
