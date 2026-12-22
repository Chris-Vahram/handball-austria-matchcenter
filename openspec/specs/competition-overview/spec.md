# competition-overview Specification

## Purpose
A clear entry to all competitions grouped by association, designed so it scales from the two prototype competitions to every ÖHB and Landesverband competition.

## Requirements

### Requirement: Competitions grouped by association
The overview SHALL list the Verbände and areas (ÖHB first, then the Landesverbände in nuLiga's order, then ÖMS and International), each with its number of Bewerbe and linking to its own page. Each Verband page SHALL group its Bewerbe by league (correction list, else nuLiga grouping, else category heading), then by region where names carry one, each Bewerb a sub-row named by phase or group with current round and leader. No Bewerb is ever hidden by the grouping.

#### Scenario: Prototype data
- **WHEN** the overview opens
- **THEN** "ÖHB" and "OÖHV" appear among the Verbände, and the OÖHV page lists "Landesliga OÖ" under "Männer" with current round and leader

#### Scenario: National league hierarchy
- **WHEN** the ÖHB page opens
- **THEN** "HLA Challenge" is one league heading with its sponsor ("MEHRLEBEN … powered by Finanzfuchsgruppe") in smaller type, its regions "Ost" and "West" each list "Hauptrunde" and "Abstiegsrunde" as sub-rows, and "Aufstiegsrunde" / "Aufstiegsspiele" appear under the same league

#### Scenario: Phases under their league
- **WHEN** the ÖHB page opens before the HLA Meisterliga Playoffs have matches
- **THEN** "Hauptrunde" with round and leader comes first and "Playoffs" and "Abstiegsrunde" follow with the note "Keine Spiele auf nuLiga veröffentlicht"

#### Scenario: Youth headings
- **WHEN** the WHV page opens
- **THEN** Bewerbe are grouped under headings such as "Männliche Jugend U16" with each group listed, and headings without Bewerbe are not shown

#### Scenario: Unrecognised names
- **WHEN** a Bewerb name carries no league, region or phase that can be derived
- **THEN** it is listed under its nuLiga category heading with its own name, as before

#### Scenario: Old anchor link
- **WHEN** a visitor opens `/bewerbe#ooehv`
- **THEN** the OÖHV entry is reachable on that page with one tap

### Requirement: Bewerbe without published matches
Bewerbe that nuLiga lists without any match (youth tournament days without schedule, "Teilnehmer" lists, groups marked "KEIN BEWERB") SHALL stay listed on their Verband page and in search, marked "Keine Spiele auf nuLiga veröffentlicht" (owner 2026-12-04: "1a").

#### Scenario: Minis tournament day
- **WHEN** the OÖHV page lists the Minis day "S2 - 08.11.2026" that has neither table nor schedule on nuLiga
- **THEN** it appears under "gemischte Jugend Minis" with the note "Keine Spiele auf nuLiga veröffentlicht"

### Requirement: Coverage and freshness line
The overview SHALL state which season and how many Bewerbe are covered and when the data was last imported, and that the app is an independent project, not an offer of ÖHB or nuLiga.

#### Scenario: Coverage line
- **WHEN** the overview renders after an import
- **THEN** a line shows the season 2026/27, the number of Bewerbe and the time of the last import

### Requirement: League sponsor secondary
A league heading on a Verband page SHALL show the sponsor words of its Bewerbe in smaller, muted type next to or below the league name, never drop them; when Bewerbe of one league carry different sponsor words, all distinct ones are shown. Each league heading has a unique, stable anchor.

#### Scenario: HLA Meisterliga sponsor
- **WHEN** the ÖHB page shows the HLA Meisterliga heading
- **THEN** "HLA Meisterliga" is the heading and "MEHRLEBEN … powered by Finanzfuchsgruppe" is shown smaller with it

#### Scenario: Merged league with own grouping
- **WHEN** "HLA CHALLENGE Aufstiegsspiele" (own nuLiga grouping) is merged into HLA Challenge by the correction list
- **THEN** it appears under the one "HLA Challenge" heading, whose anchor `#hla-challenge` is unique on the page

### Requirement: Empty Bewerbe last in their league
Within a league, or within a region where the league is split by region, Bewerbe without published matches SHALL be listed after the Bewerbe with matches of that same league or region.

#### Scenario: Empty rows across regions
- **WHEN** HLA Challenge Ost has a Hauptrunde with matches and an empty Abstiegsrunde, and West the same
- **THEN** the Ost section lists Hauptrunde before Abstiegsrunde, the West section likewise, and Ost and West keep their order

#### Scenario: Playoffs not started
- **WHEN** the HLA Meisterliga Playoffs have no matches yet
- **THEN** they are listed below the Hauptrunde with the note "Keine Spiele auf nuLiga veröffentlicht"
