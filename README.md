# MVPlanner

A tactile, physical 2-ring binder teacher timetable planner backed by a rotating-cycle scheduling engine, Smart Bump Forward lesson shifting, multi-year binder archiving, no-sign-in sync via a linked file, and a 7-format print & export studio.

Live deployment: **https://mvpoirier.github.io/mvplanner/**

---

## Features

- **3D 2-Ring Physical Binder Spread**: `Mon–Wed` on the left page and `Thu–Fri + Notes/Tasks` on the right, with one header row (date and a coloured Day A/B/C pill), the week number in the top-left corner, a slim period column with the start and end times in its corners (left page only; Wide is a switch), today's column outlined in a thick dark line, the sync pill at the top of the right page and ⚙ Settings in the toolbar. 5 binder cover swatches, 3 bindings (notebook, 2-ring, 3-ring), a title style (label tape, banner, plain or embossed), Handwritten/Sans note font toggle, 3D page-flip animations and right-edge monthly tabs.
- **Themes** (⚙ Settings → Look → Themes…): change how the timetable looks while lessons, notes, class colours and settings stay the same. 18 built-in themes: Default, Clean, Midnight (dark), Field Notes, Chalkboard, Pop, Seasons (colours change with the month), School Colours (built from two colours you pick), High Contrast, Sunset, Blueprint, Bullet Journal, Watercolour, Retro Terminal, Corkboard, Digital Clock, Departure Board and Clockwork. Hover a theme to try it on your timetable. **Edit** any theme: colours, how class colours are drawn (full fill, accent bar, highlighter, outline, tint, watercolour, washi tape) and their strength, fonts for headings, dates/times and lesson notes, corners, grid lines, sticky notes, rings, desk and paper patterns, month tabs (rainbow, one colour, match the cover or by season; Today tab colour; rounded, square or slim) and page turning (corner curl, arrow button or hidden; flip, slide, fade or instant, slow to fast). Editing a built-in theme saves your own copy (for example *My Default* with rounded corners), which you can edit again later. Your own themes have Rename, Duplicate, Export and Delete; **Import theme…** adds a theme file. Each timetable keeps its own theme, and your themes travel in the sync file. Fonts are built in, so themes work offline and in the Mac app. With Reduce Motion on, pages fade.
- **Periods & times** (in the theme editor): eight quick picks (Quiet classic, Clear & friendly, Bold badges, Digital clock, Timeline, Departure board, Clockwork, Planner ink), or set each part yourself: period column (slim or wide), label style (classic, name + times, badge, timeline, digital clock, departure board, clock face, handwritten), period names, which times show, period colours, row heights by length, break style with times, icons and countdown, and the **Now marker** (outline, minutes left or a countdown, progress bar, ring or line, amber in the last 5 minutes, Next up). Every part can be switched off. Same look on the phone and in print.
- **3 Views**: 3D Binder Spread (desktop primary), Flat Bulk-Edit Grid, and the full-screen Phone view (Day, Week, Tasks, Notes, More).
- **Rotating-Cycle Engine**: Configurable 5/6/8/10-day cycles with built-in **NIST 2026–2027 A–J Preset** (38 teaching weeks, 178 instructional days, no real student or staff names).
- **Exceptions**: Pause cycle (holidays/PL days), Skip letter, Partial-day block, Alternate bell (e.g., Early Dismissal 11:30) and Year-group cohort overrides (⚙ Settings → Holidays & overrides).
- **Events** (v1.23.0): right-click any lesson or break → 📅 Add event here…, or the 📅 Events list (toolbar, key E). Once, picked dates, weekly (every 1–4 weeks) or on cycle days; on periods, breaks, the whole day or a clock time; *Keep* the lesson (a coloured chip) or *Replace* it (hatched, plan kept, ↪ move it to the next lesson). Icon, colour, place and an always-remind option. Old event banners and weekday rules show here too.
- **Break notes** (v1.23.0): double-click a break or lunch to type a quick reminder; 🔔 reminds you when the break starts.
- **Bump**: moves one class's lessons along: text to the next lesson (default), text to the next blank lesson, or move all lessons from here. It skips holidays, blocks and cohort days, and a task tied to a lesson moves with it.
- **Undo and redo**: ⌘Z / ⌘⇧Z on a Mac, Ctrl+Z / Ctrl+Y on Windows. Typing in one lesson is one undo step, and messages ending "… to undo" have an Undo button.
- **5-step yearly setup wizard**: Clone a prior year, start from NIST A–J or blank custom cycle, or import `.xlsx`/`.csv`; interactive bell-row builder, course palette, visual cycle grid painter with load counters, and `.ics`/CSV/paste bulk holiday importer.
- **Local-first privacy**: saves automatically in your browser, even offline, with an optional **passphrase lock** and plain or locked backups. If saving ever fails, a banner says so and offers a backup download; data the app can't read at start is kept aside, never saved over.
- **Saved versions** (⚙ Settings): one copy a day for the last 30 days on this device, plus the last 10 copies made before clearing lessons, changing the schedule, deleting or restoring. Restoring a copy replaces all timetables, after saving the current state as a version.
- **Keyboard**: every window takes the cursor when it opens, Esc closes it and Tab stays inside it. Page shortcuts (← → D T C R P S, Backspace) pause while a window or the menu is open.
- **Export & Print Studio (7 Formats)**:
  1. A4 / US Letter Duplex Binder Print (mirrored `18mm` 2-ring punch gutters)
  2. Blank Printable Binder Sheets (empty writable cells for pen/pencil)
  3. ID card timetable: the whole cycle on a pocket card for a lanyard case (default 7.5 × 4.5 cm, or 8.6 × 5.4 cm or your own size; Light, Dark or Ink saver; your class colours, bold or greyscale; text size; bell times, break rows and duties on or off; a corner label with your own text, bold/italic, size, alignment, colours and border). 1–10 copies on an A4 sheet with cut lines; settings are saved with the timetable.
  4. Single-course pacing sheet (`A1..H18`, unit tags and holidays, in Print/PDF, Markdown, or CSV)
  5. Full backup of every timetable (.json, optional passphrase lock)
  6. Excel (`.xlsx`) / CSV Workbook (`Grid` + `FINAL` tabs)
  7. Calendar file (`.ics`) for Google, Apple or Outlook Calendar, and an offline HTML / Markdown archive

- **Import school calendar**: Load holidays, no-school days and events from an `.ics` file (Google / Apple / Outlook Calendar, or the school website) or a `.csv` (`date,end_date,type,label`). Preview shows what's new versus already in the binder; *No school* pauses the cycle, *Event* adds a banner.
- **Lesson editor**: Ink (black/blue/red), Style (bold ⌘B, italic ⌘I, strikethrough ⌘⇧X, highlight ⌘⇧H, link ⌘K; Ctrl instead of ⌘ on Windows), bulleted/numbered lists, and **Extras ▾** (plan a unit, make a sequence, Bump). Esc or ⌘↵ (Ctrl+Enter) closes; Tab / Shift+Tab saves and jumps to the next / previous lesson. Formatting is stored as light markup (`**bold**`, `==highlight==`, `[text](url)`…).
- **Sequences**: start a line with `1/3` and MVPlanner offers to add `2/3` and `3/3` to the class's next lessons (✕ removes one).
- **Unit planner** (Extras ▾ → Plan a unit): tags a class's next lessons `U2 L1…L8`, skipping holidays, with optional titles; hover a tag for progress. Tags move with Bump. Click a tag to renumber that lesson (later lessons follow), move it to another unit of the class, rename the unit or change its length, or take the unit off one lesson or all of them.
- **Clear a lesson**: hover a lesson (or select it on a touch screen) and click the small trash can in its bottom-right corner, or press ⌫ (Backspace). A quick confirm comes first; the text goes, the unit tag stays, and Undo brings it back.
- **Printing a theme**: Print / Export has a **Look** switch for the binder pages, blank sheets and ID card: **Light print** (the default: the theme's fonts and colours, with dark themes on white paper), **As on screen**, or **Default look**. Tweaks: background colours on or off, class colour strength (soft, normal, vivid) and theme fonts on or off. Remembered for each theme.
- **Printing**: lesson notes print with their formatting (bold, italic, strike, highlight, links, lists); Excel, CSV and calendar exports get clean text. The period and bell-time columns are the same width on both pages. In the Mac app, Print opens the pages in your web browser (saved in Downloads).
- **Notes**: the ⌄ beside Notes picks one colour (light yellow by default), your own palette, or a bulleted list. Notes follow the Aa note font. Hover a note: 📌 (top right) **pins it to every week** until you unpin it; the trash can (bottom right) deletes it.
- **Tasks** (the Notes | Tasks switch): to-dos for each class (in your timetable colours), your own categories (e.g. Admin, Marking) and Other. Not tied to a week: a task stays until ticked off. Drag ⋮⋮ to set the order (that's the priority) or move a task to another class. Filter by class or *Due this week*. An optional due date can be a class's next lesson: that lesson then shows a small 🔔 badge (red when late) and its reminder names the task. The task moves with its lesson when you bump it, move the plan or edit the schedule. Double-click a task (tap on a phone) to change its words, class or due date. Ticked tasks go to the **Done** archive, where ↩ puts them back. **Board** shows every class as a column, full-screen.
- **Demo Timetable**: first-time visitors see made-up classes with one week filled in that explains the app; other weeks show a card to start the setup wizard or open a sync file.
- **Phones**: landscape shows the binder, portrait the phone view (lock it in ⚙ Settings → Look → Phone layout). The phone view fills the screen like an app, in your theme, with five tabs: **Day** (the lesson happening now outlined with the time left; swipe to change day), **Week** (the week as a small grid; tap a lesson to open it), **Tasks**, **Notes** and **More** (search, classroom tools, Class View, reminders, edit schedule, print, theme, sync). Tapping a lesson slides up an editor with the binder's tools and that lesson's tasks. Add it to your home screen from Chrome's menu to use it like an app.
- **Reminders (on by default)**: a notification 10 minutes before each class, duty, meeting/event and ECA (5 / 10 / 15 min or at start; choose which kinds). Never on no-school days; right-click a lesson → 🔕 No reminder here; pause for today. Break notes and events with 🔔 always remind you. On the website they arrive while a tab is open; the Mac app reminds you in the background.
- **Toolbar** (top right of the right page, above Notes): Tools (T), Class View (C), Events (E), Reminders (R) and Print / Export (P, or ⌘P / Ctrl+P). Edit schedule (S) is in ⚙ Settings → Timetable. D jumps back to today. Pages turn from the bottom-left and bottom-right corners, or with ← →.
- **Tools (T)**: five tabs, **Classes · Seating · Groups · Random · Timer**. **Classes** holds student names per class (one per line or pasted from a spreadsheet; saved with the timetable and synced). **Seating** ("tables of N", "N tables", or your own number of seats per table) and **Groups** ("groups of N" or "N groups") each have 📌 locks (Shuffle moves everyone else), Copy, Print and Show big on screen. **Save…** keeps a set of groups or a seating plan under a name, with the date it was made; **Saved** lists them per class to Load, Rename or Delete. A loaded plan crosses out anyone absent today and offers to add students who joined since. Seating reopens on the last plan you saved or loaded. Everything is saved with the class in the timetable, so it syncs. **Random** has four kinds: **Names** picks a student three ways, **Quick** (a big name), **Wheel** (a spinning wheel with every student who is here; it slows to a stop under the pointer) and **Board** (a light hops across numbered tiles, settles on one and it flips to show the name), with ⏱ Short, Medium or Long (about 1, 3 or 5 seconds) and Keep names or Remove names until Reset. **Dice** rolls 1 to 6 dice with 4, 6, 8, 10, 12, 20 or 100 sides, or any number from 2 to 1000 (x), shows the total and your last rolls. **Range** picks a whole number from a to b: **Include** a and b, or **Leave them out**; **Keep numbers** (they can come up again) or **Remove numbers** (no repeats until Reset); pick 1, 2, 3 or 5 at a time; **1 to class size**; a board of the numbers crosses out each one picked (ranges up to 100) and **Copy order** copies the order they came up. **Coin** flips heads or tails and keeps a count. Random has sound on or off, Full screen for the class, and the space bar rolls, picks or flips. The **Timer** runs stages in order (for example 5 min reading then 60 min writing) with chime warnings such as 30, 15 and 5 minutes left and an alarm at the end (🔊 Sound off keeps just the messages); **save timers by name** (they sync with your timetables, so the website, Mac app and phone share one list); a pill at the bottom of the binder keeps counting when Tools is closed, Full screen for the class, and a Mac notification in the app. Tick anyone absent today to leave them out. The Demo Timetable has made-up names to try.
- **⚙ Settings menu** (☰ outside the binder) in sections that open and close (Look, Timetable, Print & export, Sync & backup, App); it remembers which are open.
- **Class View**: every lesson for one class, week by week, with unit progress. Click any lesson to type in it; Tab goes to the class's next lesson. ↗ opens it in the binder.
- **Edit schedule**: change the timetable from a chosen date onward: which class is in which period, classes (add, rename, recolour, take off the timetable), the last day of the year and the cycle. Bell times are locked. **Clock** shows times as 13:45, 1:45 or 1:45 pm everywhere. Each class's planned lessons move with it, in order, after a preview; lessons that no longer fit go to "Not placed" in Class View. Undo and a saved version are kept.
- **Your data** (⚙ Settings): Back up (.json); Return to Demo mode (unlinks the sync file without changing it and opens the Demo Timetable on this week); Delete all timetables (backup first, type DELETE to confirm). The Demo Timetable always stays.
- **Search (⌘K / Ctrl+K)**: Find lesson notes, weekly notes, courses, events and holidays across the year and jump straight to that week.
- **Linked sync file (no sign-in)**: Link a `mvplanner-workspace.json` file inside a folder that OneDrive, Dropbox, iCloud or Google Drive for desktop already syncs. Every edit saves to it automatically; on open (and whenever you return to the tab) MVPlanner loads newer changes from your other computers, and asks which copy to keep if both changed (or if the file holds an older copy than this device, which can happen when a cloud app restores an old version). No accounts or sign-in, so school sign-in policies can't block it. Chrome/Edge on a computer and Chrome on Android; other browsers get manual open/save buttons. Encrypted with your passphrase when the lock is on. In the Mac app, pick your cloud folder and it lists the sync files already there (such as the website's), so both use the same file. **On an Android phone**, open the website in Chrome and choose *Open existing sync file*: the file picker shows the Google Drive, OneDrive or Dropbox app, so you pick the same file your computer uses (iCloud Drive doesn't work on Android). On the phone view, the cloud at the top says **Synced**, **Saving…**, **Reconnect**, **Check sync** or **Not synced**; tap it for the Sync file panel. The Synced pill shows one icon for each app that uses the file: a globe for the web browser, a laptop for the Mac app and a phone; the one that saved last is bright. It says, for example, **Linked: web browser + Mac app + phone**, and the website shows where the file is saved (from the Mac app, or asks you once). With Google Drive, the place includes the **Google account** (for example *Saved to Google Drive (you@school.org)*), and the website or phone warns you if it opens a file the Mac app has never saved, which often means the wrong account.

---

## Development

```bash
npm ci
npm test        # Vitest engine & schedule verification suite
npm run dev     # http://localhost:5173/mvplanner/
npm run build   # Type-checks and builds static bundle into dist/
```

### Mac app (via the Claude desktop app)

The same app is also published as a Claude artifact that can be installed as a Mac app (⚙ Settings → **Install as Mac app**, or "Install as app" in the artifact's menu in the Claude desktop app). In the app:
- **Sync without prompts**: pick your iCloud Drive / OneDrive / Dropbox / Google Drive folder once; MVPlanner reads and writes `MVPlanner/mvplanner-workspace.json` there directly. Choose that same file on the website to share it.
- **Menu bar**: next lesson ("P3 9.7 SCI · 12:30"); click for today's list.
- **Reminders** arrive even when the window is in the background.
- **Startup check**: when the app opens, a window checks notifications, full file access, the menu bar, the sync file (and whether the website or the Mac app saved it last), saving on this Mac, today's timetable, reminders and the demo binder. Anything missing gets an **Allow** button (or **Allow all**); when everything passes it closes itself after 3 seconds. Run it again from ⚙ Settings → App → **Startup check**, or turn it off with "Check at every launch".

Build it with `npm run build:app` (relative asset paths, output in `dist-app/`). The permissions it asks for are listed in the `claude-artifacts-manifest` tag in `index.html`.

### Versions and roadmap

Current version: **1.26.0** (shown at the bottom of the ⚙ Settings menu). See [CHANGELOG.md](CHANGELOG.md) for what changed in each release.

**Next milestone, v2.0:** native, unsigned **macOS (.dmg)** and **Android (.apk)** apps from this codebase, downloadable from GitHub Releases (no app stores), plus optional **Google Drive sync** that only reaches MVPlanner's own file, never the rest of your Drive.

**Releasing:** bump `version` in `package.json`, move the *Unreleased* notes in `CHANGELOG.md` under a matching `## [x.y.z]` heading, and merge to `main`. The Release workflow tags that commit and publishes the GitHub Release with those notes.

### Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes `dist/` to GitHub Pages.
One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## For AI Agents

AI agents read [AGENTS.md](AGENTS.md) first. Reviewers follow [REVIEWER.md](REVIEWER.md) and take work from [docs/review/QUEUE.md](docs/review/QUEUE.md); the builder follows [CLAUDE.md](CLAUDE.md).

---

MVPlanner is made by [Mike Poirier](https://mvpoirier.github.io/).
