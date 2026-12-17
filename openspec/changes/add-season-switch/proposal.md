# Proposal

## Why

Since `add-archive-cups-density` earlier seasons are browsable, but only via `/bewerbe/archiv/<season>`. A fan on "Landesliga OÖ 26/27" who wants last season's table must leave the page, open the archive, pick the season and the Verband, and find the Bewerb again. Chris picked a season switch on the Bewerb page (2026-12-18, idea 4.2 of the 2026-12-17 handoff).

## What Changes

- The season line under the Bewerb title ("2026/27 · Stand …" / "Saison 2025/26 · Archiv") becomes a native disclosure "2026/27 ▾" that lists the seasons in which the same Bewerb exists; each entry links to that season's Bewerb page, on the same tab when the target has it.
- The same Bewerb in another season is found automatically from the source name (sponsor words, year numbers, case and punctuation ignored), within the same Verband, phase and grouping. No hand-maintained alias list (owner decision "Nur automatisch").
- Seasons without a match, or with more than one possible match, are left out; a Bewerb with no match in any other season shows the plain season line as today (owner decision "Saison ausblenden").
- Works in both directions: current → archive and archive → current/other archive seasons.
- Data-source limitation: nuLiga has no stable cross-season group id; matching by name finds ~58 % of current Bewerbe in 25/26 (209/359, measured 2026-12-18), less for older seasons. Renamed Bewerbe and one-off groups (Spieltage, tournaments) get no switch.

## Capabilities

### New Capabilities

### Modified Capabilities
- `league-standings-schedule`: adds the requirement "Season switch" (Bewerb pages offer the same Bewerb in other seasons).

## Impact

- `v3/components/shell.tsx` (season line in `Header`), new pure matcher in `v3/src/lib/` with unit tests, loader helper in `v3/src/data.ts` (reads current + archive indexes, already loaded), CSS in `app/globals.css`, one e2e test on frozen test data.
- No importer, schema or data changes; no new dependency; no client JS (native `<details>`).
