# Idea: Same Course, Two Classes
Status: Accepted (1.39.0)
From: Claude · Date: 2026-12-29
Area: Classes

## The problem or chance
Teaching the same course to two classes means writing each lesson twice, and losing track of which class has had what once one of them misses a day.

## The idea
Pair two classes. One window lists the lessons side by side with the date each class has them, and marks what the second class does not have yet. *Copy* puts one lesson in that class's next empty slot; *Copy all* does the rest, after a preview. Lessons already written are never changed.

Mock-ups (made-up data, nothing built) are in the project files, `features-mockup-2/`: `sidebyside-desktop.png`, `sidebyside-phone.png`, `sidebyside-dark.png`.

## Why it should help
Plan once, use twice. It also answers “which class is behind?” after a trip or a holiday.

## Claude's check
Fits the rules. Medium effort. Filling empty lessons in order already exists for *Bring last year's lessons across*, so most of the work is the window. The hard part is knowing that two lessons are “the same” once one of them is reworded: copied lessons would need a hidden link that follows Bump and drag. After copying, the two are separate, so a change to one does not change the other. Only useful if Mike teaches two groups of one course. Suggestion: **Accept** if he does, otherwise **Not doing**.

## Decision
Accepted by Mike, 29 Dec 2026, from the mock-up.
