import { readFileSync } from "node:fs";
import path from "node:path";
import {
  datasetSchema, groupFileSchema, indexFileSchema, reportSchema, searchFileSchema, venueMatchesFileSchema, venuesFileSchema,
  type Dataset, type IndexEntry, type SearchFile
} from "../domain/schema";
import { AREAS, championshipOf, type GroupRef } from "../importer/config";

export const STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/** A Bewerb's URL slug (index.json). */
export type CompetitionId = string;

// Server-only: read from src/data at build/render time (traced into the server bundle, next.config.mjs).
const DATA_DIR = path.resolve(process.cwd(), process.env.MATCHCENTER_DATA_DIR ?? "src/data");
const readJson = (...parts: string[]): unknown => JSON.parse(readFileSync(path.join(DATA_DIR, ...parts), "utf8"));

// ponytail: per-process memo; data only changes with a deploy. Restart `npm run dev` after an import.
const memo = new Map<string, unknown>();
const once = <T>(key: string, load: () => T): T => {
  if (!memo.has(key)) memo.set(key, load());
  return memo.get(key) as T;
};

/** All Bewerbe in nuLiga order (championship order, then leaguePage order). */
export const getIndex = (): IndexEntry[] => once("index", () => indexFileSchema.parse(readJson("index.json")));
export const getEntry = (id: string): IndexEntry | undefined => once("bySlug", () => new Map(getIndex().map((e) => [e.slug, e]))).get(id);
export const isCompetitionId = (value: string): value is CompetitionId => getEntry(value) !== undefined;

/** Verband/area of a Bewerb (both ÖMS seasons share "ÖMS"). */
export const areaOf = (e: IndexEntry) => AREAS.find((a) => a.slug === championshipOf(e.championship)!.area)!;

/** nuLiga group of a slug, for the source link. */
export function groupRefOf(id: CompetitionId): GroupRef | undefined {
  const registry = once("registry", () => readJson("registry.json") as Record<string, string>);
  const key = Object.keys(registry).find((k) => registry[k] === id);
  if (!key) return undefined;
  const [championship, group] = key.split("|");
  return { championship, group };
}

/** Bewerbe without any match on nuLiga (owner "1a": listed with a note). */
export const hasNoMatches = (e: IndexEntry) => e.rounds === 0;

export const getSearchIndex = (): SearchFile => once("search", () => searchFileSchema.parse(readJson("search.json")));
export const getVenueMatches = () => once("venueMatches", () => venueMatchesFileSchema.parse(readJson("venue-matches.json")));
export const getVenues = () => once("venues", () => venuesFileSchema.parse(readJson("venues.json")));

/** Validated dataset of one Bewerb (group.json + its reports + its venues), or null when no import exists yet. */
export function getDataset(id: CompetitionId): Dataset | null {
  return once(`dataset:${id}`, () => {
    const entry = getEntry(id);
    if (!entry) return null;
    const group = groupFileSchema.parse(readJson("snapshots", id, "group.json"));
    const venues = getVenues();
    const reportIds = group.matches.map((m) => m.reportId).filter((r): r is string => r !== null);
    const venueIds = new Set(group.matches.map((m) => m.venueId).filter((v): v is string => v !== null));
    return datasetSchema.parse({
      competitionId: id,
      // "Stand" = last successful check; group.json keeps the last content change.
      source: { urls: group.source.urls, importedAt: entry.checkedAt },
      standings: group.standings, matches: group.matches, stats: group.stats, groupStats: group.groupStats,
      reports: Object.fromEntries(reportIds.map((r) => [r, reportSchema.parse(readJson("snapshots", id, "reports", `${r}.json`))])),
      venues: Object.fromEntries(Object.entries(venues).filter(([v]) => venueIds.has(v)))
    });
  });
}

export function isStale(importedAt: string, now = Date.now()): boolean {
  return now - Date.parse(importedAt) > STALE_AFTER_MS;
}

/** Prebuilt at deploy (curated in names.json); every other Bewerb renders on first visit and is cached (ISR). */
export const curatedIds = (): CompetitionId[] => once("curated", () => {
  const names = readJson("names.json") as Record<string, unknown>;
  const registry = readJson("registry.json") as Record<string, string>;
  return Object.keys(names).map((k) => registry[k]).filter((slug) => slug && isCompetitionId(slug));
});
