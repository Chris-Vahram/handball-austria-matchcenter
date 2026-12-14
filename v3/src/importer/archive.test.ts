import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { archiveDir, importArchiveSeason, listBundles, readBundle, repairArchive, writeBundle } from "./archive";
import { sourceUrls } from "./config";

// add-archive-cups-density, design 5–7. Fake nuLiga for season 25/26 built from the 2026-12-01 fixtures.
const fixture = (name: string) => readFile(path.join(__dirname, "__fixtures__", name), "utf8");

async function site() {
  const league = (await fixture("league-ooehv.html")).replaceAll("26%2F27", "25%2F26").replaceAll("2026/27", "2025/26");
  const empty = await fixture("minis-group.html");
  const requested: string[] = [];
  const makeGet = (isAllowed: (url: string) => boolean) => async (url: string) => {
    if (!isAllowed(url)) throw new Error(`Not allowlisted: ${url}`);
    requested.push(url);
    if (url === sourceUrls.leaguePage("OÖHV 25/26")) return league;
    if (url === sourceUrls.leaguePage("NÖHV 25/26")) return "<html><body><div id=\"content\">Wartung</div></body></html>";
    if (url.includes("leaguePage?")) throw new Error(`Failed after 3 attempts: ${url}`, { cause: new Error(`HTTP 404 for ${url}`) });
    if (url.includes("groupPage?")) return empty;
    throw new Error(`unexpected ${url}`);
  };
  return { makeGet, requested };
}

const run = async (dataDir: string, s: Awaited<ReturnType<typeof site>>, deadline = Infinity) =>
  importArchiveSeason({ dataDir, season: "25/26", makeGet: s.makeGet, removed: new Set(), deadline, now: new Date("2026-12-13T10:00:00Z") });

describe("archive season import", () => {
  it("imports discovered groups into gzip bundles with an archived index; 404 = absent, 200 without matrix = failed", async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), "v3-archive-"));
    const s = await site();
    const r = await run(dataDir, s);
    expect(r.imported).toBe(42);
    expect(r.absent).toContain("SHV 25/26");
    const dir = archiveDir(dataDir, "25/26");
    const status = JSON.parse(await readFile(path.join(dir, "status.json"), "utf8"));
    expect(status.championships["SHV 25/26"].state).toBe("absent");
    expect(status.championships["NÖHV 25/26"].state).toBe("failed");
    expect(status.championships["OÖHV 25/26"]).toMatchObject({ state: "discovered", groups: 42 });
    const index = JSON.parse(await readFile(path.join(dir, "index.json"), "utf8"));
    expect(index).toHaveLength(42);
    expect(index.every((e: { archived: boolean; slug: string }) => e.archived && e.slug.startsWith("ooehv-25-26-"))).toBe(true);
    const b = (await readBundle(dir, index[0].slug))!;
    expect(b.meta.championship).toBe("OÖHV 25/26");
  });

  it("resumes without fetching complete groups and never asks absent championships again", async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), "v3-archive-"));
    await run(dataDir, await site());
    const again = await site();
    const r = await run(dataDir, again);
    expect(r.imported).toBe(0);
    expect(r.skipped).toBe(42);
    expect(again.requested.some((u) => u.includes("groupPage?"))).toBe(false);
    expect(again.requested.some((u) => u.includes("SHV"))).toBe(false);
    expect(again.requested.some((u) => u.includes("N%C3%96HV"))).toBe(true);
  });

  it("stops at the time budget and continues next run", async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), "v3-archive-"));
    const r = await run(dataDir, await site(), 0);
    expect(r.imported).toBe(0);
    const r2 = await run(dataDir, await site());
    expect(r2.imported).toBe(42);
  });

  it("repairs index and status offline after an interruption between bundle and index", async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), "v3-archive-"));
    await run(dataDir, await site());
    const dir = archiveDir(dataDir, "25/26");
    await rm(path.join(dir, "index.json"));
    await rm(path.join(dir, "status.json"));
    expect(await repairArchive(dataDir, "25/26")).toBe(42);
    const index = JSON.parse(await readFile(path.join(dir, "index.json"), "utf8"));
    expect(index).toHaveLength(42);
    expect((await listBundles(dir)).length).toBe(42);
  });

  it("writes bundles deterministically (same content = no rewrite)", async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), "v3-archive-"));
    await run(dataDir, await site());
    const dir = archiveDir(dataDir, "25/26");
    const slug = (await listBundles(dir))[0];
    expect(await writeBundle(dir, (await readBundle(dir, slug))!)).toBe(false);
  });
});

describe("ÖMS 2026 transition (design 5)", () => {
  it("moves a current group into the archive: fetched fresh (finality, stages), slug kept, removed from the current index", async () => {
    const { cp, writeFile } = await import("node:fs/promises");
    const dataDir = await mkdtemp(path.join(tmpdir(), "v3-adopt-"));
    await cp(path.join(__dirname, "../test-data"), dataDir, { recursive: true });
    // Pretend the Landesliga OÖ group belongs to an archived season: register it under "OÖHV 25/26".
    const reg = JSON.parse(await readFile(path.join(dataDir, "registry.json"), "utf8"));
    reg["OÖHV 25/26|218721"] = "landesliga-ooe";
    delete reg["OÖHV 26/27|218721"];
    await writeFile(path.join(dataDir, "registry.json"), JSON.stringify(reg));
    const league = (await fixture("league-ooehv.html")).replaceAll("26%2F27", "25%2F26");
    const requested: string[] = [];
    const makeGet = (isAllowed: (url: string) => boolean) => async (url: string) => {
      if (!isAllowed(url)) throw new Error(`Not allowlisted: ${url}`);
      requested.push(url);
      if (url === sourceUrls.leaguePage("OÖHV 25/26")) return league;
      if (url.includes("leaguePage?")) throw new Error("x", { cause: new Error("HTTP 404 for x") });
      return fixture("minis-group.html");
    };
    const r = await importArchiveSeason({ dataDir, season: "25/26", makeGet, removed: new Set(), deadline: Infinity });
    expect(r.failed).toEqual([]);
    expect(requested.some((u) => u.includes("group=218721"))).toBe(true);
    const index = JSON.parse(await readFile(path.join(dataDir, "index.json"), "utf8"));
    expect(index.map((e: { slug: string }) => e.slug)).not.toContain("landesliga-ooe");
    const archived = JSON.parse(await readFile(path.join(archiveDir(dataDir, "25/26"), "index.json"), "utf8"));
    expect(archived.find((e: { slug: string }) => e.slug === "landesliga-ooe")).toMatchObject({ archived: true });
    const { verifyData } = await import("./store");
    expect(await verifyData(dataDir)).toEqual([]);
  });
});

describe("archive integrity (Codex code review 2026-12-14)", () => {
  it("verify reports an indexed or complete group whose bundle is missing, and a rerun re-imports it", async () => {
    const { verifyData } = await import("./store");
    const dataDir = await mkdtemp(path.join(tmpdir(), "v3-archive-"));
    await run(dataDir, await site());
    const dir = archiveDir(dataDir, "25/26");
    const slug = (await listBundles(dir))[0];
    await rm(path.join(dir, `${slug}.json.gz`));
    expect((await verifyData(dataDir)).some((p) => p.includes(slug) && p.includes("bundle missing"))).toBe(true);
    const r = await run(dataDir, await site());
    expect(r.imported).toBe(1);
    expect((await verifyData(dataDir)).filter((p) => p.includes("archive"))).toEqual([]);
  });

  it("a failed grouping or league page is reported (exit code) and leaves the championship incomplete", async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), "v3-archive-"));
    const r = await run(dataDir, await site());
    expect(r.discoveryFailed.some((u) => u.includes("N%C3%96HV"))).toBe(true);
    const status = JSON.parse(await readFile(path.join(archiveDir(dataDir, "25/26"), "status.json"), "utf8"));
    expect(status.championships["NÖHV 25/26"].state).toBe("failed");
  });
});

