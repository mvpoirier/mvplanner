# Brief 35: Playtest of To Plan and Last Year's Lessons

**Suggested reviewer:** needs a browser (phone emulation helps) · **Effort:** High · **Run with:** Neon High · Opus Medium · **Branch:** `review/35-playtest-v1380` · **Output:** `docs/review/report-35-playtest-v1380.md` · **Version to review:** v1.38.0 (live site, or `main`)

## Goal

Use the two features new in v1.38.0 as a teacher would, on a computer and a phone. Find bugs, confusing wording and awkward steps.

## Context

- `CHANGELOG.md`: entry 1.38.0. `README.md`: *To plan* and *Bring last year's lessons across*.
- **To plan:** ⚙ Settings → Timetable, phone → More, or its button from *Customise toolbar*. Code: `src/engine/toPlan.ts`, `src/components/ToPlanDrawer.tsx`.
- **Bring last year's lessons across:** ⚙ Settings → Timetable, Class View, or phone → More. Code: `src/engine/lastYear.ts`, `src/components/LastYear.tsx`.
- For test data, set up two timetables a year apart with some of the same classes, and write lessons in the older one. The Demo Timetable is never offered as a source. Never use real student names.

## Tasks

1. **To plan, the list:** it is right for 1, 2 and 4 school weeks, by day and by class. Free periods, duties, holidays, cancelled and replaced lessons, and lessons already over today are left out. Try it just before a holiday, at the end of the year and before the year starts.
2. **To plan, opening:** a click opens the right lesson ready to type, in another week, in both binder and grid views and on a phone. The lesson leaves the list once it has words.
3. **Last year, the window:** the suggested class, first lesson and start date make sense. Try renamed classes, a class with no match, no other timetable, an archived timetable and a class with no empty lessons.
4. **Last year, checking lessons:** Keep, ✕, *Keep this week*, *Keep all*, *Remove all* and Undo do what they say. The bar at the bottom never covers something you need.
5. **Class View:** the *Last year* tags and *Not placed* are clear.
6. **Print and export:** no marks, stripes or buttons appear in print, Excel, calendar or Markdown files.
7. **Themes and sizes:** stripes, buttons and both windows are readable in the default look, a dark theme and two others, at 360 and 430 px wide, on a tablet and at 200% zoom.
8. **Keyboard and screen reader:** both windows and the Keep and ✕ buttons can be reached, named and closed without a mouse.
9. **Privacy mode:** no plan text shows while it is on.
10. **Wording:** plain, consistent and right for a teacher.

## Out of Scope

- Whether plans can be lost (brief 34). If you see it happen, report it as Must fix.
- Changing code.

## Tools Needed

A desktop browser (Chrome or Edge) with print preview and phone emulation. If a tool is missing, do the rest and say so.

## Output

`docs/review/report-35-playtest-v1380.md` following `docs/review/TEMPLATE-report.md`. Say for each task: fine, finding, or could not check. Screenshots, if any, go in `docs/review/shots/35/`.

## Done When

- Every task is answered ("no findings" counts), or marked as not possible with the reason.
- Every finding has evidence and a severity. Anything that can lose lesson data is Must fix.
- The report is in a pull request on `review/35-playtest-v1380` and the queue row says **Done (PR #n)**.
