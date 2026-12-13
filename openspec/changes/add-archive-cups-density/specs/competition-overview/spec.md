# Spec Delta

## ADDED Requirements

### Requirement: Season archive
The overview SHALL offer the current season and every earlier season imported from nuLiga; choosing an earlier season SHALL show its Verbände and Bewerbe the same way, and an archived Bewerb SHALL open the usual Tabelle, Spielplan, Statistik, team and report pages labelled with its season and "Archiv", without a "veraltet" marker.

#### Scenario: Last season's Landesliga
- **WHEN** the user picks season 2025/26 on /bewerbe, then OÖHV
- **THEN** the OÖHV Bewerbe of 2025/26 are listed under nuLiga's headings, and opening the men's Landesliga shows its final table labelled "Saison 2025/26 · Archiv"

#### Scenario: Season nuLiga does not have
- **WHEN** a Verband has no leaguePage for a season
- **THEN** that season simply lists no Bewerbe for it, without an error

### Requirement: Compact rows for Bewerbe without matches
Bewerbe without published matches SHALL stay listed on Verband pages as compact one-line rows with the note "Keine Spiele auf nuLiga veröffentlicht".

#### Scenario: Minis days
- **WHEN** the OÖHV page lists the Minis days S1–S8 without matches
- **THEN** each takes one compact line with the note, and Bewerbe with matches keep their two-line rows
