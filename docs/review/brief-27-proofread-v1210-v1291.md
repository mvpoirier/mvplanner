# Brief 27: Proofread v1.21 to v1.29.1

**Suggested reviewer:** any · **Effort:** Medium · **Run with:** Neon Medium · Sonnet 5.5 Medium · **Branch:** `review/27-proofread-v1210-v1291` · **Output:** `docs/review/report-27-proofread-v1210-v1291.md` · **Version to review:** v1.29.1 or later

## Goal

Mike's rule is plain wording for a teacher, not a programmer. Many names changed in v1.29.0 and many features arrived since v1.21.0. Proofread the text a user sees and the docs that describe it.

## Context

- `README.md` (version line, feature list, menu and button names).
- `CHANGELOG.md` entries from v1.21.0 to v1.29.1. Do not rewrite released entries; list only mistakes that would confuse a reader.
- On-screen text in `src/components/`, tooltips, toasts, empty states, error messages and the Setup wizard.
- Previous proofreads for the style already applied: `docs/review/report-03-proofread.md`, `docs/review/report-10-proofread-v1150.md`.

## Tasks

1. Check that every menu, window and button name used in `README.md`, `CHANGELOG.md` and tooltips matches the name now on screen (v1.29.0 renamed several, for example Print / Export and Full backup).
2. Find jargon a teacher would not know (technical terms, file-format names, "JSON", "IndexedDB", encryption names) in on-screen text, and suggest plain words.
3. Check consistency: sentence case, ⌘ versus Ctrl on Windows, "sync file" wording, the same name for the same thing across the app, spelling and punctuation.
4. Check the README for out-of-date claims, missing features since v1.21.0 and a wrong version number.
5. Read toasts and error messages for the new features (paste, drag, events, Random tab, privacy mode, toolbar customiser): do they say what happened and what to do next?

## Out of Scope

- Changing any file outside `docs/review/` and `docs/ideas/`.
- Rewording released CHANGELOG entries.

## Tools Needed

The repository only; a browser helps for on-screen text but code reading is enough.

## Output

`docs/review/report-27-proofread-v1210-v1291.md`, following `docs/review/TEMPLATE-report.md`. Screenshots, if any, in `docs/review/shots/27/`.

## Done When

- Every task above is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity.
- The report is in a pull request on `review/27-proofread-v1210-v1291` and the queue row says **Done (PR #n)**.
