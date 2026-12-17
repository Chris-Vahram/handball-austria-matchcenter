# Design

## Context

Bewerbe live in the current `index.json` and per-season archive `index.json` files (`v3/src/data/archive/<yy-yy>/`), all already loaded by `v3/src/data.ts` (`getEntry`, `getArchiveIndex`, `archivedSeasons`). Slugs differ per season (`oehb-cup-maenner` vs `oehb-24-25-oehb-cup-maenner`) and nuLiga has no cross-season id. The season line is rendered by `StandLine` inside `Header` (`v3/components/shell.tsx`), used by the Tabelle, Spielplan and Statistik pages. Sub-pages (team, report, preview) use `SubHeader` and are out of scope: a team or match does not map to another season.

**Goals:** reach the same Bewerb in another season in two taps, no JS, no layout cost, no maintenance.
**Non-Goals:** alias list, search across seasons, season comparison, switch on sub-pages, a switch for unmatched Bewerbe.

## Decisions

1. **Match key** = `verband | norm(grouping) | norm(nuligaName)` (phase left out at implementation: it is set only on the two hand-configured pilot slugs `hla-challenge-west`/`landesliga-ooe`, null in every archive entry, and already part of nuligaName, so it only blocked e.g. Landesliga OÖ ↔ LLM-GD) where `norm` lowercases, removes `powered by <sponsor>` up to the next ` - `, the sponsor tokens `mehr leben`/`mehrleben`/`druck.at`, year tokens (`2025`, `2025/26`, `25/26`), then every character except `a–z 0–9 äöüß`. Measured on real data (2026-12-18, without phase): 220/359 current Bewerbe get a switch; 214 match 25/26, 187 match 24/25, 104 match 22/23. *Alternative:* fuzzy/token similarity — rejected (wrong links are worse than no link; not explainable). *Alternative:* alias table — rejected by owner.
2. **Ambiguity = skip.** If a season has 0 or ≥ 2 Bewerbe with the key, that season is not offered. Keys that are duplicated within the current season itself (e.g. "Teilnehmer" groups) therefore never get a switch.
3. **Pure function + memo.** `seasonKeyOf(entry)` and `seasonSiblings(entry, all)` in `v3/src/lib/seasons.ts` (pure, unit-tested). `v3/src/data.ts` builds one memoized `Map<key, IndexEntry[]>` over current + archived entries (via existing `once`) and exposes `seasonVersions(id) → { season, slug, current }[]` newest first, including the entry itself.
4. **UI** = `<details className="season-switch"><summary>2026/27 · Stand …</summary><ul>…</ul></details>` replacing the plain `StandLine` text only when there are ≥ 2 versions. Summary keeps today's text plus a small chevron; the list is an absolutely positioned popover (no height when closed), links ≥ 44 px, current season `aria-current="true"`. Native disclosure gives keyboard and screen-reader support.
5. **Tab carry-over.** `Header` already knows `tab`; the link is `/<slug><tabPath>` when the target has that tab (`hasTable` for Tabelle, `hasStats` for Statistik, Spielplan always), else `/<slug>` (which already redirects to Spielplan when there is no table).
6. **Static generation.** Pages already render on demand (ISR) for archived slugs; the switch only adds links, no new routes.

## Risks / Trade-offs

- **[Wrong match]** Two different Bewerbe could normalize equal across seasons (e.g. a league restructured but name kept). → Accept: same Verband, grouping and name is what fans mean by "same Bewerb"; mismatch is visible in the target header.
- **[Coverage ~58 %]** Many Bewerbe get no switch. → Accepted by owner; archive directory stays the fallback.
- **[Sponsor list drifts]** A new sponsor prefix breaks matches for that season. → Add the token to `norm` when noticed (one-line change + test case).
- **[Index growth]** 10 seasons × ~370 entries = ~4,000 entries in one Map, built once per server instance. Negligible.

## Migration Plan

None (additive UI). Rollback = revert the commit.

## Open Questions

None.
