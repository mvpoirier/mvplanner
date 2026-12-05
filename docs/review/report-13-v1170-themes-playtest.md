# Report 13: Themes Playtest (v1.17.0)

- **Brief:** [brief-13-v1170-themes-playtest.md](brief-13-v1170-themes-playtest.md)
- **Reviewer model:** Gemini (Antigravity)
- **Effort / thinking level:** High
- **Date:** 2026-12-05
- **Version reviewed:** v1.17.0 (`f2c69cc`)

## What I Checked

- Read `CHANGELOG.md` (`[1.17.0]`), `README.md`, `vite.config.ts`, and every theme-related file added or changed in `f2c69cc`:
  - `src/themes/`: `types.ts`, `colour.ts`, `builtins.ts`, `engine.ts`, `fonts.ts`, `print.ts`, `useTheme.ts`, `themes.css`, `themes-ui.css`
  - `src/components/`: `ThemesModal.tsx`, `ThemeEditor.tsx`, `ThemeSwatch.tsx`, `ExportStudioModal.tsx`, `IdCardPanel.tsx`, `BinderSpread.tsx`, `BinderTitle.tsx`, `TimetableTable.tsx`, `SidePanel.tsx`, `PageTurn.tsx`, `PhoneAgendaView.tsx`, `FlatGridView.tsx`
  - `src/services/`: `exporters/printSpread.ts`, `exporters/idCard.ts`, `exporters/pacingSheet.ts`, `exporters/archiveExporter.ts`, `backup.ts`
  - `src/store/usePlannerStore.ts`, `src/index.css`, `src/App.tsx`, `src/engine/__tests__/themes.test.ts`
- Executed the real TypeScript theme, colour, print, and ID-card modules directly under Node.js 22 (`--experimental-strip-types`) against `createDemoBinder()` to calculate exact WCAG 2.1 contrast ratios across all 15 built-in themes (including all 4 `Seasons` palettes), `lightVersion()`, `printTheme()` (`light`, `screen`, `default`, with `backgrounds` on/off), `schoolColors()` with tricky colour pairs, `buildIdCardHTML()`, and `parseThemeFile()` with broken/hostile inputs.

## Could Not Check

- **Live interactive browser playtest, OS print preview (A4 and US Letter), real-device phone/200% zoom rendering, two-profile Chrome/Edge sync, and offline browser reload:** this environment cannot access `registry.npmjs.org` (`node_modules` is not installed so `npm run build` / `npm test` could not run) or the live GitHub Pages URL, and the local copy of `mvpoirier.github.io/mvplanner/` is from an earlier version (Dec 3). Every finding below is verified from the v1.17.0 source code and exact WCAG/module execution against the real TypeScript code, and any visual/browser-only check is noted per task below.

### Task-by-Task Summary

| Task | Result | Summary |
|---|---|---|
| 1. Every built-in theme (contrast & readability) | **Failed (Must fix)** | Inline lesson editor is white-on-white in all 4 dark themes (#1); School Colours Today header is maroon-on-maroon 1.00:1 (#5); Sunset, Clean, Watercolour, Bullet Journal, Seasons, Midnight, Blueprint, and Chalkboard have multiple < 4.5:1 pairs (#5); highlights, links, banners, and coloured stickies clash on dark themes (#8). The ☰ menu (`SidePanel`) stays light and readable. |
| 2. Your own themes (edit, save, rename, duplicate, export, import) | **Failed (Must fix)** | Clicking **+ New theme** while a custom theme is active overwrites that theme instead of making a new one (#6). Rename, duplicate, delete, export, and import of invalid JSON/wrong version/CSS injection work cleanly (`parseThemeFile` rejects bad files and strips unsafe values), except empty/array `colors` is accepted (#15) and unticking "Theme touches" hides the checkbox (#11). |
| 3. Per binder and sync | **Pass (code read)** | Each binder stores its own `themeId` (`Default` omits it); Undo/Redo keeps `themeId` via `keepThemes()`; `customThemes` live on `PlannerWorkspace` so they persist to IndexedDB, `.json` backup/restore, and the sync file, and pass through `sanitizeThemeList()` on load/sync. Two-profile live sync could not be tested here. |
| 4. Motion and fonts | **Partial (Should fix)** | `PageTurn.tsx` switches flip/slide to fade under `prefers-reduced-motion: reduce` (leaving instant instant). Fonts are bundled as `@fontsource` `.woff2` files (no CDN), but there is no service worker and fonts load lazily only when a theme is first used (#12); `toDataUrl` does not check `res.ok` (#12). Live offline reload could not be tested here. |
| 5. Print and export (Look switch, binder, ID card, pacing sheet, A4/Letter) | **Failed (Must fix)** | "As on screen" + "Background colours" off prints white-on-white headers (1.00:1) on all 4 dark themes (#3); "Light print" turns Chalkboard/Blueprint/Retro Terminal cycle-day rows yellow-on-grey (1.17:1–1.42:1) (#4); ID card corner label vanishes on 7 themes (1.04:1–2.17:1) and the live preview ignores the theme (#7); binder print swaps Heading font for Labels font (#9); Pacing Sheet has no Look switch and ID card/pacing sheet hardcode A4 (#13). Live print preview could not be opened here. |
| 6. Phone and 200% zoom | **Failed (Must fix)** | Dark themes make lesson notes invisible in Phone View (1.00:1–1.27:1) (#2). Theme picker footer does not wrap, mobile 2-column card actions crowd built-in swatches, and 200% zoom leaves very little scroll area in the picker (#10). |

## Findings

### 1. Double-clicking a lesson to edit in any dark theme types white/pale text on a white box

- **Severity:** Must fix
- **Evidence:** `src/index.css:831-844` sets `.inline-cell-editor` to a translucent white box (`background: rgba(255, 255, 255, 0.88); color: #0f172a;`). However, `src/components/TimetableTable.tsx:394` adds `inkClass` (`ink-pencil`, `ink-blue`, or `ink-red`) to the `<textarea>`, and `src/themes/themes.css:167-169, 399` overrides those classes to the theme's light ink colours (`--th-ink`, `--cls-text`, `--th-ink-blue`, `--th-ink-red`). In **Midnight** (`#e2e8f0`), **Chalkboard** (`#f3f6f0`), **Blueprint** (`#ffffff`), and **Retro Terminal** (`#39ff14`), typing in a cell puts white, near-white, or neon-green text on an 88% white background — teachers cannot see what they are typing.
- **Suggested fix:** Give `html[data-th-dark="1"] .inline-cell-editor` a dark background (such as `color-mix(in srgb, var(--th-paper) 92%, #000)`) and matching caret/border colour, or force dark ink colours inside `.inline-cell-editor` when its background stays white.

### 2. Dark themes make lesson notes invisible in Phone View

- **Severity:** Must fix
- **Evidence:** `src/components/PhoneAgendaView.tsx:154-199` always draws lesson cards with light pastel/grey backgrounds (`slot.course.color`, `#f8ecd0`, `#fabe8f`, `#dbeafe`, `#e2e8f0`) inside a light `#f8fafc` phone frame, yet line 191 applies `${inkClass}` (`ink-pencil`, `ink-blue`, `ink-red`). Because `src/themes/themes.css:167-169` applies globally under `html[data-themed]`, dark themes recolour phone lesson notes to light inks on light cards:
  - **Midnight:** `#e2e8f0` on `#e2e8f0` empty/free card = **1.00:1** (identical colour)
  - **Retro Terminal:** `#39ff14` on `#e2e8f0` = **1.06:1**
  - **Chalkboard:** `#f3f6f0` on `#e2e8f0` = **1.16:1**
  - **Blueprint:** `#ffffff` on `#e2e8f0` = **1.27:1**
- **Suggested fix:** Either scope the themed `.ink-*` rules in `themes.css` away from `.phone-frame` (keeping dark ink on the light phone cards), or theme `PhoneAgendaView` cards and header to match the active theme.

### 3. "As on screen" print with "Background colours" turned off prints white text on white headers for every dark theme (1.00:1)

- **Severity:** Must fix
- **Evidence:** `src/themes/engine.ts:374-383`:
  - When a dark theme (`Midnight`, `Chalkboard`, `Blueprint`, `Retro Terminal`) is printed with `look: 'screen'` and `backgrounds: false`, `paperIsDark(p)` is `true`, so `ink` is set to `'#ffffff'` (line 377).
  - Lines 381–382 then set `headTop`, `dateRow`, `dayRow`, `label`, and `breaks` to `white` (`'#ffffff'`) AND set `headTopText`, `dateRowText`, `dayRowText`, `labelText`, and `breaksText` to `ink` (`'#ffffff'`).
  - Verified directly with `printTheme(t, { look: 'screen', backgrounds: false, strength: 'normal', fonts: true })`: every dark theme gets `headTop = #ffffff`, `headTopText = #ffffff` (**1.00:1**). Day names, dates, cycle days, period labels, and breaks completely disappear on paper.
- **Suggested fix:** Since those header/label/break cells are explicitly being set to `#ffffff` when `backgrounds` is off, always use dark text (e.g. `#111827`) for `headTopText`, `dateRowText`, `dayRowText`, `labelText`, and `breaksText` regardless of `paperIsDark(p)` — or keep dark header surfaces matching `c.paper` when `paperIsDark(p)` is true.

### 4. "Light print" (the default) makes the cycle-day row nearly invisible on Chalkboard, Blueprint, and Retro Terminal (1.17:1–1.42:1)

- **Severity:** Must fix
- **Evidence:** `src/themes/engine.ts:406-407` converts dark themes for **Light print** (the default print look) using `dayRow: lift(c.dayRow)` (pale grey) and `dayRowText: deepen(c.dayRowText)`. Because `deepen()` (`src/themes/colour.ts:100-104`) only caps HSL lightness at `0.45`, yellow hues remain very luminous (`L ≈ 0.60`), so the `DAY` row (`A (A1)`, `B (B1)`, …) prints as yellow on pale grey:
  - **Retro Terminal (Light print):** `#e6c100` on `#d2d3d2` = **1.17:1**
  - **Blueprint (Light print):** `#e3bf02` on `#d7dfea` = **1.33:1**
  - **Chalkboard (Light print):** `#e2b504` on `#d9dedc` = **1.42:1**
- **Suggested fix:** In `lightVersion()` (or `deepen()`), check WCAG contrast against the target light background (`dayRow`) and darken further or fall back to `#111827` whenever contrast is below 4.5:1.

### 5. Today's weekday header disappears in School Colours (1.00:1) and fails WCAG 4.5:1 across multiple built-in themes

- **Severity:** Must fix
- **Evidence:** Verified with exact WCAG 2.1 calculations on `BUILT_IN_THEMES` and `createDemoBinder()` courses (`src/themes/builtins.ts`, `src/themes/themes.css:161-162, 363-367`, `src/themes/engine.ts:288-319`):
  - **Single `--th-today` colour on mismatched headers (`themes.css:161-162`):** both `.tt-hdr-top.is-today` and `.tt-hdr-date.is-today` use `var(--th-today)`. In **School Colours**, `headTop` and `today` are both `#5c1526`, making today's weekday name **1.00:1 (invisible)**. In **Sunset**, `#e11d48` sits on the `#ff5e7e` gradient (**1.60:1**). Also below 4.5:1 on `headTop` / `dateRow` in **Seasons Summer** (`#ea580c` on `#cff4fb` = **3.05:1**), **Watercolour** (**3.30:1**), **Bullet Journal** (**3.47:1**), **Clean** (**3.56:1**), **Default** (`#c2410c` on `#c9d5c5` = **3.40:1**), **Seasons Spring** (**4.02:1**), **Seasons Winter** (**4.19:1**), and **Corkboard** (**4.43:1**).
  - **Sunset (`builtins.ts:183-195`, `themes.css:363-367`):** white header text on the `#ff8a5b → #ff5e7e → #b35ce0` gradient is **2.32:1** (left), **2.94:1** (middle), and **3.80:1** (right); `breaksText` is **3.25:1**; `labelSub` is **3.25:1**; `todayTabText` is **3.41:1**; and in `tint` mode a yellow course (`DUTY LIBRARY`, `#ffff00`) renders its heading as `#e5e600` on `#fffd7b` = **1.25:1** (and `Y8 SCI` as **3.07:1**).
  - **Clean (`builtins.ts:98-100`):** `dayRowText` and `breaksText` (`#a1a1aa` on `#fafafa`) are **2.46:1**.
  - **Watercolour (`builtins.ts:224-227`):** `breaksText` (`#a39d8f` on `#fffdf9`) is **2.66:1**, `dayRowText` (`#8d6fd0`) is **3.89:1**, `dateRowText` (`#7a7488`) is **4.42:1**.
  - **Bullet Journal (`builtins.ts:214`):** `breaksText` (`#8a8275` on `#fdfcf8`) is **3.70:1**.
  - **Midnight (`builtins.ts:113`):** `breaksText` (`#64748b` on `#0e1320`) is **3.90:1**.
  - **Seasons (`builtins.ts:261-288`):** Spring `dateRowText` **3.76:1**, `breaksText` **4.04:1**; Winter `breaksText` **4.23:1**; Summer `labelSub` **4.16:1**.
  - **Blueprint & Chalkboard (`tint` class style on dark paper, `engine.ts:299-319`):** mixing 35% light pastel class colours into dark blue/green paper lifts the cell background enough that light text and `tint` course tags drop below 4.5:1 (Blueprint: `Y10 PHY` tag **2.87:1**, `Y12 PHY` tag **2.99:1**, `Y8 SCI` text **3.93:1**, `DUTY` text **3.89:1**; Chalkboard: `Y10 PHY` tag **3.16:1**, `Y12 PHY` tag **3.29:1**, `DUTY` text **4.20:1**).
  - **School Colours customizer (`builtins.ts:70-91`):** `schoolColors(main, accent)` assigns `headTopText: accent` and `labelText: accent` directly without checking contrast. Picking two dark school colours (e.g. navy `#1e3a8a` + forest `#166534` → **1.45:1**) or two light colours (e.g. `#fef08a` + `#bae6fd` → **1.14:1**) makes headers and labels unreadable.
- **Suggested fix:** Compute a readable Today highlight separately for `headTop` vs `dateRow` (for example using `readableOn` or a high-contrast badge/underline on `headTop.is-today`, as High Contrast already does), darken the failing muted/sunset/seasonal text tokens to ≥ 4.5:1, ensure `classVars` `tint` mix ratio and `--cls-accent` stay ≥ 4.5:1 (especially yellow on light paper and pastels on dark paper), and use `readableOn()` fallback in `schoolColors()` when `contrast(main, accent) < 4.5`.

### 6. Clicking "+ New theme" while using one of your own themes overwrites it instead of making a new one

- **Severity:** Must fix
- **Evidence:** In `src/components/ThemesModal.tsx:214-223`, the **New theme** card ("Starts from the theme in use") calls `onEdit(findTheme(themeId, custom))`. When `themeId` is one of the user's own custom themes (`builtIn` is `undefined`), `src/components/ThemeEditor.tsx:101, 110, 141` sees `fromBuiltIn === false`, clones the theme **keeping its existing `id`**, shows "Save theme", and overwrites that existing custom theme in place instead of creating a new theme.
- **Suggested fix:** Pass `copyTheme(findTheme(themeId, custom))` (or pass a `createNew` flag to `ThemeEditor`) from the **New theme** button so it always creates a fresh theme id and never overwrites an existing custom theme.

### 7. ID card corner label vanishes on 7 built-in themes (1.04:1–2.17:1), and the live preview ignores the theme

- **Severity:** Must fix
- **Evidence:**
  1. In `src/services/exporters/idCard.ts:138, 145, 161`, `dark` is `false` whenever a theme is active (`!th && opts.style === 'dark'`), yet line 161 sets `const behind = labelBg || (dark ? '#000000' : '#ffffff')` instead of `labelBg || headBg`. Because the default corner label colour is `#0f172a` (`idCard.ts:34`), the readability check compares `#0f172a` against `#ffffff`, concludes it is fine, and prints dark charcoal text on dark themed `.lab` headers (`headBg`):
     - **Both Light print and As on screen:** **Pop** (`1.06:1`), **High Contrast** (`1.18:1`), **School Colours** (`1.35:1`)
     - **As on screen:** **Retro Terminal** (`1.04:1`), **Midnight** (`1.13:1`), **Chalkboard** (`1.84:1`), **Blueprint** (`2.17:1`)
  2. In `src/components/IdCardPanel.tsx:51-54`, the preview `<iframe>` calls `buildIdCardHTML(binder, opts)` with no `theme` and no `fontCss`, so the preview always shows the un-themed default card even when the user switches between Light print / As on screen / Default look. Meanwhile, the **Style** (`Light / Dark / Ink saver`) control stays active (`IdCardPanel.tsx:83-85`), even though `Light` and `Dark` have no effect when a theme is active while `Ink saver` overrides only class cells (`idCard.ts:138-139, 191`).
- **Suggested fix:** Change `behind` in `idCard.ts:161` to `labelBg || headBg` (and use WCAG contrast < 4.5 instead of a 0.15 luminance diff). Pass the resolved `cardTheme` and `fontCss` from `ExportStudioModal` into `IdCardPanel` so the preview matches what prints, and either disable/clarify the Style switch when a non-Default Look is active or make Ink saver work cleanly with themes.

### 8. Highlighted notes, links, AM/ECA banners, coloured stickies, and dark-print exceptions lose contrast on dark themes

- **Severity:** Should fix
- **Evidence:**
  - **Highlighted text (`.note-mark`):** `src/index.css:1188` and `src/services/exporters/printSpread.ts:280` set `background: #fde047; color: inherit;`. On dark themes (screen and "As on screen" print), light ink (`#ffffff`, `#e2e8f0`, `#f3f6f0`, `#39ff14`) sits on bright yellow (~1.1–1.4:1).
  - **Links (`.note-link`):** `src/index.css:1189` hardcodes `color: #1d4ed8`, which is dark blue on dark paper (~1.3–2.3:1).
  - **AM/ECA banners:** `src/components/TimetableTable.tsx:236-238` darkens banner backgrounds with `soft()` on dark paper, but line 341 hardcodes `text-[#1f2937]` (~2.0–2.5:1).
  - **Blue/red ink on pastel sticky notes:** `src/themes/themes.css:230` overrides `.sticky-note .ink-pencil` to `#1f2937` for dark themes that keep pastel stickies (like Midnight), but does not override `.ink-blue` (`#93c5fd`) or `.ink-red` (`#fda4af`), leaving ~1.3–1.7:1 contrast on yellow/pink stickies.
  - **Dark-paper "As on screen" print exceptions:** `src/services/exporters/printSpread.ts:44, 47, 124, 129, 273` keeps bright yellow `#f6df00` full-day AM cells, pale cream `#f8ecd0` cohort cells, and `rgba(255,255,255,0.75)` `.seq` pills while inheriting light `--th-text` from `.print-page` (~1.1–1.4:1).
- **Suggested fix:** Set `color: #111827` on `.note-mark`, use `var(--th-ink-blue)` for `.note-link` under `html[data-th-dark="1"]`, remove the hardcoded `text-[#1f2937]` on themed AM/ECA banners, add dark `.sticky-note .ink-blue` / `.ink-red` overrides when `data-th-own-sticky="0"`, and add dark-theme print rules in `PRINT_THEME_CSS` for `.slot-center`, `.seq`, and striped cohort cells.

### 9. Binder print uses the Labels font instead of the Heading font on day headers, period labels, course tags, and NOTES

- **Severity:** Should fix
- **Evidence:** On screen (`src/themes/themes.css:108-121`), `.tt-hdr-top`, `.tt-time-col`, `.course-tag`, and `.notes-panel-hdr` use `--th-font-head`, while dates, cycle days, bell times, and breaks use `--th-font-label`. In print (`src/themes/print.ts:56-59`), `--th-font-head` is applied only to `.meta-week`, while `.hdr-top`, `.time-col`, `.course-tag`, and `.notes-hdr` are all assigned `--th-font-label`. On themes where Heading and Label fonts differ (`Chalkboard`, `Pop`, `Bullet Journal`, `Watercolour`, `Corkboard`), the printed page uses the wrong font for all table headers and class names.
- **Suggested fix:** Move `.hdr-top`, `.time-col`, `.course-tag`, and `.notes-hdr` into the `[data-th-fonts*="h"]` rule in `src/themes/print.ts:56`.

### 10. Theme picker and editor layout issues on 390 px phones and at 200% zoom

- **Severity:** Should fix
- **Evidence:**
  - **Footer squeeze (`src/components/ThemesModal.tsx:226-249`):** `<div className="flex items-center justify-between gap-2">` does not wrap (`flex-wrap` is missing), so the long hint string plus **Import theme…** and **Done** crowd horizontally at 390 px and at 200% zoom (640–735 px effective width).
  - **Card buttons on 390 px phones (`src/themes/themes-ui.css:72-77`):** at `max-width: 640px`, `.themes-grid` is 2 columns (~170 px per card) and `.theme-card-actions` is permanently visible (`opacity: 1`). Built-in cards have 3 buttons (`Use`, `Edit`, `Copy`) positioned at `top: 6px; right: 6px`, which nearly spans or overflows the card width and covers the swatch preview.
  - **200% zoom height (`src/themes/themes-ui.css:3`):** `.themes-sheet` has `max-height: min(62vh, 640px)`. At 200% zoom on a 1280×800 laptop (640×400 viewport), the sheet is ~248 px tall, leaving only ~110–140 px for `.themes-scroll` (less than one row of cards).
- **Suggested fix:** Add `flex-wrap` to the `ThemesModal` footer (and hide or shorten the desktop-only keyboard/hover hint on narrow screens), drop the redundant `Use` button on touch/narrow screens (clicking the card already applies it) or move actions below the swatch, and increase `.themes-sheet` `max-height` on short viewports (`max-height: 85vh` when `max-height: 550px`).

### 11. Unticking "Theme touches" in the editor hides the checkbox immediately with no way to re-tick it

- **Severity:** Should fix
- **Evidence:** `src/components/ThemeEditor.tsx:371-379` only renders the **Extras** checkbox while `draft.flair !== 'none'`. Unticking it sets `flair: 'none'`, causing the entire Extras section to vanish immediately — the user cannot turn it back on without clicking **Reset to …** (which wipes all other edits).
- **Suggested fix:** Check `base?.flair` (from `builtInTheme(draft.basedOn ?? '')`) to decide whether to show the Extras checkbox, toggling between `base.flair` and `'none'`.

### 12. Offline fonts on the website load lazily with no service worker, and `toDataUrl` caches failed fetches

- **Severity:** Should fix
- **Evidence:**
  - `src/themes/useTheme.ts:35-36` returns early on `Default` before calling `installThemeFonts()`, and `src/themes/fonts.ts:95-102` injects `@font-face` rules pointing to separate `.woff2` files. Browsers only fetch a `.woff2` file when an element using that font actually renders, and MVPlanner has no service worker (`vite.config.ts`, `index.html`). If a teacher loads MVPlanner online on `Default` (or `Midnight`), goes offline, and switches to `Chalkboard`/`Watercolour`/`Bullet Journal` — or reloads offline if the browser HTTP cache does not serve the page/assets — those `.woff2` requests fail and fall back to system fonts.
  - In `src/themes/fonts.ts:106-116`, `toDataUrl()` calls `await fetch(url)` without checking `res.ok`, so an HTTP error response (e.g. offline/404 HTML) gets base64-encoded as `data:font/woff2;base64,...` and cached in `dataUrlCache` for the session.
- **Suggested fix:** Check `if (!res.ok) throw new Error(...)` in `toDataUrl()`. If "load once, go offline, reload" is meant to work reliably on the website (not just the single-file Mac app), add a lightweight cache-first service worker (or clarify in docs that the website relies on browser caching for already-viewed fonts).

### 13. Pacing Sheet has no Look switch, ID card / Pacing Sheet hardcode A4, and README version is 1.16.1

- **Severity:** Should fix
- **Evidence:**
  - `src/components/ExportStudioModal.tsx:138, 356` and `src/services/exporters/pacingSheet.ts:107-143`: Pacing Sheet never displays `PrintLookPanel` and does not accept `theme`, `look`, or `fontCss`. (This matches `CHANGELOG.md:21` and `README.md:36`, which list binder pages, blank sheets, and ID card only, though Brief 13 Task 5 asked to check Pacing Sheet.)
  - `src/services/exporters/idCard.ts:233` and `src/services/exporters/pacingSheet.ts:116`: both hardcode `@page { size: A4 portrait; }` even when the user picks **US Letter** in Export Studio (and `ExportStudioModal.tsx:464` / `IdCardPanel.tsx:145` hardcode "on one A4 sheet").
  - `README.md:74` still says `Current version: **1.16.1**` instead of `1.17.0`.
- **Suggested fix:** Pass `paperSize` into `buildIdCardSheetHTML` and `openPacingPrintView` so US Letter works consistently across all print formats, update `README.md:74` to `1.17.0`, and confirm whether Pacing Sheet should stay un-themed or get the Look switch too.

### 14. Install theme fonts when opening the Themes picker so mini-swatches show real fonts on Default

- **Severity:** Idea
- **Evidence:** When the active binder is on `Default`, `useTheme.ts:35` never calls `installThemeFonts()`. Opening `ThemesModal` renders 15 `ThemeSwatch` cards (`src/components/ThemeSwatch.tsx:48`) referencing custom font families that are not registered until the user hovers a non-Default card.
- **Suggested fix:** Call `installThemeFonts()` in a `useEffect` when `ThemesModal` opens so all 15 swatches immediately render their real heading fonts.

### 15. Reject empty/array `colors` on theme import and soften dark-theme page-turn glare

- **Severity:** Idea
- **Evidence:**
  - `src/themes/engine.ts:70` checks `r.colors && typeof r.colors === 'object'`, which passes for `{}` or `[]` (`Array.isArray` is not checked). Importing `{"mvplannerTheme":1,"theme":{"name":"Broken","colors":[]}}` silently succeeds as a copy of Default instead of refusing the broken file.
  - `src/index.css:372-373` draws a 50% white highlight (`.turn-shade-back`) across the turning leaf, which flashes noticeably on dark themes (`Midnight`, `Retro Terminal`).
- **Suggested fix:** Require `r.colors` to be a plain non-array object containing at least one valid hex colour in `sanitizeTheme()`, and tone down `.turn-shade-back` white opacity under `html[data-th-dark="1"]`.

## Questions for the Builder

1. Should **Pacing Sheet** stay in its fixed light layout (as `CHANGELOG.md` and `README.md` currently describe), or should it also use the **Look** switch as mentioned in Brief 13 Task 5?
2. Should **Phone View** stay un-themed (fixing only the ink leak in #2), or should it adopt the binder's theme colours?
3. When a live browser with print preview is available, would you like a quick follow-up visual pass specifically for OS print preview (A4 & Letter), offline reload, and two-profile Chrome/Edge theme sync?
