import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import {
  datasetSchema, groupFileSchema, indexFileSchema, reportSchema, searchFileSchema, venueMatchesFileSchema, venuesFileSchema,
  type Dataset, type IndexEntry, type SearchFile
} from "../domain/schema";
import { seasonKeyOf, seasonSiblings } from "../lib/seasons";
import { AREAS, ARCHIVE_SEASONS, archiveSeasonOf, championshipOf, seasonKey, type ArchiveSeason, type GroupRef } from "../importer/config";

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

/** Bewerbe of one archived season (add-archive-cups-density); empty when that season is not imported. */
export const getArchiveIndex = (season: ArchiveSeason): IndexEntry[] => once(`archive:${season}`, () => {
  const file = path.join(DATA_DIR, "archive", seasonKey(season), "index.json");
  return existsSync(file) ? indexFileSchema.parse(JSON.parse(readFileSync(file, "utf8"))) : [];
});
/** Archived seasons that have Bewerbe, newest first. */
export const archivedSeasons = (): ArchiveSeason[] => [...ARCHIVE_SEASONS].reverse().filter((s) => getArchiveIndex(s).length > 0);
export const seasonFromKey = (key: string): ArchiveSeason | undefined => ARCHIVE_SEASONS.find((s) => seasonKey(s) === key);

/** A slug lives in exactly one source (verify): the current index first, else an archived season. */
export const getEntry = (id: string): IndexEntry | undefined => once("bySlug", () => new Map(
  [...ARCHIVE_SEASONS.flatMap(getArchiveIndex), ...getIndex()].map((e) => [e.slug, e])
)).get(id);
/** The same Bewerb in every imported season (add-season-switch), newest first, including itself. */
export function seasonVersions(id: string): IndexEntry[] {
  const entry = getEntry(id);
  if (!entry) return [];
  const byKey = once("seasonKeys", () => {
    const map = new Map<string, IndexEntry[]>();
    for (const e of [...getIndex(), ...ARCHIVE_SEASONS.flatMap(getArchiveIndex)]) map.set(seasonKeyOf(e), [...(map.get(seasonKeyOf(e)) ?? []), e]);
    return map;
  });
  return seasonSiblings(entry, byKey.get(seasonKeyOf(entry)) ?? []);
}
export const isCompetitionId = (value: string): value is CompetitionId => getEntry(value) !== undefined;

/** Verband/area of a Bewerb (both ÖMS seasons share "ÖMS"). */
export const areaOf = (e: IndexEntry) => AREAS.find((a) => a.slug === championshipOf(e.championship)!.area)!;

/** nuLiga group of a slug, for the source link. */
export function groupRefOf(id: CompetitionId): GroupRef | undefined {
  const registry = once("registry", () => Object.assign({}, ...ARCHIVE_SEASONS.map((s) => {
    const file = path.join(DATA_DIR, "archive", seasonKey(s), "registry.json");
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  }), readJson("registry.json")) as Record<string, string>);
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
    if (entry.archived) return archivedDataset(entry);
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

/** Dataset of an archived Bewerb from its gzip bundle (group + reports in one file). */
function archivedDataset(entry: IndexEntry): Dataset {
  const season = archiveSeasonOf(entry.championship)!;
  const raw = JSON.parse(gunzipSync(readFileSync(path.join(DATA_DIR, "archive", seasonKey(season), `${entry.slug}.json.gz`))).toString("utf8"));
  const group = groupFileSchema.parse(raw.group);
  const venueIds = new Set(group.matches.map((m) => m.venueId).filter((v): v is string => v !== null));
  return datasetSchema.parse({
    competitionId: entry.slug,
    source: { urls: group.source.urls, importedAt: entry.checkedAt },
    standings: group.standings, matches: group.matches, stats: group.stats, groupStats: group.groupStats,
    reports: Object.fromEntries(Object.entries(raw.reports).map(([id, r]) => [id, reportSchema.parse(r)])),
    // Newer bundles carry their venues; older ones fall back to the shared venues.json.
    venues: { ...Object.fromEntries(Object.entries(getVenues()).filter(([v]) => venueIds.has(v))), ...(raw.venues ?? {}) }
  });
}
