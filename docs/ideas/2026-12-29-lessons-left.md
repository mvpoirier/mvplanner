# Idea: Lessons Left Before a Big Date
Status: Later
From: Claude · Date: 2026-12-29
Area: Classes

## The problem or chance
“How many lessons do I have before the mock?” means counting squares by hand, and getting it wrong when there is a holiday or a trip.

## The idea
A window with one row per class: its next big date (end of term, or one you type, such as a mock exam), how many lessons are left before it, and how many the units still need. It says “2 spare” or “1 short”.

Mock-ups (made-up data, nothing built) are in the project files, `features-mockup-2/`: `left-desktop.png`, `left-phone.png`, `left-dark.png`.

## Why it should help
Being one lesson short is easy to fix in December and hard to fix in the last week.

## Claude's check
Fits the rules. Small to medium effort: the app already knows every lesson, holiday and cancelled day, and each unit's length. New to store: one date and name per class, which would sync with the timetable. Without units it still shows the lessons left, just not spare or short. Low risk, since it only reads the plans. Suggestion: **Accept**; the best value of this set.

## Decision
Later (Mike, 29 Dec 2026).
