# Brief 09: Tools Playtest: Saved Groups, Seating Plans and Select (v1.15.4)

**Effort:** High · **Suggested reviewer:** needs a browser · **Version to review:** v1.15.4 (live at https://mvpoirier.github.io/mvplanner/)

## Goal

Playtest the classroom tools added in v1.13.0 to v1.15.4 the way a teacher would use them in a lesson: saving and loading groups and seating plans, and picking students with Quick, Wheel and Board. Find anything that loses a saved plan, picks the wrong people or is confusing in front of a class.

## Context

- `CHANGELOG.md` **[1.13.0]**, **[1.14.0]** and **[1.15.4]**, and the Tools part of `README.md`.
- `src/components/ClassroomToolsModal.tsx`: the Tools window and its tabs.
- `src/components/GroupsSeatingTab.tsx` and `src/engine/classroomTools.ts`: groups, seating, locks and saved plans.
- `src/components/SelectTab.tsx` and `src/services/sounds.ts`: Quick, Wheel, Board, speed and sound.
- The Demo Timetable has made-up class lists and one saved plan of each kind for Y10 PHY.
- Known and not to re-report: D5 (the class dropdown is stuck while a lesson is selected) and D8 (full-screen timer shortcuts and Esc) in `check-04-bugs-and-suggestions.md`.

## Tasks

1. **Save, load, rename, delete** groups and seating plans. Check the suggested name and date, Update versus Save as new, and that a loaded plan crosses out absent students and offers to add students who joined since.
2. **Locks:** 📌 in Groups and in Seating plan stay separate. Shuffle again keeps locked students in place. Own seats per table still work.
3. **Saved plans travel:** they come back after a reload, in a .json backup and restore, and through the sync file. Deleting or renaming a class doesn't leave broken plans.
4. **Select:** Quick, Wheel and Board each pick only students who are here, and Keep names / Remove names work in all three. Short, Medium and Long take about 1, 3 and 5 seconds. Sound on/off and the speed are remembered.
5. **In front of a class:** full screen for each tool, readability from the back of a room, very long names, 1 student, 40 students, and no students.
6. **Keyboard and phone:** Esc, Tab and the shortcuts while Tools is open, and the tabs on a phone-sized screen.

## Out of Scope

- The sync file itself (brief 08) and wording (brief 10).
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A browser (desktop and phone emulation), with sound on. `npm ci && npm test` is helpful for task 3.

## Output

`docs/review/report-09-tools-groups-select.md`, following `docs/review/TEMPLATE-report.md`.

## Done When

- All six tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/09-tools-groups-select` and the queue row says **Done (PR #n)**.
