# Brief 32: Can Saved Plans Still Be Lost?

**Suggested reviewer:** Gemini Required · **Effort:** High · **Run with:** Neon High · **Branch:** `review/32-plan-loss-audit` · **Output:** `docs/review/report-32-plan-loss-audit.md` · **Version to review:** v1.35.1 (`main`)

## Goal

Find any way a teacher's saved lesson plans can still be overwritten, lost or left unlocked. v1.34.2 rewrote how MVPlanner saves in the browser after three real ways to lose plans were found. Claude wrote both the fix and its tests, and a mistake here would lose a year of lessons, so this needs an independent check.

## Context

- `CHANGELOG.md`, entry 1.34.2: the three faults that were fixed.
- `src/store/usePlannerStore.ts`: `persistNow`, `checkOtherTabs`, `keepOtherTabsCopy`, `lockThisTab`, `loadStored`, `saveQueue`, `savedRev`, and the listeners for messages, `pageshow`, `focus` and `visibilitychange`.
- `src/hooks/useLocalFileSync.ts`: `saveNow`, the visibility `check`, and how a conflict is decided.
- `src/services/savedVersions.ts`: the copies kept when two tabs disagree.
- `src/engine/__tests__/store.test.ts`: what is already tested.

## Tasks

1. **Loading and locking:** list every path that writes `mvplanner_workspace_v1`. For each, show that it cannot run before loading has finished or while the lock screen is up.
2. **Several tabs:** work through two and three tabs that edit, sit idle, sleep, reload or close at the same moment. Can an older copy ever replace a newer one without a copy going to Saved versions? Include browsers without BroadcastChannel.
3. **The lock across tabs:** turning the passphrase lock on, off or to a new passphrase in one tab while another has unsaved edits. Can plans be saved unlocked after the lock is on, or be left unreadable?
4. **Sync file:** two tabs, or two computers, using one sync file. Look for an old copy winning, false conflicts and lost edits.
5. **Failures:** storage full, a save interrupted half-way, and data that can't be read at start. Is the teacher told, and is the old copy kept?
6. **Tests:** name the important cases above that no automatic test covers.

## Out of Scope

- Layout, wording and new features.
- Changing code.

## Tools Needed

Reading the code is enough for tasks 1 and 6. A desktop browser (Chrome or Edge) with several tabs helps with the rest. If a tool is missing, do the rest and say so.

## Output

`docs/review/report-32-plan-loss-audit.md` following `docs/review/TEMPLATE-report.md`. Say for each task: fine, finding, or could not check.

## Done When

- Every task is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity. Anything that can lose lesson data is Must fix.
- The report is in a pull request on `review/32-plan-loss-audit` and the queue row says **Done (PR #n)**.
