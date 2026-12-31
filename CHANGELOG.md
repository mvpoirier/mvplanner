# Changelog

All notable changes to MVPlanner. Versions follow [semantic versioning](https://semver.org): `MAJOR.MINOR.PATCH`.

## Roadmap

### v2.0 — native apps (planned)
- Unsigned **macOS app (.dmg)** and **Android app (.apk)** built from this codebase, downloadable from GitHub Releases. No app stores.
- **Google Drive sync** (optional) using the narrow `drive.file` / `drive.appdata` scopes, alongside the sync file.

## [Unreleased]

## [1.40.1] — 2026-12-31
### Fixed
- **Printed class codes and duty labels** on Chalkboard, Sunset, Blueprint and Retro Terminal could be hard to read (yellow duty writing on yellow). They now print in the same shade as on screen.
- **Dark themes printed "As on screen":** holiday names, crossed-out class codes, highlighted words and unit tags such as 1/3 were nearly invisible on their pale backgrounds. They now print in dark writing.

## [1.40.0] — 2026-12-29
### Added
- **Text size** in ⚙ Settings → Look: *Normal* or *Large*. Large makes the timetable's words about a quarter bigger, and the notes a little bigger. It is kept on each computer, not synced.
- **Big monitors:** the binder (and the Flat Grid) now grows to fill a large screen, and its words grow with it. Laptops look the same as before.
- **Small windows and 200% zoom:** a window too narrow for the binder shows the Flat Grid, with the notes behind a **Notes** button and search beside it. The binder comes back when the window is wide enough. The Flat Grid also has buttons for the previous week, today and the next week.
- **Arrow keys between lessons:** after reaching a lesson with Tab, the arrow keys move from lesson to lesson, and on to the next or previous week. After a mouse click they still turn the page.
### Changed
- **Dates are written one way** everywhere: *30 Nov*, *30 Nov – 4 Dec 2026*. The Excel export keeps *30-Nov*, like the Google Sheet.
- **Plainer words** in Holidays & overrides, the set-up window and the Events and Reminders windows. A new day off starts on today's date instead of August. On a phone the help says *Hold* instead of *Right-click*.
- **Notes** use the full width of their card.
### Fixed
- **Phone lesson editor in dark themes:** its words were pale on white. It now follows the theme, and so does the *Add* button in Notes.
- **The two binder pages stay in line** when one page has long lessons.
- **Keyboard focus** shows as a yellow outline on dark themes. The blue one could not be seen.
- **Faint words** are darker (or lighter on dark themes) in every theme: small grey words, event names, red and blue ink on class colours, and the Day A, B, C labels.
- **Blue and red ink on notes** shows in the Default look.
- **Phone:** Class View's ✕ stays at the top right, *Not placed* shows each lesson's words, and event names in the Week tab keep their first letters.
- **Screen readers** hear a name for every list and the whole of each note. The ink dots and tick boxes are easier to hit.
- **The right-click menu** stays beside the lesson in a page that scrolls.

## [1.39.1] — 2026-12-29
### Fixed
- **Last words typed in Safari** (and any iPhone browser) are no longer lost when the page closes at once. Safari drops a save that has only just started, so MVPlanner keeps those words another way and puts them back when it opens. With the passphrase lock on, up to a second of typing can still be lost there.
- **Typing without a pause** is now saved every second, not only when you stop.
- **Two copies differ, and the sync file changes again before you choose:** MVPlanner uses the file as it is when you choose. Before, *Keep this browser's* could write over the later words with no copy in Saved versions.
- **An edit made while the sync file was being checked** now reaches the file by itself. Before, it waited for your next edit.
- **Edit schedule** no longer turns a note in a free period into the lesson of the class you put there. It goes to *Not placed* in Class View, as with days off.
- **Damaged lessons in *Not placed*** are repaired instead of removed when they still have words or a unit.
- **Deleting all of a lesson's words and typing new ones** keeps its ink colour.

## [1.39.0] — 2026-12-29
### Added
- **Same course, two classes.** Put two classes side by side to see which lessons the second one is missing, and copy them across one at a time or all together. Copies go into that class's empty lessons, in course order; words already written are never changed. A copy still counts as the same lesson after you reword, bump or drag it. It is in ⚙ Settings → Timetable, Class View and phone → More.

## [1.38.2] — 2026-12-29
### Fixed
- **Class View never puts old words back.** A lesson left open there could write its old words over newer ones from another tab or your sync file. The same is fixed for an open note.
- **Class View saves as you type**, like the binder. Words were lost if the page closed before you left the lesson.
- **A note you are still typing** is saved if the page closes or reloads.
- **The last words typed** are now saved even when a tab closes at once, with several tabs open too.
- **The passphrase lock turned on in another tab:** the lock screen now says when this tab has changes that aren't saved yet, the browser asks before closing it, and *Update* waits.
- **Last year's lessons:** two different texts can no longer be taken for the same one, so *Remove all* never takes words you changed.
- **A note in a free period** no longer turns into another class's lesson when you add or remove a day off and move the lessons. It goes to *Not placed* in Class View.
- **Damaged plans** no longer give a blank page: single damaged lessons are repaired, and otherwise you can download your plans.
- **Last year's lessons, checking them:** on a phone the bar no longer covers an open lesson; messages no longer cover the bar; *Keep* and ✕ fit on a tablet and are hidden in Privacy mode; with the keyboard you carry on at the next lesson; and the bar counts lessons in *Not placed*.
### Changed
- **To plan** no longer counts today once its lessons are over. On a phone, a lesson opened from it is ready to type in.
- **Bring last year's lessons across** says when a class had no written lessons, and that lessons with a unit are left as they are. On a phone it then shows the first lesson.

## [1.38.1] — 2026-12-29
### Fixed
- **Last year's lessons in a small window:** *Keep* and ✕ on each lesson are no longer cut off.
- **Bring last year's lessons across** no longer suggests starting with a lesson that is already over today.
### Changed
- Behind the scenes: newer test tools, and changes to notes alone no longer publish the site again.

## [1.38.0] — 2026-12-29
### Added
- **To plan.** A list of the lessons with no plan yet, by day or by class, for the next one, two or four school weeks (holidays don't use them up). Click a lesson to open it and start typing. Free periods, duties, holidays and cancelled lessons are left out. It is in ⚙ Settings → Timetable and phone → More, and you can add its button in *Customise toolbar*.
- **Bring last year's lessons across.** Choose a class from another timetable on your shelf, see how its lessons line up, and put them into this year's empty lessons in order. Nothing you have written changes. They stay striped and marked *Last year* until you keep, edit or remove them, one at a time, a week at a time or all at once. Lessons that don't fit wait in Class View under *Not placed*. It is in ⚙ Settings → Timetable, Class View and phone → More. Prints and exports don't show the mark.

## [1.37.3] — 2026-12-28
### Fixed
- **MVPlanner left open overnight keeps up with the date.** The *today* highlight stayed on the day you opened it, and the phone app came back on yesterday. The highlight now follows the date, and if today's page was on screen and nobody has touched MVPlanner for 10 minutes, it moves to the new day as well.
- **Tab goes to the next lesson across long holidays.** After a break of two weeks or more it did nothing. From a row without a class (such as an empty *ECA*), it could go back to an earlier lesson of the same day.
- **The toolbar's *Full backup* button** now does the same as the one in ⚙ Settings: it counts for the backup reminder, and stays locked when the passphrase lock is on.
- **A full backup made before 7 am** in Bangkok (or early in any place ahead of London) from *Print / Export* no longer has yesterday's date in its name.
### Changed
- **Longer messages stay on screen longer**, so there is time to read them and press *Undo*.
- **Phone:** times and day names are darker and easier to read, and screen readers hear each day's cycle letter.

## [1.37.2] — 2026-12-26
### Fixed
- **The passphrase lock covers older Saved versions too.** Turning it on now locks the copies already in *Saved versions*, and removing it unlocks them. If the lock is already on, they are locked the next time you unlock MVPlanner. Copies locked with a different passphrase stay as they are.
- **Your last words are saved when you close the tab.** Saving with the lock on is much quicker, and the browser asks before closing if an edit isn't saved yet.
- **No more false *Conflict* with two tabs open.** Switching tabs just after an edit could ask which copy to keep, although both were the same.
- **Restoring a copy always counts as the newest edit**, even on a computer whose clock is a little behind, so your other computers don't show an older copy.
- **Clearer messages when something goes wrong.** *Download the kept data* works when the browser's storage is full. If a passphrase doesn't open your plans, you can download the locked copy. The right passphrase now opens MVPlanner even when the plans inside are damaged. Deleting a timetable only says a copy is in *Saved versions* when there is one.

## [1.37.1] — 2026-12-26
### Fixed
- **The Demo Timetable never replaces your sync file.** If this browser's saved plans were missing or unreadable, opening MVPlanner could save the empty Demo over a linked sync file. Your plans now load from the file instead. If the file is newer than this browser's copy, MVPlanner asks which to keep.
- **MVPlanner opens even when the saved plans are damaged.** It used to stay on *Loading MVPlanner…* or show a blank page. The damaged data is kept aside for you to download.
- **The passphrase lock only says it is on, or removed, once that is saved.** With the browser's storage full, it could say it was on while the saved copy was still unlocked.
- **Two tabs open:** if both save at the same moment, the other tab's copy always goes to *Saved versions*. Turning the lock on in one tab no longer loses an edit just made in another, and removing it is no longer undone by the other tab.

## [1.37.0] — 2026-12-24
### Added
- **The website opens without internet.** After one visit, MVPlanner opens in that browser even when the Wi-Fi is down or very slow. Online, you still get the newest version each time you open it. A tab left open while a new version comes out shows *A new version is ready* with an **Update** button, which saves your work first. The Settings menu says *opens without internet* beside the version number.

## [1.36.0] — 2026-12-24
### Added
- **Days off move lessons with their class.** Adding or removing a day off part-way through the year changes which class you have on every later day. If lessons are already written, MVPlanner now shows what would move and asks: move each class's lessons along in order, or leave them on their dates. It works in *Holidays & overrides* and *Import school calendar*, and either choice can be undone.
- **A lesson cancelled for a year group or part of a day keeps its plan in view**, with a button to move it to that class's next lesson. The plan also shows in Class View and in print.
- **Add an event on a no-school day** from the right-click menu, or with the new button on a phone.
- **Year group** for each class in *Edit schedule → Classes*. *Holidays & overrides* now offers only the year groups your classes use.
### Changed
- **Reminders and the Mac menu bar:** something that takes several periods is one reminder, not one for each period. A class whose year group is out isn't announced or shown as *Next up*. On no-school days, events with 🔔 on still remind you.
- **Search** lists an event once a day, and finds it by its place.
- **Clear lessons:** *This term* means the term of the week you are viewing, like *This week* and *This month*.
- **Pasting over a lesson** also takes off its old star, circle and strike-through.
- **Holidays & overrides** lists dates and types in plain words, and a one-day entry stays one day when you change its date.
### Fixed
- **Timetables without a morning row** showed no holiday names, and hid imported events and banners. They now use the first row.
- **Set up a new year:** removing a period and adding one could give two rows the same lessons.
- **Lines added by a 1/3** still know which lesson started them after a bump, a drag or a schedule change.
- **Themes:** event names are readable on dark pages, break notes on black rows, and the week number in Pop, Cork and other pale themes. Clock faces and digital times are no longer cut off on narrower screens.

## [1.35.2] — 2026-12-24
### Added
- **No-school days show their events and notes** on the page, on a phone, in print and in the calendar, spreadsheet and Markdown files. Tick *Skip holidays and no-school days* on an event to leave it out.
### Changed
- **Clone** shows the new year's dates, so you can change them first.
- **Backup reminder** is a slim bar above the timetable, so it no longer covers lessons.
- **Print / Export** starts from this week (or the whole year) each time it opens, says when notes from outside the year add pages, and hides the week boxes where they do nothing.
### Fixed
- **Cloned years** start on the same weekday as the old year, so a five-day cycle stays on its days. Last year's planned units stay behind.
- **Set up a new year:** the Clone Previous Year list opens in view, with the student names box first and never left ticked.
- **Markdown** lists events that sit on a lesson. **Calendar files** give every row of a replaced day its place. **Excel and CSV** keep the plan in a replaced lesson and drop the `**` marks from notes.
- **Printing:** a replaced lesson's text is centred, and the extra notes pages leave room for the holes on both sides.
- **Calendar import:** a different event on the same dates counts as New, imported events you have since edited count as Already in, events that give a length instead of an end date are read in full, and the top box ticks only new dates. Titles in Thai and other alphabets are compared properly.
- **Edit schedule** warns about events whose cycle day goes when a later change is replaced.
- **The Undo button in a message** goes once you make another change, so it can't undo the wrong one.
- **Phone headings** show just the holiday's name in a break, and keep the week number on small phones.

## [1.35.1] — 2026-12-24
### Fixed
- **Privacy Mode on a phone:** the Week tab blurs event names too.
- **Dragging notes:** the list scrolls when you drag near its top or bottom, a note never lands out of sight, and Esc (or an interruption on a phone) cancels the drag.
- **Archive** shows the day you archived a note on your own clock. Deleting a note now says so, and both messages have an Undo button.
- **Toolbar:** Undo and Redo grey out when there is nothing to undo or redo, and show ⌘ keys on a Mac.
- **Pasting** a day or week onto fewer lessons keeps the lessons in order.
### Changed
- **Seating plans, Groups and Class lists** toolbar buttons open in Privacy Mode, like the rest of Tools.
- Plainer wording in Print / Export, Flat Grid and ⚙ Settings (*Current timetable*).

## [1.35.0] — 2026-12-24
### Added
- **Print / Export quick picks:** This Week, This Month, Rest of Year or Whole Year. Binder pages open on this week instead of the whole year; Excel, calendar, archive and pacing files still start with the whole year.
- **Backup reminder:** a small card when you have written plans but have no sync file and no backup in the last two weeks. Download, link a sync file, press Later (a week) or turn it off. The switch is in ⚙ Settings → Sync & backup.
### Changed
- **Clone** asks first, and leaves student names, seating plans and saved groups in the old year unless you tick the box to keep them. *Clone Previous Year* in the setup wizard does the same, and no longer brings last year's notes, events and schedule changes with it.
### Fixed
- **Phone headings:** "Week 19 of 44" and the Day tab's second line are no longer cut off.

## [1.34.4] — 2026-12-24
### Fixed
- **Calendar export (.ics):** a cancelled lesson shows the event that replaces it, not the class. Events and notes on breaks are included, with the event's place.
- **Markdown archive:** break notes and events are included.
- **Notes from before or after the school year** are in print, Excel, CSV, Markdown and web page exports, in their own section at the end.
- **Import school calendar:** repeating events come in on all their dates in the school year (only the first came in before). Anything that repeats in a way MVPlanner can't follow is named. An event ending at midnight no longer covers the next day. One tick box now ticks or clears every date.
- **Edit schedule:** the preview warns you, with dates, when a later schedule change will be replaced. Editing a date where a new cycle starts again keeps that cycle.
- **Older weekly notes** stay in their own week in time zones behind UTC, saved versions count every note, and search shows a single day as one date.

## [1.34.3] — 2026-12-24
### Fixed
- **Long note lists:** notes keep their full height and the list scrolls, instead of squashing and cutting off the words. In a narrow panel the class sits above the words.
- **Dark themes (Midnight, Chalkboard, Retro Terminal):** yellow notes and sticky notes have dark ink, so they can be read.
- **Phone Week tab:** a cancelled lesson shows the event with the class crossed out.
- **Old to-dos** keep the order you gave them when they become notes.
- **Wording:** "tasks" is gone from the clone message and the phone's Privacy row, and the privacy message says Tools when Tools is open.

## [1.34.2] — 2026-12-24
### Fixed
- **Passphrase lock:** leaving or hiding the tab at the lock screen no longer replaces your saved plans with the demo.
- **Two MVPlanner tabs:** open tabs now keep in step. An edit in one shows in the others, a tab with no edits never saves, and an old tab can no longer put its older copy back. If two tabs change at the same moment, the other copy is kept in Saved versions. Turning the passphrase lock on in one tab locks the others.
- **Slow loading:** leaving the page before your plans have loaded no longer saves the demo over them.

## [1.34.1] — 2026-12-15
### Fixed
- **Search** now finds notes written before the first week or after the last week of the school year.
- **Notes and weeks:** a note is placed in the week of the day you wrote it on your own clock (early Monday no longer lands in the week before in time zones ahead of UTC). Clear lessons' *This week* now covers Saturday and Sunday notes too.
### Changed
- **Plainer wording:** download messages (Excel workbook, spreadsheet, calendar file, offline copy), *Full backup (.json)*, *From week / To week / Paper size*, "1 RESULT", "lock your timetables in this browser", UK spellings, and old menu names (☰, Weekly notes, Binder Shelf, More → Sync) updated to the current ones. The README now matches (E shortcut, Sync & backup, Notes).

## [1.34.0] — 2026-12-15
### Changed
- **Notes can be rearranged.** Drag a note by the ⠿ grip on its left (mouse or touch); a blue line shows where it will land. Your order is kept, and new notes still go to the bottom.
- **Tidier note cards.** Each note is at least two lines tall so the icons never overlap. The class (e.g. "13 PHY") is now a small pill in the top right corner, and the archive and delete icons are replaced by one ✕ that asks **Archive** or **Delete**.

## [1.33.0] — 2026-12-15
### Changed
- **Privacy mode is off by default and hides by itself while menus are open.** Plans blur while Tools or the ☰ App menu is open and come back when it closes. **H** or the eye button still forces privacy on until you turn it off (pressing H while a menu has hidden plans keeps them hidden after it closes). The "no use" timer now defaults to Off, and plans are no longer left hidden after Tools closes. Settings: "Hide while Tools or the App menu is open". Earlier saved privacy choices reset to these defaults.

## [1.32.1] — 2026-12-15
### Fixed
- **Undo and Redo keys** no longer undo your last edit behind an open window (paste prompt, Class view and so on).
- **Phone and tablet:** copy and paste messages say "hold" instead of "right-click", and no longer mention ⌘Z or Ctrl+Z.
- **Paste shortcut** still pastes your copied lesson when the browser refused to put it on the system clipboard.
- **Phone Day view** shows the Now marker on a lesson replaced by an event, like the desktop.

## [1.32.0] — 2026-12-14
### Removed
- **To-dos and the Board.** Everything in the Notes panel is now a plain note. There is no tick box, no *To do only* or *Due this week* filter, no drag-to-prioritise, no Board (also gone from the toolbar choices), no 🔔 badge on lessons and no to-do line in reminders. The lesson menu and the phone lesson sheet no longer offer *Add a to-do*.
### Changed
- **Your old to-dos became notes** the first time a file opens (also from sync files, backups and Saved versions): same words and class; a due date is added to the words, for example *Mark tests (due Thu 17 Dec)*; ticked to-dos stay in the Archive. Notes keep their class colour, class filter, categories, ink, Archive and ↩ Put back. Nothing is deleted from your file.
- **Move plan to next lesson**, bumps, schedule changes and drag-moving a lesson no longer carry to-dos along (there are none). The phone Notes tab no longer shows a to-do count.
## [1.31.0] — 2026-12-14
### Added
- **Seven more toolbar buttons** to choose in Customise toolbar: **Seating plans**, **Groups** and **Class lists** (each opens Tools on that tab), **Go to today**, **ID cards** (opens Print / Export on the ID card), **Undo** and **Redo**. Your current toolbar is unchanged.

## [1.30.6] — 2026-12-14
### Fixed
- **Paste day or week** no longer drops a written lesson when the day you paste onto has fewer lessons of that class: the lesson goes into the next free one.
- **Privacy Mode** no longer shows a replaced lesson's event title when you hover over it.
- **Student names:** opening a fresh demo no longer wipes the names saved for your other timetables, and *Delete all timetables* now forgets every deleted timetable's names. Old absent names are also cleared when the app starts.
- **Clear lessons** leaves notes typed in Lunch rows alone, like Break notes.
- **Saved versions** counts Break and Lunch notes as notes, not lessons.
- **Mac sync:** the linked file is no longer re-written every time the app opens.

## [1.30.5] — 2026-12-14
### Changed
- **Modern notes with a class take that class's colour** from the planner (the whole card, like a to-do). Notes with no class stay yellow, or the note colour you picked.

## [1.30.4] — 2026-12-14
### Fixed
- **Reminders:** the "Next reminder" line now counts events set to *Always remind me* and lessons with a to-do, like the real reminders do.
- **Reminder text** no longer says a timed event's time twice ("Drill 10:40 at 10:40").
- **Random range:** big numbers show with commas on the buttons and in the draw count.
- **Coin flip:** muting during a flip now silences the result sound too. The Timer's *Test sound* still plays when muted (it is a volume check), and its tooltip says so.
- **Setup wizard** starts at step 1 with a fresh timetable each time you open it again.

## [1.30.3] — 2026-12-14
### Fixed
- **Board in dark themes (Chalkboard, Midnight…):** cards and fields on the Board are light with dark text again, so they can be read.
- **Retro Terminal:** the Today tab is readable.
- **Dark themes:** late due dates and the week number in the corner are easier to read.
- **Now marker:** a Replace event (like an assembly) that is happening now shows the Now marker, the chip no longer gets cut off in a narrow lesson column, and nothing of it shows in browser Print.
- **Narrow windows with the Wide period column:** break names and times stack instead of being cut off.

## [1.30.2] — 2026-12-14
### Fixed
- **Move plan to next lesson no longer loses the year's last lesson.** When the class has no later lesson free, that lesson goes to Class View under “Not placed”, and the toast says so. A replaced lesson that only has a to-do attached can now be moved too, and the to-do goes with it.
- **Sync conflict, “Keep this device's copy”:** the other copy is saved in Saved versions first, so neither choice can lose work.
- **Privacy mode now hides hover tooltips** on timetable cells, which used to show break notes, events and lesson text.
- **Absent names** are kept for one day only and are forgotten when their timetable is deleted. Picked names go with the timetable too.
- **The sync file no longer carries your Mac user name** (`/Users/<name>/…` is saved as `~/…`).
- **Clear lessons (All classes) leaves break and lunch notes alone.**
- **Edit schedule warns** when events repeat on cycle days the new cycle does not have.
- **Saved versions list** now counts to-dos and events, and counts break notes as notes, not lessons.
- Privacy mode help says Printing, exports and Full backup are not affected.

## [1.30.1] — 2026-12-14
### Changed
- **Modern notes are yellow by default** and you can pick the note colour (swatches or any colour) under ⌄ beside Notes → Modern. The class colour stays as the stripe down the side; to-dos keep their class colour.

## [1.30.0] — 2026-12-14
### Changed
- **Notes and Tasks are one feature, called Notes.** The Notes | Tasks switch is gone: one list shows your notes first and your to-dos below, both in the same flat **Modern** look (class colour down the side; sticky notes, tilted or straight, and a list are still choices under the ⌄ beside Notes), with an **Everything** dropdown (Notes only, To do only, Due this week, each class or category with its count). **+ Add**, **Board** and **Archive** are always at the bottom of the panel, on the desktop and on the phone.
- **Notes no longer belong to a week and there is no pinning:** a note shows every week until you archive it (📥) or delete it (🗑). Ticking a to-do archives it. The **Archive** (was *Done*) holds both, each with ↩ Put back.
- **Any item can have a tick box, a class and a due date.** A note can become a to-do and back when you edit it. Something due on a class's lesson still shows the 🔔 badge there and in the reminder.
- **Phone:** the Tasks and Notes tabs are now one **Notes** tab (Day, Week, Notes, More).
- The toolbar's *Tasks board* is now **Board** (your to-dos, one column per class).
### Notes for your data
- The first time a file opens, your old weekly notes and pinned notes are moved into the new list: pinned notes and this week's notes stay shown, and notes from earlier weeks go to the Archive, so nothing is lost. The old data stays in the file, and doing it twice never makes copies. Print, Excel, archive exports, Search and *Clear lessons* use the week each note was written.


## [1.29.2] — 2026-12-11
### Changed
- **Binder print for double-sided printing:** the first page printed is now a blank front, so each week's Mon–Wed sits on its back and every spread in the binder pairs Mon–Wed on the left with Thu–Fri and Notes on the right.
- **Taller rows in print:** the rows now fill the whole A4 or Letter page (before, a strip was left empty at the bottom), with AM and ECA given the biggest share. Screen is unchanged.

## [1.29.1] — 2026-12-10
### Fixed
- **Pasting a day or a week** now keeps each lesson in the same position among its class's lessons, even when an earlier lesson of that class is empty (before, the later lessons moved up).
- **The Now marker on Thursday and Friday:** the right-hand page now shows the "NOW · minutes left" chip in the lesson, so the default look marks the lesson happening now on every day.
- **Narrow windows (about 820 to 1100 px wide):** the search box no longer sits under the toolbar icons (below 900 px it shrinks to a magnifier that opens as you click it), and the slim period column keeps enough width for break names, break times and the last time.
- **Events at a set time that replace a lesson:** the reminder now comes at the event's own time instead of at the start of the lesson.
- **Random range:** numbers beyond ±1,000,000 now show a note, and the labels show the limits actually used. Switching between Keep numbers and Remove numbers starts a fresh draw, so "picked" and "left" add up.

## [1.29.0] — 2026-12-10
### Added
- **Right-click a lesson for a full menu** (hold a lesson on a phone): Edit, Copy, Paste, Copy the whole day, Copy the whole week, Bump, Plan a unit, Add a task due this lesson, Add event, No reminder and Clear.
- **Copy and paste lessons.** Copy one lesson, a whole day or a whole week and paste it somewhere else, from the menu or with ⌘C / Ctrl+C and ⌘V / Ctrl+V on the selected lesson. A day or week pastes class by class, in order. Pasting onto a lesson that already has words asks **Add below**, **Replace** or **Cancel**; empty lessons paste straight away, and Undo puts everything back.
- **Drag a lesson** onto another lesson of the same class to move it, or to swap the two. Tasks tied to a lesson move with it.
- **The phone's lesson editor shows formatting as you type:** bold looks bold and highlight looks yellow, with no asterisks or equals signs. What is saved is unchanged, so the binder, print and sync work as before.
- **Customise toolbar** (computer only): right-click the toolbar, or ⚙ Settings → Look → Customise toolbar…, to tick buttons on or off and drag them into order (arrows work too). Up to eight fit the row; Settings always stays, last. New buttons to choose from: Themes, Timer, Random pick, Tasks board, Sync file, Holidays & overrides, Saved versions, Copy this week, Full backup and Set up a new year. Your layout is saved on each computer, **Reset** puts the starting set back, and keyboard shortcuts keep working for buttons you take off.
### Changed
- The toolbar now starts with eight buttons: Privacy, Tools, Class View, Events, Reminders, Print / Export, **Edit schedule** and Settings.
- **Every window and the ⚙ Settings menu follow your theme**, on light and dark themes alike (no more white windows on Midnight or Chalkboard).
- **Plain names:** "Set up a new year" (was the setup wizard), "Print / Export" (was Export & Print Studio), "Full backup" (was Full Workspace JSON Archive), and plainer names and descriptions for each Print / Export format.
- The Class View toolbar icon is now a graduation cap, so it no longer looks like a to-do list.
- Setting up a new year: the NIST preset is still first but no longer marked "Recommended".
### Fixed
- **Privacy mode now hides the Tasks tab** on the website and Mac app. Before, tasks stayed readable while plans were hidden.
- Phone: the pin and bin buttons no longer sit on top of a note's words, and the demo note no longer says "Hover".
- README: the current version line was out of date.

## [1.28.0] — 2026-12-09
### Added
- **Privacy mode** for the projector: press **H** or the new 👁 eye button (first in the toolbar, top bar on a phone) to blur your lesson plans, unit tags, tasks, notes, break notes and events. Class names, colours, times and duty bars stay, and printing is not affected. A small "Private · plans hidden" pill shows while it's on; press H, the eye or **Show** to bring plans back.
- **Hides by itself** after 2 minutes with no mouse, keyboard or touch use (Off, 1, 2, 5 or 10 min), and whenever Tools opens. Both can be changed in the privacy settings: right-click the eye, the pill's ⚙, ☰ Settings → App → Privacy mode, or More on a phone. **Start hidden** keeps plans hidden every time MVPlanner opens. Settings stay on each device.
- While hidden, double-click, Enter and right-click on a lesson, the Notes and Tasks panel, search results, and windows that show plans (Class View, Events, Reminders, Print / Export, Edit schedule, Saved versions) are blocked with a short "press H" message; a lesson being typed is saved and closed. Reminder pop-ups and the Mac menu bar leave out your lesson notes while plans are hidden.

## [1.27.0] — 2026-12-09
### Added
- **Edit with the keyboard.** Tab to any lesson, break or sticky note and press Enter to edit it; Esc puts you back on the same lesson. Enter on a task edits it too. Screen readers hear each lesson's day, period, class and plan.
### Changed
- **Clearer focus and labels:** everything you can Tab to shows a blue ring, the delete buttons on notes and tasks appear when you Tab to them, and icon buttons (Undo, Redo, week arrows, cover colours, saved timers) have names. Search announces its results, and messages are read out reliably.
- **Easier to read:** red ink, small hints and the Linen title are darker; a class colour you pick by hand gets readable text (and light ink on a dark colour); tinted themes such as Sunset darken a light class colour's lettering ("LUNCH" on yellow).
- **Bigger targets:** Undo, Redo and the sync pill are taller, and the Tasks and Notes buttons on a phone are finger-sized. The Tasks Board uses larger text, and hides the drag hint on touch screens.
- **Phones:** Class View, Edit schedule (classes, "Paint with", changes) and the Timer set-up fit a phone screen. The Week tab shortens long duty names ("DUTY LIB…") instead of cutting both ends.
### Fixed
- ⌘K / Ctrl+K no longer jumps out of an open window into the search box.
- The "Clear this lesson?" prompt, the Notes look menu and the title menu keep Tab inside, and the page's letter shortcuts no longer fire behind the Notes menu.
- Short windows and 200% zoom: the binder keeps a readable height and the page scrolls.
- **Phone:** the lesson sheet's "Clear this lesson?" stays on screen; Bold, Italic and list buttons keep your selection on a touch screen; the Day tab's "tasks due this week" opens Tasks (the note opens Notes) and counts the same tasks as the Tasks filter.
- Class View's "Not placed" heading says the lessons had no room "after a bump or a schedule change".

## [1.26.1] — 2026-12-09
### Changed
- **iPhone:** the Sync file panel now says plainly that no iPhone browser can keep a file linked, and shows how to open and save the sync file by hand from iCloud Drive, Google Drive, OneDrive or Dropbox (instead of telling you to use Chrome). Chrome, Edge and Firefox on an iPhone are named correctly, not "Safari".
- **Clearer sync messages:** "the website" now reads "the web browser" everywhere; phone messages say "this phone", and the conflict hint points to the sync pill (or the cloud on a phone). A locked sync file says where the passphrase lock is (⚙ Settings → Active binder → Passphrase lock).
- **Conflicts:** while a conflict waits, the Sync file panel shows an amber "Waiting: choose which copy to keep" instead of a green tick, says which copy is newer (a cloud app may have put back an old one) and marks it "(newer)" on its button.
- **Phone-first setup:** when the web browser on a computer isn't linked yet, the panel says how to link it.
### Fixed
- **Wrong passphrase:** opening a locked sync file with the wrong passphrase now shows a clear message instead of an empty error.
- **Saving the sync file by hand** (iPhone, or browsers without automatic sync) keeps the list of linked apps, so the computer no longer asks "Is this the right file?".
- **Class View:** when a class has lessons that are not placed, it opens at the top so you see them, and the note says they had no room "after a bump or a schedule change".

## [1.26.0] — 2026-12-09
### Added
- **Timer sound on or off.** A 🔊 Sound on / off button next to the running timer (and a *Timer sounds* box in its setup) silences every timer chime on this device; the messages still show. *Long alarm when time's up* now says what turning it off does (one short chime instead).
### Fixed
- **Saved seating plans and groups keep their name.** *Update "Term seats"* used to rename the plan to today's date.
- **Timer:** + 1 min never repeats a warning that has already sounded, and *Skip stage* announces the next stage straight away (also while paused) instead of chiming later on Resume.
- **Random → Names:** Reset clears the last name on the Wheel and turns the Board's tile back over. One student on the Wheel reads the right way up, long names are shortened, and a full-screen Board with 40 names keeps Go on screen.
- **Show big** (groups and seating) scrolls when a big class doesn't fit, with smaller text for more than 8 groups.
- **Printed groups and seating plans** cross out students who are absent today.
- **Reduce motion:** with it turned on in your computer's settings, the Wheel turns briefly, the Board lights only the picked tile, and the sync dot stops pulsing.

## [1.25.2] — 2026-12-08
### Fixed
- **Binder pages never run off the bottom.** A timetable with 5 or 6 periods used to lose its last rows on US Letter (and with 6 on A4); the rows now shrink to fit the page. Timetables that already fit print as before.
- **Unit tags print.** "U2 L3" shows on printed binder pages, and the pacing sheet has a Unit column (print, Markdown and CSV).
- **Pacing sheet:** school holidays show as one row between lessons, the title, file name and message use the class code (not its id), and the heading colour is checked and gets readable text.
- **ID cards:** the dashed cut line now sits on the card's edge, so cutting on it gives exactly the size you chose. The summary says how many sheets your copies need (8 bank-card-size cards fit on one A4 sheet).
- **Excel:** the Grid sheet shows class codes (Y10 PHY) instead of internal ids for classes added in the app. CSV files open in Excel with dashes, bullets and emoji intact.
- **Calendar file:** a duty in a break or lunch uses that break's own times (not always 11:45–12:30).
- **Export Studio:** the summary line describes what each format makes, instead of always talking about duplex binder pages.
- Weekly notes print with their formatting, and long words or links wrap instead of being cut off. The offline archive uses readable text on dark class colours.

## [1.25.1] — 2026-12-08
### Changed
- **Clearer wording everywhere.** Menus use sentence case (*Edit schedule*, *Import school calendar*, *Binder cover*), while names like **Class View** keep their capitals; the sync panel is the **Sync file** panel everywhere. No more "AES-256-GCM" on screen (the passphrase lock just says it locks your timetables), "teaching weeks" in full, and "an MVPlanner tab".
- **Shortcuts match your computer.** Every "… to undo" message and the Undo / Redo buttons show Ctrl+Z and Ctrl+Y on Windows (⌘Z and ⌘⇧Z on a Mac). The editor's tooltips say Ctrl+Enter and Ctrl+Backspace on Windows, and search shows Ctrl+K.
- **Demo Timetable help notes** point to where things are now: Extras ▾ → Plan a unit, P to print, and ⚙ Settings for the school calendar and the setup wizard.
- The sync hint names Google Drive alongside iCloud, OneDrive and Dropbox.
- README brought up to date (7-format print and export studio, bindings and title styles, Bump's three choices, plain words instead of technical ones).
### Fixed
- **Startup check (Mac app):** opened from the menu, it stays open until you close it (only the launch check closes itself). **Allow all** counts the sync file and file access as one, and the heading no longer says "Checking…" once the checks have finished.
- **Mac app:** the sync file in your cloud folder's MVPlanner folder is always found, even with dozens of other .json files there.

## [1.25.0] — 2026-12-08
### Added
- **Edit a task's class and due date.** Double-click a task (tap on a phone) to change its words, its class or category, and its due date. A class task due on a day that class meets is tied to that lesson.
### Fixed
- **A task's 🔔 badge and reminder now move with its lesson.** Bumping a lesson along, ↪ moving a replaced lesson's plan to the next lesson, or editing the schedule from a date takes the task with it, and its due date changes to match. If the lesson drops off the end of the year, the task keeps its date.
- **A task only shows on its own class's lessons**, never on another class's lesson in the same slot.
- **Cloning to a new year starts with no tasks, pinned notes or events** (your task categories are kept). Before, last year's to-dos and pins came along.
- **Deleting a timetable now says so, with an Undo button**, and saves a "Before a delete" copy in Saved versions first.
- The add-task form only promises a 🔔 badge and reminder when that class has a lesson on the chosen day; otherwise it says there isn't one.
- Unticking a task straight after ticking it leaves it where it was, instead of moving it to the top.
- The task-done toast shows Ctrl+Z on Windows (⌘Z on a Mac).
- Restore from JSON backup no longer shows stray backticks around ".json".

## [1.24.1] — 2026-12-08
### Changed
- **Clearer sync icon on the phone:** the small dot at the top is now a cloud with a word under it: green **Synced**, amber **Saving…** or **Reconnect**, red **Check sync**, or a crossed-out **Not synced**. Tap it for the Sync File panel.
- Sync messages on a phone say "this phone" and point to the sync icon at the top (not a button "bottom right").
### Fixed
- **An older sync file can no longer replace newer work when MVPlanner opens.** If a cloud app puts back an old version of the file, you're asked which copy to keep (and the copy you replace is kept in Saved versions), instead of the older copy loading silently.
- **No false "older copy" warning from clock differences:** a computer whose clock runs a few seconds behind another's no longer stamps its edits as older than the copy it loaded.
- **Locked sync file on the website:** if you open a passphrase-locked sync file before turning on the lock, turning on the same lock now opens it straight away.
- **Opening a sync file over the untouched Demo** no longer uses up one of the Saved versions slots.

## [1.24.0] — 2026-12-08
### Changed
- **Slimmer binder pages.** The period column on the left page is now one slim column: the period name in the middle, the start time top right and the end time bottom right (with a second, bracketed end time underneath for a different bell schedule). Choose **Period column: Slim / Wide** in the theme editor's Periods & times to go back to the old two columns.
- **The right page has no period column.** Thursday and Friday are now exactly as wide as Monday to Wednesday, and Notes and Tasks get the space it frees.
- **One header row.** Each day shows its date with a coloured **Day A / B / C** pill underneath. The DEMO, DATE and DAY labels and the (A17) counts are gone, and the week number (*Week 17 of 44*, with its progress bar) sits in the top-left corner.
- **Today's column** has a thick dark outline instead of the orange one (a light one on dark themes).
- **Title, sync and settings.** The timetable's title moves to the top left. The sync pill sits at the top of the right page, and **⚙ Settings** at the end of the toolbar opens the menu, so the floating ☰ button is gone in the binder view. Undo and redo stay at the bottom right.
- Printed binder pages use the same layout.

## [1.23.0] — 2026-12-08
### Added
- **Notes in breaks and lunch.** Double-click a break or lunch on the timetable and type a quick reminder, such as "Meet Sam re: coursework". Enter saves it and Esc cancels. Tap 🔔 in the box to be reminded when the break starts, even if that kind of reminder is off. If you have a duty there, the note sits beside it. Long notes are cut short with "…": hover to read all of it. On the phone, break rows now always show, so you can tap one to write a note.
- **Events.** Right-click any lesson, free period or break and pick **📅 Add event here…**. Events aren't tied to a class: each one lands on whatever is in that slot that day.
  - **Repeats:** Once (one day or a few days in a row), Pick dates, Weekly (chosen weekdays, every 1–4 weeks) or Cycle day (for example every B and F day). Weekly and cycle-day events skip holidays.
  - **Where in the day:** one or more periods or breaks, the whole day, or a clock time (it lands on the row covering that time, for example "🔥 Fire drill 10:40" in P2).
  - **The lesson underneath:** *Keep it* shows a coloured chip on top of the lesson. *Replace it* means the class doesn't happen: the slot is hatched in the event's colour, the lesson's plan is kept, **↪ Move plan to next lesson** moves it on, and Bump skips that slot.
  - **Details:** an icon, a colour, an optional place, and **🔔 Always remind me**. An event at a clock time gets its own reminder at that time.
- **📅 Events list** (toolbar button next to the bell, key **E**, ☰ → Events, or phone → More → Events): every event, soonest first, with Coming up and Past. Click one to edit it, or delete it. For a repeating event you can delete **just that day** or all of it.
- Events and break notes print, show in search, and appear in the phone's Day view, lesson sheet and Week view (a coloured dot).
- The Demo Timetable shows a break note, a fire drill, a parents' meeting on a break and an assembly that replaces a lesson.

### Changed
- **Old event banners and weekday rules are now Events.** Your "Event banner" holidays and recurring weekday rules show in the 📅 Events list with everything else, and are no longer added from ☰ → Holidays & Overrides, which now opens Events for these. They stay as they were until you edit one, so older copies of the app still see them. Editing one turns it into a normal event.
- **Right-click on a lesson** now opens a small menu: add an event, edit the events there, write or remind a break note, and **🔕 No reminder here** (what right-click used to do straight away).
- A lesson cancelled by an event or a partial-day block no longer sends a reminder for the class: it reminds you of the event instead.

## [1.22.2] — 2026-12-08
### Fixed
Fixes from the themes playtest (reviewer report 13):
- **Typing in a lesson on a dark theme** (Midnight, Chalkboard, Blueprint, Retro Terminal) now shows your writing: the editing box is dark, so light ink doesn't vanish on white.
- **+ New theme** while one of your own themes is in use now makes a new copy instead of overwriting yours when you save.
- **Printing a dark theme "As on screen" with background colours off** no longer prints white text on white headers.
- **Readable headers, labels and breaks:** every theme's header rows, period labels, break text and today's day and date are kept readable (at least 4.5:1), on screen and in print. This fixes, for example, today's header on School Colours and the cycle-day row in Light print on Chalkboard, Blueprint and Retro Terminal. Two dark school colours also stay readable.
- **ID card:** the corner label stays readable on dark theme headers, the preview shows the theme, and the card and Pacing Sheet print on **US Letter** when you pick it.
- **Print fonts:** binder print uses the theme's heading font for day names, period labels, class names and NOTES, like the screen.
- **Dark themes:** highlighted text, links and blue or red ink on pastel sticky notes stay readable; page turns flash less.
- **Theme editor:** unticking a theme's extras (special title, lines and notes) can now be undone with the same tick box. The Themes picker fits short screens and 200% zoom better.
- A theme file with no colours is refused on import, and a font that fails to load is no longer saved as broken.

## [1.22.1] — 2026-12-08
### Fixed
- **No more false "Conflict" on the phone.** Adding things on a phone could show the sync warning even though no other device had changed the file, because Google Drive changes the file's "last changed" time by itself after it uploads. MVPlanner now looks at the save stamp inside the file: if it's still the copy this device last saved or loaded, it just saves. You're only asked which copy to keep when another device really did change the file. This applies to the website and Mac app too.

## [1.22.0] — 2026-12-08
### Added
- **Periods & times** in the theme editor (☰ → Look → Themes… → Edit): choose how the period column, bell times, breaks and the *Now* marker look. Every part can be switched on or off.
- **Eight quick picks** to start from, then change anything: **Quiet classic** (the default), **Clear & friendly**, **Bold badges**, **Digital clock**, **Timeline**, **Departure board**, **Clockwork** and **Planner ink**.
- **Label styles:** Classic, Name + times, Badge, Timeline, Digital clock (Paper, Watch or Dark screen), Departure board (light or dark), Clock face and Planner ink (handwritten).
- **Period names** as typed, *Period 1* or just *1*. Show or hide start, end, late finish (the time in brackets) and length; leading zero (08:50).
- **Period colours:** off, theme, rainbow, cover colour or your own colour for each period. **Row heights by period length** (longer lessons get taller rows, same page size).
- **Breaks:** band, striped, dashed or line, with their times, ☕ 🍎 icons and a countdown during the break.
- **Now marker** (screen only): outline (solid, dashed, glow, pulse), time label (minutes left, ends at, or a mm:ss countdown) as a chip, ribbon, digital clock or handwritten note, in the lesson or the period label, a progress bar, ring, sweep or line, colour (theme, red, class or your own), amber in the last 5 minutes, and **Next up** on the next lesson.
- **Three new built-in themes:** **Digital Clock**, **Departure Board** and **Clockwork** (18 in all).
- **Clock format** (Edit schedule → Clock): **13:45**, **1:45** or **1:45 pm**, for each timetable. Used by every theme, on screen, on the phone, in print and on the ID card.
### Changed
- The default look (Quiet classic) shows breaks striped with their times, and marks the lesson happening now by outlining its period label with the minutes left. Pick another quick pick, or switch parts off, to change it.
- The phone view uses the same period styles, names, clock format and Now marker, so the website, Mac app and phone match. Printing uses the label style and clock format too (dark screens print on paper unless you print *As on screen*).

## [1.21.1] — 2026-12-07
### Fixed
- **Which Google account is my sync file in?** Google Drive for desktop keeps one folder per Google account, and the sync file can easily end up in the wrong one, giving two separate files that never see each other's changes. The Mac app now names the account wherever it says where the file is: the Sync File panel and Synced pill (*Saved to Google Drive (you@school.org)*) and the startup check. It signs the file with this, so the website and phone show the same account once they open it.
- **Warning for a likely wrong file:** if the website or phone opens a sync file the Mac app has never saved, although it has seen the Mac app's file before, it says so (a message, and *Is this the right file?* in the Sync File panel) and names the account the Mac app uses, with **Unlink and pick again** or **It's the right file**.
- **Setup steps name the account:** the phone steps explain that the file picker shows one Drive per Google account and which one to pick (the Mac app's account, once known). The website's steps say the same.

## [1.21.0] — 2026-12-07
### Added
- **Tools → Random:** a new tab for random choices, with **Names**, **Dice**, **Range** and **Coin** along the top. **Names** is the picker that was called Select (Quick, Wheel and Board, unchanged).
- **Dice:** roll 1 to 6 dice with 4, 6, 8, 10, 12, 20 or 100 sides, or type any number of sides from 2 to 1000 (**x**). Six-sided dice show dots; the others show their shape and number. More than one die shows the total (5 + 4 = 9), and the last 10 rolls are listed under it (**Clear history** empties the list).
- **Range:** pick a whole number from **a** to **b**. **Include a and b** lets the ends come up; **Leave a and b out** picks only the numbers between them. **Keep numbers** lets a number come up again; **Remove numbers** means no repeats until **Reset**. Pick **1, 2, 3 or 5 at a time**. **1 to class size** fills in 1 to the number of students in the class. For ranges up to 100, a board of the numbers crosses out each one as it's picked and highlights the latest; the order they came up is listed, and **Copy order** copies it.
- **Coin:** flip heads or tails, with a running count (**Reset count**).
- Random has **sound on or off**, **Full screen** for the class, and the **space bar** rolls, picks or flips. Settings, drawn numbers and the last rolls are kept on each device.
- **Saved timers sync:** timers you save by name in Tools → Timer are now kept with your timetables, so the website, the Mac app and the phone share one list (and they're in backups). Timers saved on a device before this version join the list the first time you open the Timer tab there.
### Changed
- Tools tabs are renamed and reordered: **Classes** (was Class lists) · **Seating** (was Seating plan) · **Groups** · **Random** (was Select) · **Timer**. The tabs scroll sideways if they don't fit.
- On a phone, the class list in Random → Names, Seating and Groups sits above the wheel, board or tables instead of beside them, and the wheel fits the screen.
- Update the Mac app too, so it shows the synced timers (older versions keep them in the sync file but don't show them).

## [1.20.0] — 2026-12-06
### Added
- **New phone view:** on a phone in portrait (or installed on the home screen), MVPlanner now fills the whole screen like an app instead of showing a small phone frame with big margins. The header holds ☰, a sync dot (green = synced; tap it for the Sync File panel) and **Today**. Android's status bar takes the header's colour.
- **Five tabs at the bottom:** **Day**, **Week**, **Tasks**, **Notes** and **More**. The phone remembers the last tab you used.
- **Day:** the lesson happening now has an outline and a *NOW · 21 min left* tag with a progress bar. Empty and free slots shrink to one line (no more *Tap to add note…* in every lesson), so a whole day fits on screen. Swipe left or right to change day (it carries on into the next or previous week). A strip at the top shows this week's first note and how many tasks are due this week.
- **Week:** the whole week as a small grid, like a mini binder page. A dot marks a lesson with a note, a red mark a task due, and a red line the time now. Tap a lesson to open it, tap a day name to open that day, swipe to change week. This week's notes are listed underneath.
- **Lesson editor sheet:** tapping a lesson slides an editor up from the bottom (before, the editor opened below the frame, off screen). It has the binder's tools: bold, italic, strikethrough, highlight, bulleted and numbered lists, ★, circle, black / blue / red ink, Bump (the same three choices), Unit, → Notes, clear (asks first), undo and redo, plus **Tasks for this lesson** with *+ Add a task due this lesson*. Close it with Done, ✕, by tapping outside or by swiping the handle down.
- **Tasks and Notes tabs** use the same Tasks and Notes as the binder (v1.18.0), larger for fingers. On a phone, one tap edits a note or task, and the pin and delete buttons always show (phones can't hover).
- **More:** search, Classroom tools (picker, timer, groups, seating plans, class lists), Class View, Reminders, Edit schedule, Print / Export, Theme, Sync file (with the Synced pill), Phone layout and the full ☰ menu, so the phone can do what the website and Mac app can.
- **Themes on the phone:** the phone view now uses your timetable's theme (header, paper, fonts and how class colours are drawn), the same as the binder.
### Changed
- The old phone view and its editor are gone. Landscape on a phone still shows the binder (☰ → Phone layout, or More → Phone layout, to lock it).
- Messages such as *Lesson cleared* show above the tabs on a phone.

## [1.19.0] — 2026-12-06
### Added
- **Sync on your Android phone:** open MVPlanner in Chrome on the phone, then ☰ → Sync & backup → Set up sync file → **Open existing sync file**. The file picker shows the Google Drive, OneDrive or Dropbox app, so you pick the same `mvplanner-workspace.json` your computer and Mac app use (iCloud Drive doesn't work on Android). Changes save there automatically, and switching back to MVPlanner loads changes from your other devices. The Sync File panel on a phone explains each step.
- **Three link badges:** the sync file now records the **web browser**, the **Mac app** and the **phone** separately (before, a phone counted as the website). The Synced pill shows one icon for each app that uses the file (globe, laptop, phone), with the one that saved last bright. The tooltip and Sync File panel say, for example, *Linked: web browser + Mac app + phone*, list when each one last saved and which are *not linked yet*, with a tip on how to link the missing one.
- The **Synced pill shows under the phone view** too; tap it for the Sync File panel.
- If the phone's browser can't keep a file linked, the panel offers **Open sync file** and **Save to sync file** buttons instead (Open asks first and keeps what you had in Saved versions).
### Changed
- Labels say *Web browser (Chrome)* instead of *Website (Chrome)*, to match *Mac app* and *Phone*.
- Update the Mac app too: older versions of the Mac app don't know about the phone badge and drop it when they save.

## [1.18.0] — 2026-12-05
### Added
- **Tasks:** the right-hand panel has a **Notes | Tasks** switch (the small grey number is how many tasks are open). Tasks are not tied to a week: each one stays until you tick it off.
- Tasks are **grouped by class** in your timetable colours, then **your own categories** (for example Admin or Marking, each with its own colour), then **Other**. A task added without a class or category goes into Other. The dropdown at the top shows all classes, *Due this week* or one class or category (with how many are open), and has **+ New / edit categories…** (rename, recolour, delete; a deleted category's tasks move to Other).
- **Order is the priority:** drag ⋮⋮ to move a task up or down, or into another class. New tasks go to the top. Double-click a task to edit it; hover for the trash can.
- **Add a task** (bottom of the panel): type it, pick a class or category and, if you like, a due date: the class's next lesson, the lesson after, or any date (Today and Tomorrow for categories).
- **Lesson badges and reminders:** a class task due in a lesson shows a small 🔔 badge across the bottom of that lesson (red if late). Click it to see that class's tasks. That lesson's reminder names the task, and it always reminds you, even if reminders for that class or lesson are switched off. Badges don't print.
- **Done archive:** a ticked task greys out for a few seconds (tick again, or ⌘Z, to undo) and then moves to **Done** at the bottom of the panel. Open it and press ↩ to put any task back in its class. *Clear archive…* empties it (it asks twice).
- **Board** (bottom of the panel): the same tasks full-screen, one column per class and category, with *All* or *Due this week*, + Add in each column, Categories… and the Done archive.
- **Pinned notes:** hover a note for a small 📌 (top right, "Pin to every week") and a trash can (bottom right, "Delete note"), kept apart so they're hard to mix up. A pinned note shows at the top of Notes every week from then on, until you unpin it (it then stays on the week you unpinned it from).
- The **Demo Timetable** has a few made-up tasks, an Admin category and a pinned note to try.
- Tasks, categories and pinned notes are saved with each timetable, so they go in the sync file and backups like everything else.

## [1.17.0] — 2026-12-05
### Added
- **Themes** (☰ → Look → Themes…): change how your timetable looks. Lessons, notes, class colours and settings stay exactly the same. Default is the look you know.
- **15 built-in themes:** Default, Clean, Midnight (dark mode), Field Notes, Chalkboard, Pop, Seasons (changes with the month of the week on screen), School Colours (built from two colours you pick), High Contrast, Sunset, Blueprint, Bullet Journal, Watercolour, Retro Terminal and Corkboard. Hover a theme to see it on your own timetable; click to use it.
- **Make your own:** Edit any theme in a side panel while your timetable shows the changes live. Change the colours (10 main ones, more under *More colours*), how class colours are drawn (full fill, accent bar, highlighter, outline, tint, watercolour or washi tape) and how strong they are, the fonts for headings, dates and times, and lesson notes, corners (square or rounded), grid lines, sticky notes, rings, and the desk and paper patterns. Changed settings are marked, and *Reset to …* goes back to the theme you started from.
- Editing a built-in theme saves **your own copy** (for example *My Default*), so the original always stays. Your own themes save in place, so you can come back and tweak them. Each has a ⋯ menu: Rename, Duplicate, Export, Delete. **Import theme…** adds a theme file someone shared.
- **Month tabs and Today tab follow the theme**, and the editor can set them: rainbow, one colour, match the cover or by season; the Today tab's colour; rounded, square or slim tabs.
- **Page corners and page turns follow the theme:** a corner curl, an arrow button or hidden (the arrow keys and tabs still turn pages), and a page flip, slide, fade or instant turn at slow, normal or fast speed. With "Reduce motion" on in your computer's settings, pages fade.
- **Printing a theme:** Print / Export has a **Look** switch: *Light print* (the default: the theme's fonts and colours, with dark themes on white paper to save ink), *As on screen* or *Default look*, plus background colours on or off, class colour strength and theme fonts on or off. Remembered for each theme. The ID card uses the same switch.
- Each timetable keeps its own theme. Your own themes are saved in the sync file, so they appear on your other computers and in the Mac app. Fonts are built in, so everything works offline. Imported and synced themes are checked so they can only change colours, fonts and the listed choices.

## [1.16.1] — 2026-12-05
### Fixed
- **An older sync file can no longer replace newer work.** Coming back to MVPlanner only loads the sync file when it is newer. If it holds an older copy (for example a cloud app put back an old version), you're asked which copy to keep.
- **Opening a sync file on the website is safer.** If this browser has newer changes than the file, you're asked which copy to keep (the Mac app already did this). Before the file's copy replaces yours, what you had is kept in Saved versions.
- **A brand-new demo never wins over your real timetables.** An untouched Demo Timetable no longer counts as "newer" than a sync file, so a new computer or Mac app can't offer to keep the demo over your data.
- **Restoring a .json backup asks first** ("Replace all timetables?") and keeps what you had in Saved versions. The same goes for **Open a copy** in Safari and Firefox. Deleting a timetable from the shelf also asks first.
- **Bump "all lessons from here" no longer loses the last lesson of the year.** A lesson with no room left goes to "Not placed" in Class View, and the message says so.
- **The daily saved version is always made**, even on a day when you cleared lessons or changed the schedule first.
- **Passphrase lock on two computers:** turning the lock on to open a locked sync file no longer makes this computer's older copy look newer. The file opens straight away. If the lock was removed on another computer but is still on here, a message says so instead of locking the file again without telling you.
- **Mac app: a moved or deleted sync file** now shows "The sync file was moved or deleted. Link it again." instead of quietly making a new file in the old place. "Use the file's copy" can never write this Mac's copy instead.
- Choosing "Use the file's copy" now shows "Linked: Mac app + website" straight away. **Save now** is hidden while a conflict or error waits for you. Pressing Enter in "Delete all timetables" does nothing when there is only the demo.
- The test suite no longer fails on dates when the demo's week happens to fill a lesson the tests use, so the website can be published again.

## [1.16.0] — 2026-12-04
### Added
- **Edit a unit from its tag:** click a lesson's `U1 L5` tag to change this lesson's number (the unit's later lessons follow), move the lesson to another unit of the class, rename the unit or change how many lessons it has, remove the unit from this lesson only (the others renumber), or remove it from all its lessons. Notes always stay.
- **Trash can on lessons:** hover a lesson with a note (or select it on a touch screen) for a small trash can in the bottom-right corner. It asks first, clears the text and keeps the unit tag, the same as ⌫. Hidden when printing.
- **Undo button** in the "… to undo" messages at the bottom of the screen.

## [1.15.5] — 2026-12-03
### Fixed
- **Restoring a .json backup sticks** when you use a sync file: the restored copy counts as your newest edit, so an older copy in the sync file can no longer replace it. A file that isn't an MVPlanner backup gets a clear message.
- **Turning the passphrase lock on or off updates the sync file straight away**, so it is locked (or unlocked) to match. Before, it waited for your next edit.
- **Class View keeps what you were typing** when you click outside the window or press Esc to close it.
- **Print / Export** starts fresh when you switch timetables: the week range, pacing class and ID card options belong to the timetable you're in.
- **Tools:** you can change the class while a lesson is selected. Tools opens on that lesson's class, unless it's a duty or meeting.
- **ID card, Ink saver:** pale class colours and yellow duties print as dark text with a darker coloured border, so they're easy to read.
- **ID card, Custom size:** the size boxes stay open while you type, clicking Custom again no longer changes the width, and sizes stay between 3–20 × 2–15 cm.
- **Full-screen timer:** the binder's shortcuts pause behind it, and Esc closes only the full-screen clock, not Tools.
- **Edit schedule:** a new cycle set from the first day of the year starts on the cycle day you pick.

## [1.15.4] — 2026-12-03
### Added
- **⏱ Short / Medium / Long** in Tools → Select: how long the Wheel or Board takes to land on a name, about 1, 3 or 5 seconds. Longer settings spin more turns or hop more tiles, and still slow down at the end. Shown for Wheel and Board, and remembered on this device (Medium to start).

## [1.15.3] — 2026-12-03
### Fixed
- "Linked: Mac app + website" now shows as soon as both apps have opened the sync file, without editing anything first: an app that finds the file without its signature signs it straight away (the planner is written back unchanged).
- **Save now** in Sync File always saves, even when nothing has changed.

## [1.15.2] — 2026-12-03
### Added
- **Linked: Mac app + website**: each app now signs the sync file when it saves, so both can tell when they share one file. The Synced pill shows a link icon, and its tooltip and the Sync File panel show a green "Linked: Mac app + website" badge with when each app last saved. When only one app uses the file, an amber "Only the Mac app uses this file" (or website) badge shows instead.
- **Where the website's file is saved**: browsers don't tell websites where a file is, so the website shows the place the Mac app signed into the file (for example "Saved to Google Drive" and `MVPlanner/mvplanner-workspace.json`). If the Mac app hasn't saved that file yet, the Sync File panel asks once where you saved it (Google Drive, OneDrive, iCloud Drive, Dropbox or this computer), and you can change the answer later.

## [1.15.1] — 2026-12-03
### Changed
- **Synced pill shows who saved last**: a laptop icon when the Mac app saved the sync file last, a globe when the website did. Hovering the pill says "Last saved 7:29 PM by the Mac app" (or "by the website (Chrome)") with the same icon.

## [1.15.0] — 2026-12-03
### Added
- **Mac app finds your existing sync file**: when you pick a cloud folder in Sync File, the Mac app now looks for MVPlanner sync files there (including one the website made) and lists them with who saved each last, so the Mac app and the website can share one file. With none there it creates `MVPlanner/mvplanner-workspace.json` as before. The "type a folder" box also takes a full `.json` file path.
### Changed
- If this Mac has newer changes than the file you link, the Mac app asks which copy to keep instead of replacing your changes.
- Clearer Sync File help: the website says where to save the file so the Mac app finds it (an `MVPlanner` folder in your cloud folder), and each app explains how to link the same file in the other.

## [1.14.0] — 2026-12-03
### Added
- **Wheel** (Tools → Select): a coloured wheel with one slice for each student who is here. Spin speeds it up, then it slows to a stop under the red pointer and shows the name big.
- **Board** (Tools → Select): one numbered tile for each student who is here. Go makes a gold light hop across the tiles, speed up, slow down and settle on one, which flips to show the name. New board shuffles the tiles.
- **Sound on/off** for Select (ticks as the wheel or light moves, a little fanfare for the pick). Sounds are made by the app, with no sound files, and the switch is remembered on this device.
- **Full screen** for all three ways to pick.
### Changed
- **Random picker is now called Select**, with Quick (the old picker), Wheel and Board. Keep names / Remove names and absent ticks work in all three.

## [1.13.0] — 2026-12-03
### Added
- **Save groups and seating plans** (Tools): **Save…** keeps the current groups or seating plan for a class under a name you choose (suggested: "Seats · 3 Dec 2026"), with the date it was made. **Saved (n)** lists them, newest first, to **Load**, **Rename** or **Delete**. A loaded plan shows its name and date, crosses out anyone absent today, and lists students who joined the class since, with a button to add them. Change a loaded plan and Save offers **Update** or **Save as new**. Saved plans are kept with the timetable, so they sync and are in backups.
- The Demo Timetable has one saved example of each for Y10 PHY (made-up names).
### Changed
- **Groups** and **Seating plan** are now separate Tools tabs. Groups has its own 📌 locks, kept apart from the seating locks; own seats per table stay in Seating plan.
- **Seating plan reopens on the last plan you saved or loaded**, instead of reshuffling each time. Shuffle still makes a new one.
- The **Sync file** panel always shows the full path of your sync file (it wraps onto more lines instead of being cut off with "…"), and so does the list of cloud folders.

## [1.12.2] — 2026-12-03
### Security
- **Excel library updated** (SheetJS 0.18.5 → 0.20.3), which fixes two known security issues in reading spreadsheet files (CVE-2023-30533 and CVE-2024-22363). Excel export and import work as before. The library file is now stored in `vendor/`, because the fixed versions aren't published on npm.
### Changed
- New test: an exported Excel workbook reads back with the same cells and imports again.

## [1.12.1] — 2026-12-03
### Fixed
- **Show in Finder** (Sync drawer, Mac app) now opens your sync file's folder in Finder. Before, the button did nothing.
- **Month tabs** stay attached to the binder: the current month and the one under the pointer stretch outwards instead of sliding away from the cover, and clicking a tab no longer draws a dark box around it (a thin ring shows only when you use the keyboard).
### Changed
- The **startup check** shows the MVPlanner binder icon (the same one as the Dock) instead of a plain "MV" square.

## [1.12.0] — 2026-12-03
### Added
- **Mac app startup check.** When the Mac app opens, a "Getting MVPlanner ready" window checks 8 things: notifications, full file access (sync file and printing), the menu bar, the sync file, saving on this Mac (with today's backup), that today falls in the open timetable, reminders, and that the Demo Timetable is on the shelf. Anything missing gets its own button, and **Allow all** asks for every missing permission at once (the app asks again after each app update). When everything passes it closes itself after 3 seconds. Run it again from ☰ → App → **Startup check**; untick "Check at every launch" to stop it opening by itself.
- **"Last saved by" for the sync file.** The file now records whether the Mac app or the website (and which browser) saved it last. The startup check and the Sync drawer show it, so you can see the Mac app picked up what you did on the website.

## [1.11.1] — 2026-12-03
### Added
- **Credit link:** the bottom of the ☰ menu now says "by Mike Poirier" and links to [mvpoirier.github.io](https://mvpoirier.github.io/). The README has the same credit.

## [1.11.0] — 2026-12-03
### Fixed
- **Phone view** shows lesson formatting (bold, italic, highlight, links, lists) instead of raw `**` marks.
- **Safer saving.** If the browser can't save (storage full or blocked), a banner says so and offers a backup download; before, it failed silently. Saved data the app can't read at start is kept aside (download it from the banner) instead of being replaced by the demo.
- **Sync file on open:** when this computer and the sync file both changed since they last matched, MVPlanner now asks which copy to keep, as it already did when you came back to the tab. Before, the newest copy silently won.
- **Undo:** typing in one lesson is one undo step, so a long note no longer pushes older edits (like Clear lessons) out of Undo. Pinning a lesson and its note is one step. **Ctrl+Y** redoes on Windows, as the tooltip said.
- **Windows and keyboard:** every window takes the cursor when it opens, so **Esc** closes it straight away (Class View, Reminders, Print/Export and Edit schedule needed a click first), and Tab stays inside it. ← →, D and the letter shortcuts no longer flip the week or open things behind an open window. The closed ☰ menu no longer catches Tab. Grey hint text is darker and easier to read.
- **Saved versions** keep 30 days of daily copies plus the last 10 others (other copies used to push daily ones out). Counts cover every timetable and say "1 lesson", not "1 lessons". Restore says it replaces all timetables. Clearer messages for copies made with the passphrase lock on or a different passphrase.
- **Clear lessons**, Calendar import and Your data start fresh each time they open. The Clear lessons count includes cells with only a unit tag, and a backwards date range clears nothing.
- **Class View:** opening a lesson also picks that day on a phone; unit progress shows on small screens; a duty or meeting selected in the binder starts on the first class.
- Wording: no "AES-GCM" jargon on screen, "teaching weeks", matching Today and Plan a unit labels. Windows tooltips say Ctrl+Shift+X instead of Ctrl+⇧X.
### Changed
- **Faster start:** the Excel library and the big windows (Print/Export, Setup Wizard, Calendar import, Tools, Edit schedule) load the first time they're used. The app's first download is about half the size (1,037 KB → 483 KB).
- Setup Wizard and Edit schedule offer the same cycle lengths (the wizard gains 5-day A–E).
- Code tidy with no visible change: one save/undo helper in the store, one HTML escape for every print and export, tests named by feature. New tests for undo, saving, recovery, backups, the sync choice on open, saved-version limits and clear counts.

## [1.10.0] — 2026-12-02
### Added
- **Seating plans** in Tools → Groups & seating:
  - Click 📌 next to a student to lock them to their table. Shuffle again moves everyone else. Unlock all clears them.
  - **Own size per table**: set how many seats each table has. Anyone who doesn't fit is listed so you can add a seat.
  - Locks and table sizes are saved with each class (and sync with the timetable).
- **Timer** in Tools, for tests and timed tasks:
  - Stages run one after another, for example 5 minutes reading then 60 minutes writing.
  - Warnings you choose (30, 15 and 5 minutes left by default) play a chime and show a message; the end plays an alarm.
  - Save timers by name, or use Quick 5/10/15/30. Pause, +1 min, Skip stage and Reset.
  - A pill at the bottom of the binder keeps counting when Tools is closed. Full screen shows it big for the class. The Mac app also sends a notification.
- **ID card timetable** in Print / Export: your whole cycle on a small card for an ID or lanyard case.
  - 7.5 × 4.5 cm by default, or 8.6 × 5.4 cm, or any size.
  - Light, Dark or Ink saver; your class colours, bold or greyscale; small, normal or large text; bell times, break rows and duties on or off.
  - A corner label with your own text and formatting: bold, italic, size, alignment, text and fill colour, and no, thin or thick border with square or rounded corners.
  - 1–10 copies on one A4 sheet with dashed cut lines. Your choices are saved with the timetable.
### Changed
- **Class list** on the toolbar is called **Class View** again.
- **Keyboard shortcuts**: T Tools, C Class View, R Reminders, P Print / Export. **Today** moves from T to **D**.

## [1.9.0] — 2026-12-02
### Added
- **Tools** button on the toolbar (G), with three tools to start:
  - **Class lists**: student names for each class, one per line (you can paste a whole list). Saved with the timetable, so they sync with your sync file and backups.
  - **Random groups**: choose "groups of N" or "N groups"; sizes differ by at most one. Shuffle again, Copy, Print or Show big on screen.
  - **Random picker**: a big name on Pick. **Keep names** lets anyone come up again; **Remove names** means no repeats until Reset.
  - Tick anyone absent today to leave them out of groups and picks (absent ticks clear the next day).
  - The Demo Timetable has made-up class lists to try them.
### Changed
- The **☰ menu** is in sections that open and close: Look, Timetable, Print & export, Sync & backup and App. It remembers which ones you left open.
- The **toolbar** above Notes is now Tools, Class list, Reminders and Print. Edit schedule is in ☰ → Timetable (still S).
- The **period and bell-time columns** are the same width on the left and right pages, on screen and in print. Notes are a little narrower to make room.
### Fixed
- **Formatting prints**: highlights, bold, italic, strike, links and lists in lesson notes now print as they look, instead of showing ==, ** and other marks. Excel, CSV and calendar exports get clean text, and links keep their address.

## [1.8.2] — 2026-12-02
### Changed
- **The Mac app prints through your web browser.** Print / Export saves the pages as an HTML file in your **Downloads** folder (a new print with the same name replaces it) and opens it in your default browser, which shows the print dialog. If the app can't reach your files, it prints from its own window as before.

## [1.8.1] — 2026-12-02
### Fixed
- **Printing works in the Mac app.** Print / Export (binder pages, blank sheets and the pacing sheet) now opens the macOS print dialog, where you can print or Save as PDF. The app has no browser tabs, so the pages are now printed from the app window itself. On the website, if the browser blocks the new print tab, MVPlanner prints from the same window instead of doing nothing.

## [1.8.0] — 2026-12-02
### Added
- **Toolbar above Notes** on the right page: **Class view** (C), **Edit schedule** (S), **Print / Export** (⌘P / Ctrl+P) and **Reminders** (R). Hover a button for its name and shortcut.
- **Type in Class view**: click any lesson, empty or not, to write in it. Tab moves to the class's next lesson, Shift+Tab to the previous one, Enter or Esc stops. ↗ still opens the lesson in the binder.
- **Edit schedule**: change your timetable from a date you choose. Change which class is in which period, add, rename or recolour classes, take a class off the timetable, and change the last day of the year or the cycle. Bell times stay locked, and weeks before the date keep their schedule. A preview shows which planned lessons move: each class's lessons move with it, in order. Lessons that no longer fit go to a **Not placed** list at the top of Class view, where you can put each one in the next empty lesson or delete it. A saved version is made first, and Undo puts it all back.
- **Your data** in ☰: **Back up (.json)**, **Return to Demo mode** (unlinks the sync file without changing what's in it, and opens the Demo Timetable on this week with its help notes) and **Delete all timetables** (offers a backup first, asks you to type DELETE, unlinks the sync file without emptying it, keeps a saved version, and Undo brings them back).
### Changed
- Pages turn only from the **bottom-left and bottom-right corners** (and ← →). The strips down the outer page edges, top corners included, no longer turn the page.
- The Demo Timetable can't be deleted from the shelf; it always stays in MVPlanner.
- Cloning a year now starts from the timetable in force at the end of that year.

## [1.7.2] — 2026-11-29
### Fixed
- **Restoring a saved version now sticks** when you use a sync file. The restored copy counts as your newest edit, so an older copy in the sync file or on another computer can no longer replace it.
- **Clearing a lesson keeps its unit tag** (U2 L3). Backspace, the trash button and deleting the text now remove only the text.

## [1.7.1] — 2026-11-29
### Added
- **Week arrows on the phone layout**: ‹ and › beside the week label move to the previous or next week, keeping the same weekday. They grey out at the start and end of the year.

## [1.7.0] — 2026-11-29
### Added
- **Today tab**: a soft red tab above the month tabs, the same size as them (click or press T). Replaces the ribbon.
- **Clear lessons** (☰): clear lesson text for this week, month, term, the whole year or custom dates, optionally one class only, plus unit/sequence tags and weekly notes. Shows the count first; Undo brings it back.
- **Backspace to clear**: select a lesson and press ⌫ (or Delete), then ⌫ or ↵ to confirm, Esc to keep it.
- **Class view** (☰): every lesson for one class, week by week, with unit progress. Click a lesson to jump to it.
- **Saved versions** (☰): a copy each day for the last 30 days on this device, plus a copy before clearing or restoring. Restore or download any of them.
- **Show title** switch in the title menu and ☰.
- The MVP app icon is now the website's browser-tab icon, home-screen icon and ☰ logo (one drawing shared with the Mac app).
### Changed
- Lesson editor toolbar: Ink · Style · List · **Extras** (Unit and Bump) · green ✓ (Done) · red trash (Clear, ⌘⌫). Link moved into Style (⌘K while editing). Circle and star removed. Every button has a tooltip with its shortcut.
### Removed
- The red Today ribbon on the right page.

## [1.6.0] — 2026-11-29
### Added
- **Realistic page turn**: the sheet bends as it lifts, shades as it tilts and casts a shadow on the page below, with this week on its front and next week on its back. It turns around the rings (2- or 3-ring) or the notebook seam. Skipped when the system's Reduce Motion is on.
- **Notes tilt**: click the Notes heading → Tilt → **Tilted** (default) or **Straight**.
- **Title menu** (click the timetable name): rename, and choose **Style** (Label tape, Rounded banner, Plain text, Embossed), **Colour** (match the cover, a cover colour, butter yellow or any colour), **Font** (Sans, Round, Serif, Hand, Type), **Size** (S, M, L, Fit) and **Format** (bold, all caps, left or centre). Text switches dark or light to stay readable.
### Changed
- The title now fills the band at the top of the left page (Rounded banner is the new default).
- The week is shown as **Week 14/38** in the top-left corner.

## [1.5.0] — 2026-11-28
### Added
- **Binding** choice in ☰ → Binding: **Notebook** (stitched seam, no rings), **2-ring** (default) or **3-ring**.
- GitHub Releases are published automatically when the version in `package.json` changes.

## [1.4.0] — 2026-11-28
### Added
- New lesson editor toolbar: **Ink ▾** (black, blue, red), **Style ▾** (bold, italic, strikethrough, yellow highlight, circle first line, star), **List ▾** (bulleted, numbered), **Link**, **Unit ▾**, **Bump ▾**.
- Shortcuts while editing: ⌘B / ⌘I / ⌘⇧X / ⌘⇧H, Esc or ⌘↵ for Done, Tab / ⇧Tab to save and jump to the next / previous lesson.
- **Bump** choices: text to next lesson (default), text to next blank lesson, move all lessons from here.
- **Sequences**: a line starting `1/3` offers to add `2/3`, `3/3` to the class's next lessons (✕ removes one).
- **Unit planner**: tags lessons `U2 L1…L8`, skipping holidays, with optional titles; hover a tag for progress. Tags move with Bump.
- **Notes display**: click the Notes heading for one colour, your own palette, or a bulleted list. Notes follow the Aa note font.
- **Demo Timetable** for first-time visitors: made-up classes, one week filled in that explains the app, a start card on other weeks.
- Timetable **title** on the left page as label-maker tape in the cover colour (click to rename).
- **Undo / redo** beside the Synced chip.
- Phones: landscape shows the binder, portrait the phone view (☰ → Phone layout to lock it).
- Mac app: new **MVP** icon; the menu bar item is just a binder icon with today's list in its menu.
- Version number shown at the bottom of the ☰ menu.
### Changed
- Search moved above Friday.
- Phone view only appears on phones.
### Removed
- "→ NOTES" pin and the "1/3" sequence box in the editor; the separate undo button in the editor; the duplicate bottom-left sync alert.

## [1.3.0] — 2026-11-28
### Added
- **Reminders**, on by default: 10 minutes before each class, duty, meeting/event and ECA (5 / 10 / 15 min or at start). Never on no-school days; right-click a lesson to skip it; pause for today; test reminder.
### Changed
- Today's column: thin orange outline with the day and date in orange (no blue fill).
- Today ribbon: always in the top-right corner, no text, hover tooltip.
- Sync status: just "Synced" at the bottom right; hover shows where and when.

## [1.2.0] — 2026-11-27
### Added
- Binder redesign: sticky notes, Today ribbon, ⌘K search, sync status chip, "Week N of total" with a progress bar, attached month tabs, darker page corners.
- **Import school calendar** from .ics or .csv, with a preview of new vs. existing dates.
- **Mac app** via the Claude desktop app: direct sync-file access without prompts, Dock icon, menu bar, notifications.
### Removed
- Google OAuth (Drive and Sheets sync), replaced by the sync file.

## [1.1.0] — 2026-11-26
### Added
- **Linked sync file** (no sign-in): saves to a file in a OneDrive / Dropbox / iCloud folder, picks up changes from other computers, conflict prompt.
- **Open on Today** with today's column highlighted and a Today button (T).
- Setup Wizard Step 1 redesign: NIST School Setup (any school year) or Other School / Custom; Clone Previous Year and Import fast-track.
- GitHub Pages deploys automatically from `main`.

## [1.0.0]
- Initial build: 3D binder spread, flat grid and phone views, rotating A–J cycle engine with the NIST 2026–27 preset, holidays and recurring rules, Smart Bump Forward, 5-step setup wizard, passphrase lock, Google Drive/Sheets sync, export studio.
