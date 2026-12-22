# Design

## Context

nuLiga publishes three levels per Verband: **category** (`heading`, e.g. "HLA, HLA2, RLM", "Männliche Jugend U16"), optional **grouping** (`grouping`, the real league incl. sponsor, e.g. "MEHRLEBEN HLA CHALLENGE powered by Finanzfuchsgruppe") and **group** (`nuligaName`, one Bewerb). All three are already in `index.json` (`IndexEntry`). Today `VerbandBody` (`v3/components/directory.tsx`) sections by `heading`; titles use `BewerbName` (`name` on phones, `fullName` on desktop, `v3/components/shell.tsx`). Spielplan (`v3/app/[competition]/spielplan/page.tsx`, `components/schedule.tsx`) renders one Runde via `?runde=`. Layout widths differ: `.page` 1200 px, home/bewerbe/venue 860 px (left-aligned on desktop because the header container is 1200 px), stats 760 px.

**Goals:** from any page the overview is one tap away (header), from the first-visit home a top league is one tap away; a fan reads it without sponsor noise but with the sponsor visible, sees the whole season at once, never loses the way back.
**Non-Goals:** importer/schema changes, new data, search redesign, dark mode, renaming URLs/slugs, changing archived-season data.

## Decisions

1. **One pure structure module** `v3/src/lib/structure.ts`:
   `structureOf(e) → { league, leagueKey, sponsor, region, label, display }`
   - `sponsor` = matched sponsor parts of grouping/name: `powered by <X>` (generic, up to " - " / "Hauptrunde" / "Gruppe" / end), prefix tokens `MEHRLEBEN`/`MEHR LEBEN`, `druck.at` (list in the module). Joined "MEHRLEBEN … powered by Finanzfuchsgruppe" for display.
   - `league` = correction entry ?? sponsor-free `grouping` ?? `heading` (category fallback = today's behaviour).
   - `label` = sponsor-free group name minus the league prefix (case-insensitive), trimmed of separators; empty → league name itself (single-Bewerb league).
   - `region` = first of `Ost|West|Süd|Nord|Mitte` in label; the region word is removed from `label` when it stands alone (`"Ost Hauptrunde"` → region Ost, label Hauptrunde; `"Gruppe Ost"` keeps label "Gruppe Ost").
   - `leagueKey` = correction `key` ?? slug of `verband + sponsor-free league`; on one page duplicates get `-2`, `-3` (stable by first appearance). Anchors use `leagueKey`. League identity = `leagueKey`, never the display text.
   - League sponsor = distinct non-null sponsor strings of its entries in first-appearance order, joined " · ".
   - `display` = derived league + region + label joined with " · " when league came from grouping/correction; else curated `name` ?? `shortName(nuligaName)` (today's short name). Prototype on real data (2026-12-22) gives correct ÖHB trees for HLA Meisterliga, HLA Challenge, HNDBL3BEAT, Future Teams, ASKÖ Bundesjugend, WHV youth.
2. **Correction list** `LEAGUES` in the same module, ≤ 15 entries, each `{ verband, match: RegExp on sponsor-free grouping/name, league: "HLA Challenge", key: "hla-challenge", order, top?: true }`. Fixes known misfits seen in data: "HLA CHALLENGE Aufstiegsspiele" (own grouping) → HLA Challenge; "WHA1, WHA2, RLF" heading with "WHA CHALLENGE" → WHA Challenge; supercups to their league; nice casing ("HLA Meisterliga" instead of "HLA MEISTERLIGA"). `top: true` marks the first-visit row (HLA Meisterliga, HLA Challenge, WHA Meisterliga, WHA Challenge, ÖHB Cup Männer, ÖHB Cup Frauen). *Alternative:* full manual tree — rejected by owner; *alternative:* no list — leaves visible misfits on the most-visited page.
3. **Verband page rendering**: sections = leagues in nuLiga order of first appearance (correction `order` wins for ÖHB), section heading `<h2 id={leagueKey}>League <small>Sponsor</small></h2>`; inside, optional region sub-headings, then rows (`label`, existing meta line). Rows without matches sorted last within their league (existing `no-matches` style). Archive Verband pages use the same component.
4. **Titles**: `BewerbName` renders `display` everywhere (no short/long switch); `Header` adds `<p class="source-name">` with `nuligaName` under the h1 when it differs; breadcrumb shows only the Verband link (no repeated name). Search hits, favourites, season switch and `<title>` use `display`. The source line keeps `nuligaName`. Search *matching* keeps all old terms (`name`, `fullName`, `nuligaName`, heading, Verband) and adds `display`; favourites are stored by slug (`FollowStar` label is only the aria text), so existing favourites keep working.
5. **Whole season**: `?runde=alle` on the Spielplan; `RoundPicker` gains a two-option segmented control "Runde | Ganze Saison" (links, no JS). The whole view renders every round with the existing `RoundMatches` under `<h2 id="runde-<param>">`, current round gets `aria-current` and the page links to `#runde-<current>` (server-side anchor via the switch link `?runde=alle#runde-15`). The switch link carries `#runde-<current>` (last round when the season is over); every whole-season page starts with a "Zur aktuellen Runde" anchor link, so direct/shared URLs without fragment still get there in one tap (no JS scrolling). No switch for Bewerbe without matches. Print/PDF layout unchanged; its h1 becomes `display`, the source line keeps `nuligaName`.
6. **Break note**: computed from `currentRound` dates: first match date of the current round − today > 10 days and some earlier round has a result → note with link `?runde=<last round with results>`. Pure helper in `lib/rounds.ts` + test.
7. **Header link**: `TopBar` gets `<Link href="/bewerbe">Bewerbe</Link>` before the search (also when the search is hidden on first-visit home).
8. **Sub-pages**: `SubHeader` drops `<Tabs>`; crumb = "‹ display name" back to the Bewerb + small page label. The report's "‹ Runde n" link stays (it is content navigation, not a second header).
9. **Width**: one token `--content: 960px` for `.head-inner`, `.bar`, `.tabs` and all `main.page` variants; remove the 860/760/1200 special cases; centred with `margin-inline: auto`. Phones unchanged.

## Risks / Trade-offs

- **[Wrong derivation]** Free-text names → odd label for exotic groups. → Fallback to category + original name whenever league is not from grouping/correction; unit tests on real-name fixtures for each Verband; screenshot review of ÖHB, WHV, OÖHV, StHV pages.
- **[Spec change on names]** Desktop no longer shows the long name as title. → Full name stays visible small under the title (owner decision).
- **[Long whole-season page]** 22 Runden × 6 matches ≈ 130 rows. → Compact existing rows, anchor to current Runde; acceptable on a sports site (Flashscore/HBL do the same).
- **[e2e churn]** Title assertions change. → Update tests in the same change.

## Migration Plan

None (render-only). Rollback = revert.

## Open Questions

None.
