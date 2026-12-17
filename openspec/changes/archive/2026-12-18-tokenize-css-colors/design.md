# Design

## Context

`:root` today: `--red #c8102e`, `--red-ink #a50d26`, `--red-soft #fce8eb`, `--ink #15171a`, `--mute #5e636b`, `--line #e4e6ea`, `--bg #f3f4f6`, `--w #fff`. Literals below `:root` (counted 2026-12-18): `#fff` ×15, `#c9ccd1` ×13, `#fafafa` ×5, `#b3b7bd`, `#a3a8af`, `#3d4249`, `#dfe2e6` ×1 each. TSX: `Card` in the report page passes `fill`/`stroke` as SVG presentation attributes (`#f2c200`/`#6b5600`, `#c8102e`/`#7a0a1c`).

**Goals:** zero hex outside `:root`, identical pixels, guarded against regressions.
**Non-Goals:** palette redesign, dark mode (out of scope project-wide), rgba values, icon.svg.

## Decisions

1. **Token map** (exact values, role names):
   - `#fff` → existing `--w`
   - `#c9ccd1` → `--line-strong` (control borders, link underlines, "U" form chip, "vs" on dark card)
   - `#fafafa` → `--hover` (row hover, totals strip)
   - `#a3a8af` → `--outline` ("N" form chip ring)
   - `#b3b7bd` → `--outline-dash` (pending status dashed border)
   - `#3d4249` → `--ink-soft` (losing score)
   - `#dfe2e6` → `--on-ink-mute` (meta text on dark next-match card)
   - Cards: `--card-yellow #f2c200`, `--card-yellow-edge #6b5600`, `--card-red-edge #7a0a1c`; red fill uses existing `--red` (same value).
   *Alternative:* merge `#b3b7bd`/`#a3a8af` and `#dfe2e6`/`--line` to fewer tokens — rejected: changes pixels, which the scope promised not to.
2. **Cards via CSS classes.** CSS custom properties do not resolve inside SVG presentation attributes reliably across browsers, so `Card` takes `kind: "yellow" | "red"` and renders `<rect className="card-yellow|card-red">`; CSS sets `fill`/`stroke` from the tokens. Labels stay as today.
3. **Guard test** reads `globals.css`, strips the `:root { … }` block, asserts no `#[0-9a-f]{3,8}\b`; scans `app/**/*.tsx` and `components/**/*.tsx` for hex colour literals, allowing only `themeColor` in `app/layout.tsx`. Plain Vitest + `node:fs`, no new dependency.
4. **Pixel check** = Playwright screenshots at 390 px of home, Tabelle, Spielplan, Spielbericht (cards visible), team page before and after on the e2e build, compared by eye/diff once; not kept as a permanent visual test (would be brittle with data changes).

## Risks / Trade-offs

- **[Missed literal in print CSS]** `@media print` has `body { background: #fff }`. → Covered by the guard test (whole file).
- **[Hex inside strings that are not colours]** e.g. URL fragments `#tabelle`. → Guard matches only hex inside CSS values / `color`-like props; regex tested against current tree, false positives fixed in the test, not by renaming anchors.

## Migration Plan

None. Rollback = revert.

## Open Questions

None.
