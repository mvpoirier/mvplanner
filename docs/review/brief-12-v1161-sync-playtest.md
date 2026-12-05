# Brief 12: Hands-on Browser Playtest of Sync, Restore and Bump (v1.16.1)

**Effort:** High · **Suggested reviewer:** needs a browser (Chrome or Edge, two profiles) · **Version to review:** v1.16.1 or later (live at https://mvpoirier.github.io/mvplanner/)

## Goal

Every review so far has been a code read, because the reviewer had no browser. This playtest clicks through the sync file, restores and bump in a real browser, to find anything a teacher could hit that loses work or is confusing.

## Context

- `README.md` (Sync and backup) and `CHANGELOG.md` **[1.15.0]** to **[1.16.1]**.
- `docs/review/check-04-10-v1160.md`: what v1.16.1 fixed. Use it to know what should now happen.
- In the app: **☰ → Sync & backup** (Sync File panel, Saved versions, Back up), **☰ → Active Binder** (the shelf: clone, delete, passphrase lock, Restore from JSON), and the lesson editor's **Extras ▾ → Bump**.
- Use only made-up data. The Demo Timetable is made up and can be cloned.

## Tasks

1. **Two computers:** use two Chrome or Edge profiles (or Chrome and Edge) as two computers, with a sync file in one shared folder on disk. Link both, edit on one, switch to the other: are changes picked up when you come back to the tab? Edit both while one is offline (close it), then reopen: are you asked which copy to keep?
2. **Older file:** replace the sync file with an older copy (keep one aside first). Coming back to the tab should ask, not quietly load the older copy.
3. **Fresh browser:** in a new profile with nothing saved, open the existing sync file. Your real timetables should load, not the demo, and nothing should ask to keep the demo.
4. **Open existing file with newer edits:** edit in a profile, then open an older sync file there. You should be asked. Check that **Saved versions** gets a "before restore" copy whenever a file's copy replaces yours.
5. **Restores:** Restore from JSON (shelf), Restore in Saved versions, and Open a copy in Safari or Firefox if you have one. Each should ask first and be undoable through Saved versions. Delete a cloned timetable from the shelf: does it ask?
6. **Passphrase lock:** turn the lock on in one profile, then follow the message in the other. Turn it off again in the first. Is each step clear, and does each profile end up able to open the file?
7. **Bump:** fill the last two lessons of a class at the end of the year and use Bump "all lessons from here". The last one should appear in Class View under "Not placed", and the message should say so. ⌘Z / Ctrl+Z undoes it.
8. Note anything confusing in the wording of the panels and messages you saw.

## Out of Scope

- The Mac app (brief 08 covered it as a code read; Mike checks it on his Mac).
- Print, tools, themes and keyboard or phone layout (other briefs).
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A desktop browser with the File System Access API (Chrome or Edge), two profiles, and a folder on disk. Safari or Firefox is optional for task 5. If you have no browser, say so and stop: this brief is only useful hands-on.

## Output

`docs/review/report-12-v1161-sync-playtest.md`, following `docs/review/TEMPLATE-report.md`, with the steps you followed for each finding.

## Done When

- All eight tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/12-v1161-sync-playtest` and the queue row says **Done (PR #n)**.
