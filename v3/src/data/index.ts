import { readFileSync } from "node:fs";
import path from "node:path";
import { datasetSchema, groupFileSchema, indexFileSchema, reportSchema, venuesFileSchema, type Dataset } from "../domain/schema";
import { COMPETITIONS, COMPETITION_IDS, type CompetitionId } from "../importer/config";

export const STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

export { COMPETITIONS, COMPETITION_IDS, type CompetitionId };

export function isCompetitionId(value: string): value is CompetitionId {
  return (COMPETITION_IDS as string[]).includes(value);
}

// Server-only: read from src/data at build/render time (traced into the server bundle, next.config.mjs).
const DATA_DIR = path.join(process.cwd(), "src/data");
const readJson = (...parts: string[]): unknown => JSON.parse(readFileSync(path.join(DATA_DIR, ...parts), "utf8"));

// ponytail: per-process memo; data only changes with a deploy. Restart `npm run dev` after an import.
const memo = new Map<string, Dataset | null>();

/** Validated dataset of one Bewerb (group.json + its reports + its venues), or null when no import exists yet. */
export function getDataset(id: CompetitionId): Dataset | null {
  if (memo.has(id)) return memo.get(id)!;
  const entry = indexFileSchema.parse(readJson("index.json")).find((e) => e.slug === id);
  let dataset: Dataset | null = null;
  if (entry) {
    const group = groupFileSchema.parse(readJson("snapshots", id, "group.json"));
    const venues = venuesFileSchema.parse(readJson("venues.json"));
    const reportIds = group.matches.map((m) => m.reportId).filter((r): r is string => r !== null);
    const venueIds = new Set(group.matches.map((m) => m.venueId).filter((v): v is string => v !== null));
    dataset = datasetSchema.parse({
      competitionId: id,
      // "Stand" = last successful check; group.json keeps the last content change.
      source: { urls: group.source.urls, importedAt: entry.checkedAt },
      standings: group.standings, matches: group.matches, stats: group.stats, groupStats: group.groupStats,
      reports: Object.fromEntries(reportIds.map((r) => [r, reportSchema.parse(readJson("snapshots", id, "reports", `${r}.json`))])),
      venues: Object.fromEntries(Object.entries(venues).filter(([v]) => venueIds.has(v)))
    });
  }
  memo.set(id, dataset);
  return dataset;
}

export function isStale(importedAt: string, now = Date.now()): boolean {
  return now - Date.parse(importedAt) > STALE_AFTER_MS;
}
