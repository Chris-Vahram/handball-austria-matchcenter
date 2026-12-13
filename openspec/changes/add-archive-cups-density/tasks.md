# Tasks: add-archive-cups-density

## 1. Correct results (roast bugs)
- [ ] 1.1 Final-result rule in the importer (0:0 without report; kick-off + 2 h unless approved report); unit tests with the 12.12. case
- [ ] 1.2 Re-import affected groups, verify

## 2. Knockout stages
- [ ] 2.1 `stage` in `parseSchedule` + `matchSchema` (default null); fixture `schedule-cup.html` tests (Achtelfinale … Finale, no "Freilose")
- [ ] 2.2 `assignRounds` by stage order; `roundLabel`; replace every "Runde N" text (picker, stepper, team page, preview, report, print)
- [ ] 2.3 Re-import cup groups; e2e: cup Spielplan shows stage names

## 3. Season archive
- [ ] 3.1 ADR-004 amendment (archive allowlist, manual runs only); config: seasons 16/17–25/26 × Verband codes + ÖMS/International
- [ ] 3.2 Archive storage: gzip bundles + per-season index, loader (`getDataset` falls back to archive), removal pass + `verify` cover bundles
- [ ] 3.3 `npm run import -- archive <season|all> [--budget]` resumable, `missing.json`; tests with fixtures (bundle round-trip, skip finished, 404 season)
- [ ] 3.4 `/bewerbe` season choice, `/bewerbe/archiv/<season>[/<verband>]`, archive label in Bewerb header, no "veraltet"
- [ ] 3.5 Workflow `import-archive.yml` (dispatch only, kill switch, budget, verify, commit)
- [ ] 3.6 Import 25/26 first, measure size/time; then remaining seasons via the workflow

## 4. Density
- [ ] 4.1 Team page one-line results without venue
- [ ] 4.2 Report: Heim/Gast switch on phones (radio + CSS, no-JS safe), compact rows, muted rows without entries, shirt order
- [ ] 4.3 Verband page: compact rows for Bewerbe without matches
- [ ] 4.4 PDF link only with table; Teamvergleich header at 390 px
- [ ] 4.5 Measure page heights at 390 px before/after (team, report), screenshots

## 5. Verify
- [ ] 5.1 Unit + e2e (cup stages, archive navigation, report switch without JS, team rows), lint, typecheck, build, audit
- [ ] 5.2 Pre-mortem of the site, fixes in this change
- [ ] 5.3 Codex review of the diff; commit/PR/merge, deploy
