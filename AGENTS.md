# AGENTS.md: Shared Rules for Every AI Agent

Every AI agent working in this repo reads this file first, whatever model or tool it is.

## The Project

**MVPlanner**: a binder-style teacher timetable planner with a rotating-cycle scheduling engine, lesson bumping, multi-year archives, sync through a linked file (no sign-in) and a print and export studio. Live: https://mvpoirier.github.io/mvplanner/. React 19, TypeScript, Vite, Tailwind and Zustand; everything runs in the browser (IndexedDB). See `README.md` for features and `CHANGELOG.md` for releases.

**Owner:** Mike Poirier (teacher). He decides what goes in. Keep replies short and in plain language: Mike is a teacher, not a programmer.

## Roles

The **prompt decides the role, not the model**.

| Role | Does | Read next |
|---|---|---|
| **Builder** | Plans with Mike, changes the code, runs the checks, merges and releases. Writes reviewer briefs, keeps the queue and checks every reviewer finding. Only one builder at a time. | `CLAUDE.md` |
| **Reviewer** | Audits, playtests, reviews layouts and code, drafts ideas and content. Never changes the product. | `REVIEWER.md`, then `docs/review/QUEUE.md` |

## Checks

```
npm ci            # install
npm test          # unit tests (Vitest)
npm run build     # type check (tsc) and production build into dist/
npm run dev       # local dev server
```
The Claude artifact / Mac app build is `npm run build:app` (output in `dist-app/`).

**Prove every bug fix.** Add a test for the bug. Run it without the fix and see it fail because of that bug, not because of a crash or a typo. Then run it with the fix and see it pass. With several fixes, take them out one at a time. Record both results under **Fix Proof** in the pull request. If a test can't show the bug, write why, and how you saw the bug before the fix and saw it gone after.

## Mike's Hard Rules

- **Ask first, then wait for "go".** Before changing code, content, config, the repo or anything published: summarise the plan, ask for any last feedback, and start only after Mike says "start" or "go". Reading, research and review notes need no "go".
- **Ask questions as multiple-choice pop-ups** where your tool has them (recommended option first), not buried in a message.
- **Never paste, print, commit or ask for passwords, tokens, keys or access codes.**
- **Local-first privacy:** user data stays in the browser or the user's own linked sync file. Don't add accounts, tracking, analytics or uploads unless Mike asks.
- **No personal details** of real students or staff in presets, demo data or tests (the demo timetable is made up).
- Keep `README.md` and `CHANGELOG.md` (the *Unreleased* section) up to date with user-visible changes.

## Branches and Files

- Reviewers: `review/NN-<topic>`, and write only in `docs/review/` and `docs/ideas/`.
- **Every push to `main` deploys to the live site** (GitHub Actions runs the tests and publishes `dist/`) and may publish a GitHub Release, so only the builder merges to `main`, after Mike's "go".
- Review work lives in `docs/review/`: `QUEUE.md`, the builder's `brief-NN-<name>.md`, and reviewers' `report-NN-<name>.md` or `draft-NN-<name>.md`.
- Ideas live in `docs/ideas/`: one file per idea, with the template and an index of every idea and its status in `docs/ideas/README.md`. Anyone may add one; the builder checks it and Mike decides.

## Saving Tokens

Mike is on the $20 Pro plan, and its limit is shared by every repo (Mike, 2 Jan 2027):
- Build on Sonnet at medium effort; usage log lines and small doc edits at low; tiny chores on Haiku. No extra high or max unless Mike asks. Names without a number mean the latest version.
- Offer Opus only for: the plan and hardest core of a new 3D feature, sim or big design (Sonnet does the rest); a bug Sonnet has failed twice; changes to saved data, sign-in or database rules; final checks on hard physics questions. Ask first, and say when a task used Opus. No Fable: Pro bills it as extra.
- Gemini does the reviews. Claude reviews only when Mike asks for that review.
- One thread at a time, small fixes together, no overnight audits or big review rounds unless Mike asks.
- Never read a big built or data file whole (over about 20 KB, such as a built page or JSON data): use `grep`, `head` or a line range.
- Start a fresh thread after a break, after two or three releases, or once a thread gets long, with a short hand-off note.

## Usage Log

When a Claude thread's work in this repo ends (task done, PR merged or thread resolved), add one line to `docs/usage-log.md`: date, thread title, model, effort, cost at API prices and the weekly-limit flag, all read from the session's own details. Commit it with the last change, or on its own; it needs no "go". Workflow HQ rolls these logs up to show cost per repo and suggest savings (Mike, 6 Dec 2026).

## Your Role

Your prompt tells you your role. A reviewer follows REVIEWER.md. Only the Claude session Mike is building with is the builder and follows CLAUDE.md; every code change comes back to that session. With no role given, act as a reviewer.
