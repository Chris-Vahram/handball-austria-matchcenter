import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { IndexEntry } from "../domain/schema";
import { removalHash } from "./import";
import { buildIndex, verifyData, writeDerived } from "./store";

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
