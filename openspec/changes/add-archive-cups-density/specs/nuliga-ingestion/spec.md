# Spec Delta

## ADDED Requirements

### Requirement: Knockout stage import
The importer SHALL keep each schedule section heading of nuLiga as the stage of the matches below it and SHALL NOT turn bye lists ("Freilose") into matches.

#### Scenario: Cup schedule
- **WHEN** the ÖHB Cup Männer schedule (fixture 2026-12-04) with sections "1. Runde", "Freilose 1. Runde", "2. Runde" and "Freilose 2. Runde" is imported
- **THEN** its matches carry stages "1. Runde" and "2. Runde" only, no match comes from a bye list, and headings outside the schedule table ("Kontaktadressen") are ignored

### Requirement: Archive seasons
The importer SHALL import, on manual request only, every earlier season nuLiga publishes for the configured Verbände (16/17 to 25/26, plus ÖMS and International of those years) into compressed per-group bundles, once per group; finished bundles SHALL NOT be fetched again, seasons or Verbände without a leaguePage SHALL be skipped and remembered, and the removal list and pre-commit verification SHALL cover archive bundles.

#### Scenario: Resume an archive season
- **WHEN** an archive run for 2025/26 stops at its time budget and is started again
- **THEN** groups that already have a bundle make no request and the remaining groups are imported

#### Scenario: Removal in the archive
- **WHEN** a removed player appears in a 2023/24 bundle
- **THEN** the removal pass rewrites that bundle without the player and verification fails if the name remains

#### Scenario: Never nightly
- **WHEN** the nightly import runs
- **THEN** it makes no request for archive seasons
