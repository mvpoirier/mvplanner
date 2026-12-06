# Brief 15: Phone Sync Playtest (v1.19.0)

**Effort:** High · **Suggested reviewer:** needs a browser (ideally a real Android phone with Chrome and Google Drive) · **Version to review:** v1.19.0 or later (live at https://mvpoirier.github.io/mvplanner/). **Start only when the ☰ menu shows v1.19.0 or later.**

## Goal

v1.19.0 lets an Android phone use the same sync file as the website on a computer and the Mac app, and records the web browser, Mac app and phone as three separate link badges. Find anything that loses lesson data, mixes up which device saved last, or would confuse a teacher setting it up on a phone.

## Context

- `CHANGELOG.md` **[1.19.0]** and the *Linked Sync File* part of `README.md` (read these first: they list exactly what was built).
- `src/services/localFileSync.ts` (`isPhoneDevice`, `thisApp`, `savedByThis`, `takeSavedBy`, `signLinkedApps`), `src/services/syncLinkInfo.ts`, `src/hooks/useLocalFileSync.ts`, `src/components/FileSyncDrawer.tsx`, `src/components/SyncStatusChip.tsx`.
- In the app: the Synced pill (bottom right of the binder, and under the phone view) and ☰ → Sync & backup → the Sync File panel.

## Tasks

1. **Phone set-up:** on an Android phone in Chrome (or desktop Chrome emulating a phone if no phone), follow the Sync File panel's steps to open an existing sync file from Google Drive. Are the steps right for the real Android file picker? Does Chrome ask to allow editing, and does that permission survive closing and reopening Chrome?
2. **Round trip:** make a change on the phone, then on a computer (website), then (if available) the Mac app. Does each one load the others' changes when you switch back to it? How long does Google Drive take to pass a change along? Note any change that was lost or needed a reload.
3. **Conflicts:** change the same week on the phone and the computer before either has synced. Is the conflict choice shown, worded for a phone ("this phone"), and does either choice keep the data it promises?
4. **Badges:** check the pill, its tooltip and the Sync File panel show *Linked: web browser + Mac app + phone* (or the right two), the right icon bright for the last saver, and *not linked yet* for any missing app. Check an Android tablet and an iPhone are labelled sensibly.
5. **Older Mac app:** if a Mac app older than v1.19.0 saves the file, what happens to the phone badge, and is any timetable data affected?
6. **Fallback:** in a phone browser without file linking (for example Firefox or Samsung Internet), do *Open sync file* and *Save to sync file* work and are the instructions clear and safe?
7. **Wording and layout:** proofread the new phone texts, and check the panel and pill on a small phone screen and with two different themes.

## Out of Scope

- Findings already in `check-04-10-v1160.md`, unless phone sync makes them worse.
- Google sign-in or Drive API sync (deliberately not used).
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A real Android phone with Chrome and the Google Drive app is best for tasks 1 to 3. Without one, use desktop Chrome with phone emulation, mark tasks 1 to 3 as "emulated only", and say what couldn't be checked. `npm ci && npm test` for a code read.

## Output

`docs/review/report-15-v1190-phone-sync-playtest.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All seven tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/15-v1190-phone-sync-playtest` and the queue row says **Done (PR #n)**.
