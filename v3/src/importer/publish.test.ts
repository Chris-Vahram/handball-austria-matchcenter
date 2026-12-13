import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { IndexEntry } from "../domain/schema";
import { removalHash } from "./import";
import { buildIndex, importOrder, verifyData, writeDerived } from "./store";

// Codex adversarial review 2026-12-05: partial failures must never unpublish Bewerbe, publish dangling
// reports, or keep a removed player visible.

const entry = (slug: string, championship = "ÖHB 26/27") => ({ slug, championship }) as IndexEntry;

describe("index after a partial discovery", () => {
  const previous = new Map([["hla-challenge-west", entry("hla-challenge-west")], ["oehb-cup-maenner", entry("oehb-cup-maenner")], ["landesliga-ooe", entry("landesliga-ooe", "OÖHV 26/27")]]);

  it("a failed grouping page keeps the Bewerbe it would have listed", () => {
    // HLA Challenge grouping page timed out: West is not rediscovered.
    const index = buildIndex([{ championship: "ÖHB 26/27", slug: "oehb-cup-maenner" }, { championship: "OÖHV 26/27", slug: "landesliga-ooe" }], new Map(), previous, new Set(["ÖHB 26/27"]));
    expect(index.map((e) => e.slug)).toEqual(["oehb-cup-maenner", "hla-challenge-west", "landesliga-ooe"]);
  });

  it("a complete discovery drops Bewerbe nuLiga no longer lists", () => {
    const index = buildIndex([{ championship: "ÖHB 26/27", slug: "oehb-cup-maenner" }, { championship: "OÖHV 26/27", slug: "landesliga-ooe" }], new Map(), previous, new Set());
    expect(index.map((e) => e.slug)).toEqual(["oehb-cup-maenner", "landesliga-ooe"]);
  });
});

async function copyOfTestData() {
  const dir = await mkdtemp(path.join(tmpdir(), "v3-publish-"));
  await cp(path.join(__dirname, "../test-data"), dir, { recursive: true });
  return dir;
}

describe("pre-commit verification", () => {
  it("the frozen test data verifies clean", async () => {
    expect(await verifyData(await copyOfTestData())).toEqual([]);
  });

  it("finds a report that group.json references but that is missing", async () => {
    const dir = await copyOfTestData();
    await rm(path.join(dir, "snapshots/hla-challenge-west/reports/93135.json"));
    expect(await verifyData(dir)).toContain("hla-challenge-west: report 93135 missing");
  });

  it("removal is applied offline to stored files, also without a refresh, and verify then passes", async () => {
    const dir = await copyOfTestData();
    await writeFile(path.join(dir, "removals.json"), JSON.stringify([removalHash("STRAUCH, Tore", "SK Konstant Traun / Edelweiss")]));
    expect((await verifyData(dir)).some((p) => p.includes("suppressed"))).toBe(true);
    await writeDerived(dir);
    expect(await verifyData(dir)).toEqual([]);
    const files = [
      "snapshots/hla-challenge-west/group.json", "snapshots/hla-challenge-west/reports/93135.json", "search.json"
    ];
    for (const f of files) expect(await readFile(path.join(dir, f), "utf8")).not.toContain("STRAUCH");
  });
});

describe("time budget priority order (design decision 18)", () => {
  const prev = (slug: string, checkedAt: string) => [slug, { slug, checkedAt } as IndexEntry] as const;
  const previous = new Map([prev("old-quiet", "2026-12-01T03:00:00.000Z"), prev("newer-quiet", "2026-12-08T03:00:00.000Z"), prev("active", "2026-12-08T03:00:00.000Z")]);
  const matches: Record<string, { date: string }[] | null> = {
    "never-imported": null,
    "active": [{ date: "2026-12-12" }],
    "old-quiet": [{ date: "2026-10-01" }],
    "newer-quiet": [{ date: "2026-11-20" }]
  };

  it("new groups first, then matches within ±3 days, then oldest refresh first", () => {
    const order = importOrder(["newer-quiet", "old-quiet", "active", "never-imported"], previous, (s) => matches[s], "2026-12-10");
    expect(order).toEqual(["never-imported", "active", "old-quiet", "newer-quiet"]);
  });

  it("today ± 3 days is active, four days away is not", () => {
    const at = (date: string) => (s: string) => (s === "active" ? [{ date }] : matches[s]);
    expect(importOrder(["newer-quiet", "active"], previous, at("2026-12-13"), "2026-12-10")).toEqual(["active", "newer-quiet"]);
    expect(importOrder(["newer-quiet", "active"], previous, at("2026-12-14"), "2026-12-10")).toEqual(["newer-quiet", "active"]);
  });
});

describe("name-only removals (add-archive-cups-density, design 8)", () => {
  it("removes a player under any team, and verify finds leftovers", async () => {
    const { removalNameKey } = await import("./import");
    const dir = await copyOfTestData();
    await writeFile(path.join(dir, "removals.json"), JSON.stringify([removalNameKey("strauch,  TORE")]));
    expect((await verifyData(dir)).some((p) => p.includes("suppressed"))).toBe(true);
    await writeDerived(dir);
    expect(await verifyData(dir)).toEqual([]);
    for (const f of ["snapshots/hla-challenge-west/group.json", "snapshots/hla-challenge-west/reports/93135.json", "search.json"]) {
      expect(await readFile(path.join(dir, f), "utf8")).not.toContain("STRAUCH");
    }
  });
});
