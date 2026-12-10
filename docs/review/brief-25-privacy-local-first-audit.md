# Brief 25: Privacy and Local-First Audit

**Suggested reviewer:** any · **Effort:** High · **Run with:** Neon High · Opus 5.5 High · **Branch:** `review/25-privacy-local-first-audit` · **Output:** `docs/review/report-25-privacy-local-first-audit.md` · **Version to review:** v1.29.1 or later

## Goal

MVPlanner promises that user data stays in the browser or the user's own sync file. Check that nothing leaves the browser, and that privacy mode (for projecting the timetable) really hides what it should.

## Context

- `AGENTS.md` (Mike's hard rules: no accounts, tracking, analytics or uploads; no real student or staff details in demo data).
- `src/services/`, `src/platform/`, `src/store/`: storage, sync, backup and export code.
- `src/components/TimetableTable.tsx` and the privacy styles: privacy mode (v1.28.0). A past bug let the desktop Tasks tab stay readable in privacy mode; confirm it stays fixed.
- `index.html`, `vite.config.*`, `.github/workflows/`: anything loaded from outside the site (fonts, scripts, images).
- `README.md` privacy and sync sections: the claims to check.

## Tasks

1. **Network.** Search the code and the built `dist/` for `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, external `<script>`, `<link>`, `@import`, font and image URLs, and service-worker caching. In a browser, open the network panel while using the app (start, edit, print, sync, backup, restore, themes, phone view) and list every request that is not the site's own files.
2. **Storage.** List what is kept in IndexedDB, localStorage and the sync file. Is anything stored that the README does not mention (for example names typed into seating or groups)? Is a passphrase or key ever written to storage or to a backup?
3. **Privacy mode.** With it on, check every place lesson text, notes, tasks, events, break notes, unit tags and class names can show: timetable, Tasks tab and board, Class View, Events and Reminders windows, search results, the right-click menu, toasts, tooltips, browser tab title, print preview, phone view. List anything readable.
4. **Exports.** Do print, Excel/CSV, ID cards and backups include anything the user did not choose (hidden notes, other years, sync metadata, file paths)?
5. **Demo data.** Confirm the demo timetable, presets and tests contain no real student or staff details.

## Out of Scope

- Changing code.
- Sync-file data safety (brief 21).

## Tools Needed

The checks in `AGENTS.md` (for a built `dist/`), a browser with a network panel and print preview. If one is missing, do the rest and say so.

## Output

`docs/review/report-25-privacy-local-first-audit.md`, following `docs/review/TEMPLATE-report.md`. Screenshots, if any, in `docs/review/shots/25/`.

## Done When

- Every task above is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/25-privacy-local-first-audit` and the queue row says **Done (PR #n)**.
