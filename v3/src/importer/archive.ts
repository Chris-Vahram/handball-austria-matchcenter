import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { z } from "zod";
import { groupFileSchema, indexFileSchema, reportSchema, venueSchema, venuesFileSchema, type IndexEntry } from "../domain/schema";
import { archiveChampionships, createAllowlist, seasonKey, type ArchiveSeason } from "./config";
import { assignSlugs, discover, registryKey, type DiscoveredGroup } from "./discover";
import type { Getter } from "./fetcher";
import { applyRemovalsToReport, applyRemovalsToStats, importGroup } from "./import";
import { indexEntry, json, readJson, writeIfChanged } from "./store";

/*
 * Season archive (add-archive-cups-density, design 5–7). Per season under src/data/archive/<yy-yy>/:
 *   <slug>.json.gz   one bundle per group: { meta, group, reports }
 *   index.json       entries (archived: true), registry.json (append-only slugs), status.json (ledger)
 * A group is complete only after bundle → index entry → status were written, in that order.
 */

const metaSchema = z.object({
  slug: z.string().min(1), championship: z.string().min(1), group: z.string().regex(/^\d+$/),
  name: z.string().min(1), heading: z.string().min(1), grouping: z.string().nullable(), order: z.number().int().min(0),
  checkedAt: z.iso.datetime()
}).strict();
// `venues`: the group's venue facts travel in the bundle, so archive runs never write the shared venues.json
// (avoids rebase conflicts with the nightly job). Older bundles without it fall back to venues.json.
export const bundleSchema = z.object({
  meta: metaSchema, group: groupFileSchema, reports: z.record(z.string(), reportSchema),
  venues: z.record(z.string(), venueSchema).default({})
}).strict();
export type Bundle = z.infer<typeof bundleSchema>;

const statusSchema = z.object({
  championships: z.record(z.string(), z.object({ state: z.enum(["absent", "failed", "discovered"]), groups: z.number().int().min(0).optional(), error: z.string().optional() }).strict()),
  groups: z.record(z.string(), z.enum(["complete", "failed"]))
}).strict();
export type ArchiveStatus = z.infer<typeof statusSchema>;

export const archiveDir = (dataDir: string, season: string) => path.join(dataDir, "archive", seasonKey(season));
const bundlePath = (dir: string, slug: string) => path.join(dir, `${slug}.json.gz`);

/** Deterministic gzip (Node writes mtime 0), atomic, skipped when the compressed bytes are identical. */
export async function writeBundle(dir: string, bundle: Bundle): Promise<boolean> {
  const bytes = gzipSync(JSON.stringify(bundleSchema.parse(bundle)), { level: 9 });
  const file = bundlePath(dir, bundle.meta.slug);
  const current = await readFile(file).catch(() => null);
  if (current && current.equals(bytes)) return false;
  await mkdir(dir, { recursive: true });
  await writeFile(`${file}.tmp`, bytes);
  await rename(`${file}.tmp`, file);
  return true;
}

export async function readBundle(dir: string, slug: string): Promise<Bundle | null> {
  const bytes = await readFile(bundlePath(dir, slug)).catch(() => null);
  return bytes ? bundleSchema.parse(JSON.parse(gunzipSync(bytes).toString("utf8"))) : null;
}

export async function listBundles(dir: string) {
  return (await readdir(dir).catch(() => [] as string[])).filter((f) => f.endsWith(".json.gz")).map((f) => f.slice(0, -".json.gz".length)).sort();
}

const emptyStatus = (): ArchiveStatus => ({ championships: {}, groups: {} });
const loadStatus = async (dir: string) => statusSchema.parse(await readJson(path.join(dir, "status.json"), emptyStatus()));
const loadIndex = async (dir: string) => indexFileSchema.parse(await readJson(path.join(dir, "index.json"), []));

const entryOf = (b: Bundle): IndexEntry =>
  ({ ...indexEntry(b.meta.slug, { ...b.meta }, b.group, undefined, b.meta.checkedAt), archived: true });

async function upsertIndex(dir: string, entry: IndexEntry, season: ArchiveSeason) {
  const order = archiveChampionships(season).map((c) => c.championship);
  const index = (await loadIndex(dir)).filter((e) => e.slug !== entry.slug);
  index.push(entry);
  // Championship order of the season; within a championship the import (= nuLiga) order is kept (stable sort).
  index.sort((a, b) => order.indexOf(a.championship) - order.indexOf(b.championship));
  await writeIfChanged(path.join(dir, "index.json"), json(indexFileSchema.parse(index)));
}

async function setStatus(dir: string, update: (s: ArchiveStatus) => void) {
  const status = await loadStatus(dir);
  update(status);
  await writeIfChanged(path.join(dir, "status.json"), json(statusSchema.parse(status)));
}

/** Offline repair: rebuild index.json and status of complete groups from the bundles on disk. */
export async function repairArchive(dataDir: string, season: ArchiveSeason) {
  const dir = archiveDir(dataDir, season);
  const bundles = (await Promise.all((await listBundles(dir)).map((s) => readBundle(dir, s)))).filter((b): b is Bundle => b !== null);
  const order = archiveChampionships(season).map((c) => c.championship);
  const index = bundles.map(entryOf).sort((a, b) => order.indexOf(a.championship) - order.indexOf(b.championship));
  await writeIfChanged(path.join(dir, "index.json"), json(indexFileSchema.parse(index)));
  await setStatus(dir, (s) => { for (const b of bundles) s.groups[b.meta.slug] = "complete"; });
  return bundles.length;
}

/** Removal pass over one season's bundles (runs with every reindex). Returns rewritten bundles. */
export async function applyRemovalsToArchive(dataDir: string, season: string, removed: Set<string>) {
  if (!removed.size) return 0;
  const dir = archiveDir(dataDir, season);
  let changed = 0;
  for (const slug of await listBundles(dir)) {
    const b = (await readBundle(dir, slug))!;
    const clean: Bundle = {
      ...b, group: { ...b.group, stats: applyRemovalsToStats(b.group.stats, removed) },
      reports: Object.fromEntries(Object.entries(b.reports).map(([id, r]) => [id, applyRemovalsToReport(r, removed)]))
    };
    changed += Number(await writeBundle(dir, clean));
  }
  return changed;
}

export interface ArchiveRun { imported: number; failed: string[]; skipped: number; absent: string[]; requests: number; discoveryFailed: string[] }

/**
 * Imports one archive season (manual runs only). Complete groups (bundle readable) are never fetched again;
 * `rebuild` re-imports named slugs. Groups of the current registry (ÖMS 2026 transition) keep their slugs but
 * are always fetched fresh, so finality and stages are applied (Codex review 2026-12-14: no blind adoption).
 */
export async function importArchiveSeason(opts: {
  dataDir: string; season: ArchiveSeason; makeGet: (isAllowed: (url: string) => boolean) => Getter;
  removed: Set<string>; deadline: number; rebuild?: string[]; now?: Date; log?: (line: string) => void;
}): Promise<ArchiveRun> {
  const { dataDir, season, removed, deadline, rebuild = [], now = new Date(), log = () => {} } = opts;
  const dir = archiveDir(dataDir, season);
  const scope = archiveChampionships(season);
  const allowlist = createAllowlist([], scope);
  const get = opts.makeGet(allowlist.isAllowed);
  const status = await loadStatus(dir);
  const run: ArchiveRun = { imported: 0, failed: [], skipped: 0, absent: [], requests: 0, discoveryFailed: [] };

  // Confirmed-absent championships (HTTP 404) are not asked again; everything else is (rediscovery is cheap).
  const ask = scope.map((c) => c.championship).filter((c) => status.championships[c]?.state !== "absent");
  const discovery = await discover(get, allowlist, ask);
  for (const c of ask) {
    // Any failed page of a championship (leaguePage or a grouping page) leaves it incomplete: "failed", retried
    // next run, and reported, while its discovered groups are still imported (Codex review 2026-12-14).
    const own = discovery.failed.filter((x) => new URL(x.url).searchParams.get("championship") === c);
    const league = own.find((x) => x.url.includes("/leaguePage?"));
    const groups = discovery.groups.filter((g) => g.championship === c).length;
    if (league?.absent) { status.championships[c] = { state: "absent", error: league.error.slice(0, 200) }; run.absent.push(c); continue; }
    status.championships[c] = own.length ? { state: "failed", groups, error: own[0].error.slice(0, 200) } : { state: "discovered", groups };
    run.discoveryFailed.push(...own.map((x) => x.url));
  }
  await writeIfChanged(path.join(dir, "status.json"), json(statusSchema.parse(status)));

  // Slugs: the season's own append-only registry; groups already in the current registry keep their slug.
  const current = await readJson<Record<string, string>>(path.join(dataDir, "registry.json"), {});
  const own = await readJson<Record<string, string>>(path.join(dir, "registry.json"), {});
  const seed = { ...Object.fromEntries(discovery.groups.filter((g) => current[registryKey(g)]).map((g) => [registryKey(g), current[registryKey(g)]])), ...own };
  const registry = assignSlugs(seed, discovery.groups, {});
  const clash = Object.entries(registry).find(([k, s]) => Object.values(current).includes(s) && current[k] !== s);
  if (clash) throw new Error(`Archive slug ${clash[1]} collides with a current Bewerb`);
  await mkdir(dir, { recursive: true });
  await writeIfChanged(path.join(dir, "registry.json"), json(registry));

  const shared = venuesFileSchema.parse(await readJson(path.join(dataDir, "venues.json"), {}));
  for (const g of discovery.groups) {
    const slug = registry[registryKey(g)];
    // "complete" in the ledger counts only with a readable bundle; otherwise the group is imported again.
    if (status.groups[slug] === "complete" && !rebuild.includes(slug) && await readBundle(dir, slug).catch(() => null)) { run.skipped++; continue; }
    if (Date.now() >= deadline) break;
    try {
      const meta = { slug, ...pick(g), checkedAt: now.toISOString() };
      const result = await importGroup(g, get, null, new Set(Object.keys(shared)), removed, now);
      run.requests += result.requests;
      const ids = new Set(result.group.matches.map((m) => m.venueId).filter((v): v is string => v !== null));
      const venues = { ...Object.fromEntries(Object.entries(shared).filter(([id]) => ids.has(id))), ...result.venues };
      const bundle: Bundle = { meta, group: result.group, reports: result.reports, venues };
      // Complete only if every referenced report is in the bundle.
      const missing = bundle.group.matches.filter((m) => m.reportId && !bundle.reports[m.reportId]);
      if (missing.length) throw new Error(`reports missing: ${missing.map((m) => m.reportId).join(", ")}`);
      await writeBundle(dir, bundle);
      await upsertIndex(dir, entryOf(bundle), season);
      await setStatus(dir, (s) => { s.groups[slug] = "complete"; });
      run.imported++;
      log(`${slug}: ${bundle.group.matches.length} matches, ${Object.keys(bundle.reports).length} reports`);
    } catch (error) {
      run.failed.push(slug);
      await setStatus(dir, (s) => { s.groups[slug] = "failed"; });
      log(`${slug}: archive import failed. ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    }
  }
  // ÖMS 2026 transition (design 5): adopted groups now live in the archive only — drop them from the current
  // index and snapshots, so each slug resolves to exactly one source (verify).
  const finalStatus = await loadStatus(dir);
  const done = discovery.groups.filter((g) => current[registryKey(g)]).map((g) => registry[registryKey(g)])
    .filter((slug) => finalStatus.groups[slug] === "complete");
  if (done.length) {
    const index = indexFileSchema.parse(await readJson(path.join(dataDir, "index.json"), []));
    await writeIfChanged(path.join(dataDir, "index.json"), json(index.filter((e) => !done.includes(e.slug))));
    await dropAdoptedSnapshots(dataDir, done);
  }
  return run;
}

const pick = (g: DiscoveredGroup) => ({ championship: g.championship, group: g.group, name: g.name, heading: g.heading, grouping: g.grouping, order: g.order });

/** Removes current snapshots of groups that now live in the archive (ÖMS 2026 transition). */
export async function dropAdoptedSnapshots(dataDir: string, slugs: string[]) {
  for (const slug of slugs) await rm(path.join(dataDir, "snapshots", slug), { recursive: true, force: true });
}
