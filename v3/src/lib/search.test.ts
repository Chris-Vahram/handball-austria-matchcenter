import { describe, expect, it } from "vitest";
import { isYouth, normalize, search, suggestions } from "./search";

describe("search", () => {
  it("finds Traun teams in both competitions", () => {
    expect(search("traun").teams).toEqual(expect.arrayContaining([
      { team: "SK Konstant Traun / Edelweiss", competitionId: "hla-challenge-west" },
      { team: "Sportunion EDELWEISS Linz / SK Traun", competitionId: "landesliga-ooe" }
    ]));
  });

  it("finds players from the rankings with team and competition", () => {
    expect(search("strauch").players).toContainEqual({ name: "STRAUCH, Tore", team: "SK Konstant Traun / Edelweiss", competitionId: "hla-challenge-west" });
  });

  it("ignores case and diacritics, needs two characters", () => {
    expect(normalize("JÄGER")).toBe("jager");
    expect(search("hsc wels").teams.map((h) => h.team)).toContain("HSC Wels");
    expect(search("t")).toEqual({ competitions: [], teams: [], players: [] });
    expect(search("xyzq")).toEqual({ competitions: [], teams: [], players: [] });
  });

  it("finds Bewerbe by name and Verband", () => {
    expect(search("landes").competitions.map((e) => e.slug)).toEqual(["landesliga-ooe"]);
    expect(search("handballbund").competitions.map((e) => e.slug)).toEqual(["hla-challenge-west", "oehb-cup-maenner"]);
    // Erwachsene before Jugend.
    expect(search("oberösterreich").competitions.map((e) => e.slug)).toEqual(["landesliga-ooe", "ooehv-s2-08-11-2026"]);
  });

  it("finds a Bewerb by its old sponsor names and its display name (improve-v3-orientation)", () => {
    for (const q of ["MEHRLEBEN HLA CHALLENGE", "powered by Finanzfuchsgruppe", "HLA Challenge West · Hauptrunde"]) {
      expect(search(q).competitions.map((e) => e.slug)).toEqual(["hla-challenge-west"]);
    }
    expect(suggestions("mehrleben")[0]).toMatchObject({ label: "HLA Challenge West · Hauptrunde", href: "/hla-challenge-west" });
  });

  it("suggests at most 8 entries, Bewerbe first", () => {
    const s = suggestions("tr");
    expect(s.length).toBeLessThanOrEqual(8);
    expect(suggestions("landes")[0]).toMatchObject({ kind: "Bewerb", label: "Landesliga OÖ", href: "/landesliga-ooe" });
  });

  it("puts adult Bewerbe before youth", () => {
    const e = (heading: string, area = "OÖHV 26/27") => ({ heading, championship: area }) as never;
    expect(isYouth(e("männliche Jugend U16"))).toBe(true);
    expect(isYouth(e("StHV MJU18", "StHV 26/27"))).toBe(true);
    expect(isYouth(e("Mixed U10", "THV 26/27"))).toBe(true);
    expect(isYouth(e("Männer"))).toBe(false);
    expect(isYouth(e("HLA, HLA2, RLM", "ÖHB 26/27"))).toBe(false);
    expect(isYouth(e("Männliche Jugend U18", "ÖMS 2027"))).toBe(true);
  });

  it("finds a team by its official Verein name, hyphen or not", () => {
    for (const q of ["SK-Handball Traun", "sk handball traun"]) {
      expect(search(q).teams).toContainEqual({ team: "SK Konstant Traun / Edelweiss", competitionId: "hla-challenge-west" });
    }
  });
});
