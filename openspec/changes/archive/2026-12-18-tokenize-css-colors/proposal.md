# Proposal

## Why

`v3/app/globals.css` defines 8 colour tokens in `:root` but still hard-codes 36 hex values below it (15 × `#fff`, 13 × `#c9ccd1`, 5 × `#fafafa`, 4 singles), and the Spielbericht card icons carry four hex values in TSX. A colour tweak today means hunting literals. Idea 4.4 of the 2026-12-17 handoff; Chris chose the scope "CSS plus card colours in TSX" (2026-12-18).

## What Changes

- Every hex colour outside `:root` in `globals.css` is replaced by a `var(--…)` token; new tokens are added to `:root` only where no existing token has the exact value.
- Yellow/red card icons in the Spielbericht take their fill and edge colour from tokens instead of TSX literals.
- A unit test fails when a hex colour appears in `globals.css` outside `:root` or in `.tsx` files (except `themeColor` in `app/layout.tsx`, which must be a literal for the browser).
- Rendering stays pixel-identical: every token keeps the exact former value (no merging of near-equal greys).
- No spec-level behaviour changes (`skip_specs: true`).

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- `v3/app/globals.css`, `v3/app/[competition]/spiel/[meeting]/page.tsx` (`Card`), one new test file in `v3/src/lib/` (or next to existing lib tests).
- Not touched: `rgba(255,255,255,.45)` on the dark next-match card (not a hex; out of the agreed scope), `themeColor` in `layout.tsx`, `app/icon.svg`.
