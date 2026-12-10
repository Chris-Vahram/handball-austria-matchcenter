# Tasks: expand-v3-austria

Prerequisite: `declutter-v3-first-glance` merged.

## 1. Decisions and docs first

- [x] 1.1 ADR-004 amendment "National 26/27 allowlist + scheduled import" with owner quotes of 2026-11-21 ("Alles voll", "Viele Dateien im Git", "Automatisch (GitHub Action)"), robots.txt check, kill switch; ADR-002 note on scheduled ingestion
- [x] 1.2 Update CLAUDE.md "Out of scope" (automated scraping now allowed only as ADR-004 describes) and `openspec/docs/oehb-importer-operations.md`
- [x] 1.3 Resolve open questions (User-Agent, ÖMS 2026, curated names) with the owner (2026-12-01, design decision 15)

## 2. Discovery and allowlist

- [x] 2.1 Config: 13 championships (incl. ÖMS 2026) + federation codes; User-Agent with repo URL; remove per-group `COMPETITIONS` → removal moved to 3.4/4.1 (app still reads it as curated metadata); StHV federation code `STHV` to verify in 6.1
- [x] 2.2 Parser `parseLeaguePage` (headings, groupPage + groupsGroupingPage links, order, skip empty headings) and `parseGroupingPage`; fixtures from OÖHV, WHV, ÖHB leaguePages + one grouping page
- [x] 2.3 `isAllowedSourceUrl` driven by discovery result; tests: unconfigured championship, unknown group, login/club/person URLs, `regionMeetingFilter` rejected
- [x] 2.4 Registry (append-only slugs, collision suffix, seeds `hla-challenge-west`/`landesliga-ooe`) + `names.json` overrides; unit tests for rename and collision
- [x] 2.5 After first full import: draft curated names for all adult leagues in `names.json`, owner reviews the list — list in `names-review.md` (74 groups); owner 2026-12-05: "So übernehmen" → nuLiga names without "powered by …" stay, only HLA Challenge West + Landesliga OÖ curated; `names.json` unchanged

## 3. Incremental import and storage

- [x] 3.1 New layout (`index.json`, `venues.json`, `snapshots/<slug>/group.json`, `reports/<meeting>.json`) + Zod schemas; tolerate missing standings/stats (`hasTable`, `hasStats`)
- [x] 3.2 Incremental rules: approved reports/venues never refetched, stats only on schedule/standings change, byte-identical output for quiet groups; per-group error isolation with summary (stats rule = played results changed; venue refresh dropped, see design 5 notes)
- [x] 3.3 Write `index.json` and `search.json` at the end of every run (+ `venue-matches.json`; `npm run import -- reindex` rebuilds them without network)
- [x] 3.4 One-time migration of the two existing snapshots; delete old files after migration (deleted 2026-12-04 on owner OK; frozen copy kept as test data in `src/test-data`)
- [x] 3.5 Suppression list `removals.json` (hashes only) applied to reports, rankings, timelines, search index (search.json is built from the filtered files); `npm run import -- removal-hash`
- [x] 3.6 Unit tests: removed player not restored by re-import, quiet group no diff, approved report skipped, unapproved refetched, Minis group without table imports, youth report keeps allowed player fields only (youth: no youth fixture committed on purpose — birthdates/pass numbers in raw pages; the strict `reportSchema` validates every imported report, incl. the youth reports of the first full import)

## 4. App at scale

- [x] 4.1 `src/data/index.ts`: fs-based loader with React `cache`; `outputFileTracingIncludes` for `src/data/**` (per-process memo instead of React `cache`: React 18.3 stable has no `cache`, and vitest/e2e share the loader)
- [x] 4.2 Replace full `generateStaticParams` with index-level + curated pages; `dynamicParams = true`, `revalidate = 3600`
- [x] 4.3 `/bewerbe` Verband rows + `/bewerbe/[verband]` with headings; `/bewerbe#slug` ids kept; coverage/freshness line; update declutter Verband links
- [x] 4.4 Tabs from `hasTable`/`hasStats`; `/<slug>` → Spielplan redirect without table; title from curated name or nuLiga name
- [x] 4.5 Search: server-filtered `/suche/vorschlaege?q=` (max 8), results capped at 20 per kind with "Weitere anzeigen", Erwachsene before Jugend; remove `/suche/index.json`
- [x] 4.6 Home: `/<slug>/home.json` per followed Bewerb/team; team rows from match participants when no standings; Bewerb row → Spielplan without rank/leader; e2e with a followed tournament team + Bewerb; remove ponytail "ships everything" note
- [x] 4.7 Venue pages from `venues.json` + match index instead of scanning all competitions

## 5. Automation

- [x] 5.1 `.github/workflows/import.yml`: nightly cron + manual dispatch, kill switch as job-level `if: vars.IMPORT_ENABLED == 'true'` (skipped job → no request, commit or issue), concurrency group, import → test → typecheck → commit `v3/src/data/**` only
- [x] 5.2 Failure path: no commit, create/update one issue listing failed groups (changed 2026-12-04: failed groups keep their files, others commit; failing tests/typecheck block the commit — spec + design 5)
- [x] 5.4 Time budget + priority order (`--budget`, `importOrder`), workflow `--budget 290`; unit tests for order and budget stop — real run `--budget 1` on 2026-12-10: 0 groups processed, all 410 kept, exit 0, verify OK
- [x] 5.3 Dry run via `workflow_dispatch` with `IMPORT_ENABLED=true` (owner present) — 2026-12-10 run 48443999436: 37 min on GitHub, 412 groups, 0 failed, verify + 108 tests OK, commit b1d914b, no issue; scheduled runs before were skipped by the kill switch

## 6. Verify

- [x] 6.1 First full local import (~3.5 h); add fixtures for every new HTML format met; record request count and duration — 2026-12-04: 8.4 h (nuLiga ~8 s/page), 398 groups discovered, 297 on the first pass; 9 new formats fixed with fixtures (cup schedules/round headings/byes, draw lists, undated rows and blocks, tournament-day lists, reports without lineup, fewer lineup goals than score, empty reports, empty rankings, HTTP 500 group stats); retries → 398/398
- [x] 6.2 Measure repo growth, `next build` time, server function size against estimates in design.md — `src/data` 56 MB / 2,718 files (estimate 95 MB), search.json 1.7 MB, `next build` 8.7 s with 166 prebuilt pages, `.next/server` 26 MB + traced data
- [x] 6.3 e2e: directory → Verband → Bewerb, tournament group opens Spielplan without Tabelle tab, search suggestions ≤ 8, results paging, 390 px no horizontal scroll on Verband pages
- [x] 6.4 Gate: `npm test && npm run lint && npm run typecheck && npm run build`, `npm run start` + `npm run test:e2e`, `npm audit --omit=dev`
- [x] 6.5 Screenshots (Verband page, tournament group, search) into `.impeccable/review/`, impeccable finish review — screenshots with real data (`expand-verband-ooehv-390.png`, `expand-cup-390.png`, `expand-hla-desktop.png`) checked by hand; no separate finish-review agent run
- [x] 6.6 Codex review + adversarial review of the diff (high-stakes: automation + legal + scale) — `/codex:review` refused focus text; adversarial review 2026-12-05 "needs-attention", 4 findings fixed: partial discovery keeps Bewerbe (`buildIndex`), reports written before group.json + `import -- verify` before the nightly commit, removals applied offline to all stored files, cup team pages/player links resolve
