# Review Queue

Statuses: Waiting (version) → Open → In progress (model) → Done (PR #n) → Checked (by builder). A **Waiting** brief is for a version that isn't live yet: reviewers skip it until the builder sets it to Open.

The builder writes the briefs and adds rows here. Reviewers take the next Open brief from the top (see `REVIEWER.md`). Briefs are numbered in sequence and never renumbered. New briefs start from `TEMPLATE-brief.md`; reports follow `TEMPLATE-report.md`. **Suggested reviewer** says "any" or the capability needed (for example "needs a browser"), not a model.

Finished briefs are in [QUEUE-archive.md](QUEUE-archive.md). Once a row is Checked, the builder moves it there. **Next free brief number: 38.**

| # | Brief | Status | Suggested reviewer | Effort | Run with | Notes |
|---|---|---|---|---|---|---|
| 37 | [brief-37-saving-v1382-v1400.md](brief-37-saving-v1382-v1400.md) | Open | any | High | Opus Medium | How typed words are saved. Checks Claude's own code. Mike chose Claude, 30 Dec 2026 |
