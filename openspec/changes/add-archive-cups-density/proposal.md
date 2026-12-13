# Proposal: add-archive-cups-density

## Why

Owner request 2026-12-13: (1) cup schedules by knockout round ("Achtelfinale", "Finale") instead of calendar weeks, (2) a season archive with every earlier season nuLiga has, (3) a general and density roast of the whole site, especially team and report pages, then a pre-mortem with fixes.

The roast (screenshots 2026-12-13, `.impeccable/review/roast-*.png`) found:
- **Wrong results:** nuLiga shows `0:0` for matches that have not finished; 12 such matches are stored as played draws (e.g. UHC Salzburg – Traun on 12.12., shown as "U" in form and on the home page).
- **Scheduled runs start 14–16 h late** (GitHub delays the 03:15 cron to ~17:00–19:15 Vienna, i.e. during matches), so in-progress scores can be stored as final.
- **Cups** show "Runde 6 · 07.12.–09.12." (calendar weeks); nuLiga's schedule names the rounds.
- **Density:** team page 2,626 px and report page 2,479 px at 390 px; result rows ~75 px (three-line date + venue); each lineup lists 16–18 rows at 40 px.
- Small: "Tabelle & Spielplan als PDF" on Bewerbe without table; Teamvergleich header crowded at 390 px.

nuLiga has league pages for the seasons 16/17 to 25/26 (checked 2026-12-13: OÖHV 16/17 … 25/26 = 200, 14/15 = 404).

## What Changes

- **Knockout stages:** the importer keeps nuLiga's schedule section headings (`tr.table-split h2`) as each match's `stage`; groups with stages number rounds by stage order, and every "Runde N" label shows the stage name instead. Byes ("Freilose") stay out.
- **Results only when final:** a `0:0` without report is no result; a score is ignored while the match has not ended by schedule (kick-off + 2 h, Europe/Vienna) unless an approved report exists.
- **Season archive:** every earlier season nuLiga publishes (16/17–25/26, plus ÖMS and International of those years) imported once into compressed per-group bundles (`src/data/archive/<season>/`); `/bewerbe` gets a season choice, archived Bewerbe use the same pages with a season label. Archive imports run on demand (manual workflow), never nightly. **ADR-004 amendment** for the archive allowlist.
- **Density:** team results one line per match without venue; report lineups switch Heim/Gast on phones (both side by side from 900 px), compact rows, players without entries muted, shirt order kept; Bewerbe without matches as compact rows; PDF link only with a table; Teamvergleich header fixed.
- **Pre-mortem** after implementation, fixes in this change.

## Capabilities

### Modified Capabilities
- `league-standings-schedule`: rounds by knockout stage, results only when final.
- `match-report`: phone lineup switch, compact rows.
- `team-pages`: one-line result rows.
- `competition-overview`: season choice, compact rows for Bewerbe without matches.
- `nuliga-ingestion`: stages, final-result rule, archive seasons.
- `table-schedule-print`: PDF link only for Bewerbe with a table.

## Impact

- Code: `v3/src/importer/{parse,import,config,store,cli}.ts`, `v3/src/data/index.ts`, `v3/src/lib/rounds.ts`, schedule/report/team/directory components, `/bewerbe` pages, new `.github/workflows/import-archive.yml`.
- Data: `matches[].stage` added (one-time diff); archive ≈ 3 MB gzip per season (measured: current season 59 MB raw → 2.9 MB as gzip bundles), ≈ 30–40 MB for ten seasons.
- Privacy: archive holds player names of earlier seasons incl. youth (ADR-005 rule unchanged); removal list must cover archive bundles.
