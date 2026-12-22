# CLAUDE.md – nuLiga / Handball Austria Matchcenter

This merges the existing `AGENTS.md` (Codex-style rules) with the project's FSD/OpenSpec state so a Claude Code session has the same baseline. `AGENTS.md` stays — many tools read it.

## Project owner
Chris (HTL Leonding, 4CHITM). Repo: `handball-austria-matchcenter`.

## What this is
Independent, German-language, mobile-first public handball match-center pilot for Austria, currently positioned as a **targeted nuLiga/OEHB sales prototype** (not an official nuLiga product, not a production launch). Full FSD: `openspec/docs/fsd.md`.

## Tech stack
Next.js, React, TypeScript, Zod, Vitest, Playwright (ADR-001). The only app is `v3/` (v1 root app and `v2/` removed 2026-12-04, owner: "v1 + v2 löschen"; history keeps them). Commands in `v3/`: `npm run dev` (port 3030), `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, `npm run import`, `npm audit --omit=dev`, `npm run playwright:install`. Vercel deploys need Root Directory `v3`.

## Working method (from AGENTS.md)
- Before implementing: ask up to 8 targeted clarifying questions, then write spec, plan, and Definition of Done.
- Production-like code: clear structure, small functions, minimal dependencies.
- Core logic needs tests (Vitest unit + Playwright e2e). Before finishing: run `npm test`, lint, typecheck — report results.
- Handle errors and edge cases cleanly.

## Security & privacy (from AGENTS.md + privacy-legal-review)
- Never print secrets, `.env` contents, tokens, or keys.
- Validate all request bodies/params with Zod.
- (No auth/DB in this project currently — Argon2/bcrypt/JWT/Prisma rules in AGENTS.md are template boilerplate, not yet applicable.)
- **Project-specific privacy rules (binding, status: partially-approved as of 2026-06-05)**:
  - Adult player-level stats OK only from allowlisted public match reports, fields limited to: display name, shirt number, team, goals, 7m summary, card counts, 2-min penalties.
  - **v3 (ADR-005, owner decisions 2026-10-31 + amendment 2026-11-06):** v3 shows player names of all teams as nuLiga publishes them, in adult **and youth** competitions alike (same allowed fields). Allowlist: ADR-004 "2026/27" section. (Root `src/`/v2 rule "U18 player-level disabled" is historical.)
  - Never include contacts, phone numbers, emails, referee data, source-person IDs, or player portrait links.

## Data strategy (ADR-002, ADR-004 — do not change without explicit request)
- v3 data = JSON in `v3/src/data/` (`index.json`, `snapshots/<slug>/group.json` + `reports/`), validated via Zod.
- nuLiga ingestion only via `v3/src/importer/` (operator CLI or scheduled job), never during request handling. Allowlist = ADR-004 amendment 2026-12-01 (13 championships, groups discovered from leaguePage). 24h cache, 1500ms min delay between requests, max 2 retries, no auth/login.
- Raw/normalized import cache lives in `data/import-cache/`, gitignored.
- Productive integration preference order: official OEHB/OOHV API > official export/widget > authorized nuPortalRS REST > written permission for an alternative import.

## Full-access boundaries (from AGENTS.md)
- Stop and ask before any command outside the project folder.
- Before `rm`, `mv`, recursive operations, or glob patterns: explain what's affected and wait for approval.

## OpenSpec workflow
`openspec/` is set up (`specs/`, `changes/`, `decisions/` for ADRs, `docs/` for FSD/SDD/risk/handoff docs). **Open change:** `add-archive-cups-density` (code complete; only task 3.10 left = remaining archive seasons, then archive). `expand-v3-austria` archived 2026-12-10. Living v3 specs in `openspec/specs/` (incl. `match-preview` from `2026-11-06-streamline-v3`). All older changes (6 v1 sales-prototype changes + 5 v2 Team-OS/player changes) were archived 2026-11-06 with `--skip-specs` (their specs describe the root/v2 apps and stay in the archive folders). ADR-005 (adult player names + amendments for player search, Spielverlauf and youth-like-adult 2026-11-06) and the ADR-004 2026/27 section govern v3 data.

## Current status / what's left
- **v3 (2026-11-01, archived change `2026-11-01-add-matchcenter-v3`):** mobile-first sports-site matchcenter in `v3/` (port 3030) with real nuLiga 26/27 data for HLA Challenge West + OÖ Landesliga: Tabelle, Spielplan, Spielbericht, Ranglisten, Statistik, team pages, search (teams + players), print/PDF. Data update: `cd v3 && npm run import -- all`, review snapshot diff, commit. Design record: `DESIGN.md`, contract `.impeccable/surfaces/v3-app-liga.md`.
- **v3 usability pass (2026-11-01, archived `improve-v3-usability`):** home "Meine Teams", Bewerbe by association, Spielplan page with round picker, venue pages (address/route/resin), .ics export, Spielverlauf (ADR-005 amendment), search suggestions. Out of scope by design: officials' tools/result entry.
- **streamline-v3 (2026-11-06, archived `2026-11-06-streamline-v3`, merged to `main`):** roast/pre-mortem fixes + Codex reviews: score-alignment bug fixed, date-based next match/current Runde ("Ergebnis ausständig"), ★ favorites for teams + Bewerbe (red = favorites only, no showcase team), favorites home / "Finde dein Team", Verband › Bewerb line (switch removed), 3 tabs (Ranglisten → Statistik top 10 + "Alle Ranglisten"), search finds Bewerbe + Verein aliases, Spielbericht Kurzfazit, Spielvorschau `/[bewerb]/vorschau/[nr]`, PDF link only on Tabelle/Spielplan, youth like adult (ADR-005 amendment). Later ideas (season archive, International/ÖMS/ÖHB entry) in the change's design.md.
- **declutter-v3-first-glance (2026-11-22, archived `2026-11-22-declutter-v3-first-glance`):** a friend found the home "overwhelming and bloated at first glance"; owner picked "Eine Spieleliste": favorites home = "Meine nächsten Spiele" / "Zuletzt" / "Meine Bewerbe" + "Alle Bewerbe" (~700 px instead of ~2,150 px at 390 px); first visit = one search (header search hidden) + Verband rows, server-rendered as no-JS default; desktop home column 760 px. Date-dependent tests now derive from the snapshot.
- v1 sales prototype (`/pitch`, `/demo`) was deployed to a Vercel preview that still exists; its code was removed 2026-12-04. See `openspec/docs/sales-demo-handoff.md` (contains real contact info — keep local, don't post publicly).
- Git: `main` has v2 + v3 incl. `improve-v3-usability`, `streamline-v3` (merged 2026-11-06) and `declutter-v3-first-glance` (merged 2026-11-22 on Chris's go).
- Outreach: wave 1 email to ÖHB sent (2026-06-11), no documented answer. Wave 2 draft to nu Datenautomaten (CC ÖHB) in `continuations/email-nu-datenautomaten-2026-11-05.md` — **not sent**; Chris deploys v3 himself and sends (refresh the data import right before). No outreach action without Chris.
- **expand-v3-austria (2026-12-01…05, merged PR #6):** 398 Bewerbe of 13 championships (incl. ÖMS 2026) imported (56 MB in `v3/src/data/`), discovery-driven allowlist, incremental import (`npm run import -- all|<slug>|reindex|verify|removal-hash`), `/bewerbe/<verband>`, server search, per-favorite home, nightly `.github/workflows/import.yml` **enabled** since 2026-12-10 (repo variable `IMPORT_ENABLED=true`; set `false` to stop; 290-min budget in priority order as a safety net — locally a refresh took ~7 h, on GitHub 37 min); data refreshed 2026-12-09 (410 Bewerbe). Tests use frozen data `v3/src/test-data` (`npm run build:e2e`/`start:e2e`). v1/v2 removed; Vercel needs Root Directory `v3`.
- **add-archive-cups-density (2026-12-13…17, on main, deployed):** scores only when final (approved report or seen on a later day; 0:0 placeholders gone), cup Spielpläne by nuLiga stage (1. Runde … Finale, stable `?runde=<stage>` links), report Heim/Gast switch (−35 % height), one-line team rows, German 404/error pages, season archive (gzip bundles `v3/src/data/archive/<yy-yy>/`, `/bewerbe/archiv/<season>`; 25/26, 24/25, 22/23 imported; ÖMS 2026 moved to archive), manual `import-archive.yml`, name-only removals. Vercel production = `handball-austria-matchcenter.vercel.app`, auto-deploys from `main`.
- **add-season-switch + tokenize-css-colors (2026-12-18, archived, on main):** Bewerb header season line = native `<details>` switch to the same Bewerb in other seasons (auto match by Verband + grouping + source name without sponsor/years, ambiguous/none = hidden; owner: "In der Saison-Zeile", "Saison ausblenden", "Nur automatisch"); all CSS/TSX hex colours → tokens in `:root` (guard test `v3/src/lib/colors.test.ts`, pixel-identical). Archive 23/24 imported 2026-12-18 (381 Bewerbe, 3 failed groups in issue #8). Review round 2026-12-18 (Codex + /code-review high): archive venue links, reused match numbers, ics escape fixed (`32ab376`).
- **improve-v3-orientation (2026-12-22, archived `2026-12-22-improve-v3-orientation`, on main):** Verband pages by league → region → phase (`v3/src/lib/structure.ts`: derivation + `LEAGUES` correction list, sponsor small), one short display name everywhere (`bewerbName`) with the full nuLiga name small under the title, Spielplan "Runde | Ganze Saison" (`?runde=alle`) + break note, "Bewerbe" link in the header, top-league row on first visit, sub-pages without tabs, one centred column `--content: 960px`. A new sponsor in front of a league name must be added to `SPONSOR_PREFIX`.
- Public-launch checklist remains intentionally open (placeholders, legal/privacy review, public domain) — do not treat as a coding TODO without Chris explicitly asking.

## Out of scope (do not add without explicit request)
Automated/broad scraping beyond the ADR-004 amendment 2026-12-01 (v3 nightly import of the 13 configured championships, kill switch `IMPORT_ENABLED`), login-protected access, login/admin/result-entry, live score ingestion, English UI/dark mode, native app, push notifications, analytics, backend/database, productive nuLiga integration.

## Cold-restart entry point
See `continuations/v3-handoff-2026-12-22b.md` (local, gitignored) for the current v3 state, open work with agent split, decisions and next steps (section 0 = how to reopen incl. parallel-agent ports; no database; port 3030). Older: `continuations/v3-handoff-2026-12-22.md`, `-12-17`, `-12-05`, `-11-23`.
