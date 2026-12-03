# Brief 07: Accessibility and Phone Review (v1.11.0)

**Effort:** High · **Suggested reviewer:** needs a browser · **Version to review:** v1.11.0 (live at https://mvpoirier.github.io/mvplanner/)

## Goal

Check that MVPlanner works with a keyboard and a screen reader, is readable, and is usable on a phone. v1.11.0 added shared window behaviour (focus moves in, Esc, Tab stays inside) and darker hint text, but only automated checks (axe) have looked at it.

## Context

- `README.md` ("Keyboard") and `CHANGELOG.md` **[1.11.0]**.
- `src/hooks/useModal.ts`: how every window and the ☰ menu handle focus, Esc and Tab.
- `src/App.tsx`: the keyboard shortcuts. `src/components/SidePanel.tsx`: the ☰ menu, which is `inert` when closed.
- Phone: `src/components/PhoneAgendaView.tsx` and `AnnotationDock.tsx`. Phones switch to the agenda view in portrait (☰ → phone layout).

## Tasks

1. **Keyboard only:** without a mouse, open the app, move to a lesson, edit it, use the toolbar, every window and the ☰ menu, and print. Note any place you get stuck, lose the focus ring or can't reach something.
2. **Screen reader** (VoiceOver, NVDA or the browser's accessibility tree): are buttons, windows, tabs, the week picker and the lesson cells named sensibly? Are toasts and the save-error banner announced?
3. **Readability:** colour contrast of the class colours with text, the ink colours, the sticky notes and the dark title styles. Check zoom to 200% and a larger system font size.
4. **Phone (about 390 px, portrait and landscape):** the agenda, editing a note, ‹ › weeks, the ☰ menu, Tools, Class View and Reminders. Are the tap targets big enough? Is there any sideways scrolling?
5. **Motion and sound:** the page-turn animation with "reduce motion" on, and whether the timer sounds can be told apart and turned off.
6. Run an automated checker (axe or Lighthouse) on the binder, each window and the phone view, and list anything not already covered above.

## Out of Scope

- Data safety (brief 05) and print layout (brief 06).
- Changing any file outside `docs/review/` and `docs/ideas/`.

## Tools Needed

A browser with developer tools and phone emulation. A screen reader and a real phone are helpful; say which you used.

## Output

`docs/review/report-07-accessibility-phone.md`, following `docs/review/TEMPLATE-report.md`. Name the WCAG rule where one applies.

## Done When

- All six tasks are answered, or marked as not possible with the reason.
- The report is in a pull request on `review/07-accessibility-phone` and the queue row says **Done (PR #n)**.
