# Design: add-archive-cups-density

## Context

v3 imports 412 current Bewerbe nightly (`expand-v3-austria`). Rounds come from `assignRounds` (contiguous numbering, else calendar weeks). Data lives as files in `v3/src/data` (59 MB) and is read with `fs` at render time; Vercel functions trace `src/data/**` (limit 250 MB). Owner answers 2026-12-13: archive **"Alles, was nuLiga hat"**; team results **"Einzeilig ohne Halle"**; report: *"vielleicht soll man sich aber gescheitere Sortierung und Anzeige dieses Spielberichts überlegen, mehrere Möglichkeiten durchgehen und entscheiden was das beste ist"* (decision 6).

## Goals / Non-Goals

**Goals:** cup rounds named as on nuLiga; no false results; every earlier nuLiga season browsable; team and report pages ≥ 35 % shorter on phones without hiding data; roast fixes.

**Non-Goals:** search across archive seasons (archive is reached via the season choice; search stays current season); comparing seasons; re-importing finished seasons nightly; custom domain / public launch.

## Decisions

1. **Stage from the schedule.** `parseSchedule` remembers the text of the last `tr.table-split h2` and stores it as `stage` on each following match (`null` when the table has none). Byes ("Freilose …") produce no match rows (already skipped: no Nr.), so they never become a stage. `matchSchema.stage: string | null` (default `null` when missing, so stored files and test data stay valid; the next import writes the field once).
2. **Rounds from stages.** When any match has a stage, `assignRounds` numbers rounds by first appearance of the stage (stage 1 = Runde 1 …) instead of calendar weeks, so all round-based UI (picker, stepper, current round, team page "Runde") keeps working. A single `roundLabel(matches, round)` returns the stage name or "Runde N"; every "Runde N" text uses it. The picker shows stage names with date span.
3. **Final results only.** A score counts only if (a) it is not `0:0` without a report, and (b) the match ended by schedule (kick-off + 2 h, Europe/Vienna) at import time or an approved report exists. Otherwise the match is stored as scheduled (score `null`), and the next run picks up the final score. Rationale: GitHub starts the "03:15" cron 14–16 h late (runs 2026-12-10/11/12 at 17:54, 19:14, 17:56 Vienna), i.e. during matches. Moving the cron does not help; the rule makes run time irrelevant.
4. **Archive seasons and allowlist.** Config lists archive seasons `16/17 … 25/26` and builds championship strings per season from the current Verband codes (`<code> yy/yy`), plus `ÖMS 20yy` and `International 20yy/yy` of the same years. A leaguePage answering 404 or without groups is skipped and recorded in `archive/<season>/missing.json` so it is not retried. ADR-004 amendment: these leaguePages and the groups discovered from them, same subpages and limits; archive imports only via manual run.
5. **Archive storage.** One gzip bundle per group: `src/data/archive/<season>/<slug>.json.gz` = `{ group, reports }` (validated with the existing schemas), plus `archive/<season>/index.json` (same entry schema, `archived: true`). Measured: current season 59 MB raw → 2.9 MB gzip; ten seasons ≈ 30–40 MB, inside the function limit. Slugs come from the same append-only registry (keys contain the championship, so `<verband>-25-26-<name>` style slugs never collide with current ones). Finished bundles are never rewritten except by the removal pass.
6. **Report page: Heim/Gast switch (owner asked to weigh options).** Options considered: (a) collapse players without entries — rejected (breaks the shirt-number order the owner relies on); (b) sort by goals — rejected (nuLiga and box scores list by shirt number; the Kurzfazit already ranks scorers); (c) collapsible lineups — rejected (main content behind taps); (d) **phone switch "Heim | Gast"** — chosen: halves the length, full lineup in nuLiga order, nothing hidden; built with radio inputs + CSS (works without JS, default Heim, both visible with CSS off); from 900 px both lineups side by side as today; (e) **compact rows (≈ 36 px) and muted rows for players without any entry** — chosen in addition. Expected: 2,479 → ≈ 1,450 px.
7. **Team page rows.** Results: one line — S/U/N chip · date (`Sa 12.12.`) · H/A · opponent · score; venue dropped there (stays on the next-match card, upcoming list and report). Upcoming list keeps venue. Target row ≈ 48 px, page ≈ −35 %.
8. **Season choice.** `/bewerbe` shows the current season plus a row of earlier seasons; `/bewerbe/archiv/<season>` and `/bewerbe/archiv/<season>/<verband>` reuse the directory components with that season's index. Archived Bewerb pages: same routes `/<slug>/…`, header shows "Saison 2025/26 · Archiv", no "veraltet" marker (finished season), favorites allowed. Archived pages render on demand (ISR) like other uncurated Bewerbe.
9. **Archive import job.** `npm run import -- archive <season|all> [--budget N]`: discovery for that season, groups without a bundle are imported, finished ones skipped (resumable). `.github/workflows/import-archive.yml`: `workflow_dispatch` only (input: season), same kill switch, budget 290, verify + tests, commits `data(v3): nuLiga archive <season>`.
10. **Compact rows for Bewerbe without matches** on Verband pages (one line, muted note) — still listed (owner "1a").

## Risks / Trade-offs

- **[Legal/load]** The archive adds ~4,000 groups/~50,000 pages one time. → Manual job per season, same rate limits, kill switch; never nightly.
- **[Privacy]** Earlier seasons hold names of then-youth players. ADR-005 rule unchanged (youth like adult); removal pass and `verify` must cover archive bundles.
- **[Old formats]** 2016–2020 pages may use other markup; per-group failures are isolated and reported, fixtures added as met.
- **[Function size]** Gzip bundles keep traced data ≈ 100 MB worst case; measure after the first archive season.
- **[Stage names]** Some groups may use headings that are not rounds (e.g. "Vorrunde Gruppe A"); they still order and label correctly because labels come from nuLiga verbatim.
- **[Result delay]** Final-result rule delays a score until the next run after kick-off + 2 h; accepted (correctness over speed).

## Open Questions

None blocking. Measured numbers (archive size, run time per season) are recorded in tasks after the first archive import.
