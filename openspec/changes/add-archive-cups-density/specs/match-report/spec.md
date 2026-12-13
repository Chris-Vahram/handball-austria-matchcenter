# Spec Delta

## MODIFIED Requirements

### Requirement: Phone layout
At 390 px width the lineup SHALL be readable without horizontal scrolling. On phones (below 900 px) the report SHALL show one lineup at a time with a "Heim | Gast" switch that works without JavaScript (Heim first); from 900 px both lineups SHALL stand side by side. Lineups SHALL keep nuLiga's shirt-number order, use compact rows, and show players without any entry muted but listed.

#### Scenario: 390 px report
- **WHEN** a report renders at 390 px
- **THEN** the document scroll width equals the viewport width

#### Scenario: Switch to the away lineup
- **WHEN** the user taps "Gast" on the HLA West report 93084 at 390 px
- **THEN** the HSC Wels lineup is shown in shirt order, the Traun lineup is hidden, and the page is at least 35 % shorter than with both lineups (2,479 px on 2026-12-13)

#### Scenario: Without JavaScript
- **WHEN** the report loads with JavaScript disabled at 390 px
- **THEN** the switch still changes the shown lineup

#### Scenario: Desktop
- **WHEN** the report renders at 1440 px
- **THEN** both lineups are visible side by side and no switch is shown
