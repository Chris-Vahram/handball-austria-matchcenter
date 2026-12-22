# Proposal

## Why

Chris tested production on 2026-12-22 and found the app hard to read: the desktop home column sits left instead of centred, the ÖHB page is a flat list of long sponsor names ("MEHRLEBEN HLA MEISTERLIGA Hauptrunde powered by Finanzfuchsgruppe") under nuLiga's meaningless category "HLA, HLA2, RLM", and the Spielplan shows one Runde only (now Runde 15 in February, without saying it is the winter break). His words: "allgemein alle sollte einfach gut ersichtlich und übersichtlich sein, man soll sich nicht verloren fühlen". A UX pass over 14 page types (390 px + 1280 px) found four more causes; Chris took all of them (2026-12-22).

## What Changes

- **League hierarchy on Verband pages:** Bewerbe grouped by league (nuLiga grouping, else category), then by region (Ost/West/Süd/Nord/Mitte), with phases (Hauptrunde, Playoffs, Auf-/Abstiegsrunde …) as sub-rows of their league. Derived automatically from source names plus a small correction list for the top ÖHB leagues (owner: "Automatisch + Korrekturliste"). Bewerbe without matches move to the end of their league.
- **Sponsors kept, but secondary:** owner: "die Sponsoren sollten nicht gelöscht werden, die sind schon wichtig, aber gut erkenntlich". League headings show the league name large and the sponsor small beside/below it; Bewerb titles use a short display name ("HLA Challenge Ost · Hauptrunde") everywhere, the full nuLiga name stays visible small under the title and in the source line (owner: "Kurz überall, voll klein"). **Changes** the 2026-12-04 rule "long name on desktop".
- **Whole season Spielplan:** a switch "Runde / Ganze Saison" next to the round picker shows every Runde under its heading, scrolled to the current Runde (owner: "Umschalter Runde / Alle"). When the next Runde is more than 10 days away a short note says so ("Pause – nächste Runde ab 05.02.") and links to the last played Runde.
- **Header navigation:** a "Bewerbe" link next to the search on every page.
- **Top leagues on first visit:** under "Finde dein Team" a row of the main national leagues (from the correction list), each linking to its league on the ÖHB page.
- **Calmer sub-pages:** team page, Spielbericht and Spielvorschau drop the Bewerb tabs (the back link to the Bewerb stays), so there is one navigation layer.
- **One centred column:** home, Verband pages, Bewerb pages and sub-pages use one shared, centred content width on desktop, with the header aligned to it.

Data-source limitation: nuLiga has no league/region/phase fields; the hierarchy is derived from free-text names and can be wrong for unusual names. The correction list covers the national leagues; everything else falls back to today's category grouping, never hides a Bewerb.

## Capabilities

### New Capabilities
- `site-navigation`: header navigation, shared centred page width and the navigation depth of sub-pages.

### Modified Capabilities
- `competition-overview`: "Competitions grouped by association" — league → region → phase hierarchy, sponsor shown secondary.
- `league-standings-schedule`: "Bewerb name from the source" — short display name on every screen, full name small; adds "Whole season view" and "Break note".
- `home-my-team`: adds "Top leagues on first visit".

## Impact

- New pure module `v3/src/lib/structure.ts` (+ tests): display name, sponsor, league, region, phase per index entry; correction list in the same file.
- `v3/components/directory.tsx`, `v3/components/shell.tsx` (header link, title, sub-header without tabs), `v3/components/schedule.tsx` + `v3/app/[competition]/spielplan/page.tsx` (`?runde=alle`), `v3/app/page.tsx` / home components (top leagues), `v3/app/globals.css` (shared width), search result labels and favourites labels that show Bewerb names.
- No importer, schema or data change; no new dependency; no client JS beyond what exists.
- e2e expectations on titles (`liga.spec.ts`, `directory.spec.ts`, `home.spec.ts`, `report.spec.ts`, `team.spec.ts`) change.
