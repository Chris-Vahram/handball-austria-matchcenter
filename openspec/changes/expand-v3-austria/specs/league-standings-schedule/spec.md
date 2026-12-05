# Spec Delta

## ADDED Requirements

### Requirement: Tabs follow available data
A Bewerb SHALL show the Tabelle and Statistik tabs only when the source provides a table or statistics for it; a Bewerb without a table MUST open on its Spielplan.

#### Scenario: Tournament without table
- **WHEN** a visitor opens an OÖHV "gemischte Jugend U10" tournament group that has matches but no table
- **THEN** the Bewerb opens on the Spielplan, and no Tabelle or Statistik tab is shown

#### Scenario: League with table
- **WHEN** a visitor opens Landesliga OÖ
- **THEN** Tabelle, Spielplan and Statistik tabs are shown as before

### Requirement: Bewerb name from the source
Every imported Bewerb SHALL have a short name (curated, else the nuLiga group name without a "powered by …" sponsor suffix) and a long name (curated, else the full nuLiga group name). Phones SHALL show the short name, wider screens the long name (owner 2026-12-04: "wenn auf Handy zu lang ist der Langname, passt auch Kürzel, dynamisch auf Desktop"). The full nuLiga name MUST remain visible in the source line.

#### Scenario: Curated name
- **WHEN** the HLA Challenge West page renders on a phone
- **THEN** the title reads "HLA Challenge West", on desktop "MEHRLEBEN HLA CHALLENGE West", and the source line names the full nuLiga group

#### Scenario: Uncurated group
- **WHEN** a WHV group "WHV-U10 - Gr.1" without curated name renders
- **THEN** its title is "WHV-U10 - Gr.1" on every screen, with "WHV" in the Verband line

#### Scenario: Sponsor suffix
- **WHEN** "MEHRLEBEN HLA CHALLENGE Ost Hauptrunde powered by Finanzfuchsgruppe" renders on a phone
- **THEN** the title reads "MEHRLEBEN HLA CHALLENGE Ost Hauptrunde"

#### Scenario: Bewerb without matches
- **WHEN** a visitor opens a Bewerb that has neither table nor matches
- **THEN** it opens on the Spielplan with the note "Keine Spiele auf nuLiga veröffentlicht"
