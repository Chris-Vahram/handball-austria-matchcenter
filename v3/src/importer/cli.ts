import path from "node:path";
import { indexFileSchema, venuesFileSchema, type IndexEntry, type Venue } from "../domain/schema";
import { ARCHIVE_SEASONS, CHAMPIONSHIPS, createAllowlist } from "./config";
import { importArchiveSeason, repairArchive } from "./archive";
import { assignSlugs, discover, registryKey, type CuratedName } from "./discover";
import { createFetcher, defaultDeps } from "./fetcher";
import { importGroup, removalHash, removalNameKey } from "./import";
import { todayInVienna } from "../lib/format";
import { buildIndex, importOrder, indexEntry, json, loadStoredGroup, readJson, saveGroup, storedMatches, verifyData, writeDerived, writeIfChanged } from "./store";

/*
 * Import command (ADR-004 amendment 2026-12-01), run by the operator or the scheduled job:
 *   npm run import -- all                 every discovered group (a full refresh took 7 h 18 min on 2026-12-09)
 *   npm run import -- all --budget 290    stop starting new groups after 290 minutes, priority order (design 18)
 *   npm run import -- <slug> [<slug> …]   only these groups (discovery still runs, cached 24 h)
 *   npm run import -- removal-hash "<name>" "<team>"   entry for src/data/removals.json
 *   npm run import -- reindex             rebuild index.json, search.json, venue-matches.json (no network)
 *   npm run import -- verify              pre-commit check: referenced reports exist, no suppressed player remains
 *   npm run import -- archive <yy/yy> [--budget N] [--rebuild slug,slug]   one archive season (manual only)
 *   npm run import -- archive-repair <yy/yy>                              rebuild archive index/status offline
 */
const argv = process.argv.slice(2);
const budgetAt = argv.indexOf("--budget");
const budgetMinutes = budgetAt >= 0 ? Number(argv[budgetAt + 1]) : Infinity;
if (budgetAt >= 0 && !(budgetMinutes > 0)) { console.error("--budget needs a number of minutes"); process.exit(1); }
const args = budgetAt >= 0 ? argv.filter((_, i) => i !== budgetAt && i !== budgetAt + 1) : argv;
if (args[0] === "removal-hash") {
  // `removal-hash "<name>" "<team>"` (one team) or `removal-hash "<name>" --name-only` (every team and season).
  if (args.length !== 3) { console.error('Usage: npm run import -- removal-hash "<name>" "<team>" | removal-hash "<name>" --name-only'); process.exit(1); }
  console.log(args[2] === "--name-only" ? removalNameKey(args[1]) : removalHash(args[1], args[2]));
  process.exit(0);
}
if (!args.length) {
  console.error("Usage: npm run import -- all | <slug> [<slug> …] | reindex | removal-hash <name> <team>");
  process.exit(1);
}

const root = process.cwd();
const dataDir = path.join(root, "src/data");
const file = (name: string) => path.join(dataDir, name);
if (args[0] === "reindex") {
  void writeDerived(dataDir).then((n) => console.log(`Reindexed ${n} Bewerbe.`));
} else if (args[0] === "archive" || args[0] === "archive-repair") {
  const season = ARCHIVE_SEASONS.find((s) => s === args[1]);
  if (!season) { console.error(`Season must be one of: ${ARCHIVE_SEASONS.join(", ")}`); process.exit(1); }
  if (args[0] === "archive-repair") {
    void repairArchive(dataDir, season).then((n) => console.log(`Repaired ${n} bundles of ${season}.`));
  } else {
    const rebuildAt = args.indexOf("--rebuild");
    void (async () => {
      const run = await importArchiveSeason({
        dataDir, season,
        makeGet: (isAllowed) => createFetcher(defaultDeps(path.join(root, "data/import-cache"), isAllowed)),
        removed: new Set(await readJson<string[]>(file("removals.json"), [])),
        deadline: Date.now() + budgetMinutes * 60_000,
        rebuild: rebuildAt >= 0 ? args[rebuildAt + 1].split(",") : [],
        log: (line) => console.log(line)
      });
      console.log(`Archive ${season}: ${run.imported} imported, ${run.skipped} already complete, ${run.failed.length} failed, absent: ${run.absent.join(", ") || "–"}, ${run.requests} source pages read.`);
      for (const url of run.discoveryFailed) console.error(`discovery failed: ${url}`);
      if (run.failed.length) console.error(`Failed: ${run.failed.join(", ")}`);
      if (run.failed.length || run.discoveryFailed.length) process.exitCode = 1;
    })();
  }
} else if (args[0] === "verify") {
  void verifyData(dataDir).then((problems) => {
    for (const p of problems) console.error(p);
    console.log(problems.length ? `${problems.length} problem(s).` : "Data OK.");
    process.exitCode = problems.length ? 1 : 0;
  });
} else {
  void main();
}

async function main() {
  const allowlist = createAllowlist();
  const get = createFetcher(defaultDeps(path.join(root, "data/import-cache"), allowlist.isAllowed));
  const runAt = new Date();

  const discovery = await discover(get, allowlist);
  for (const f of discovery.failed) console.error(`discovery failed: ${f.url}: ${f.error}`);
  // Any failed discovery page (leaguePage or a grouping page) makes that championship's discovery incomplete.
  const incomplete = new Set(discovery.failed.map((f) => new URL(f.url).searchParams.get("championship")));

  const names = await readJson<Record<string, CuratedName>>(file("names.json"), {});
  const stored = await readJson<Record<string, string>>(file("registry.json"), {});
  const registry = assignSlugs(stored, discovery.groups, names);

  const all = args[0] === "all";
  const slugOf = (g: (typeof discovery.groups)[number]) => registry[registryKey(g)];
  const targets = all ? discovery.groups : discovery.groups.filter((g) => args.includes(slugOf(g)));
  const unknown = all ? [] : args.filter((a) => !targets.some((g) => slugOf(g) === a));
  if (unknown.length) console.error(`Unknown or undiscovered slug(s): ${unknown.join(", ")}`);
  // Slugs are permanent once committed: only a full run (or an imported group) adds new ones.
  const persisted = all ? registry : { ...stored, ...Object.fromEntries(targets.map((g) => [registryKey(g), slugOf(g)])) };
  await writeIfChanged(file("registry.json"), json(persisted));

  const removed = new Set(await readJson<string[]>(file("removals.json"), []));
  const venues: Record<string, Venue> = venuesFileSchema.parse(await readJson(file("venues.json"), {}));
  const previous = new Map(indexFileSchema.parse(await readJson(file("index.json"), [])).map((e) => [e.slug, e]));
  const fresh = new Map<string, IndexEntry>();
  const failed: string[] = [];
  let requests = 0, changedFiles = 0;

  // Priority order and time budget (design decision 18): unprocessed groups keep their previous data.
  const matches = new Map<string, { date: string }[] | null>();
  for (const g of targets) matches.set(slugOf(g), await storedMatches(dataDir, slugOf(g)));
  const order = importOrder(targets.map(slugOf), previous, (s) => matches.get(s) ?? null, todayInVienna());
  const bySlug = new Map(targets.map((g) => [slugOf(g), g]));
  const deadline = runAt.getTime() + budgetMinutes * 60_000;
  let skipped = 0;

  for (const slug of order) {
    if (Date.now() >= deadline) { skipped = order.length - order.indexOf(slug); break; }
    const g = bySlug.get(slug)!;
    try {
      const result = await importGroup(g, get, await loadStoredGroup(dataDir, slug), new Set(Object.keys(venues)), removed, runAt);
      Object.assign(venues, result.venues);
      changedFiles += await saveGroup(dataDir, slug, result.group, result.reports);
      fresh.set(slug, indexEntry(slug, g, result.group, names[registryKey(g)], runAt.toISOString()));
      requests += result.requests;
      console.log(`${slug}: ${result.group.standings.length} teams, ${result.group.matches.length} matches, ${Object.keys(result.reports).length} reports, ${result.requests} requests`);
    } catch (error) {
      // Per-group isolation: the stored files of this group stay untouched.
      failed.push(slug);
      console.error(`${slug}: import failed, stored data unchanged.`, error instanceof Error ? error.message : error);
    }
  }

  const index = buildIndex(discovery.groups.map((g) => ({ championship: g.championship, slug: slugOf(g) })), fresh, previous, incomplete);
  await writeIfChanged(file("venues.json"), json(Object.fromEntries(Object.entries(venues).sort(([a], [b]) => a.localeCompare(b)))));
  await writeIfChanged(file("index.json"), json(indexFileSchema.parse(index)));
  await writeDerived(dataDir);

  console.log(`Done: ${fresh.size} groups imported, ${failed.length} failed, ${changedFiles} files changed, ${requests} source pages read.`);
  if (skipped) console.log(`Time budget used: ${skipped} groups left for the next run (they keep their previous data).`);
  if (failed.length || unknown.length || discovery.failed.length) {
    if (failed.length) console.error(`Failed groups: ${failed.join(", ")}`);
    process.exitCode = 1;
  }
}

