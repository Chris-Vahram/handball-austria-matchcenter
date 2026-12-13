# Spec Delta

## ADDED Requirements

### Requirement: Compact result rows
On the team page each played match SHALL take one line: result mark (S/U/N), date ("Sa 12.12."), H/A, opponent and score, linking to the report when one exists; the venue is not repeated there (it stays on the next-match card, the upcoming list and the report).

#### Scenario: Traun at 390 px
- **WHEN** the Traun HLA team page renders at 390 px
- **THEN** each result row is at most 56 px high, shows no venue, and the page is at least 30 % shorter than on 2026-12-13 (2,626 px) with the same data
