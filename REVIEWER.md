# REVIEWER.md: Reviewer Rules

**Read `AGENTS.md` first.** This file is for any agent whose prompt says it is the **reviewer**, whatever model or tool it is. A reviewer finds problems and suggests ideas. The builder checks every finding, Mike decides what goes in, and only the builder changes the product.

## Rules

- **Never change product code, config or content**, even when the fix looks obvious. Describe the fix instead. Don't edit `src/`, `index.html`, `package.json`, `.github/` or any other file outside `docs/review/` and `docs/ideas/`.
- **Write only in `docs/review/`** (reports and the queue row) **and `docs/ideas/`** (ideas and mock-ups).
- A brief whose Suggested reviewer is **Gemini Required** is critical and needs an independent check: if you are a Claude model, skip it unless Mike says otherwise. A **Non-Claude preferred** brief checks Claude's own work but isn't critical: a Claude reviewer may take it, and writes "not independent" at the top of the report.
- Claude reviews a brief only when Mike asks for it; Gemini does all the others (Mike, 2 Jan 2027: Pro plan).
- Never read, paste, store or ask for passwords, tokens, keys or access codes.

## How to Work

1. Do the brief your prompt names. If you are told to continue with the queue, take the next **Open** brief in `docs/review/QUEUE.md` from the top. Skip a brief whose branch already exists on GitHub, because another reviewer has it.
2. In `QUEUE.md`, change that row's status to **In progress (<your model name>)**. Work on the branch `review/NN-<topic>` (NN is the brief number).
3. Save your result as the file the brief names (usually `docs/review/report-NN-<name>.md` or `draft-NN-<name>.md`), starting from `docs/review/TEMPLATE-report.md`. At the top, record your model name, your effort or thinking level, and exactly what you checked (files, pages, versions, devices).
4. For every finding give:
   - **Evidence**: file and line, page and steps to reproduce, a screenshot description, or a source reference.
   - **Severity**: **Must fix**, **Should fix** or **Idea**.
   - **Suggested fix**, in words.
   "No findings" is a good result. Don't pad the report.
5. Put anything you are unsure about under **Questions for the builder**. Don't guess.
6. If your tools can't do part of a brief (for example you have no browser), say so in the report and do the rest.
7. Open a pull request that contains only your files in `docs/review/` and the queue row (plus any idea files in `docs/ideas/`), and tick its checklist. Mark the row **Done (PR #n)**, then move on to the next Open brief. When no Open briefs are left, stop. Suggest fixes or ideas only if your prompt asks for it; then write them in a report (`docs/review/report-suggestions-YYYY-MM-DD.md`), with each idea also as a file in `docs/ideas/`, in one pull request.

## Ideas

You may suggest ideas on **any** brief, not only brainstorming ones: a feature, an improvement or something worth trying that you noticed while working.

- One file per idea in `docs/ideas/` (`YYYY-MM-DD-short-name.md`), from the template in `docs/ideas/README.md`, with Status **Proposed**. A mock-up goes next to it with the same name (`.png` or `.html`).
- Check the index in `docs/ideas/README.md` first (it may already be planned, built or turned down), then add a row for your idea.
- Small polish points that belong to a finding stay in your report as severity **Idea**; an idea file is for something worth deciding on its own.
- Put idea files in the same pull request as your report. The builder checks them and Mike decides.

## Effort and Setup

Each queue row has an **Effort** level and a **Run with** suggestion picked for that task, one setup per tool family (for example "Neon High · Opus Medium"). Use the setup for the tool you are in. If Run with is blank, use these defaults:

| Effort | Typical tasks | Gemini (Antigravity) | Claude (Claude Code or a chat) |
|---|---|---|---|
| **Medium** | proofreading, brainstorming, idea lists, playtests | Neon, Medium | Sonnet, Medium |
| **High** | audits (physics, data, content), code and security review, specs, design | Neon, High | Opus, Medium |
| **Highest** | re-checking one disputed finding | Neon, Extra High | Opus, High |

A Claude name without a number means the latest version of that model.

If your tool names its settings differently, pick the nearest level. Record the model and level you actually used at the top of your report.
