import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { groupFileSchema, indexFileSchema, reportSchema, type GroupFile, type IndexEntry, type SearchFile } from "../domain/schema";
import { clubAliases } from "../lib/search";
import { currentRound, roundsOf } from "../lib/rounds";
import { ARCHIVE_SEASONS, CHAMPIONSHIPS, championshipOf } from "./config";
import { seasonOf, shortName, type CuratedName, type DiscoveredGroup } from "./discover";
import { applyRemovalsToReport, applyRemovalsToStats, isRemoved, type StoredGroup } from "./import";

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

/**
 * Writes one file per report, then group.json last: group.json only ever references reports that are
 * already on disk, so a failed write leaves the previous group.json (and unreferenced extra reports). Returns changed files.
 */
export async function saveGroup(dataDir: string, slug: string, group: GroupFile, reports: StoredGroup["reports"]): Promise<number> {
  const dir = groupDir(dataDir, slug);
  let changed = 0;
  for (const [id, r] of Object.entries(reports)) changed += Number(await writeIfChanged(path.join(dir, "reports", `${id}.json`), json(r)));
  return changed + Number(await writeIfChanged(path.join(dir, "group.json"), json(group)));
}

export function indexEntry(slug: string, d: DiscoveredGroup, group: GroupFile, curated: CuratedName | undefined, checkedAt: string): IndexEntry {
  const teams = group.standings.length ? group.standings.map((s) => s.team) : [...new Set(group.matches.flatMap((m) => [m.home, m.away]))].sort();
  return {
    slug, championship: d.championship, verband: championshipOf(d.championship)!.area, heading: d.heading, grouping: d.grouping,
    name: curated?.name ?? shortName(d.name), fullName: curated?.fullName ?? d.name, nuligaName: d.name,
    season: seasonOf(d.championship), phase: curated?.phase ?? null,
    round: group.matches.length ? currentRound(group.matches) : 0, rounds: roundsOf(group.matches).length,
    roundName: group.matches.length ? group.matches.find((m) => m.round === currentRound(group.matches))?.stage ?? null : null,
    leader: group.standings[0]?.team ?? null, teams,
    hasTable: group.standings.length > 0,
    hasStats: Object.values(group.stats).some((rows) => rows.length > 0),
    importedAt: group.source.importedAt, checkedAt, archived: false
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
  const removed = new Set(await readJson<string[]>(file("removals.json"), []));

  const index: IndexEntry[] = [];
  const search: SearchFile = { teams: [], players: [] };
  const venueMatches: Record<string, { slug: string; number: number }[]> = {};
  for (const [i, e] of [...previous.entries()].sort(([ia, a], [ib, b]) => order(a) - order(b) || ia - ib)) {
    const key = keyOf.get(e.slug);
    if (!key) throw new Error(`${e.slug} missing in registry.json`);
    // Removals apply offline to every stored group, also to groups whose refresh failed this run.
    const stored = (await loadStoredGroup(dataDir, e.slug))!;
    const group = { ...stored.group, stats: applyRemovalsToStats(stored.group.stats, removed) };
    await saveGroup(dataDir, e.slug, group, Object.fromEntries(Object.entries(stored.reports).map(([id, r]) => [id, applyRemovalsToReport(r, removed)])));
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
  // Removals also rewrite archive bundles (add-archive-cups-density, design 8); dynamic import avoids a module cycle.
  const { applyRemovalsToArchive } = await import("./archive");
  for (const season of ARCHIVE_SEASONS) await applyRemovalsToArchive(dataDir, season, removed);
  await writeIfChanged(file("search.json"), json(search));
  await writeIfChanged(file("venue-matches.json"), json(Object.fromEntries(Object.entries(venueMatches).sort(([a], [b]) => a.localeCompare(b)))));
  return index.length;
}

/**
 * Pre-commit check for the scheduled job (`npm run import -- verify`): every indexed Bewerb has a valid
 * group.json, every referenced report exists and parses, and no suppressed player remains anywhere.
 */
export async function verifyData(dataDir: string): Promise<string[]> {
  const problems: string[] = [];
  const removed = new Set(await readJson<string[]>(path.join(dataDir, "removals.json"), []));
  const suppressed = (name: string | null, team: string) => name !== null && isRemoved(removed, name, team);
  for (const e of indexFileSchema.parse(await readJson(path.join(dataDir, "index.json"), []))) {
    try {
      const { group, reports } = (await loadStoredGroup(dataDir, e.slug)) ?? { group: null, reports: {} };
      if (!group) { problems.push(`${e.slug}: group.json missing`); continue; }
      for (const m of group.matches) if (m.reportId && !reports[m.reportId]) problems.push(`${e.slug}: report ${m.reportId} missing`);
      for (const rows of Object.values(group.stats)) for (const r of rows) if (suppressed(r.name, r.team)) problems.push(`${e.slug}: suppressed player in rankings`);
      for (const r of Object.values(reports)) {
        for (const side of ["home", "away"] as const) {
          if (r[side].players.some((p) => suppressed(p.name, r[side].name))) problems.push(`${e.slug}: suppressed player in report ${r.id}`);
        }
        if (r.timeline.some((t) => suppressed(t.name, r[t.side].name))) problems.push(`${e.slug}: suppressed player in report ${r.id} timeline`);
      }
    } catch (error) {
      problems.push(`${e.slug}: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`);
    }
  }
  const search = await readJson<{ players: { name: string; team: string }[] }>(path.join(dataDir, "search.json"), { players: [] });
  if (search.players.some((p) => suppressed(p.name, p.team))) problems.push("search.json: suppressed player");

  // Archive bundles: valid, complete, no suppressed player; every slug in exactly one source.
  const { archiveDir, listBundles, readBundle } = await import("./archive");
  const sources = new Map<string, string>();
  for (const e of indexFileSchema.parse(await readJson(path.join(dataDir, "index.json"), []))) sources.set(e.slug, "current");
  for (const season of ARCHIVE_SEASONS) {
    const dir = archiveDir(dataDir, season);
    const bundles = new Set(await listBundles(dir));
    const status = await readJson<{ groups?: Record<string, string> }>(path.join(dir, "status.json"), {});
    for (const e of indexFileSchema.parse(await readJson(path.join(dir, "index.json"), []))) {
      if (sources.has(e.slug)) problems.push(`${e.slug}: in ${sources.get(e.slug)} and archive ${season}`);
      sources.set(e.slug, `archive ${season}`);
      if (!bundles.has(e.slug)) problems.push(`archive ${season}/${e.slug}: indexed but bundle missing`);
    }
    for (const [slug, state] of Object.entries(status.groups ?? {})) {
      if (state === "complete" && !bundles.has(slug) && !sources.has(slug)) problems.push(`archive ${season}/${slug}: complete but bundle missing`);
    }
    for (const slug of bundles) {
      try {
        const b = (await readBundle(dir, slug))!;
        for (const m of b.group.matches) if (m.reportId && !b.reports[m.reportId]) problems.push(`archive ${season}/${slug}: report ${m.reportId} missing`);
        for (const rows of Object.values(b.group.stats)) for (const r of rows) if (suppressed(r.name, r.team)) problems.push(`archive ${season}/${slug}: suppressed player in rankings`);
        for (const r of Object.values(b.reports)) {
          for (const side of ["home", "away"] as const) if (r[side].players.some((p) => suppressed(p.name, r[side].name))) problems.push(`archive ${season}/${slug}: suppressed player in report ${r.id}`);
          if (r.timeline.some((t) => suppressed(t.name, r[t.side].name))) problems.push(`archive ${season}/${slug}: suppressed player in report ${r.id} timeline`);
        }
      } catch (error) {
        problems.push(`archive ${season}/${slug}: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`);
      }
    }
  }
  return problems;
}

/**
 * Index order = championship order, then nuLiga order. When a championship's discovery was incomplete
 * (its leaguePage or a grouping page failed), its previously indexed Bewerbe that were not rediscovered
 * stay listed: a timeout never unpublishes a Bewerb.
 */
export function buildIndex(discovered: { championship: string; slug: string }[], fresh: Map<string, IndexEntry>, previous: Map<string, IndexEntry>, incomplete: Set<string | null>) {
  const index: IndexEntry[] = [];
  for (const c of CHAMPIONSHIPS) {
    const found = discovered.filter((d) => d.championship === c.championship)
      .map((d) => fresh.get(d.slug) ?? previous.get(d.slug)).filter((e): e is IndexEntry => !!e);
    index.push(...found);
    if (incomplete.has(c.championship)) {
      index.push(...[...previous.values()].filter((e) => e.championship === c.championship && !found.some((f) => f.slug === e.slug)));
    }
  }
  return index;
}

const shiftDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/**
 * Refresh order for a time-budgeted run (design decision 18): never imported first, then groups with a
 * stored match dated today ± 3 days, then the rest by oldest checkedAt. Stable within each tier.
 */
export function importOrder(slugs: string[], previous: Map<string, IndexEntry>, matchesOf: (slug: string) => { date: string }[] | null, today: string) {
  const from = shiftDays(today, -3), to = shiftDays(today, 3);
  const tier = (slug: string) => {
    const matches = matchesOf(slug);
    if (!matches || !previous.has(slug)) return 0;
    return matches.some((m) => m.date >= from && m.date <= to) ? 1 : 2;
  };
  return slugs.map((slug, i) => ({ slug, i, tier: tier(slug), checked: previous.get(slug)?.checkedAt ?? "" }))
    .sort((a, b) => a.tier - b.tier || (a.tier === 2 ? a.checked.localeCompare(b.checked) : 0) || a.i - b.i)
    .map((x) => x.slug);
}

/** Matches of a stored group (group.json only), or null when the group was never imported. */
export async function storedMatches(dataDir: string, slug: string) {
  const raw = await readJson<unknown>(path.join(groupDir(dataDir, slug), "group.json"), null);
  return raw === null ? null : groupFileSchema.parse(raw).matches;
}
