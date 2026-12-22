# site-navigation Specification

## Purpose

Keeps visitors oriented on every page: a constant way back to the overview, one consistent page width, and no more than one navigation layer on detail pages.

## Requirements

### Requirement: Header link to the overview
Every page header SHALL contain a "Bewerbe" link to the competition overview, next to the search, on phones and desktop.

#### Scenario: From a Spielbericht
- **WHEN** the user on a Spielbericht taps "Bewerbe" in the header
- **THEN** the overview of all Verbände opens

#### Scenario: First visit home
- **WHEN** the home page is shown without favorites (header search hidden)
- **THEN** the "Bewerbe" link is still in the header

### Requirement: One centred page width
On screens wider than the content width, the main content of every page SHALL be centred in one shared width, and the header content SHALL align with it.

#### Scenario: Desktop home
- **WHEN** the home page opens at 1280 px width
- **THEN** the "Finde dein Team" panel is horizontally centred and its left edge aligns with the logo

#### Scenario: Same width across pages
- **WHEN** the user goes from the home page to the ÖHB page and on to a Bewerb page at 1280 px
- **THEN** the content column keeps the same width and position

### Requirement: One navigation layer on detail pages
Team pages, Spielberichte and Spielvorschauen SHALL show one back link to their Bewerb and MUST NOT repeat the Bewerb's tabs.

#### Scenario: Team page
- **WHEN** a team page opens
- **THEN** a back link "‹ <Bewerb display name>" is shown above the team name and no Tabelle/Spielplan/Statistik tabs are shown

#### Scenario: Back to the Bewerb
- **WHEN** the user taps the back link on a Spielbericht
- **THEN** the Bewerb page opens
