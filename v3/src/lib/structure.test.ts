import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { indexFileSchema, type IndexEntry } from "../domain/schema";
import { leagueSections } from "./overview";
import { bewerbName, structureOf } from "./structure";

const e = (nuligaName: string, grouping: string | null = null, over: Partial<IndexEntry> = {}) =>
  ({ slug: "x", verband: "oehb", heading: "HLA, HLA2, RLM", nuligaName, name: nuligaName, grouping, ...over }) as IndexEntry;
const CHALLENGE = "MEHRLEBEN HLA CHALLENGE powered by Finanzfuchsgruppe";
const BEAT = "MEHRLEBEN HNDBL3BEAT powered by Finanzfuchsgruppe";
const SPONSOR = "MEHRLEBEN … powered by Finanzfuchsgruppe";

describe("structureOf (real nuLiga names)", () => {
  it("splits league, region, phase and sponsor", () => {
    expect(structureOf(e("MEHRLEBEN HLA CHALLENGE Ost Hauptrunde powered by Finanzfuchsgruppe", CHALLENGE))).toEqual({
      league: "HLA Challenge", leagueKey: "hla-challenge", sponsor: SPONSOR, region: "Ost", label: "Hauptrunde", display: "HLA Challenge Ost · Hauptrunde"
    });
    expect(structureOf(e("MEHRLEBEN HLA MEISTERLIGA Hauptrunde powered by Finanzfuchsgruppe", "MEHRLEBEN HLA MEISTERLIGA powered by Finanzfuchsgruppe")))
      .toMatchObject({ leagueKey: "hla-meisterliga", sponsor: SPONSOR, region: null, display: "HLA Meisterliga · Hauptrunde" });
    // Archive: region after the phase, two regions in one group.
    expect(bewerbName(e("ZTE HLA CHALLENGE Aufstiegsspiele Süd/Ost", "ZTE HLA CHALLENGE Aufstiegsspiele u. Regionalligen"))).toBe("HLA Challenge Süd/Ost · Aufstiegsspiele");
  });

  it.each([
    ["MEHRLEBEN HLA CHALLENGE Ost Aufstiegsspiele powered by Finanzfuchsgruppe", "MEHRLEBEN HLA CHALLENGE Aufstiegsspiele powered by Finanzfuchsgruppe", "hla-challenge", "HLA Challenge Ost · Aufstiegsspiele"],
    ["druck.at HLA SUPERCUP", "druck.at HLA SUPERCUP", "hla-meisterliga", "HLA Meisterliga · Supercup"],
    ["druck.at WHA SUPERCUP 2026", "WHA MEISTERLIGA", "wha-meisterliga", "WHA Meisterliga · Supercup 2026"],
    ["WHA CHALLENGE", null, "wha-challenge", "WHA Challenge"],
    ["WHA CHALLENGE Aufstiegsspiele", "WHA CHALLENGE Aufstiegsspiele u. Regionalligen", "wha-challenge", "WHA Challenge · Aufstiegsspiele"],
    ["WHA CHALLENGE U18", null, "wha-challenge-u18", "WHA Challenge U18"],
    ["Regionalliga Ost - Frauen", "WHA CHALLENGE Aufstiegsspiele u. Regionalligen", "regionalliga-ost-frauen", "Regionalliga Ost Frauen"],
    ["Regionalliga Ost - Männer Gruppe Nord", "Regionalliga Ost", "regionalliga-ost-maenner", "Regionalliga Ost Männer · Gruppe Nord"],
    ["HLA CHALLENGE Future Teams Cup OPO", "HLA CHALLENGE Future Teams", "hla-challenge-future-teams", "HLA Challenge Future Teams · Cup OPO"],
    ["FINN’S FUTURE CUP powered by Finanzfuchsgruppe Hauptrunde Gruppe ROT", "FINN’S FUTURE CUP powered by Finanzfuchsgruppe", "hla-future-cup", "HLA Future Cup · Hauptrunde Gruppe ROT"],
    ["FINN’S FUTURE CUP powered by Finanzfuchsgruppe Spiel um Platz 3 und Finale", "FINN’S FUTURE CUP powered by Finanzfuchsgruppe", "hla-future-cup", "HLA Future Cup · Spiel um Platz 3 und Finale"],
    [`${BEAT} - Gruppe Süd`, BEAT, "hndbl3beat", "HNDBL3BEAT · Gruppe Süd"],
    [`${BEAT} - Final-Event - Finale`, BEAT, "hndbl3beat", "HNDBL3BEAT · Final-Event - Finale"]
  ])("correction list: %s", (name, grouping, leagueKey, display) => {
    expect(structureOf(e(name, grouping))).toMatchObject({ leagueKey, display });
  });

  it("uses the nuLiga grouping where the list has no entry", () => {
    expect(bewerbName(e("Vorrunde Gruppe I", "BMS Handball Schulcup Schüler"))).toBe("BMS Handball Schulcup Schüler · Vorrunde Gruppe I");
    expect(structureOf(e("Elite Cup MU16 - West", "Elite Cup MU16", { verband: "oems" }))).toMatchObject({ league: "Elite Cup MU16", leagueKey: "oems-elite-cup-mu16", region: null, display: "Elite Cup MU16 · West" });
    // The name already says which league it is: not repeated.
    expect(bewerbName(e("Vorrunde Gruppe A ÖMS MU15", "Österreichische Meisterschaften MU15"))).toBe("Vorrunde Gruppe A ÖMS MU15");
    expect(bewerbName(e("Elite Cup MU16 - A-Bewerb Quali-Turnier 1 2026/27", "Elite Cup MU16 - A-Bewerb Quali-Turniere 2025/26"))).toBe("Elite Cup MU16 - A-Bewerb Quali-Turnier 1 2026/27");
    // Remarks in nuLiga's grouping field are no league.
    expect(structureOf(e("mU11 - GD", "abgesagt", { heading: "gemischte Jugend U11" }))).toMatchObject({ league: "gemischte Jugend U11", display: "mU11 - GD" });
  });

  it("reads the region inside a name and keeps the label whole", () => {
    const laz = (name: string) => structureOf(e(name, "LAZ Cup M"));
    expect(laz("1. Spieltag Ost männlich")).toMatchObject({ region: "Ost", label: "1. Spieltag Ost männlich", display: "LAZ Cup M · 1. Spieltag Ost männlich" });
    expect(laz("1. Spieltag West 1 männlich").region).toBe("West");
    expect(laz("2. Spieltag Ost")).toMatchObject({ region: "Ost", label: "2. Spieltag Ost" });
    expect(laz("Turnier Gruppe Ost Finale").region).toBeNull();
    expect(laz("European Cup (Krems, West Wien)").region).toBeNull(); // a club
  });

  it("puts the category before a bare stage name", () => {
    expect(bewerbName(e("Finale", null, { verband: "sthv", heading: "Männer Cup" }))).toBe("Männer Cup · Finale");
  });

  it("falls back to category heading and own name", () => {
    expect(structureOf(e("LLM-GD", null, { verband: "ooehv", heading: "Männer", name: "Landesliga OÖ" }))).toMatchObject({ league: "Männer", leagueKey: "ooehv-maenner", sponsor: null, region: null, label: "Landesliga OÖ", display: "Landesliga OÖ" });
    expect(bewerbName(e("WHV-U10 - Gr.1", null, { verband: "whv", heading: "Männliche Jugend U10" }))).toBe("WHV-U10 - Gr.1");
    expect(bewerbName(e("S10-1 - 17./18.10.26 - A", null, { verband: "ooehv", heading: "gemischte Jugend U10" }))).toBe("S10-1 - 17./18.10.26 - A");
  });

  it("names the category in the title when the own name does not say it", () => {
    expect(structureOf(e("Final4", null, { verband: "sthv", heading: "StHV MJU16" }))).toMatchObject({ label: "Final4", display: "StHV MJU16 · Final4" });
    expect(bewerbName(e("Gruppe A am 10.10.26 in Bruck", null, { verband: "sthv", heading: "U10 männlich" }))).toBe("U10 männlich · Gruppe A am 10.10.26 in Bruck");
    expect(bewerbName(e("Freundschaftsspiele NF08", null, { verband: "international", heading: "Nationalteam Frauen 08" }))).toBe("Freundschaftsspiele NF08");
  });
});

describe("current index", () => {
  const index = indexFileSchema.parse(JSON.parse(readFileSync("src/data/index.json", "utf8")));
  const areas = [...new Set(index.map((x) => x.verband))];

  it("loses no Bewerb, keeps anchors unique, puts empty Bewerbe last", () => {
    for (const area of areas) {
      const sections = leagueSections(area, index);
      const rows = sections.flatMap((s) => s.regions.flatMap((r) => r.entries));
      const slugs = index.filter((x) => x.verband === area).map((x) => x.slug);
      expect(rows.map((x) => x.slug).sort()).toEqual([...slugs].sort());
      const ids = [...slugs, ...sections.map((s) => s.key)];
      expect(new Set(ids).size).toBe(ids.length);
      for (const r of sections.flatMap((s) => s.regions)) {
        const empty = r.entries.map((x) => x.rounds === 0);
        expect(empty).toEqual([...empty].sort((a, b) => Number(a) - Number(b)));
      }
    }
  });
});

describe("leagueSections", () => {
  it("splits HLA Challenge by region, empty Bewerbe last, merged grouping under one heading", () => {
    const row = (name: string, rounds: number, grouping = CHALLENGE) =>
      e(`MEHRLEBEN HLA CHALLENGE ${name} powered by Finanzfuchsgruppe`, grouping, { slug: name, championship: "ÖHB 26/27", rounds });
    const [s, ...rest] = leagueSections("oehb", [
      row("Ost Abstiegsrunde", 0), row("Ost Hauptrunde", 18), row("West Hauptrunde", 14), row("Aufstiegsrunde", 0), row("West Abstiegsrunde", 0),
      row("Ost Aufstiegsspiele", 0, "MEHRLEBEN HLA CHALLENGE Aufstiegsspiele powered by Finanzfuchsgruppe")
    ]);
    expect(rest).toEqual([]);
    expect(s).toMatchObject({ key: "hla-challenge", league: "HLA Challenge", sponsor: SPONSOR });
    expect(s.regions.map((r) => [r.region, r.entries.map((x) => structureOf(x).label)])).toEqual([
      ["Ost", ["Hauptrunde", "Abstiegsrunde", "Aufstiegsspiele"]], ["West", ["Hauptrunde", "Abstiegsrunde"]], [null, ["Aufstiegsrunde"]]
    ]);
  });

  it("keeps an anchor apart from a Bewerb id of the same name", () => {
    const [s] = leagueSections("vhv", [e("VHV MU11", null, { slug: "vhv-mu11", championship: "VHV 26/27", verband: "vhv", heading: "MU11" })]);
    expect(s.key).toBe("vhv-mu11-2");
  });

  it("offers the top leagues of the frozen test data", () => {
    expect(leagueSections("oehb").map((s) => s.key)).toEqual(["hla-challenge", "cup-maenner"]);
  });
});
