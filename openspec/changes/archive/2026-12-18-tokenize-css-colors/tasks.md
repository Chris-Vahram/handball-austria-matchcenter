## 1. Guard first

- [x] 1.1 Vitest guard (design 3): fails today on `globals.css` and the report page `Card`; tune regex so anchors like `#tabelle` are not flagged

## 2. Tokens

- [x] 2.1 Take 390 px "before" screenshots (home, Tabelle, Spielplan, Spielbericht with cards, team page) on the e2e build into the scratchpad
- [x] 2.2 `v3/app/globals.css`: add the new tokens to `:root` (design 1), replace all 36 literals
- [x] 2.3 Report page `Card`: `kind` prop + `.card-yellow` / `.card-red` CSS from tokens (design 2)

## 3. Verify

- [x] 3.1 Guard test passes; `npm test`, `npm run lint`, `npm run typecheck`, `npm run build:e2e` + `npm run test:e2e`
- [x] 3.2 "After" screenshots identical to "before" (pixel diff or side-by-side)
- [x] 3.3 Update `DESIGN.md` colour section with the new tokens (done); archive change (lead)
