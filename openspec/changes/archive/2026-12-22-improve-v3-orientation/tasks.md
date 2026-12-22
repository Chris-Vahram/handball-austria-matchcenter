<!-- Agent split (2026-12-22): A = sections 1–3 (worktree, port 3031) ∥ B = section 4 (worktree, port 3032); C = section 5 after A is merged (needs LEAGUES.top, shares shell.tsx); lead = section 6 + Codex code review + archive. Merge order: A/B, then C. -->

## 1. Structure

- [x] 1.1 `v3/src/lib/structure.ts`: sponsor split, league/region/label/display derivation, `LEAGUES` correction list (design 1–2)
- [x] 1.2 `v3/src/lib/structure.test.ts`: real-name fixtures (HLA Meisterliga/Challenge incl. Aufstiegsspiele, HNDBL3BEAT groups, WHA Challenge under "WHA1, WHA2, RLF", Supercup, Landesliga OÖ curated, WHV youth, OÖHV "S10-…" fallback) + "no Bewerb lost" check over the real index

## 2. Verband pages

- [x] 2.1 `components/directory.tsx`: league sections with sponsor `<small>`, region sub-headings, phase rows, empty rows last; anchors `#<leagueKey>` (design 3); archive pages use it too
- [x] 2.2 CSS for league heading / sponsor / region / rows using tokens

## 3. Names

- [x] 3.1 `BewerbName` → `display` everywhere; source name under h1; breadcrumb without repeated name; `<title>`, search, favourites, season switch labels (design 4)

## 4. Spielplan

- [x] 4.1 `?runde=alle` whole-season view with switch "Runde | Ganze Saison", round headings, current marked + anchor (design 5)
- [x] 4.2 Break note helper in `lib/rounds.ts` + unit test; render above matches (design 6)

## 5. Navigation and layout

- [x] 5.1 `TopBar`: "Bewerbe" link (design 7)
- [x] 5.2 Home first visit: top-league row from `LEAGUES.top` linking `/bewerbe/oehb#<key>`
- [x] 5.3 `SubHeader` without tabs, crumb with display name (design 8)
- [x] 5.4 `--content` width for header + all pages, centred (design 9)

## 6. Verify

- [x] 6.1 Update e2e title/heading expectations; new e2e: ÖHB hierarchy (empty rows last per region, unique league anchors), whole season via switch + direct URL with "Zur aktuellen Runde", header link, sub-page without tabs, home centred at 1280 px, search by old sponsor name, print heading
- [x] 6.2 `npm test`, lint, typecheck, `build:e2e` + e2e; screenshots 390/1280 px of home, ÖHB, WHV, Bewerb, Spielplan (both views), team, report; check them yourself
- [x] 6.3 Update `DESIGN.md`, CLAUDE.md status; archive change

## Review log

- 2026-12-22 Codex code review (GPT-6.3 Astra, low) on the merged diff: 5 findings (4 medium, 1 low), all fixed: LAZ Cup regions, long names overflowing narrow screens, indistinguishable directory links for screen readers, duplicate "Finale" titles in the archive, season switch without display names.
