# Builder Check: Review 32, Must Fix Findings Only

- **Checks:** [PR #153](https://github.com/mvpoirier/mvplanner/pull/153), `report-32-plan-loss-audit.md` (findings 1 to 6). **Findings 7 to 11 are not checked yet**, so the review stays open.
- **By:** Claude, from the Workflow HQ project, 25 and 26 December 2026. Built on Mike's go in v1.37.1.
- **How:** each problem was made to happen in Chromium on v1.37.0 (two tabs; a private in-browser file stood in for the sync file), then again on the fixed version. Each has tests in `store.test.ts` or `localFileSync.test.ts` that fail on v1.37.0.

| # | Verdict | Reason and outcome |
|---|---|---|
| 1 | Confirmed, rare | Copies were lost only when both tabs saved at the same instant (edits 40 ms apart were safe), or in a browser without `BroadcastChannel`. Fixed: tabs take turns and look for another copy before saving. |
| 2 | Confirmed, most serious | The Demo replaced the sync file when the saved plans were unreadable or missing. Fixed in `reconcileDecision`. |
| 3 | Confirmed, rare | Needs an edit made up to about 0.25 s before the lock is turned on. Fixed: the edits are held in memory and go to Saved versions after unlocking. |
| 4 | Confirmed, rare | Same short moment. Fixed: the other tab follows the removal. |
| 5 | Confirmed | Missing `periods` or `cellPlans` also gave a blank page. Fixed: the data is kept aside for download. |
| 6 | Confirmed | Fixed: the lock state goes back, with a message, when saving fails. |

**Different from the suggested fix for 1:** always looking first made closing a tab right after typing lose more (3 of 16 edits kept, against 13 of 16 on v1.37.0). So the look and the turn-taking are skipped when the tab is hidden or closing, unless another tab is known to have saved.

**Not checked:** Safari, Firefox, phones, the Mac app, a real cloud folder.
