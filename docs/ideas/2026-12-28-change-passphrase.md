# Idea: Change Passphrase in One Step
Status: Later
From: Review 32, written up by Claude · Date: 2026-12-28
Area: Sync and backup

## The problem or chance
Changing the passphrase means removing the lock and turning it on again, so for a moment the plans are saved unlocked.

## The idea
A *Change passphrase* button: type the current one, then the new one twice. Saved versions and the linked sync file change with it.

Mock-ups (made-up data, nothing built) are in the project files, `features-mockup-2/`: `passphrase-desktop.png`, `passphrase-phone.png`, `passphrase-dark.png`.

## Why it should help
Safer, and what people expect to find.

## Claude's check
Fits the rules. Small to medium effort, but in the saving code, so it needs careful tests for two tabs and full storage. Another computer on the same sync file would ask for the new passphrase. Suggestion: **Later**, unless you use the lock.

## Decision
Later (Mike, 29 Dec 2026).
