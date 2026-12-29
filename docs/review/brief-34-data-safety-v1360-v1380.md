# Brief 34: Data Safety of v1.36.0 to v1.38.0

**Suggested reviewer:** Non-Claude preferred · **Effort:** High · **Run with:** Neon High · **Branch:** `review/34-data-safety-v1360-v1380` · **Output:** `docs/review/report-34-data-safety-v1360-v1380.md` · **Version to review:** v1.38.0 (live site, or `main`)

## Goal

Find any way that v1.36.0 to v1.38.0 can lose, overwrite, duplicate or expose a lesson plan. These releases move lessons, save them, lock them and copy them from another year.

If you are a Claude model, put "not independent" at the top of the report: Claude wrote this code.

## Context

- `CHANGELOG.md`: entries 1.36.0 to 1.38.0.
- `src/engine/lastYear.ts` and `src/components/LastYear.tsx`: bring last year's lessons across. Each one is marked with a short code of its words (`CellPlan.lastYear`), so any change to the words should end the mark.
- `src/engine/dayChange.ts`, `src/engine/scheduleChanges.ts`: days off that move lessons.
- `src/engine/lessonClipboard.ts`, `src/engine/smartBumpEngine.ts`, `src/engine/clearLessons.ts`: copy, move, bump and clear.
- `src/store/usePlannerStore.ts`, `src/store/cryptoLock.ts`, `src/services/savedVersions.ts`: saving, the lock and Saved versions.
- `docs/review/report-32-plan-loss-audit.md`: the earlier audit. Its fixes are in v1.37.1 and v1.37.2.
- Use the Demo Timetable or a test timetable. Never use real student names.

## Tasks

1. **Last year's lessons, filling:** can a lesson you wrote, a unit tag or a note be overwritten? Try a class with a mix of written, empty and unit-only lessons, a start part-way through the year, and more lessons than fit.
2. **Last year's lessons, removing:** can *Remove all*, or the ✕ on a lesson, take away words you wrote? Try after typing, pasting over and below, dragging, all three kinds of bump, *Clear lessons*, a day off, a schedule change, a 1/3 sequence and planning a unit.
3. **The mark and other copies:** does it survive a reload, a full backup and restore, *Saved versions* and the sync file without marking or unmarking the wrong lesson? What happens if two different texts give the same code?
4. **Days off (v1.36.0):** add, change and remove a day off in the middle of written lessons, with both choices, then Undo. Count the plans before and after.
5. **Offline copy (v1.37.0):** can an old copy of the page save over newer plans, or can **Update** lose the last words typed?
6. **Damaged data, lock and two tabs (v1.37.1, v1.37.2):** go through the fixes in those entries again and try to break them.
7. **Left open overnight (v1.37.3):** can the move to the new day interrupt or lose an edit?
8. **Undo:** each action above is one step, and Undo puts everything back, *Not placed* included.

## Out of Scope

- How the new windows look and read (brief 35).
- Changing code.

## Tools Needed

The checks in `AGENTS.md`, and a desktop browser (Chrome or Edge) with two tabs or profiles. If a tool is missing, do the rest and say so.

## Output

`docs/review/report-34-data-safety-v1360-v1380.md` following `docs/review/TEMPLATE-report.md`. Say for each task: fine, finding, or could not check. Screenshots, if any, go in `docs/review/shots/34/`.

## Done When

- Every task is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity. Anything that can lose lesson data is Must fix.
- The report is in a pull request on `review/34-data-safety-v1360-v1380` and the queue row says **Done (PR #n)**.
