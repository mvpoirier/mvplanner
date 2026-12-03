# Brief 08: Mac App Startup Check and Shared Sync File (v1.15.4)

**Effort:** High · **Suggested reviewer:** needs the Mac app and a Chromium browser (a code read is the fallback) · **Version to review:** v1.15.4 (live at https://mvpoirier.github.io/mvplanner/)

## Goal

Check that the Mac app's startup check is right, and that the Mac app and the website can safely share one sync file. Both arrived in v1.12.0 to v1.15.3 and haven't been reviewed. A mistake here can overwrite lessons or leave the two apps out of step.

## Context

- `CHANGELOG.md` **[1.12.0]** to **[1.15.3]**, and the Sync file part of `README.md`.
- `src/components/StartupCheckModal.tsx` and `src/engine/startupChecks.ts`: the 8 startup checks.
- `src/platform/`: what the Mac app does differently from the website.
- `src/services/localFileSync.ts`, `src/services/syncLinkInfo.ts`, `src/hooks/useLocalFileSync.ts`: reading, writing and signing the sync file, and "which copy is newer".
- `src/components/FileSyncDrawer.tsx` and `src/components/SyncStatusChip.tsx`: the Sync File panel, the Synced pill and the "Linked: Mac app + website" badge.
- Known and not to re-report: findings D1 and D2 in `check-04-bugs-and-suggestions.md` (restoring a backup and the passphrase lock with a sync file).

## Tasks

1. **Startup check:** for each of the 8 checks, say what makes it pass or fail, and whether its button fixes it. Does "Allow all" ask only for what's missing? Does it close itself after 3 seconds when all pass, and does "Check at every launch" stick?
2. **Linking one file from both apps:** link a file on the website, then find and link it in the Mac app (and the other way round). Does each app show the right "Linked", "Only the Mac app uses this file" or "Only the website uses this file" badge, and the right "last saved by"?
3. **Which copy wins:** edit in one app while the other is closed, then open the other. Edit in both before either saves. Check that the newer work is never silently replaced, and that the "which copy to keep" question appears when both changed.
4. **Signing the file:** an app that finds an unsigned file signs it and writes the planner back unchanged (v1.15.3). Check that this write can't replace newer lessons from the other app.
5. **Odd cases:** the file is moved, renamed, deleted, locked with a passphrase, or made by an older version. Is there a clear message and no data loss?
6. Read the help text in the Sync File panel in both apps. Is it right and easy for a teacher to follow?

## Out of Scope

- Groups, seating and Select (brief 09). Wording elsewhere (brief 10).
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

The Mac app and a Chromium browser (Chrome or Edge) with a shared cloud folder. Without the Mac app, do tasks 1, 4 and 5 as a code read and say so.

## Output

`docs/review/report-08-mac-startup-sync-link.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All six tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/08-mac-startup-sync-link` and the queue row says **Done (PR #n)**.
