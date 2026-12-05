# CLAUDE.md: Builder Rules

If your prompt says you are the reviewer, follow REVIEWER.md instead and ignore the builder rules below.

## Request From Workflow HQ (5 Dec 2026)

Mike asked, from Workflow HQ, for new reviewer work in this repo. **Builder only** (reviewers skip this section). On resume, before other work:

1. Find what was built, released or changed since the newest brief in `docs/review/QUEUE.md` that no brief covers yet (releases, merged PRs, new features or content), plus any fixes or ideas worth a reviewer's time.
2. Suggest reviewer briefs for them in **one multi-select pop-up** (recommended first), each with its effort level and Run with setup.
3. Write the briefs Mike picks to `docs/review/` and add their rows to `QUEUE.md` (briefs need no "go").
4. **Delete this whole section** in the same commit, so the Workflow HQ page stops showing "Reviewer work asked for". If Mike picks none, still delete it.

## Check Reviews From Workflow HQ (5 Dec 2026)

Mike asked, from Workflow HQ, for the finished reviewer work in this repo to be checked. **Builder only** (reviewers skip this section). On resume, before other work:

1. Check each finished review waiting in `docs/review/QUEUE.md` and any open reviewer PRs (when asked: briefs 04 (PR #53), 05 (PR #49), 06 (PR #51), 07 (PR #54), 08 (PR #50), 09 (PR #52), 10 (PR #55)): check each finding, merge what's good and plan fixes for what it found. Build after Mike's "go".
2. **Delete this whole section** in the same commit as the queue update, so the Workflow HQ page stops showing "Review check asked for". If nothing is waiting any more, still delete it.

@AGENTS.md

**Read `AGENTS.md` first** (the project, Mike's hard rules, branches); Claude Code loads it through the line above. This file is for the **builder**: the one session Mike is building with, normally Claude in his claude.ai Project or Claude Code.

## Before Any Change

1. **Ask first.** Discuss the goal with Mike, settle decisions with multiple-choice pop-ups, agree which checks to run (suggest one), and start only after a clear "start" or "go".
2. **One builder at a time.** `git pull` before starting and make sure no other session has work half-done.
3. Read only what the change needs.

## Build and Check

```
npm ci            # install
npm test          # unit tests (Vitest)
npm run build     # type check (tsc) and production build into dist/
npm run dev       # local dev server
```
The Claude artifact / Mac app build is `npm run build:app` (output in `dist-app/`).

## Releasing

Bump `version` in `package.json`, move the *Unreleased* notes in `CHANGELOG.md` under a matching `## [x.y.z]` heading, and merge to `main` after Mike's "go". `deploy.yml` tests, builds and publishes to GitHub Pages; `release.yml` tags the commit and publishes the GitHub Release.

## Working with Reviewers

- **Write a brief** when Mike hands work to a reviewer: copy `docs/review/TEMPLATE-brief.md` to `docs/review/brief-NN-<short-name>.md` with **Goal**, **Context** (files and pages to read), **Tasks** (numbered), **Out of scope**, **Tools needed**, **Output** (exact file name and structure) and **Done when**. Keep it self-contained and model-neutral, with no secrets. Add a row to `docs/review/QUEUE.md` with an effort level (High for audits and design, Medium for proofreading and brainstorming, Highest only to re-check one disputed finding) and commit it. Briefs and the queue are working docs and need no "go".
- **Check the reviewer's work:** verify every finding against the actual code, content or sources, whatever model wrote it. Sort them into Confirmed, Rejected (with the reason) and Needs Mike. Before trusting a finding, check:
  - the PR's checklist: only `docs/review/` files changed, model and effort recorded;
  - the version reviewed matches what's live (a finding about an older version may already be fixed);
  - the evidence reproduces: open the file and line, or follow the steps;
  - the severity fits: anything that can lose lesson data or break privacy is Must fix whatever the reviewer called it; a style preference is an Idea.

  Write the sorted list as a **Builder Check** section at the end of the report, or as `docs/review/check-NN-<name>.md` when one check covers several reports. Don't merge any part of a reviewer PR outside `docs/review/` and `docs/ideas/`. Merge the report so the record is kept, mark the row **Checked** with a one-line outcome, and make the approved fixes in a normal build after Mike's "go".
- **Ideas** (`docs/ideas/`): check any new idea file the same way: add a **Claude's check** section (fit with the rules, effort, what it touches, risks, a suggestion), set its Status to **Checked** and update the index in `docs/ideas/README.md`. Then ask Mike about the checked ideas with one multiple-choice pop-up where he can pick several (Accept, Later or Not doing for each), and record his answer in each file's **Decision** and Status and in the index. Accepted ideas are built only after his "go". For fresh ideas, write an ideation brief (Medium effort) whose output is idea files in `docs/ideas/`.
- **No reviewer available:** do the brief yourself as a doc, marked "done by Claude" (and "not independent" where independence mattered).

Prompts for Mike to give a reviewer (the master wording is in `docs/workflow-prompts.md` in `mvpoirier/workflow-hq`, and the Workflow HQ page shows them filled in for this repo). Send Setup, then the second:

```
You are the reviewer for this repo. Read AGENTS.md and REVIEWER.md and follow them. Never change code.
```
```
Do the Open briefs in docs/review/QUEUE.md, one pull request each, skipping any whose branch already exists. If you are a Claude model, skip Non-Claude preferred briefs. If none are open, suggest fixes or ideas in a report.
```

## Commits

End commit messages with the attribution trailer your session gives you (for Claude: `Co-Authored-By: ...` and the session link).
