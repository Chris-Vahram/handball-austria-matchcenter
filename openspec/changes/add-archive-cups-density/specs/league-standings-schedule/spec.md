# Spec Delta

## ADDED Requirements

### Requirement: Knockout stages as rounds
When nuLiga's schedule names its sections (cups, tournaments: "2. Runde", "Achtelfinale", "Finale"), the Spielplan SHALL use those sections as its rounds in nuLiga order and SHALL label them with nuLiga's names wherever a round is shown (picker, stepper, team page, preview, report, print).

#### Scenario: ÖHB Cup
- **WHEN** the ÖHB Cup Männer Spielplan opens
- **THEN** the picker lists nuLiga's sections "1. Runde" and "2. Runde" (later "Achtelfinale" … "Finale" as nuLiga adds them) instead of "Runde 6 · 07.12. – 09.12.", and no "Freilose" section appears

#### Scenario: League without sections
- **WHEN** a league Spielplan without section headings opens
- **THEN** rounds are numbered as before ("Runde 7")

### Requirement: Final results only
A match SHALL show a result only when it is final: a `0:0` without a match report is no result, and a score published before the match ended by schedule (kick-off + 2 hours, Europe/Vienna) is ignored unless an approved report exists.

#### Scenario: Placeholder 0:0
- **WHEN** nuLiga lists UHC Salzburg – SK Konstant Traun / Edelweiss on 12.12.2026 18:00 as 0:0 without report
- **THEN** the match shows no result, does not count as Unentschieden in form or home lists, and appears as "Ergebnis ausständig" once its date has passed

#### Scenario: Import during the match
- **WHEN** an import runs at 18:40 and nuLiga shows 14:12 for a match that started at 18:00
- **THEN** the score is not stored, and the next import after 20:00 stores the final score
