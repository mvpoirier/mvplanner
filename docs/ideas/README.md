# Ideas Inbox

A shared inbox for ideas and mock-ups for MVPlanner, from Mike, reviewers and the builder. **One file per idea**: `docs/ideas/YYYY-MM-DD-short-name.md`. Mock-up images or HTML go next to it with the same name (`…-short-name.png` / `.html`).

## Flow

1. **Proposed:** anyone adds an idea file and a row in the index below. Reviewers may add ideas on any brief (see `REVIEWER.md`), on their review branch, in a pull request.
2. **Checked:** the builder adds a "Claude's check" section: fit with the rules, how hard it is, what it touches, risks, and a suggestion.
3. **Decided:** the builder asks Mike about checked ideas with a multiple-choice pop-up (he can pick several), then sets the status Mike chose. Accepted ideas get a target version; when built they are listed in `CHANGELOG.md`.
4. **Built:** once released, the status becomes **Built (version)**.

The builder keeps the index current whenever an idea's status changes.

## Template

```
# Idea: <Title Case Name>
Status: Proposed | Checked | Accepted (target version) | Built (version) | Later | Not doing
From: Mike | <reviewer model> | Claude · Date: YYYY-MM-DD
Area: Timetable | Lessons | Units | Classes | Sync and backup | Print and export | Apps (v2.0) | Settings

## The problem or chance
Who it helps (teacher) and why.

## The idea
What they would see and do. Link any mock-up.

## Why it should help
Evidence or reasoning.

## Claude's check
(added by the builder)

## Decision
(added by Mike, via the builder)
```

## Rules for ideas

- Check the index first: it may already be there, planned, built or turned down.
- Everything in `AGENTS.md` applies. Never put passwords, tokens, keys or access codes in an idea or mock-up.
- Mock-ups show the look and flow only; the real thing is built in code to match the site.
- Small polish points found during a review go in the report as severity **Idea**; an idea file is for something worth deciding on its own.

## Index

| Idea | Area | From · Date | Status |
|---|---|---|---|
| [Cover Sheet for a Day](2026-12-28-cover-sheet.md) | Print and export | Mike · 2026-12-28 | Later |
| [Homework and Due Dates](2026-12-28-due-dates.md) | Lessons | Mike · 2026-12-28 | Later |
| [Bring Last Year’s Lessons Across](2026-12-28-last-years-lessons.md) | Lessons | Mike · 2026-12-28 | Built (1.38.0) |
| [What Still Needs Planning](2026-12-28-unplanned-lessons.md) | Lessons | Claude · 2026-12-28 | Built (1.38.0) |
| [Change Passphrase in One Step](2026-12-28-change-passphrase.md) | Sync and backup | Review 32 · 2026-12-28 | Later |
| [Same Course, Two Classes](2026-12-29-two-classes.md) | Classes | Claude · 2026-12-29 | Accepted (1.39.0) |
| [Lessons Left Before a Big Date](2026-12-29-lessons-left.md) | Classes | Claude · 2026-12-29 | Later |
| [Next Time Notes on a Lesson](2026-12-29-next-time.md) | Lessons | Claude · 2026-12-29 | Later |
| [Put All Unplaced Lessons Back at Once](2026-12-29-place-all.md) | Lessons | Claude · 2026-12-29 | Later |
