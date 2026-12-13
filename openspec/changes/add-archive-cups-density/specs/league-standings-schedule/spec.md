# Spec Delta

## ADDED Requirements

### Requirement: Knockout stages as rounds
When nuLiga's schedule names its sections (cups, tournaments: "2. Runde", "Achtelfinale", "Finale"), the Spielplan SHALL use those sections as its rounds in chronological order (earliest match first), SHALL label them with nuLiga's names wherever a round is shown (picker, stepper, team page, preview, report, print), and SHALL address them in URLs by a stable stage name rather than a number.

#### Scenario: ÖHB Cup
- **WHEN** the ÖHB Cup Männer Spielplan opens
- **THEN** the picker lists "1. Runde" before "2. Runde" (although nuLiga lists "2. Runde" first), stepping forward from "1. Runde" opens "2. Runde", and no "Freilose" section appears

#### Scenario: Stable stage link
- **WHEN** a user saved the link to the "2. Runde" Spielplan and nuLiga later adds "Achtelfinale" above it
- **THEN** the saved link still opens "2. Runde"

#### Scenario: League without sections
- **WHEN** a league Spielplan without section headings opens
- **THEN** rounds are numbered as before ("Runde 7")

### Requirement: Final results only
A match SHALL show a result only when it is final: it has an approved match report, or its score was seen on nuLiga on a later calendar day (Europe/Vienna) than the match date. A `0:0` without report is never a result. Until then the match SHALL show no score and no report, and every summary (form, home lists, team records, statistics) SHALL ignore it.

#### Scenario: Placeholder 0:0
- **WHEN** nuLiga lists UHC Salzburg – SK Konstant Traun / Edelweiss on 12.12.2026 18:00 as 0:0 without report
- **THEN** the match shows no result, does not count as Unentschieden in form or home lists, and appears as "Ergebnis ausständig" once its date has passed

#### Scenario: Import during or after a delayed match
- **WHEN** an import fetches the schedule at 20:05 on match day and nuLiga shows 14:12 for a match that started late
- **THEN** no score is stored, and an import on a later day stores the then-shown score

#### Scenario: Cached page from match day
- **WHEN** a run on the next day reuses a schedule page fetched during the match
- **THEN** that page's fetch time decides, so the score stays provisional

#### Scenario: Approved report on match day
- **WHEN** a match has an approved report the same evening
- **THEN** its score and report are shown at once

#### Scenario: Held score and direct report link
- **WHEN** a match is provisional and a report already exists on nuLiga
- **THEN** the report is not stored, and the report URL of that match answers "not found" instead of an Endstand

#### Scenario: Schedule and report disagree
- **WHEN** the schedule shows 28:33 but the approved report says 28:34
- **THEN** 28:34 is shown everywhere and the report is fetched again once
