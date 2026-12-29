# Review Queue

Statuses: Waiting (version) → Open → In progress (model) → Done (PR #n) → Checked (by builder). A **Waiting** brief is for a version that isn't live yet: reviewers skip it until the builder sets it to Open.

The builder writes the briefs and adds rows here. Reviewers take the next Open brief from the top (see `REVIEWER.md`). Briefs are numbered in sequence and never renumbered. New briefs start from `TEMPLATE-brief.md`; reports follow `TEMPLATE-report.md`. **Suggested reviewer** says "any" or the capability needed (for example "needs a browser"), not a model.

Finished briefs are in [QUEUE-archive.md](QUEUE-archive.md). Once a row is Checked, the builder moves it there. **Next free brief number: 37.**

| # | Brief | Status | Suggested reviewer | Effort | Run with | Notes |
|---|---|---|---|---|---|---|
| 36 | [Release Check of v1.38.2](report-36-release-check-v1382.md) (no brief) | In progress (Claude Opus 5.6) | any | High | Neon High · Opus Medium | v1.38.2: Class View saves, half-typed notes, repair, schedule changes. Claude, not independent |
