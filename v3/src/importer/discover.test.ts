import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createAllowlist, sourceUrls } from "./config";
import { assignSlugs, discover, parseGroupingPage, parseLeaguePage, seasonOf, shortName, slugify } from "./discover";
import seedRegistry from "../data/registry.json";

const fixture = (name: string) => readFile(path.join(__dirname, "__fixtures__", name), "utf8");
const B = "https://oehb-handball.liga.nu/cgi-bin/WebObjects/nuLigaHBAT.woa/wa";
const HLA_CHALLENGE = `${B}/groupsGroupingPage?leagueMatrixGrouping=MEHRLEBEN+HLA+CHALLENGE+powered+by+Finanzfuchsgruppe&championship=%C3%96HB+26%2F27&league=5122`;

/** Serves the 2026-12-01 fixtures; anything else counts as a network request that must not happen. */
async function fakeSite() {
  const pages: Record<string, string> = {
    [sourceUrls.leaguePage("ÖHB 26/27")]: await fixture("league-oehb.html"),
    [sourceUrls.leaguePage("OÖHV 26/27")]: await fixture("league-ooehv.html"),
    [sourceUrls.leaguePage("WHV 26/27")]: await fixture("league-whv.html"),
    [HLA_CHALLENGE]: await fixture("grouping-hla-challenge.html")
  };
  const requested: string[] = [];
  const allowlist = createAllowlist();
  const get = async (url: string) => {
    if (!allowlist.isAllowed(url)) throw new Error(`Not allowlisted: ${url}`);
    requested.push(url);
    const html = pages[url];
    if (!html) throw new Error(`no fixture: ${url}`);
    return html;
  };
  return { get, allowlist, requested };
}

describe("leaguePage parser (2026-12-01 fixtures)", () => {
  it("reads OÖHV headings in order and skips empty headings", async () => {
    const entries = parseLeaguePage(await fixture("league-ooehv.html"));
    expect(entries).toHaveLength(42);
    expect(entries[0]).toMatchObject({ heading: "Männer", name: "LLM-GD" });
    expect(entries[0].href).toContain("group=218721");
    expect(entries.map((e) => e.heading)).not.toContain("männliche Jugend U18");
    expect(entries.every((e) => !e.href.includes("leaguePage"))).toBe(true);
  });

  it("reads WHV youth headings", async () => {
    const entries = parseLeaguePage(await fixture("league-whv.html"));
    expect(entries.filter((e) => e.heading === "Männliche Jugend U16").map((e) => e.name)).toEqual(["WHV-MU16 Gr.A", "WHV-MU16 Gr.B"]);
  });

  it("keeps ÖHB grouping links", async () => {
    const entries = parseLeaguePage(await fixture("league-oehb.html"));
    const grouping = entries.find((e) => e.name.startsWith("MEHRLEBEN HLA CHALLENGE powered"))!;
    expect(grouping.heading).toBe("HLA, HLA2, RLM");
    expect(grouping.href).toBe(HLA_CHALLENGE);
  });

  it("reads the groups of a grouping page, not the navigation", async () => {
    const groups = parseGroupingPage(await fixture("grouping-hla-challenge.html"));
    expect(groups.map((g) => g.name)).toEqual([
      "MEHRLEBEN HLA CHALLENGE Ost Hauptrunde powered by Finanzfuchsgruppe",
      "MEHRLEBEN HLA CHALLENGE West Hauptrunde powered by Finanzfuchsgruppe",
      "MEHRLEBEN HLA CHALLENGE Aufstiegsrunde powered by Finanzfuchsgruppe",
      "MEHRLEBEN HLA CHALLENGE Ost Abstiegsrunde powered by Finanzfuchsgruppe",
      "MEHRLEBEN HLA CHALLENGE West Abstiegsrunde powered by Finanzfuchsgruppe"
    ]);
  });
});

describe("discovery", () => {
  it("finds groups, expands groupings one level and isolates failures", async () => {
    const site = await fakeSite();
    const { groups, failed } = await discover(site.get, site.allowlist, ["ÖHB 26/27", "OÖHV 26/27"]);
    const west = groups.find((g) => g.group === "218583")!;
    expect(west).toMatchObject({ championship: "ÖHB 26/27", heading: "HLA, HLA2, RLM", grouping: "MEHRLEBEN HLA CHALLENGE powered by Finanzfuchsgruppe" });
    expect(groups.find((g) => g.group === "218721")).toMatchObject({ championship: "OÖHV 26/27", heading: "Männer", name: "LLM-GD" });
    // Grouping pages without a fixture fail on their own; the rest is still discovered.
    expect(failed.length).toBeGreaterThan(0);
    expect(failed.every((f) => f.url.includes("groupsGroupingPage"))).toBe(true);
    expect(groups.filter((g) => g.championship === "OÖHV 26/27")).toHaveLength(42);
  });

  it("allows subpages of discovered groups only", async () => {
    const site = await fakeSite();
    const { isAllowed } = site.allowlist;
    expect(isAllowed(sourceUrls.groupPage({ championship: "OÖHV 26/27", group: "218721" }))).toBe(false);
    await discover(site.get, site.allowlist, ["OÖHV 26/27"]);
    expect(isAllowed(sourceUrls.groupPage({ championship: "OÖHV 26/27", group: "218721" }))).toBe(true);
    expect(isAllowed(sourceUrls.report({ championship: "OÖHV 26/27", group: "218735" }, "1"))).toBe(true);
    expect(isAllowed(sourceUrls.groupPage({ championship: "OÖHV 26/27", group: "999999" }))).toBe(false);
    expect(isAllowed(sourceUrls.groupPage({ championship: "ÖHB 26/27", group: "218721" }))).toBe(false);
  });

  it("rejects unconfigured championships, unlisted groupings, login, club, person and region pages", () => {
    const { isAllowed } = createAllowlist([{ championship: "ÖHB 26/27", group: "218583" }]);
    expect(isAllowed(sourceUrls.leaguePage("ÖMS 2027"))).toBe(true);
    expect(isAllowed(sourceUrls.leaguePage("ÖMS 2026"))).toBe(false);
    expect(isAllowed(sourceUrls.leaguePage("ÖMS 2025"))).toBe(false);
    expect(isAllowed(`${B}/leaguePage?championship=%C3%96HB+26%2F27&x=1`)).toBe(false);
    expect(isAllowed(HLA_CHALLENGE)).toBe(false);
    expect(isAllowed(`${B}/regionMeetingFilter?championship=O%C3%96HV+26%2F27`)).toBe(false);
    expect(isAllowed(`${B}/clubInfoDisplay?club=1&championship=%C3%96HB+26%2F27&group=218583`)).toBe(false);
    expect(isAllowed(`${B}/playerPortrait?person=1&championship=%C3%96HB+26%2F27&group=218583`)).toBe(false);
    expect(isAllowed(`${B}/teamPortrait?teamtable=1&championship=%C3%96HB+26%2F27&group=218583`)).toBe(false);
    expect(isAllowed("https://hbat-id.liga.nu/login?championship=%C3%96HB+26%2F27")).toBe(false);
  });

  it("never requests pages outside the allowlist", async () => {
    const site = await fakeSite();
    await discover(site.get, site.allowlist, ["ÖHB 26/27"]);
    expect(site.requested.every((u) => /\/wa\/(leaguePage|groupsGroupingPage)\?/.test(u))).toBe(true);
  });
});

describe("slug registry", () => {
  const g = (group: string, name: string, championship = "OÖHV 26/27") => ({ championship, group, name });

  it("keeps the seeded v3 slugs", () => {
    const reg = assignSlugs(seedRegistry, [g("218583", "MEHRLEBEN HLA CHALLENGE West Hauptrunde", "ÖHB 26/27"), g("218721", "LLM-GD")]);
    expect(reg).toEqual(seedRegistry);
  });

  it("builds new slugs from the curated or nuLiga name", () => {
    const reg = assignSlugs({}, [g("1", "mU16 - GD"), g("2", "WHV-MU16 Gr.A", "WHV 26/27"), g("3", "x", "ÖMS 2026")], { "ÖMS 2026|3": { name: "Schülerliga Finale" } });
    expect(reg).toEqual({ "OÖHV 26/27|1": "ooehv-mu16-gd", "WHV 26/27|2": "whv-mu16-gr-a", "ÖMS 2026|3": "oems-2026-schuelerliga-finale" });
  });

  it("never changes a slug when nuLiga renames the group", () => {
    const first = assignSlugs({}, [g("1", "mU16 - GD")]);
    expect(assignSlugs(first, [g("1", "mU16 - Grunddurchgang")])["OÖHV 26/27|1"]).toBe("ooehv-mu16-gd");
  });

  it("suffixes collisions instead of reusing a slug", () => {
    const reg = assignSlugs({}, [g("1", "Cup"), g("2", "Cup"), g("3", "cup!")]);
    expect(Object.values(reg)).toEqual(["ooehv-cup", "ooehv-cup-2", "ooehv-cup-3"]);
  });

  it("drops the sponsor suffix from slugs and short names", () => {
    expect(shortName("MEHRLEBEN HLA CHALLENGE Ost Hauptrunde powered by Finanzfuchsgruppe ")).toBe("MEHRLEBEN HLA CHALLENGE Ost Hauptrunde");
    expect(shortName("FINN’S FUTURE CUP powered by Finanzfuchsgruppe Hauptrunde Gruppe ROT")).toBe("FINN’S FUTURE CUP Hauptrunde Gruppe ROT");
    expect(assignSlugs({}, [g("9", "HLA MEISTERLIGA Playoffs powered by Finanzfuchsgruppe", "ÖHB 26/27")])["ÖHB 26/27|9"]).toBe("oehb-hla-meisterliga-playoffs");
  });

  it("derives the season from the championship", () => {
    expect(["OÖHV 26/27", "International 2026/27", "ÖMS 2027", "ÖMS 2026"].map(seasonOf)).toEqual(["2026/27", "2026/27", "2027", "2026"]);
  });

  it("slugifies umlauts", () => {
    expect(slugify("Hubert Fürstberger Cup – Ö/ß")).toBe("hubert-fuerstberger-cup-oe-ss");
  });
});

describe("archive scope (add-archive-cups-density, design 5)", () => {
  it("the nightly allowlist never accepts an archive championship; an archive run accepts only its season", async () => {
    const { archiveChampionships } = await import("./config");
    const nightly = createAllowlist();
    expect(nightly.isAllowed(sourceUrls.leaguePage("OÖHV 25/26"))).toBe(false);
    expect(nightly.isAllowed(sourceUrls.leaguePage("ÖMS 2025"))).toBe(false);
    const archive = createAllowlist([], archiveChampionships("25/26"));
    expect(archive.isAllowed(sourceUrls.leaguePage("OÖHV 25/26"))).toBe(true);
    expect(archive.isAllowed(sourceUrls.leaguePage("International 2025/26"))).toBe(true);
    expect(archive.isAllowed(sourceUrls.leaguePage("OÖHV 26/27"))).toBe(false);
    expect(archive.isAllowed(sourceUrls.leaguePage("OÖHV 24/25"))).toBe(false);
  });

  it("each season owns its ÖMS of the following calendar year", async () => {
    const { archiveChampionships } = await import("./config");
    expect(archiveChampionships("24/25").map((c) => c.championship)).toContain("ÖMS 2025");
    expect(archiveChampionships("16/17").map((c) => c.slug)).toContain("ooehv-16-17");
  });
});
