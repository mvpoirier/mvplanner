# Brief 13: Themes Playtest (v1.17.0)

**Effort:** High · **Suggested reviewer:** needs a browser with print preview · **Version to review:** v1.17.0 or later (live at https://mvpoirier.github.io/mvplanner/). **Start only when the ☰ menu shows v1.17.0 or later.**

## Goal

v1.17.0 adds timetable themes: built-in themes with their own colours and fonts, your own themes (edit, save, rename, duplicate, export, import), themed month tabs, page corners and page turns, and a "Look" switch for print and export. Find anything unreadable, broken, lost or confusing, on screen and on paper.

## Context

- `CHANGELOG.md` **[1.17.0]** and the themes part of `README.md` (read these first: they list exactly what was built).
- The theme picker and editor (from the ☰ menu, under Look), and **Print / Export** (P).
- The theme source files named in the v1.17.0 pull request.

## Tasks

1. **Every built-in theme:** try each on the Demo Timetable. Is lesson text, the today header, unit tags, sticky notes and the menu readable (aim for 4.5:1 contrast for small text)? Note any theme where something disappears or clashes.
2. **Your own themes:** edit a theme, save it as yours, rename, duplicate, export it to a file and import it again. Import a broken or edited file too: is it refused cleanly?
3. **Per binder and sync:** each timetable keeps its own theme. Your themes come back after a reload, in a .json backup and restore, and through the sync file on a second browser profile.
4. **Motion and fonts:** page turns and corners with each theme, and with "reduce motion" on in the system. Fonts work offline (load once, go offline, reload).
5. **Print and export:** the "Look" switch for binder print, the ID card and the pacing sheet. Check light print, as on screen, and default with a dark theme and a light one, in print preview, A4 and Letter.
6. **Phone and zoom:** a theme on a phone-sized screen and at 200% zoom.

## Out of Scope

- Findings already in `check-04-10-v1160.md` (for example print clipping with 5 or 6 periods, 6.1), unless a theme makes them worse.
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A desktop browser with print preview, and phone emulation. A contrast checker helps for task 1.

## Output

`docs/review/report-13-v1170-themes-playtest.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All six tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/13-v1170-themes-playtest` and the queue row says **Done (PR #n)**.
