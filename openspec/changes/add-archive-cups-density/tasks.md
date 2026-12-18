# Tasks: add-archive-cups-density

Revised 2026-12-13 after the Codex adversarial review of the plan (design decisions marked [R1]–[R8]).

## 0. Pilot (before any archive data)
- [x] 0.1 Read-only discovery pilot 16/17–25/26 (leaguePages only, no writes): status, groups, groupings per championship; record numbers in design.md — 2026-12-13: 120 pages, 2,212 direct groups + 456 groupings, International from 20/21, see design 14

## 1. Final results (roast bugs) [R1][R2]
- [x] 1.1 Fetcher returns the observation time (cache keeps the original fetch time)
- [x] 1.2 Finality rule: approved report, or score observed on a later Vienna day than the match date; 0:0 without report never a score; provisional = scheduled, no score, no report link
- [x] 1.3 Reports stored/linked only for final matches; schedule vs approved report mismatch → approved report score shown everywhere (no refetch)
- [x] 1.4 Tests: 12.12. placeholder, delayed match at 20:05, cached match-day page next day, multi-hour run, approved report same evening, held score report URL 404, mismatch
- [x] 1.5 Re-import affected groups, verify — 13 groups re-imported 2026-12-13, 0 placeholders left, verify OK (found: 0:0 with an empty linked report → finalize runs again after reports)

## 2. Knockout stages [R5]
- [x] 2.1 `stage` in `parseSchedule` (only table-split headings inside the schedule table, "Weitere Spiele" before the first heading) + `matchSchema` (default null)
- [x] 2.2 Stage order by earliest match date; `roundLabel`; stage-slug URLs (`?runde=<stage>`) with numeric fallback for leagues; replace every "Runde N" text
- [x] 2.3 Tests on the reversed fixture: forward navigation, stable link after inserting a later stage; e2e cup Spielplan shows stage names
- [x] 2.4 Re-import cup groups — 46 cup/tournament groups 2026-12-13, 38 with stages; stage order by date + kick-off time (ÖMS finals day: Halbfinale … Finale); only h2 rows are headings (leagues use tr.table-split on match rows)

## 3. Season archive [R3][R4][R6][R7]
- [x] 3.1 ADR-004 amendment: archive allowlist (seasons × championships, manual runs only); season ownership incl. ÖMS 20yy+1
- [x] 3.2 Disjoint configs `CURRENT` / `ARCHIVE[season]`, allowlist and discovery per mode; test: nightly never requests an archive championship
- [x] 3.3 Removals: name-only entries; removal pass + verify over archive bundles; ops doc for history rewrite and deleting old deployments; fixture test — **gate before any archive import**
- [x] 3.4 Storage: gzip bundles, per-season index/registry/status, write order bundle → index → status, `archive-repair`, `--rebuild <slug>`, absent only on 404; tracing `./src/data/**/*.json.gz`
- [x] 3.5 Loader: current index first, else archive; slug in exactly one source (verify)
- [x] 3.6 `npm run import -- archive <season> [--budget]`; tests: resume, interruption + repair, 200 without matrix → failed, empty matrix rechecked
- [x] 3.7 UI: season choice on /bewerbe, /bewerbe/archiv/<season>[/<verband>], "Saison … · Archiv", no "veraltet"
- [x] 3.8 `import-archive.yml` (dispatch only, shared concurrency group, budget, verify, pull --rebase + push retry, artifact on push failure); nightly gets the same push retry
- [x] 3.9 Import 25/26 (incl. ÖMS 2026 transition), preview deploy, cold archived report renders, record function size — **gate before further seasons** — 2026-12-13/14: 376 groups (65 ÖMS 2026 adopted offline), 5,924 + 316 pages, 2 h 33 min locally, 6.1 MB gzip; ÖMS 2026 left the nightly list in the same commit; local prod build: archive pages 200, 377 bundles traced; preview deploy pending (Vercel login expired)
- [ ] 3.10 Remaining seasons via the workflow; record sizes and times — done: 25/26 (376, incl. ÖMS 2026 rebuilt fresh 2026-12-17), 24/25 (355, 7,062 pages), 22/23 (370, 6,736 pages), 23/24 (381, 7,067 pages, 3 h 01, 5.7 MB; 3 groups failed → issue #8, retried on next start); open: 21/22, 20/21, 19/20, 18/19, 17/18, 16/17 (dispatch one at a time: `gh workflow run "nuLiga archive import" -f season=23/24`)

## 4. Density [R8]
- [x] 4.1 Team page: one-line result and upcoming rows (names may wrap), no venue in results, compact player rows; ≥ 10 % shorter (measured −11.5 %); test 320/390 px
- [x] 4.2 Report: Heim/Gast native radios (focus visible, no-JS, CSS-off both lineups, 899/900 px), compact rows, muted rows without entries, shirt order
- [x] 4.3 Verband page: compact rows for Bewerbe without matches
- [x] 4.4 PDF link only with table; Teamvergleich header at 390 px
- [x] 4.5 Measure heights at 390 px before/after, screenshots — report 2,479 → 1,609 px (−35.1 %), team 2,626 → 2,323 px (−11.5 %, spec target set to ≥ 10 %, see design 11); `.impeccable/review/density-*.png`

## 5. Verify
- [x] 5.1 Unit + e2e, lint, typecheck, build, audit
- [x] 5.2 Pre-mortem of the site, fixes in this change
- [x] 5.3 Codex review of the diff; commit/PR/merge, deploy — Codex code review 2026-12-14 (7 findings fixed, design 17); pushed to main, Vercel production deploys automatically (Git integration verified 2026-12-14)
