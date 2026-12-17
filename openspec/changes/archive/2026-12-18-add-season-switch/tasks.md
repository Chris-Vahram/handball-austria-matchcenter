## 1. Matching

- [x] 1.1 `v3/src/lib/seasons.ts`: `seasonKeyOf(entry)` (norm rules from design 1) and `seasonSiblings(entry, entries)` (unique match per season, design 2)
- [x] 1.2 Unit tests in `v3/src/lib/seasons.test.ts`: sponsor rename (MEHR LEBEN/MEHRLEBEN, "powered by …", druck.at), year tokens, grouping kept ("Gruppe Süd" ≠ "Gruppe Ost"), ambiguous season skipped, no match → only itself
- [x] 1.3 `v3/src/data.ts`: memoized `seasonVersions(id)` over current + archived indexes, newest first; unit test on frozen test data

## 2. UI

- [x] 2.1 `v3/components/shell.tsx`: `StandLine` renders `<details class="season-switch">` with season links when ≥ 2 versions, plain text otherwise; tab carry-over (design 5)
- [x] 2.2 `v3/app/globals.css`: summary chevron, popover list (absolute, no closed height), 44 px links, current marked; uses existing tokens
- [x] 2.3 e2e (`v3/e2e/`): on frozen data, open season line on a matched Bewerb → tap earlier season → archived header shown and same tab; unmatched Bewerb has no disclosure (extend `v3/src/test-data` with one archived sibling if missing)

## 3. Verify

- [x] 3.1 `npm test`, `npm run lint`, `npm run typecheck`, `npm run build:e2e` + `npm run test:e2e`, check 390 px screenshot of open/closed switch
- [x] 3.2 Update `openspec/docs` / CLAUDE.md status line; archive change
