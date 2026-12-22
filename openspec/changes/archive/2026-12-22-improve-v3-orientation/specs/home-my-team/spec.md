## ADDED Requirements

### Requirement: Top leagues on first visit
The home page without favorites SHALL show, under the search, a short row of the main national leagues from the curated list, each linking to that league on its Verband page.

#### Scenario: Jump to HLA Meisterliga
- **WHEN** a first-time visitor taps "HLA Meisterliga" under the search
- **THEN** the ÖHB page opens scrolled to the HLA Meisterliga league heading

#### Scenario: With favorites
- **WHEN** the visitor has favorites
- **THEN** the favorites home is shown without the top-league row
