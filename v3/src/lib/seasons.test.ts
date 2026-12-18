import { describe, expect, it } from "vitest";
import { seasonVersions } from "../data";
import { seasonKeyOf, seasonSiblings } from "./seasons";

const e = (season: string, nuligaName: string, grouping: string | null = null, verband = "oehb", heading = "Bewerbe") =>
  ({ season, nuligaName, grouping, verband, heading, slug: `${season}-${nuligaName}` });

describe("season key", () => {
  it("ignores sponsor words, years, case and punctuation", () => {
    const base = seasonKeyOf(e("2025/26", "HLA MEISTERLIGA Hauptrunde", "HLA MEISTERLIGA"));
    expect(seasonKeyOf(e("2026/27", "MEHRLEBEN HLA MEISTERLIGA Hauptrunde powered by Finanzfuchsgruppe", "MEHRLEBEN HLA MEISTERLIGA powered by Finanzfuchsgruppe"))).toBe(base);
    expect(seasonKeyOf(e("2026/27", "MEHR LEBEN HLA Meisterliga – Hauptrunde 2026/27", "HLA MEISTERLIGA 2026"))).toBe(base);
    expect(seasonKeyOf(e("2026/27", "druck.at HLA MEISTERLIGA Hauptrunde 26/27", "HLA MEISTERLIGA"))).toBe(base);
  });

  it("strips 'powered by' only up to the next ' - ', so the grouping stays", () => {
    const sued = seasonKeyOf(e("2026/27", "Liga powered by Finanzfuchsgruppe - Gruppe Süd"));
    expect(sued).toBe(seasonKeyOf(e("2025/26", "Liga - Gruppe Süd")));
    expect(sued).not.toBe(seasonKeyOf(e("2025/26", "Liga - Gruppe Ost")));
  });

  it("without grouping, the heading keeps generic names of different tournaments apart", () => {
    const turnier = seasonKeyOf(e("2023/24", "Gruppe A", null, "sthv", "Int. Jugendturnier"));
    expect(turnier).not.toBe(seasonKeyOf(e("2022/23", "Gruppe A", null, "sthv", "U10 Turniere")));
    expect(turnier).toBe(seasonKeyOf(e("2024/25", "Gruppe A", null, "sthv", "Int. Jugendturnier 2024")));
  });

  it("keeps Verband apart", () => {
    expect(seasonKeyOf(e("2025/26", "LLM-GD", null, "ooehv"))).not.toBe(seasonKeyOf(e("2025/26", "LLM-GD", null, "noehv")));
  });
});

describe("season siblings", () => {
  const now = e("2026/27", "WHA MEISTERLIGA Grunddurchgang");
  const prev = e("2025/26", "WHA MEISTERLIGA Grunddurchgang");
  const older = e("2024/25", "WHA Meisterliga Grunddurchgang");

  it("lists unique matches newest first, itself included", () => {
    expect(seasonSiblings(prev, [older, now, prev])).toEqual([now, prev, older]);
  });

  it("skips an ambiguous season", () => {
    const twin = { ...older, slug: "twin" };
    expect(seasonSiblings(now, [now, prev, older, twin])).toEqual([now, prev]);
  });

  it("no match, or a key duplicated in its own season → only itself", () => {
    expect(seasonSiblings(now, [now])).toEqual([now]);
    const twin = { ...now, slug: "twin" };
    expect(seasonSiblings(now, [now, twin, prev])).toEqual([now]);
  });
});

describe("season versions (frozen data)", () => {
  it("links Landesliga OÖ 26/27 and its 25/26 archive both ways", () => {
    const slugs = ["landesliga-ooe", "ooehv-25-26-llm-gd"];
    expect(seasonVersions("landesliga-ooe").map((v) => v.slug)).toEqual(slugs);
    expect(seasonVersions("ooehv-25-26-llm-gd").map((v) => v.slug)).toEqual(slugs);
    expect(seasonVersions("hla-challenge-west").map((v) => v.slug)).toEqual(["hla-challenge-west"]);
  });
});
