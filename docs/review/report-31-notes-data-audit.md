# Report 31: Data Audit of the To-do to Note Conversion

- **Brief:** [brief-31-notes-data-audit.md](brief-31-notes-data-audit.md)
- **Model:** Gemini (Antigravity) · **Effort:** High · **Date:** 2026-12-16
- **Version reviewed:** v1.34.1 (`main`, plus live Chromium check on `https://mvpoirier.github.io/mvplanner/`)
- **Independent check:** yes (non-Claude)

## What I Checked

- **Conversion & note engine:** [tasks.ts](../../src/engine/tasks.ts), [dateUtils.ts](../../src/engine/dateUtils.ts), [clearLessons.ts](../../src/engine/clearLessons.ts), [search.ts](../../src/engine/search.ts), [planner.ts](../../src/types/planner.ts).
- **Load, store, backup, sync & Saved versions:** [usePlannerStore.ts](../../src/store/usePlannerStore.ts), [backup.ts](../../src/services/backup.ts), [savedVersions.ts](../../src/services/savedVersions.ts), [localFileSync.ts](../../src/services/localFileSync.ts), [useLocalFileSync.ts](../../src/hooks/useLocalFileSync.ts), [BinderShelfModal.tsx](../../src/components/BinderShelfModal.tsx), [SavedVersionsModal.tsx](../../src/components/SavedVersionsModal.tsx), [FileSyncDrawer.tsx](../../src/components/FileSyncDrawer.tsx), [ClearLessonsModal.tsx](../../src/components/ClearLessonsModal.tsx).
- **Exporters & privacy UI:** [printSpread.ts](../../src/services/exporters/printSpread.ts), [archiveExporter.ts](../../src/services/exporters/archiveExporter.ts), [xlsxExporter.ts](../../src/services/exporters/xlsxExporter.ts), [idCard.ts](../../src/services/exporters/idCard.ts), [pacingSheet.ts](../../src/services/exporters/pacingSheet.ts), [printHtml.ts](../../src/services/exporters/printHtml.ts), [TasksPanel.tsx](../../src/components/TasksPanel.tsx), [privacy.css](../../src/components/privacy.css), [PhoneMore.tsx](../../src/components/phone/PhoneMore.tsx).
- **Live browser verification (Chromium Playwright on `https://mvpoirier.github.io/mvplanner/`, v1.34.1):** Seeded `mvplanner_workspace_v1` in IndexedDB with `notesMerged: false`, custom `taskCategories`, pre-v1.30 `weeklyNotes` & `pinnedNotes`, plus pre-v1.31 `tasks` (open with `due`+`dueKey`, custom `order: 1, 2`, ticked `doneAt`, `sourceCellKey`, pre-week-1 `createdAt`). Reloaded twice to verify migration & idempotence, checked Archive and Privacy blur (`H`), and searched for pre-week-1 note.

## Could Not Check

- `npm test` (`vitest run`): `npm ci` failed with `EAI_AGAIN` (`registry.npmjs.org` unreachable in this sandbox), so unit tests and Node TSX execution could not run locally. Verified behaviour directly from TypeScript source and live v1.34.1 in Chromium.
- Two-profile sync-file round trip with real File System Access API handles across separate browser profiles was verified by source trace (`useLocalFileSync.ts`, `localFileSync.ts`, `FileSyncDrawer.tsx`, `usePlannerStore.ts`) rather than two simultaneous Chrome profiles.

---

## Task 1: Complete Field-Mapping Table (`mergeOldNotes` + `todosToNotes`)

### A. Pre-v1.31 `TaskItem` → v1.34.1 Note (`todosToNotes`, `src/engine/tasks.ts:233–245`)

| Old field | Mapped field / value | Dropped / changed? | Notes & edge behaviour |
|---|---|---|---|
| `id` | `id` (kept verbatim) | Unchanged | Existing id stays intact; idempotent if rerun. |
| `text` | `${t.text}${when}` | Changed when `due` set | Appends ` (due <Dow> <D> <Mon>)` (e.g. ` (due Thu 17 Dec)`). |
| `note` | `true` (`note: true as const`) | Set to `true` | Items missing `note` become notes; already-`note: true` without `due`/`dueKey` pass through untouched. |
| `cat` | `cat` (kept verbatim) | Unchanged | Keeps class ID, custom `taskCategories` ID, or `'other'`; missing/unknown category gracefully resolves to `'other'` in `groupIdFor()`. |
| `ink` | `t.ink ?? 'pencil'` | Defaulted if missing | Preserves `'pencil'`, `'blue'`, or `'red'`; older tasks without `ink` get `'pencil'`. |
| `due` | Moved into `text`; `due` removed | **Field dropped** (date saved in `text`) | Malformed `due` string produces `NaN`/`undefined` via `parseISO` (`tasks.ts:240-241`). |
| `dueKey` | Deleted | **Dropped** | The lesson period slot portion (e.g. `__P1`) is discarded completely (no longer needed once lesson link UI was removed). |
| `doneAt` | `doneAt` (kept verbatim) | Unchanged | Ticked to-dos (`doneAt` set) remain in the Archive with their timestamp & class intact. |
| `order` | **`0`** (hardcoded) | **Changed (clobbered!)** | Overwrites any custom `t.order` (`1, 2, ...`) with `0` (**Finding #2**). |
| `sourceCellKey` | `sourceCellKey` (kept verbatim) | Unchanged | Lesson callout origin link is preserved on the note object. |
| `createdAt` | `createdAt` (kept verbatim) | Unchanged | Preserved unchanged; Archive/week placement relies on `createdAt`. |
| `taskCategories` | `binder.taskCategories` (kept) | Unchanged | Custom categories and swatches stay intact. |

### B. Pre-v1.30 `pinnedNotes` & `weeklyNotes` → Notes (`mergeOldNotes`, `src/engine/tasks.ts:188–214`)

| Old source / field | Mapped field / value | Dropped / changed? | Notes & edge behaviour |
|---|---|---|---|
| `pinnedNotes[i]` (`id`, `text`, `ink`, `since`, `sourceCellKey`) | `id: "mig-${n.id}"`, `note: true`, `cat: 'other'`, `order: 0`, `createdAt: "${p.since}T00:00:00.000Z"`, `doneAt`: omitted (active) | Original `pinnedNotes` array kept untouched | Fixed `mig-` ID prevents duplicates if `notesMerged` is missing/reset. |
| `weeklyNotes[monday][i]` (`id`, `text`, `ink`, `sourceCellKey`) | `id: "mig-${n.id}"`, `note: true`, `cat: 'other'`, `order: 0`, `createdAt: "${monday}T00:00:00.000Z"`, `doneAt`: `"${thisMonday}T00:00:00.000Z"` if `monday < thisMonday` | Original `weeklyNotes` kept untouched | Pre-current-week notes archive automatically; UTC midnight causes timezone shift (**Finding #1**). |
| `binder.notesMerged` | `true` | Added flag | Skips `mergeOldNotes` on subsequent loads unless missing. |

---

## Task-by-Task Answers (Tasks 2–6)

- **Task 2 (Every way in):** Verified `normaliseWorkspace()` runs `withMergedNotes()` (`todosToNotes(mergeOldNotes(b, today))`), covering IndexedDB upgrade (`usePlannerStore.ts:362, 387`) and JSON backups (`backup.ts:49` — both plain and passphrase-encrypted via `BinderShelfModal.tsx:83, 97`). Verified `replaceWorkspace()` ALSO runs `withMergedNotes()` (`usePlannerStore.ts:748`), covering linked Sync File load (`useLocalFileSync.ts:219`), manual Sync copy open (`FileSyncDrawer.tsx:103`), and Saved Versions restore (`SavedVersionsModal.tsx:56`). Double-open/import stays duplicate-free (`mig-` ID guard + `!t.note \|\| t.due \|\| t.dueKey` guard). An older `< v1.32.0` tab can still open a converted `v1.34.1` `schemaVersion: 1` file without throwing (converted notes keep `b.tasks[]` format with `due` inside `text`, and `weeklyNotes`/`pinnedNotes` remain intact for pre-v1.30 tabs, though `< v1.32.0` displays notes inside its legacy Tasks view).
- **Task 3 (Round trip & sync):** When `applyFileWorkspace()` loads an old-shape sync file, `withMergedNotes()` converts in memory and resets `syncedRevRef` (`useLocalFileSync.ts:218–222`), so the file on disk is written in converted shape on the next edit or `signIfNeeded` write (`useLocalFileSync.ts:275–284`). If a stale older copy syncs old to-dos back later (`winner === 'file'` or conflict resolved to file), `replaceWorkspace()` re-runs `withMergedNotes()` so old `due`/`dueKey`/unticked to-dos are cleanly re-converted without duplicating `mig-` entries or resurrecting to-do checkboxes. Note that old `weeklyNotes` and `pinnedNotes` stay on the binder object on purpose (`tasks.ts:185`), while `due` & `dueKey` are stripped once converted and saved.
- **Task 4 (Readers of notes):**
  - **Monday early morning (`00:05` local) & Sunday late night (`23:55` local):** `notesInWeek()` (`tasks.ts:217–222`) uses `localDayOf(t.createdAt)` compared against `mondayIso..addDays(mondayIso, 6)`. Both land in the correct Monday–Sunday week in **Print**, **Excel**, **CSV**, **Markdown archive**, **Offline HTML archive**, and **Search**.
  - **Before the first week (`day < schedule.weeks[0].mondayIso`):** **Search** (`search.ts:140–162`) finds it and links it to Week 1 (though displaying `Jul 1–1, 2026`). **Print, Excel, CSV, Markdown archive, and HTML archive silently omit it** (only `schedule.weeks` are exported via `notesInWeek`; Finding #3). **ID card** (`idCard.ts`) renders only the cycle timetable grid and no notes.
  - **Merged old `weeklyNotes` (`T00:00:00.000Z`):** Shift to the week before in UTC-negative time zones (Finding #1).
- **Task 5 (Clear lessons, Clone, Clear all):**
  - `Clear lessons` (`clearLessons.ts:47–51`, `ClearLessonsModal.tsx:45`): When `notes` is checked (`Course: All classes`), deletes notes matching `localDayOf(t.createdAt)` in `[from, to]` (including `Week` Mon–Sun weekend notes and including `archived` notes); when filtered to a single class (`o.courseId` set), notes are untouched even if `cat` is that class. Break and Lunch notes are left untouched (`clearLessons.ts:31–33`).
  - `Clone to next year` (`usePlannerStore.ts:705–709`): Sets `tasks: []`, `weeklyNotes: {}`, `pinnedNotes: []`, `notesMerged: true`, while keeping `binder.taskCategories` — **archived notes (`doneAt`) do not carry over**. (Toast still says `tasks`, Finding #4.)
  - `Clear all` (`deleteAllBinders`, `usePlannerStore.ts:728–739`): Replaces all binders with a fresh Demo binder; clean.
- **Task 6 (Privacy & wording):**
  - Converted notes keep Privacy Mode blur cleanly (`privacy.css:14` blurs `.tasks-panel`; verified `blur(7px)` live on `https://mvpoirier.github.io/mvplanner/` after migration).
  - Tooltips, sync file path, and exports are clean except two leftover `"tasks"` strings found under Finding #4.

---

## Findings

### 1. Merged old `weeklyNotes` & `pinnedNotes` shift a week earlier in UTC-negative time zones

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/tasks.ts:203, 206` and `src/engine/dateUtils.ts:85-90`
- **Evidence:** `mergeOldNotes()` sets `createdAt: `${date}T00:00:00.000Z`` (UTC midnight). All readers (`notesInWeek()` at `tasks.ts:220`, `planClear()` at `clearLessons.ts:49`, and `searchNotes()` at `search.ts:146`) pass `t.createdAt` into `localDayOf(t.createdAt)`, which reads local calendar `.getFullYear()` / `.getMonth()` / `.getDate()`. In any UTC-negative browser (e.g. `UTC-5`), `'2026-10-05T00:00:00.000Z'` becomes local Sunday `'2026-10-04'` (`19:00`), placing Monday's migrated weekly note into the previous week across Print, Excel, CSV, Markdown/HTML archive, Clear lessons, and Search.
- **Suggested fix:** Store `createdAt: `${date}T12:00:00.000Z`` (UTC noon) in `mergeOldNotes()` so the local calendar date matches `date` across all time zones from `UTC-11` to `UTC+11` (or `UTC+12`).

### 2. `todosToNotes()` overwrites `order` with `0`, scrambling converted task order against existing notes

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/engine/tasks.ts:242` (`todosToNotes`) vs `src/engine/tasks.ts:42` (`openNotes`)
- **Evidence:** Confirmed live in Chromium on v1.34.1: seeding `{ id: 't-open', order: 2, createdAt: '2026-12-10' }` and `{ id: 't-open-2', order: 1, createdAt: '2026-12-11' }` alongside `{ id: 't-cell', note: true, order: 4 }` resulted in `t-open` appearing above `t-open-2` (`order: 1` lost, sorted by `createdAt`), and both appearing ahead of `order: 4` because line 242 sets `order: 0`. Previously `order` was deprecated, but v1.34.0 restored drag-reordering via `openNotes()` sorting by `(a.order || 0) - (b.order || 0)`.
- **Suggested fix:** Keep `order: t.order ?? 0` in `todosToNotes()` instead of hardcoding `order: 0`.

### 3. Notes written before the first week (or after the final week) are omitted from all exports

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/services/exporters/printSpread.ts:273`, `src/services/exporters/archiveExporter.ts:67, 92`, `src/services/exporters/xlsxExporter.ts:78`
- **Evidence:** All five week-based exports (Print, Markdown archive, Offline HTML archive, Excel `.xlsx`, and CSV) retrieve notes only via `notesInWeek(binder, week.mondayIso)` over `schedule.weeks`. Notes dated before Week 1 (such as summer/prep notes or pinned notes with an earlier `since`) never fall inside any week's `mondayIso..mondayIso+6` range, unlike `search.ts:140–162` which explicitly gathers them.
- **Suggested fix:** Document or include pre-term / post-term notes in a "Before Week 1 / After Term" section of Markdown, HTML, Excel/CSV, and Print exports (matching Search).

### 4. Two leftover `"tasks"` strings in Clone toast and Phone Privacy row

- **Severity:** Should fix
- **Confidence:** Certain
- **Where:** `src/store/usePlannerStore.ts:714` and `src/components/phone/PhoneMore.tsx:77`
- **Evidence:**
  - `src/store/usePlannerStore.ts:714`: `Cloned "${src.title}" → "${newTitle}" (lessons, tasks, notes and events cleared).`
  - `src/components/phone/PhoneMore.tsx:77`: `sub="Hide plans, notes and tasks; hide by itself"`
- **Suggested fix:** Change `"lessons, tasks, notes and events cleared"` to `"lessons, notes and events cleared"`, and `"Hide plans, notes and tasks; hide by itself"` to `"Hide plans, notes and events; hide by itself"`.

### 5. `summarise()` omits `b.tasks` when `b.notesMerged` is false

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/services/savedVersions.ts:55–58`
- **Evidence:** On a snapshot where `notesMerged` is falsy (e.g. a backup/version from `v1.29.x` or earlier containing both `weeklyNotes` and open/done `tasks`), `summarise()` sums only `weeklyNotes` + `pinnedNotes` and ignores `(b.tasks ?? []).length`. Because `VersionSummary.tasks` is no longer shown by `formatSummary()`, the Saved Versions modal displays a lower note count for those old copies before restore.
- **Suggested fix:** Include `(b.tasks ?? []).length` alongside `weeklyNotes` + `pinnedNotes` when `!b.notesMerged` (deduping `mig-` only if needed).

### 6. Pre-week-1 note search label formats a single day as `Jul 1–1, 2026`

- **Severity:** Idea
- **Confidence:** Certain
- **Where:** `src/engine/search.ts:156` (`rangeLabel(day, day)`) & live Chromium search on `https://mvpoirier.github.io/mvplanner/`
- **Evidence:** Live Search for a pre-week-1 note (`createdAt: '2026-07-01T10:00:00.000Z'`) showed `1 RESULT Note PreWeekOneMarker Jul 1–1, 2026 · note`.
- **Suggested fix:** Use a single-date formatter (e.g. `Jul 1, 2026`) when `day === day`.

## Questions for the Builder

- None (note: `idCard.ts` renders only the cycle timetable grid and intentionally ignores notes).

## Builder's Check (Filled In by the Builder)

Checked 2026-12-24 by Claude (Opus 5.6) against v1.34.1 code.

| # | Verdict | Reason |
|---|---|---|
| 1 | Confirmed | v1.34.4. Only affects time zones behind UTC. |
| 2 | Confirmed | Fixed in v1.34.3. |
| 3 | Confirmed | v1.34.4: a Before / After the Year section. |
| 4 | Confirmed | Fixed in v1.34.3. |
| 5 | Confirmed | v1.34.4. |
| 6 | Confirmed | v1.34.4. |
