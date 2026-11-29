# Brief 03: Proofread README, Changelog and In-App Text

**Effort:** Medium · **Suggested reviewer:** any · **Version to review:** v1.7.0

## Goal

Make sure the words teachers read are correct, consistent and plain after the v1.7.0 changes.

## Context

- `README.md` and `CHANGELOG.md`.
- In-app text for the new features: tooltips and labels in `src/components/FloatingEditBar.tsx`, `src/components/ClearLessonsModal.tsx`, `src/components/ClassViewModal.tsx`, `src/components/SavedVersionsModal.tsx`, `src/components/SidePanel.tsx` (☰ menu), and the Today tab in `src/App.tsx`.
- The live site https://mvpoirier.github.io/mvplanner/, if you have a browser.

## Tasks

1. Check the README describes v1.7.0 correctly (Today tab instead of the ribbon, the new toolbar, Clear lessons, Class view, Saved versions, Show title). List anything out of date or missing.
2. Proofread the README and the v1.7.0 changelog entry for spelling, grammar and unclear wording. The app uses British/Canadian spelling ("colour").
3. Check every new tooltip names the right action and the right shortcut, and that names match everywhere (for example "Clear lessons", "Saved versions", "Extras").
4. Flag any wording a non-technical teacher might not understand, with a plainer suggestion.

## Out of Scope

- Changelog entries before v1.6.0. Code behaviour (Briefs 01 and 02).
- Changing any file outside `docs/review/`.

## Tools Needed

The repo. A browser is optional.

## Output

`docs/review/report-03-proofread.md`, following `docs/review/TEMPLATE-report.md`. For each finding quote the current text and give the suggested text.

## Done When

- All four tasks are answered.
- The report is in a pull request on `review/03-proofread` and the queue row says **Done (PR #n)**.
