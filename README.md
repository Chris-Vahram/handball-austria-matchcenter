# handball-austria-matchcenter

Unabhängiger, deutschsprachiger, mobiler Matchcenter-Prototyp für österreichischen
Handball (nuLiga AT). Kein Angebot von ÖHB, Landesverbänden oder nu Datenautomaten.

Die App liegt in [`v3/`](v3/). Frühere Prototypen (v1 Sales-Demo, v2) wurden am
2026-12-04 entfernt und sind nur noch in der Git-History.

## Lokal starten

```bash
cd v3
npm install
npm run playwright:install
npm run dev          # http://localhost:3030
```

Prüfungen (in `v3/`): `npm test`, `npm run lint`, `npm run typecheck`,
`npm run build`, dann `npm run start` + `npm run test:e2e`.

## Daten

Öffentliche nuLiga-AT-Seiten der in ADR-004 (Zusatz 2026-12-01) erlaubten
Meisterschaften, importiert per `npm run import` (siehe
[Importer-Betrieb](openspec/docs/oehb-importer-operations.md)); gespeichert als
JSON in `v3/src/data/`. Keine Kontakte, Schiedsrichter, Geburtsdaten,
Personen-IDs oder Porträts (ADR-005).

## Deployment

Vercel mit **Root Directory `v3`**.

## Spezifikation

OpenSpec in [`openspec/`](openspec/) (Changes, Specs, ADRs in `decisions/`).
