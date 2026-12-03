import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { groupFileSchema, indexFileSchema, reportSchema, type GroupFile, type IndexEntry, type SearchFile } from "../domain/schema";
import { clubAliases } from "../lib/search";
import { currentRound, roundsOf } from "../lib/rounds";
import { CHAMPIONSHIPS, championshipOf } from "./config";
import { seasonOf, shortName, type CuratedName, type DiscoveredGroup } from "./discover";
import type { StoredGroup } from "./import";

/*
 * expand-v3-austria file layout under src/data (design decision 4):
 *   index.json, registry.json, names.json, removals.json, venues.json,
 *   snapshots/<slug>/group.json, snapshots/<slug>/reports/<meeting>.json
 */

export const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

export async function readJson<T>(file: string, fallback: T): Promise<T> {
  try { return JSON.parse(await readFile(file, "utf8")) as T; } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e;
  }
}

/** Atomic, and skipped when the bytes are identical (quiet groups produce no diff). Returns whether it wrote. */
export async function writeIfChanged(file: string, content: string): Promise<boolean> {
  const current = await readFile(file, "utf8").catch(() => null);
  if (current === content) return false;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, content);
  await rename(`${file}.tmp`, file);
  return true;
}

const groupDir = (dataDir: string, slug: string) => path.join(dataDir, "snapshots", slug);

export async function loadStoredGroup(dataDir: string, slug: string): Promise<StoredGroup | null> {
  const raw = await readJson<unknown>(path.join(groupDir(dataDir, slug), "group.json"), null);
  if (raw === null) return null;
  const group = groupFileSchema.parse(raw);
  const reports: StoredGroup["reports"] = {};
  const dir = path.join(groupDir(dataDir, slug), "reports");
  const files = await readdir(dir).catch(() => [] as string[]);
  for (const f of files.filter((f) => f.endsWith(".json"))) {
    const r = reportSchema.parse(JSON.parse(await readFile(path.join(dir, f), "utf8")));
    reports[r.id] = r;
  }
  return { group, reports };
}

/** Writes group.json and one file per report; returns how many files changed. */
export async function saveGroup(dataDir: string, slug: string, group: GroupFile, reports: StoredGroup["reports"]): Promise<number> {
  const dir = groupDir(dataDir, slug);
  let changed = Number(await writeIfChanged(path.join(dir, "group.json"), json(group)));
  for (const [id, r] of Object.entries(reports)) changed += Number(await writeIfChanged(path.join(dir, "reports", `${id}.json`), json(r)));
  return changed;
}

export function indexEntry(slug: string, d: DiscoveredGroup, group: GroupFile, curated: CuratedName | undefined, checkedAt: string): IndexEntry {
  const teams = group.standings.length ? group.standings.map((s) => s.team) : [...new Set(group.matches.flatMap((m) => [m.home, m.away]))].sort();
  return {
    slug, championship: d.championship, verband: championshipOf(d.championship)!.area, heading: d.heading, grouping: d.grouping,
    name: curated?.name ?? shortName(d.name), fullName: curated?.fullName ?? d.name, nuligaName: d.name,
    season: seasonOf(d.championship), phase: curated?.phase ?? null,
    round: group.matches.length ? currentRound(group.matches) : 0, rounds: roundsOf(group.matches).length,
    leader: group.standings[0]?.team ?? null, teams,
    hasTable: group.standings.length > 0,
    hasStats: Object.values(group.stats).some((rows) => rows.length > 0),
    importedAt: group.source.importedAt, checkedAt
  };
}

/**
 * Rebuilds everything derived from the stored groups, without network: index.json (curated
 * names and areas re-applied, nuLiga meta and checkedAt kept), search.json and venue-matches.json.
 * Runs at the end of every import and via `npm run import -- reindex`.
 */
export async function writeDerived(dataDir: string) {
  const file = (name: string) => path.join(dataDir, name);
  const previous = indexFileSchema.parse(await readJson(file("index.json"), []));
  const names = await readJson<Record<string, CuratedName>>(file("names.json"), {});
  const registry = await readJson<Record<string, string>>(file("registry.json"), {});
  const keyOf = new Map(Object.entries(registry).map(([k, slug]) => [slug, k]));
  const order = (e: IndexEntry) => CHAMPIONSHIPS.findIndex((c) => c.championship === e.championship);

  const index: IndexEntry[] = [];
  const search: SearchFile = { teams: [], players: [] };
  const venueMatches: Record<string, { slug: string; number: number }[]> = {};
  for (const [i, e] of [...previous.entries()].sort(([ia, a], [ib, b]) => order(a) - order(b) || ia - ib)) {
    const key = keyOf.get(e.slug);
    if (!key) throw new Error(`${e.slug} missing in registry.json`);
    const group = groupFileSchema.parse(JSON.parse(await readFile(path.join(groupDir(dataDir, e.slug), "group.json"), "utf8")));
    const d: DiscoveredGroup = { championship: e.championship, group: key.split("|")[1], name: e.nuligaName, heading: e.heading, grouping: e.grouping, order: i };
    const entry = indexEntry(e.slug, d, group, names[key], e.checkedAt);
    index.push(entry);

    const aliases = clubAliases(group);
    for (const team of entry.teams) search.teams.push({ team, slug: e.slug, aliases: aliases.get(team) ?? [] });
    const seen = new Set<string>();
    for (const rows of Object.values(group.stats)) for (const r of rows) {
      if (seen.has(`${r.team}|${r.name}`)) continue;
      seen.add(`${r.team}|${r.name}`);
      search.players.push({ name: r.name, team: r.team, slug: e.slug });
    }
    for (const m of group.matches) if (m.venueId) (venueMatches[m.venueId] ??= []).push({ slug: e.slug, number: m.number });
  }
  await writeIfChanged(file("index.json"), json(indexFileSchema.parse(index)));
  await writeIfChanged(file("search.json"), json(search));
  await writeIfChanged(file("venue-matches.json"), json(Object.fromEntries(Object.entries(venueMatches).sort(([a], [b]) => a.localeCompare(b)))));
  return index.length;
}
