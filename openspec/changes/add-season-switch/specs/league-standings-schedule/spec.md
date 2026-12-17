## ADDED Requirements

### Requirement: Season switch
Every Bewerb page with a title header SHALL let the user open the same Bewerb in other imported seasons from the season line under the title. A season is offered only when exactly one Bewerb of that season matches by Verband, phase, grouping and source name, ignoring sponsor words, year numbers, case and punctuation. The switch MUST work without JavaScript and MUST NOT add height while closed.

#### Scenario: Open last season from the current Bewerb
- **GIVEN** "Landesliga OÖ" 2026/27 and a Bewerb with the same Verband and name in the 2025/26 archive
- **WHEN** the user opens the season line on the Tabelle page and taps "2025/26"
- **THEN** the 2025/26 Bewerb page opens on its Tabelle tab with the header "Saison 2025/26 · Archiv"

#### Scenario: Sponsor rename still matches
- **GIVEN** "MEHRLEBEN HLA MEISTERLIGA Hauptrunde powered by Finanzfuchsgruppe" in 2026/27 and "HLA MEISTERLIGA Hauptrunde" in 2025/26 (both ÖHB)
- **WHEN** the user opens the season line
- **THEN** "2025/26" is offered and links to the 2025/26 Hauptrunde

#### Scenario: Back from the archive
- **WHEN** the user on an archived Bewerb opens the season line
- **THEN** the current season (if matched) and other matched archive seasons are listed, newest first, the shown season marked as current

#### Scenario: Tab kept where possible
- **WHEN** the user switches season on the Spielplan tab
- **THEN** the target opens on its Spielplan; on the Statistik tab, a target without statistics opens on its default tab

#### Scenario: No match
- **WHEN** a Bewerb has no unique match in any other season
- **THEN** the season line shows as plain text without a disclosure control
