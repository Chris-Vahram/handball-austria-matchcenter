# Design

## Context

nuLiga publishes three levels per Verband: **category** (`heading`, e.g. "HLA, HLA2, RLM", "Männliche Jugend U16"), optional **grouping** (`grouping`, the real league incl. sponsor, e.g. "MEHRLEBEN HLA CHALLENGE powered by Finanzfuchsgruppe") and **group** (`nuligaName`, one Bewerb). All three are already in `index.json` (`IndexEntry`). Today `VerbandBody` (`v3/components/directory.tsx`) sections by `heading`; titles use `BewerbName` (`name` on phones, `fullName` on desktop, `v3/components/shell.tsx`). Spielplan (`v3/app/[competition]/spielplan/page.tsx`, `components/schedule.tsx`) renders one Runde via `?runde=`. Layout widths differ: `.page` 1200 px, home/bewerbe/venue 860 px (left-aligned on desktop because the header container is 1200 px), stats 760 px.

**Goals:** from any page the overview is one tap away (header), from the first-visit home a top league is one tap away; a fan reads it without sponsor noise but with the sponsor visible, sees the whole season at once, never loses the way back.
**Non-Goals:** importer/schema changes, new data, search redesign, dark mode, renaming URLs/slugs, changing archived-season data.

## Decisions

1. **One pure structure module** `v3/src/lib/structure.ts`:
   `structureOf(e) → { league, leagueKey, sponsor, region, label, display }`
   - `sponsor` = matched sponsor parts of grouping/name: `powered by <X>` (one word, like the importer's `shortName`; a wider match swallowed "Spiel um Platz 3 und Finale"), prefix tokens `MEHRLEBEN`/`MEHR LEBEN`, `druck.at`, `FINN’S`, `ZTE`, `fanreisen.com`, `IMMOunited` (list in the module). Joined "MEHRLEBEN … powered by Finanzfuchsgruppe" for display.
   - `league` = correction entry ?? sponsor-free `grouping` ?? `heading` (category fallback = today's behaviour).
   - `label` = sponsor-free group name minus the league prefix (case-insensitive), trimmed of separators; empty → league name itself (single-Bewerb league).
   - `region` = first of `Ost|West|Süd|Nord|Mitte` in label; the region word is removed from `label` when it stands alone (`"Ost Hauptrunde"` → region Ost, label Hauptrunde; also at the end, "Aufstiegsspiele Süd/Ost"). `"Gruppe Ost"`, "Bewerb West" and a bare "West" stay labels without region, else the region would be named twice.
   - Codex code review 2026-12-22: a region word inside a longer name ("1. Spieltag Ost männlich") groups the row by region but stays in the label; a bare stage name ("Finale") gets its category in front ("Männer Cup · Finale"); directory links carry league and region as screen-reader text; the season switch names the Bewerb when its name differs in that season.
   - `leagueKey` = correction `key` ?? slug of `verband + sponsor-free league`; equal keys merge into one league; a key equal to a Bewerb slug on the page (row id, e.g. `vhv-mu11`) gets `-2`. Anchors use `leagueKey`. League identity = `leagueKey`, never the display text.
   - League sponsor = distinct non-null sponsor strings of its entries in first-appearance order, joined " · ".
   - `display` = league, region joined with a SPACE, label joined with " · ": "HLA Challenge Ost · Hauptrunde", without region "HLA Meisterliga · Hauptrunde"; label equal to the league is not repeated. A name that does not start with its (uncorrected) grouping but names it itself stays alone ("Vorrunde Gruppe A ÖMS MU15"). Without grouping/correction: curated `name` ?? `shortName(nuligaName)`, prefixed with the category heading when the name does not say its age group or team ("StHV MJU16 · Final4", "Mixed U10 · Einstiegsturnier_…"), because such names repeat within a Verband. Grouping remarks ("abgesagt", "nicht für diese Saison") are no league. Prototype on real data (2026-12-22) gives correct ÖHB trees for HLA Meisterliga, HLA Challenge, HNDBL3BEAT, Future Teams, ASKÖ Bundesjugend, WHV youth.
2. **Correction list** `LEAGUES` in the same module, ≤ 15 entries, each `{ verband, match: RegExp on sponsor-free name, else whole grouping, league: "HLA Challenge", key: "hla-challenge", top?: true }`, list order = page order. Fixes known misfits seen in data: "HLA CHALLENGE Aufstiegsspiele" (own grouping) → HLA Challenge; "WHA1, WHA2, RLF" heading with "WHA CHALLENGE" → WHA Challenge; supercups to their league; nice casing ("HLA Meisterliga" instead of "HLA MEISTERLIGA"). `top: true` marks the first-visit row (HLA Meisterliga, HLA Challenge, WHA Meisterliga, WHA Challenge, ÖHB Cup Männer, ÖHB Cup Frauen). *Alternative:* full manual tree — rejected by owner; *alternative:* no list — leaves visible misfits on the most-visited page.
3. **Verband page rendering**: sections = leagues in nuLiga order of first appearance (correction `order` wins for ÖHB), section heading `<h2 id={leagueKey}>League <small>Sponsor</small></h2>`; inside, optional region sub-headings (Bewerbe without region last, under "Überregional"), then rows (`label`, existing meta line). Rows without matches sorted last within their league (existing `no-matches` style). Archive Verband pages use the same component.
4. **Titles**: `bewerbName(e)` (= `display`) replaces the `BewerbName` component everywhere (no short/long switch); `Header` adds `<p class="source-name">` with `nuligaName` under the h1 when it differs; breadcrumb shows only the Verband link (no repeated name). Search hits, favourites, season switch and `<title>` use `display`. The source line keeps `nuligaName`. Search *matching* keeps all old terms (`name`, `fullName`, `nuligaName`, heading, Verband) and adds `display`; favourites are stored by slug (`FollowStar` label is only the aria text), so existing favourites keep working.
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
