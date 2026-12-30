# Brief 37: How v1.38.2 to v1.40.0 Save Your Words

**Suggested reviewer:** any · **Effort:** High · **Run with:** Opus Medium · **Branch:** `review/37-saving-v1382-v1400` · **Output:** `docs/review/report-37-saving-v1382-v1400.md` · **Version to review:** v1.40.0 (live site, or `main`)

## Goal

Find any way that the new saving code can lose, overwrite, duplicate or expose words a teacher typed. Keep it short: only the saving, not the look.

If you are a Claude model, put "not independent" at the top of the report: Claude wrote this code (Mike chose Claude, 30 Dec 2026).

## Context

- `CHANGELOG.md`: entries 1.38.2, 1.39.0 and 1.39.1.
- `docs/review/report-34-data-safety-v1360-v1380.md` and `docs/review/report-36-release-check-v1382.md`: what was found and fixed. Report 36 already tried closing at once, an old tab and a half-typed note in Chromium, so don't repeat those.
- `src/store/closingStore.ts` and `src/store/usePlannerStore.ts`: the save made while the page closes, the words kept another way for Safari, the save every second, held edits, and the repair of damaged plans.
- `src/hooks/useSaveOnClose.ts`, `src/components/TasksPanel.tsx`, `src/components/ClassViewModal.tsx`: notes and Class View.
- `src/hooks/useLocalFileSync.ts`, `src/services/localFileSync.ts`: the sync file.
- Use the Demo Timetable or a test timetable. Never use real student names.

## Tasks

1. **Words kept for Safari:** can the kept words be put back over newer ones (another tab, the sync file, a restored backup, Undo, a different timetable open)? Are they removed once used? Are they ever stored unlocked while the passphrase lock is on, or left behind after the lock is turned on?
2. **Closing save and normal save together:** can an older save finish after a newer one? Try two tabs, the lock on, storage that is full, and hiding the tab instead of closing it.
3. **Held edits:** turn the lock on in one tab while another has unsaved words. Go through the lock screen message, the browser's question, *Update* and a wrong passphrase. Is anything lost or shown that should be locked?
4. **Notes:** edit a note in one tab while the other changes or deletes the same note. Close with a note half typed, then choose Stay and keep typing.
5. **Sync file:** the 1.39.1 fixes for a file that changes again before you choose, and for an edit made during a check.
6. **Damaged plans:** does the repair ever drop words, and does the *Download My Plans* page give a file that MVPlanner can use or explain?

## Out of Scope

- Look, wording and speed.
- Changing code.

## Tools Needed

The checks in `AGENTS.md` and a desktop browser with two tabs. Playwright's WebKit stands in for Safari if it is available. If a tool is missing, do the rest and say so.

## Output

`docs/review/report-37-saving-v1382-v1400.md` following `docs/review/TEMPLATE-report.md`. Say for each task: fine, finding, or could not check.

## Done When

- Every task is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity. Anything that can lose lesson data or show locked words is Must fix.
- The report is in a pull request on `review/37-saving-v1382-v1400` and the queue row says **Done (PR #n)**.
