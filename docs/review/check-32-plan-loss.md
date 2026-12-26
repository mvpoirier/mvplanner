# Builder Check: Review 32, Plan Loss

- **Checks:** [PR #153](https://github.com/mvpoirier/mvplanner/pull/153), [report-32-plan-loss-audit.md](report-32-plan-loss-audit.md), all 11 findings.
- **By:** Claude, from the Workflow HQ project, 25 and 26 December 2026. Built on Mike's go: findings 1 to 6 in v1.37.1, 7 to 11 in v1.37.2.
- **How:** each problem was made to happen in Chromium on v1.37.0 or v1.37.1 (two tabs; a private in-browser file stood in for the sync file), then again on the fixed version. Each has tests in `store.test.ts` or `localFileSync.test.ts` (those for 1 to 6 were also run on v1.37.0, where they fail).

| # | Verdict | Reason and outcome |
|---|---|---|
| 1 | Confirmed, rare | Copies were lost only when both tabs saved at the same instant (edits 40 ms apart were safe), or in a browser without `BroadcastChannel`. Fixed: tabs take turns and look for another copy before saving. |
| 2 | Confirmed, most serious | The Demo replaced the sync file when the saved plans were unreadable or missing. Fixed in `reconcileDecision`. |
| 3 | Confirmed, rare | Needs an edit made up to about 0.25 s before the lock is turned on. Fixed: the edits are held in memory and go to Saved versions after unlocking. |
| 4 | Confirmed, rare | Same short moment. Fixed: the other tab follows the removal. |
| 5 | Confirmed | Missing `periods` or `cellPlans` also gave a blank page. Fixed: the data is kept aside for download. |
| 6 | Confirmed | Fixed: the lock state goes back, with a message, when saving fails. |
| 7 | Confirmed | Happened when switching tabs about 1 second after an edit; at 0.5 and 1.5 seconds it was fine. Fixed with `fileIsThisCopy`. The claims about overlapping writes and `busyRef` were not reproduced, so nothing was changed for them. |
| 8 | Confirmed | Needs a clock that is behind. Fixed: `asRestored` never stamps a restore older than the copy it replaces. |
| 9 | Confirmed, rare | Fixed: data that can't be put aside downloads from memory; the lock screen offers the locked copy; the right passphrase with damaged plans inside opens MVPlanner and keeps them aside. A damaged locked copy and a wrong passphrase can't be told apart, so the message no longer blames the passphrase. |
| 10 | Confirmed | With the lock on, an edit made up to 0.15 s before closing was lost 10 times out of 10; now 0. Fixed: the slow key step runs once (each save still gets a new iv), and `beforeunload` saves and asks. Not in the Mac app, where a window that can't ask might refuse to close. The delete message only mentions a copy that was kept. **Not built:** one-step Change Passphrase (a new feature; an idea for later). |
| 11 | Confirmed, Should fix rather than an idea | Fixed with `relockVersions`. Data set aside as unreadable is still kept as it was found. |

**Different from the suggested fix for 1:** always looking first made closing a tab right after typing lose more (3 of 16 edits kept, against 13 of 16 on v1.37.0). So the look and the turn-taking are skipped when the tab is hidden or closing, unless another tab is known to have saved.

**Not checked:** Safari, Firefox, phones, the Mac app, a real cloud folder.
