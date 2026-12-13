# OEHB Public Importer Operations

## Scope

`npm run import:oehb -- <competition-id>` imports one configured public OEHB
competition page. Supported IDs:

- `oohv-maenner-landesliga`
- `oohv-mu18-grunddurchgang`
- `elite-cup-mu18-b`
- `hla-challenge`

The CLI is separate from Next.js rendering. It must never receive credentials
or access login-protected pages.

The public sales-demo build uses committed reviewed demo fixtures. Operators can
inspect local validated importer output under `data/import-cache/normalized/`.
Importer cache files are intentionally not an application runtime dependency.

## Cache and Pacing

- Raw snapshots: `data/import-cache/raw/`
- Validated normalized outputs: `data/import-cache/normalized/`
- Cache freshness: 24 hours
- Minimum request interval: 1500 milliseconds
- Retry limit: 2 retries after the initial request

`data/import-cache/` is ignored by Git. Never commit raw snapshots.

## Limitations

Competition-page parsing covers configured public sports tables: competition,
schedule, teams, venues, results, public report URLs, and standings. Report
statistics use a separate strict parser contract. Parser failures stop the
requested import and do not publish partially normalized data.

## Privacy Boundary

Only sports fields may reach normalized output. Contacts, phone numbers, email
addresses, referee data, private data, unrelated personal fields, player lists,
source person IDs, and portrait links are excluded.

Adult player-level publication is allowed only for separately reviewed public
adult match-report demo records under the documented publication profile. U18
player-level publication remains disabled until explicit privacy and legal
approval exists.

## Rollback

If source markup, fetching, or validation fails:

1. Stop the requested import.
2. Keep the last validated normalized output.
3. Review ignored raw snapshot locally.
4. Update parser fixtures and tests before retrying.
5. Fall back to committed curated pilot data if no validated cache exists.

## v3 nuLiga importer (`v3/src/importer/`, change `expand-v3-austria`)

Governed by the ADR-004 amendment 2026-12-01 (13 championships, discovery from
`leaguePage`, nightly GitHub Action). The sections above describe the root v1
importer only.

- Manual run: `cd v3 && npm run import -- <slug> [<slug> …]` (e.g.
  `hla-challenge-west landesliga-ooe`) or `-- all` (every discovered group, first
  run ≈ 3.5 h). Review `git diff v3/src/data/`, commit as `data(v3): nuLiga import <date>`.
  Do not commit new `registry.json` slugs before curated names exist (slugs are permanent).
- Scheduled run: `.github/workflows/import.yml`, active only while repository
  variable `IMPORT_ENABLED` is `true`. Stop: set it to `false` (no deploy needed).
- Each scheduled run has a 290-minute budget (`--budget 290`): new groups first, then
  groups with matches within ±3 days, then oldest refresh first. A full refresh takes
  ~7 h, so quiet groups are refreshed every 2–3 nights; unprocessed groups keep their data.
- Failure: failed groups keep their last files, the others are committed; one
  GitHub issue "nuLiga-Import fehlgeschlagen" lists failed groups. Failing tests or
  typecheck → no data commit at all.
- Rebuild derived files without network: `npm run import -- reindex`.
- Tests (unit + e2e) use the frozen data in `v3/src/test-data`; e2e: `npm run build:e2e`,
  `npm run start:e2e`, `npm run test:e2e`.
- Removal request: `npm run import -- removal-hash "<name>" "<team>"`, add the
  printed hash to `v3/src/data/removals.json`, run the import, commit. Rewrite Git history of
  the affected files only if the requester insists.

### Removal request across seasons and versions (add-archive-cups-density)

1. Entry: `npm run import -- removal-hash "<name>" --name-only` (every team and season,
   also archive bundles; homonyms are removed too) or `removal-hash "<name>" "<team>"`
   (one team). Add the printed value to `v3/src/data/removals.json`.
2. `npm run import -- reindex` (applies the list offline to current files and archive
   bundles), then `npm run import -- verify` must print "Data OK". Commit.
3. Git history (only if the requester insists): find the affected files with
   `git log --all -S '<name>' --name-only -- v3/src/data` (archive bundles are gzip: use
   `git log --all --name-only -- v3/src/data/archive` and check bundles with
   `zcat`), rewrite exactly those paths with `git filter-repo --path <file> --invert-paths`
   followed by re-adding the cleaned current file, force-push after the owner's OK.
4. Deployments: delete Vercel deployments built before the removal commit
   (Vercel → Deployments → ⋯ → Delete), keep the current production one.
