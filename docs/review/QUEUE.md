# Review Queue

Statuses: Waiting (version) → Open → In progress (model) → Done (PR #n) → Checked (by builder). A **Waiting** brief is for a version that isn't live yet: reviewers skip it until the builder sets it to Open.

The builder writes the briefs and adds rows here. Reviewers take the next Open brief from the top (see `REVIEWER.md`). Briefs are numbered in sequence and never renumbered. New briefs start from `TEMPLATE-brief.md`; reports follow `TEMPLATE-report.md`. **Suggested reviewer** says "any" or the capability needed (for example "needs a browser"), not a model.

Finished briefs are in [QUEUE-archive.md](QUEUE-archive.md). Once a row is Checked, the builder moves it there. **Next free brief number: 36.**

| # | Brief | Status | Suggested reviewer | Effort | Run with | Notes |
|---|---|---|---|---|---|---|
| 34 | [brief-34-data-safety-v1360-v1380.md](brief-34-data-safety-v1360-v1380.md) | **Done (PR #162)** | any | High | Neon High · Opus Medium | Days off, offline copy, lock and tab fixes, last year's lessons. Checks Claude's own code. Mike chose Claude, 29 Dec 2026 |
| 35 | [brief-35-playtest-v1380.md](brief-35-playtest-v1380.md) | **Done (PR #163)** | needs a browser (phone emulation helps) | High | Neon High · Opus Medium | To plan and Bring last year's lessons across |
