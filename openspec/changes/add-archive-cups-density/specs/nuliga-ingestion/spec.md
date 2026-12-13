# Spec Delta

## ADDED Requirements

### Requirement: Knockout stage import
The importer SHALL keep each schedule section heading of nuLiga as the stage of the matches below it and SHALL NOT turn bye lists ("Freilose") into matches.

#### Scenario: Cup schedule
- **WHEN** the ÖHB Cup Männer schedule (fixture 2026-12-04) with sections "1. Runde", "Freilose 1. Runde", "2. Runde" and "Freilose 2. Runde" is imported
- **THEN** its matches carry stages "1. Runde" and "2. Runde" only, no match comes from a bye list, and headings outside the schedule table ("Kontaktadressen") are ignored

### Requirement: Archive seasons
On manual request only, the importer SHALL import every earlier season nuLiga publishes (16/17 to 25/26) into compressed per-group bundles; a season owns the ten Verbände's `yy/yy` championships, `International 20yy/yy` and `ÖMS 20yy+1`. Nightly and archive runs SHALL use disjoint championship lists and allowlists.

#### Scenario: Never nightly
- **WHEN** the nightly import runs
- **THEN** it requests no archive championship's page

#### Scenario: ÖMS 2026 moves to the archive
- **WHEN** the 25/26 archive is published
- **THEN** ÖMS 2026 leaves the nightly list in the same commit, its Bewerb URLs stay unchanged, and each slug resolves to exactly one data source

### Requirement: Archive completeness
A championship SHALL count as absent only on HTTP 404; other failures SHALL be retried. A group SHALL count as complete only when its bundle, index entry and status are written in that order and verification passes; complete groups SHALL NOT be fetched again.

#### Scenario: Resume an archive season
- **WHEN** an archive run for 2025/26 stops at its time budget and is started again
- **THEN** groups marked complete make no request and the remaining groups are imported

#### Scenario: Interrupted between bundle and index
- **WHEN** a run stops after writing a bundle but before its index entry
- **THEN** `archive-repair` restores the index and status from the bundles without network access

#### Scenario: Page without league matrix
- **WHEN** a historical leaguePage answers 200 but has no league matrix
- **THEN** the championship is marked failed and retried, never recorded as absent

### Requirement: Removals across seasons
The removal list SHALL support name-only entries that remove a player in every team and season, and the removal pass and verification SHALL cover archive bundles, search and indexes.

#### Scenario: Removal in the archive
- **WHEN** a player removed by name only appears in a 2023/24 bundle under another team
- **THEN** the removal pass rewrites that bundle without the player and verification fails if the name remains anywhere
