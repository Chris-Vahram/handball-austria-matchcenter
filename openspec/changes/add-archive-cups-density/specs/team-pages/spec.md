# Spec Delta

## ADDED Requirements

### Requirement: Compact result rows
On the team page each played and upcoming match SHALL take one line: result mark (S/U/N, results only), date ("Sa 12.12."), H/A, opponent and score or time; long opponent names MAY wrap to a second line and are never cut. Results do not repeat the venue (it stays on the next-match card, the upcoming rows and the report); player rows are compact.

#### Scenario: Traun at 390 px
- **WHEN** the Traun HLA team page renders at 390 px
- **THEN** each result row whose opponent fits one line is at most 56 px high, shows no venue, and the page is at least 15 % shorter than on 2026-12-13 (2,626 px) with the same data

#### Scenario: Long name at 320 px
- **WHEN** a result against "Sparkasse Schwaz Handball Tirol FT" renders at 320 px
- **THEN** the name wraps to two lines, the score stays visible on the row, and nothing scrolls sideways
