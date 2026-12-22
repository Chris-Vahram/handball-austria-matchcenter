## MODIFIED Requirements

### Requirement: Bewerb name from the source
Every imported Bewerb SHALL have a display name shown on every screen size: league (correction list or nuLiga grouping) + region + phase/group, without sponsor words; without a derivable league, the curated or short source name, preceded by the category heading when that name alone does not say its age group or team. The full nuLiga name, including sponsors, MUST stay visible in smaller type under the page title and in the source line. Owner 2026-12-22: "Kurz überall, voll klein".

#### Scenario: Curated name
- **WHEN** the HLA Challenge West page renders on a phone or on desktop
- **THEN** the title reads "HLA Challenge West · Hauptrunde" and "MEHRLEBEN HLA CHALLENGE West Hauptrunde powered by Finanzfuchsgruppe" is shown small under it and in the source line

#### Scenario: Uncurated group
- **WHEN** a WHV group "WHV-U10 - Gr.1" without curated name renders
- **THEN** its title is "WHV-U10 - Gr.1" on every screen, with "WHV" in the Verband line

#### Scenario: Name without age group
- **WHEN** the StHV group "Final4" under "StHV MJU16" renders
- **THEN** its title is "StHV MJU16 · Final4", while its row on the StHV page reads "Final4"

#### Scenario: Sponsor suffix
- **WHEN** "MEHRLEBEN HLA CHALLENGE Ost Hauptrunde powered by Finanzfuchsgruppe" renders
- **THEN** the title reads "HLA Challenge Ost · Hauptrunde" on every screen and the breadcrumb does not repeat the title

#### Scenario: Bewerb without matches
- **WHEN** a visitor opens a Bewerb that has neither table nor matches
- **THEN** it opens on the Spielplan with the note "Keine Spiele auf nuLiga veröffentlicht"

#### Scenario: Found by old names
- **WHEN** the user searches "MEHRLEBEN HLA CHALLENGE" or "powered by Finanzfuchsgruppe"
- **THEN** the HLA Challenge Bewerbe are found, listed with their display names

#### Scenario: Favorite survives the rename
- **WHEN** a visitor followed "MEHRLEBEN HLA CHALLENGE Ost Hauptrunde" before this change
- **THEN** the favorite still resolves (stored by Bewerb id) and shows "HLA Challenge Ost · Hauptrunde"

#### Scenario: Print title
- **WHEN** the PDF/print view of a Bewerb renders
- **THEN** its heading is the display name with the full nuLiga name in the source line, layout otherwise unchanged

## ADDED Requirements

### Requirement: Whole season view
The Spielplan page SHALL offer a switch between the single-Runde view and the whole season. The whole season lists every Runde (or knockout stage) under its own heading in order, with the current Runde marked, and works without JavaScript. The switch opens it at the current Runde (the last Runde when the season is over); any whole-season page starts with a "Zur aktuellen Runde" link. Bewerbe without matches show no switch.

#### Scenario: Open whole season
- **WHEN** the user on the HLA Meisterliga Spielplan taps "Ganze Saison"
- **THEN** all 22 Runden are listed with headings "Runde 1 · dates" … "Runde 22 · dates", played matches with scores, and the page opens at the current Runde

#### Scenario: Back to one Runde
- **WHEN** the user taps "Runde" in the switch
- **THEN** the single-Runde view with the round picker returns, on the current Runde

#### Scenario: Direct link
- **WHEN** someone opens a shared `?runde=alle` URL without anchor
- **THEN** the page starts at the top with a "Zur aktuellen Runde" link to the current Runde's heading

#### Scenario: Cup stages
- **WHEN** the whole season of a cup is shown
- **THEN** the headings use the stage names ("1. Runde", "Achtelfinale" …)

### Requirement: Break note
When the first match of the current Runde is more than 10 days after today (Europe/Vienna) and an earlier Runde has results, the Spielplan SHALL say so above the matches and link to the last Runde with results.

#### Scenario: Winter break
- **WHEN** the HLA Meisterliga Spielplan opens on 22.12.2026 and Runde 15 starts on 05.02.2027
- **THEN** a note reads "Pause – nächste Runde ab 05.02." with a link "Letzte Ergebnisse (Runde 14)"

#### Scenario: Normal week
- **WHEN** the current Runde starts within 10 days
- **THEN** no note is shown
