import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { groupFileSchema, reportSchema, type GroupFile, type IndexEntry } from "../domain/schema";
import { currentRound, roundsOf } from "../lib/rounds";
import { championshipOf } from "./config";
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
    slug, championship: d.championship, verband: championshipOf(d.championship)!.slug, heading: d.heading, grouping: d.grouping,
    name: curated?.name ?? shortName(d.name), fullName: curated?.fullName ?? d.name, nuligaName: d.name,
    season: seasonOf(d.championship), phase: curated?.phase ?? null,
    round: group.matches.length ? currentRound(group.matches) : 0, rounds: roundsOf(group.matches).length,
    leader: group.standings[0]?.team ?? null, teams,
    hasTable: group.standings.length > 0,
    hasStats: Object.values(group.stats).some((rows) => rows.length > 0),
    importedAt: group.source.importedAt, checkedAt
  };
}
