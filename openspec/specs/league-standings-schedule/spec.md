# league-standings-schedule Specification

## Purpose
The Liga page shows the full Tabelle and the season Spielplan of one competition, readable on a phone first, with the user's showcase team marked.

## Requirements

### Requirement: Competition switch
Every Bewerb page SHALL show a "Verband › Bewerb" line above its title, where the Verband links to the competition overview scrolled to that Verband's section; the overview MUST always list all Verbände and their Bewerbe (no exclusive filter), and the navigation MUST NOT depend on the number of configured competitions.

#### Scenario: Switch competition
- **WHEN** the user on the HLA West page taps "ÖHB", then "Landesliga OÖ" in the OÖHV section of the overview
- **THEN** the Landesliga Liga page is shown with its own table and schedule

### Requirement: Complete standings table
The Liga page SHALL show all teams of the group with Rang, full official team name, Spiele, Siege-Unentschieden-Niederlagen, Tore, Tordifferenz and Punkte, in nuLiga's order, as a semantic data table.

#### Scenario: HLA West table
- **WHEN** the HLA West page is opened with the 31.10.2026 data
- **THEN** 8 rows are shown, row 7 reads "SK Konstant Traun / Edelweiss", 6 Spiele, 3-0-3, 170:191, −21, 6 Punkte

#### Scenario: Screen reader
- **WHEN** a screen reader reads the table
- **THEN** column headers are announced for each cell

### Requirement: Phone fit without horizontal scrolling
At a viewport width of 390 px the page SHALL show every table column and the full team names without horizontal scrolling; long names MAY wrap to a second line.

#### Scenario: 390 px viewport
- **WHEN** the Liga page renders at 390 px width
- **THEN** the document scroll width equals the viewport width and no team name is truncated

### Requirement: Season schedule by Runde
The page SHALL show the whole season's Spielplan grouped by Runde, opening on the current Runde: the Runde of the earliest match dated today or later (Europe/Vienna), or the last Runde when no such match exists. Matches dated before today without a result MUST NOT hold back the current Runde. Controls step to earlier and later Runden. Each match shows date, time, Spielnummer, home, away and result, "angesetzt" or "Ergebnis ausständig".

#### Scenario: Current round on open
- **WHEN** the HLA West page opens on 06.11.2026 with the 05.11.2026 data
- **THEN** Runde 7 is shown

#### Scenario: Postponed match
- **WHEN** a Runde-6 match was moved to February and the page opens in January
- **THEN** the Runde of the next dated match is shown, and the moved match appears in its Runde with its new date

#### Scenario: Step rounds
- **WHEN** the user steps forward from Runde 7
- **THEN** Runde 8 is shown

### Requirement: Today marker
Matches on the current day (Europe/Vienna) SHALL be marked "Heute" in red in the schedule; red is otherwise reserved for the showcase team and navigation state.

#### Scenario: Match day
- **WHEN** the schedule shows a round with a match dated today
- **THEN** that day's heading reads "Heute" in red

### Requirement: Link to report
A played match with an imported report SHALL link to its Spielbericht; a report not yet approved by nuLiga MUST be labeled "noch nicht genehmigt".

#### Scenario: Unapproved report
- **WHEN** a played match's report is marked unapproved in the source
- **THEN** the match shows the label "noch nicht genehmigt" and still links to the report

### Requirement: Source and freshness
Every Liga page SHALL show "Quelle: nuLiga", the import time ("Stand"), and that this is an independent prototype not affiliated with ÖHB or nuLiga.

#### Scenario: Footer
- **WHEN** any Liga page renders
- **THEN** the source, Stand timestamp and independence note are visible

### Requirement: Empty and stale states
If no import exists for a competition the page SHALL say so instead of showing an empty table; if the newest import is older than 7 days the Stand MUST be marked as outdated.

#### Scenario: No data yet
- **WHEN** a configured competition has no imported dataset
- **THEN** the page states that no data has been imported yet

### Requirement: Visible link affordance
Every element that navigates SHALL look interactive without hover: match rows carry a chevron, team names in tables are styled as links.

#### Scenario: Phone
- **WHEN** the Tabelle renders at 390 px
- **THEN** team names are visibly marked as links and each played match row shows a chevron

### Requirement: Tabs are real pages
The competition tabs SHALL be Tabelle, Spielplan and Statistik, each a separate page with exactly one active tab; sub-pages (team, report, preview, full ranking lists) show a compact breadcrumb instead of a second large competition heading.

#### Scenario: Active tab
- **WHEN** the user opens the Spielplan tab
- **THEN** the Spielplan tab is marked active and the page shows the schedule

### Requirement: Round picker
The Spielplan page SHALL let the user jump to any Runde directly (with its date span), besides stepping, and works without JavaScript.

#### Scenario: Jump
- **WHEN** the user picks Runde 10
- **THEN** Runde 10 is shown

### Requirement: Compact match rows
Match rows SHALL show home and away team on separate lines, each score on the same line as its team in the figure style, and keep the meta line to match number and venue name (linking to the venue); approval and rescheduling notes appear only when they apply. A match dated before today (Europe/Vienna) without a result SHALL show "Ergebnis ausständig". Rows of played matches with a report link to the report; rows of matches without a result link to the preview.

#### Scenario: Played match
- **WHEN** match 23 is listed
- **THEN** 37 is on the line of Bregenz Handball FT, 35 on the line of SK Konstant Traun / Edelweiss, the score is the most prominent figure in the row and the venue links to its venue page

#### Scenario: Result missing
- **WHEN** a match dated before today has no result
- **THEN** its row shows "Ergebnis ausständig" instead of an empty score

### Requirement: Favorite teams highlighted
Tables, match rows and ranking lists SHALL highlight the visitor's favorite teams; without favorites no row is highlighted.

#### Scenario: Traun is a favorite
- **WHEN** Traun is a favorite and the HLA West Tabelle opens
- **THEN** the Traun row is tinted and its name is red

#### Scenario: Internal navigation
- **WHEN** Traun is a favorite and the user moves Tabelle → Statistik → Spielplan via links, the round picker and browser back, without a reload
- **THEN** Traun's rows are highlighted on every page

#### Scenario: No favorites
- **WHEN** a visitor without favorites opens the HLA West Tabelle
- **THEN** no row is highlighted

### Requirement: Tabs follow available data
A Bewerb SHALL show the Tabelle and Statistik tabs only when the source provides a table or statistics for it; a Bewerb without a table MUST open on its Spielplan.

#### Scenario: Tournament without table
- **WHEN** a visitor opens an OÖHV "gemischte Jugend U10" tournament group that has matches but no table
- **THEN** the Bewerb opens on the Spielplan, and no Tabelle or Statistik tab is shown

#### Scenario: League with table
- **WHEN** a visitor opens Landesliga OÖ
- **THEN** Tabelle, Spielplan and Statistik tabs are shown as before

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

### Requirement: Season switch
Every Bewerb page with a title header SHALL let the user open the same Bewerb in other imported seasons from the season line under the title. A season is offered only when exactly one Bewerb of that season matches by Verband, grouping (or, without grouping, the source heading) and source name, ignoring sponsor words, year numbers, case and punctuation. The switch MUST work without JavaScript and MUST NOT add height while closed.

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
