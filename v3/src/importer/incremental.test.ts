import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createAllowlist, type GroupRef } from "./config";
import { applyRemovalsToReport, finalizeResults, importGroup, removalHash, type StoredGroup } from "./import";
import type { Match } from "../domain/schema";
import { isEmptyReport, parseGroupStats, parseReport, parseSchedule, parseStandings, parseStats } from "./parse";
import { indexEntry, loadStoredGroup, saveGroup } from "./store";

const fixture = (name: string) => readFile(path.join(__dirname, "__fixtures__", name), "utf8");
const HLA: GroupRef = { championship: "ÖHB 26/27", group: "218583" };
const MINIS: GroupRef = { championship: "OÖHV 26/27", group: "218746" };
const PARTICIPANTS: GroupRef = { championship: "OÖHV 26/27", group: "218754" };
const meta = (ref: GroupRef, name: string, heading: string) => ({ ...ref, name, heading, grouping: null, order: 0 });

/**
 * Fake nuLiga from the 31.10./01.12.2026 fixtures. Report 93135 is the real unapproved report;
 * every other meeting gets the same report marked approved. Unlisted URLs fail the test.
 */
async function site(ref: GroupRef, pages: Record<string, string>) {
  const report = await fixture("report-93135.html");
  const approvedReport = report.replace("(noch nicht genehmigt)", "");
  const { isAllowed } = createAllowlist([ref]);
  const requested: string[] = [];
  const get = async (url: string) => {
    if (!isAllowed(url)) throw new Error(`Not allowlisted: ${url}`);
    requested.push(url);
    if (url.includes("groupMeetingReport")) return url.includes("meeting=93135") ? report : approvedReport;
    if (url.includes("courtInfo")) return fixture("court-18346.html");
    const key = Object.keys(pages).find((k) => url.includes(k));
    if (!key) throw new Error(`no fixture for ${url}`);
    return pages[key];
  };
  return { get, requested };
}

const hlaPages = async () => ({
  "displayType=playerGoals": await fixture("stats-goals.html"),
  "displayType=playerSevenMeterGoals": await fixture("stats-7m.html"),
  "displayType=playerSuspensions": await fixture("stats-suspensions.html"),
  "displayType=playerYellowCards": await fixture("stats-yellow.html"),
  "displayType=playerRedCards": await fixture("stats-red.html"),
  "displayType=groupAndTeams": await fixture("group-stats.html"),
  "displayDetail=meetings": await fixture("schedule.html"),
  "groupPage?championship": await fixture("group-page.html")
});

async function importTwice(removed = new Set<string>()) {
  const dir = await mkdtemp(path.join(tmpdir(), "v3-data-"));
  const first = await site(HLA, await hlaPages());
  const r1 = await importGroup(HLA, first.get, null, new Set(), removed, new Date("2026-11-01T03:00:00Z"));
  await saveGroup(dir, "hla-challenge-west", r1.group, r1.reports);
  const stored = (await loadStoredGroup(dir, "hla-challenge-west"))!;
  const second = await site(HLA, await hlaPages());
  const r2 = await importGroup(HLA, second.get, stored, new Set(Object.keys(r1.venues)), removed, new Date("2026-11-02T03:00:00Z"));
  const changed = await saveGroup(dir, "hla-challenge-west", r2.group, r2.reports);
  return { r1, r2, first, second, changed, stored };
}

describe("incremental import (expand-v3-austria)", () => {
  it("first run reads everything once", async () => {
    const { r1, first } = await importTwice();
    expect(r1.group.standings).toHaveLength(8);
    expect(Object.keys(r1.reports)).toHaveLength(23);
    expect(first.requested.filter((u) => u.includes("groupMeetingStatistics"))).toHaveLength(6);
    expect(Object.keys(r1.venues).length).toBeGreaterThan(0);
  });

  it("quiet group: approved reports, venues and statistics are not fetched again and no file changes", async () => {
    const { r1, r2, second, changed } = await importTwice();
    expect(second.requested.filter((u) => u.includes("groupMeetingReport"))).toEqual([expect.stringContaining("meeting=93135")]);
    expect(second.requested.some((u) => u.includes("groupMeetingStatistics") || u.includes("courtInfo"))).toBe(false);
    expect(r2.group.source.importedAt).toBe(r1.group.source.importedAt);
    expect(changed).toBe(0);
  });

  it("a removed player is not restored by a re-import", async () => {
    const plain = await importTwice();
    const team = plain.r1.reports["93135"].away.name;
    const removed = new Set([removalHash("strauch,  tore ", team)]);
    const { r2 } = await importTwice(removed);
    expect(JSON.stringify(r2)).not.toContain("STRAUCH");
    expect(r2.reports["93135"].timeline.some((e) => e.side === "away" && e.shirt === "3" && e.name === null)).toBe(true);
  });

  it("removal list entries are hashes, not names", () => {
    expect(removalHash("STRAUCH, Tore", "SK Konstant Traun / Edelweiss")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("removal leaves other players untouched", async () => {
    const { r1 } = await importTwice();
    const r = r1.reports["93135"];
    expect(applyRemovalsToReport(r, new Set(["x"]))).toEqual(r);
  });

  it("a Minis tournament day without table and schedule imports empty", async () => {
    const s = await site(MINIS, { "displayDetail=meetings": await fixture("minis-schedule.html"), "groupPage?championship": await fixture("minis-group.html") });
    const r = await importGroup(MINIS, s.get, null, new Set(), new Set());
    expect(r.group).toMatchObject({ standings: [], matches: [], stats: {}, groupStats: null });
    expect(s.requested).toHaveLength(2);
    const e = indexEntry("ooehv-s2-08-11-2026", meta(MINIS, "S2 - 08.11.2026", "gemischte Jugend Minis"), r.group, undefined, "2026-12-01T03:00:00.000Z");
    expect(e).toMatchObject({ hasTable: false, hasStats: false, round: 0, rounds: 0, teams: [], leader: null });
  });

  it("a participants list imports its table without matches", async () => {
    const s = await site(PARTICIPANTS, { "displayDetail=meetings": await fixture("minis-schedule.html"), "groupPage?championship": await fixture("participants-group.html") });
    const r = await importGroup(PARTICIPANTS, s.get, null, new Set(), new Set());
    expect(r.group.standings[0]).toMatchObject({ rank: 1, team: "SK-Handball Traun", played: 0, points: 0 });
    expect(r.group.matches).toEqual([]);
  });

  it("keeps stored data when a page suddenly comes back empty", async () => {
    const { stored } = await importTwice();
    const s = await site(HLA, { "displayDetail=meetings": await fixture("minis-schedule.html"), "groupPage?championship": await fixture("minis-group.html") });
    await expect(importGroup(HLA, s.get, stored as StoredGroup, new Set(), new Set())).rejects.toThrow(/keeping the stored data/);
  });
});

describe("nuLiga formats met in the first full import (2026-12-04)", () => {
  it("a cup page shows matches instead of a table: no standings", async () => {
    expect(parseStandings(await fixture("cup-group.html"))).toEqual([]);
  });

  it("a European cup draw list is not a table", async () => {
    expect(parseStandings(await fixture("ehf-group.html"))).toEqual([]);
  });

  it("skips 'Termin offen' rows and keeps the numbers of all dated matches", async () => {
    const matches = parseSchedule(await fixture("schedule-termin-offen.html"));
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.every((m) => m.number >= 1 && /^\d{4}-\d{2}-\d{2}$/.test(m.date))).toBe(true);
  });
});

describe("reports and rankings met in the first full import (2026-12-04)", () => {
  it("keeps a report without lineups (result set by the federation)", async () => {
    const r = parseReport(await fixture("report-no-lineup.html"), "93486");
    expect(r.home.players).toEqual([]);
    expect(r.away.players).toEqual([]);
    expect(r.score).toEqual({ home: 27, away: 27 });
  });

  it("accepts lineup goals above or below the score (federation results, unattributed goals)", async () => {
    const html = await fixture("report-93135.html");
    expect(parseReport(html, "93135").away.players.find((p) => p.shirt === "3")!.goals).toBe(12);
    expect(() => parseReport(html.replace(/(<td>\s*3\s*<\/td>[\s\S]*?<td[^>]*>\s*)12(\s*<\/td>)/, "$111$2"), "93135")).not.toThrow();
    expect(() => parseReport(html.replace(/(<td>\s*3\s*<\/td>[\s\S]*?<td[^>]*>\s*)12(\s*<\/td>)/, "$199$2"), "93135")).not.toThrow();
  });

  it("an empty linked report counts as no report", async () => {
    expect(isEmptyReport(await fixture("report-empty.html"))).toBe(true);
    expect(isEmptyReport(await fixture("report-93135.html"))).toBe(false);
  });

  it("an empty ranking page is an empty ranking", async () => {
    expect(parseStats(await fixture("stats-empty.html"), "Tore")).toEqual([]);
    expect(parseGroupStats(await fixture("stats-empty.html"))).toBeNull();
  });
});

describe("cup schedules (2026-12-04)", () => {
  it("skips round headings and byes, keeps every numbered match with a date", async () => {
    const matches = parseSchedule(await fixture("schedule-cup.html"));
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.every((m) => m.number >= 1 && /^\d{4}-\d{2}-\d{2}$/.test(m.date) && m.home && m.away)).toBe(true);
    expect(matches.some((m) => /Runde|Finale|Freilos/.test(m.home + m.away))).toBe(false);
  });
});

describe("undated blocks and tournament-day lists (2026-12-04)", () => {
  it("rows below 'nicht terminiert' are skipped with it; dated matches keep their dates", async () => {
    const matches = parseSchedule(await fixture("schedule-undated-block.html"));
    expect(matches.every((m) => /^\d{4}-\d{2}-\d{2}$/.test(m.date) && m.number >= 1)).toBe(true);
  });

  it("a list of tournament days without match numbers is an empty schedule, not an error", async () => {
    expect(parseSchedule(await fixture("schedule-tournament-days.html"))).toEqual([]);
  });
});

describe("source errors", () => {
  it("HTTP 500 on the group statistics page means no group statistics; other failures still fail the group", async () => {
    const pages = await hlaPages();
    const s = await site(HLA, pages);
    const failing = (cause: string) => async (url: string) => {
      if (url.includes("groupAndTeams")) throw new Error(`Failed after 3 attempts: ${url}`, { cause: new Error(cause) });
      return s.get(url);
    };
    const r = await importGroup(HLA, failing(`HTTP 500 for x`), null, new Set(), new Set());
    expect(r.group.groupStats).toBeNull();
    expect(r.group.standings).toHaveLength(8);
    await expect(importGroup(HLA, failing("fetch failed"), null, new Set(), new Set())).rejects.toThrow(/3 attempts/);
  });
});

describe("tables without goals columns (HNDBL3BEAT, 2026-12-09)", () => {
  it("reads rank, games and points; goals stay null instead of a made-up 0", async () => {
    const rows = parseStandings(await fixture("standings-no-goals.html"));
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows.every((r) => r.goalsFor === null && r.goalsAgainst === null && r.goalDiff === null)).toBe(true);
    expect(rows[0].rank).toBe(1);
  });
});

describe("final results only (add-archive-cups-density, design 3/4)", () => {
  const m = (o: Partial<Match>): Match => ({
    number: 1, round: 1, date: "2026-12-12", time: "18:00", venue: null, venueId: null, home: "A", away: "B",
    status: "played", score: { home: 14, away: 12 }, halftime: null, reportId: null, reportApproved: null, note: null, ...o
  } as Match);

  it("a 0:0 without report is never a score (12.12. placeholder)", () => {
    const x = [m({ score: { home: 0, away: 0 } })];
    finalizeResults(x, "2026-12-13");
    expect(x[0]).toMatchObject({ score: null, status: "scheduled" });
  });

  it("a 0:0 whose linked report is empty is a placeholder as well", async () => {
    const pages = await hlaPages();
    pages["displayDetail=meetings"] = pages["displayDetail=meetings"].replace(/37:35/, "0:0");
    const s = await site(HLA, pages);
    const empty = await fixture("report-empty.html");
    const get = async (url: string) => (url.includes("meeting=93135") ? empty : s.get(url));
    const r = await importGroup(HLA, get, null, new Set(), new Set(), new Date("2026-11-01T17:00:00Z"));
    expect(r.group.matches.find((x) => x.number === 23)).toMatchObject({ score: null, reportId: null });
  });

  it("a score seen on match day is provisional, also late in the evening", () => {
    const x = [m({}), m({ number: 2, reportId: "5", reportApproved: false })];
    finalizeResults(x, "2026-12-12");
    expect(x.map((y) => y.score)).toEqual([null, null]);
    expect(x[1]).toMatchObject({ reportId: null, reportApproved: null });
  });

  it("a score seen on a later day is final; an approved report makes it final the same evening", () => {
    const x = [m({}), m({ number: 2, reportId: "5", reportApproved: true })];
    finalizeResults([x[0]], "2026-12-13");
    finalizeResults([x[1]], "2026-12-12", new Set(["5"]));
    expect(x.map((y) => y.score)).toEqual([{ home: 14, away: 12 }, { home: 14, away: 12 }]);
  });

  it("uses the schedule page's observation time, not the run start (cached match-day page next day)", async () => {
    const pages = await hlaPages();
    const s = await site(HLA, pages);
    // Every schedule page observed on 31.10. (match day of Nr. 23) although the run happens on 01.11.
    const get = Object.assign(s.get, { observedAt: () => Date.parse("2026-10-31T19:30:00Z") });
    const r = await importGroup(HLA, get, null, new Set(), new Set(), new Date("2026-11-01T17:00:00Z"));
    const m23 = r.group.matches.find((x) => x.number === 23)!;
    expect(m23.score).toBeNull();
    expect(r.reports["93135"]).toBeUndefined();
    expect(r.group.matches.find((x) => x.number === 1)!.score).not.toBeNull();
  });

  it("an approved report's score wins over the schedule", async () => {
    const s = await site(HLA, await hlaPages());
    const r = await importGroup(HLA, s.get, null, new Set(), new Set(), new Date("2026-11-01T17:00:00Z"));
    // The fake serves report 93135 (37:35) approved for every other meeting: their schedule scores give way to it.
    const approved = r.group.matches.filter((x) => x.reportApproved && x.reportId !== "93135");
    expect(approved.length).toBeGreaterThan(0);
    expect(approved.every((x) => x.score?.home === 37 && x.score?.away === 35)).toBe(true);
    // Report 93135 itself is unapproved: its schedule score stays.
    expect(r.group.matches.find((x) => x.number === 23)!.score).toEqual({ home: 37, away: 35 });
  });
});

describe("knockout stages (add-archive-cups-density, design 1/2)", () => {
  it("keeps nuLiga's section headings as stages; byes and outside headings never become stages", async () => {
    const matches = parseSchedule(await fixture("schedule-cup.html"));
    expect([...new Set(matches.map((m) => m.stage))].sort()).toEqual(["1. Runde", "2. Runde"]);
  });

  it("orders stages chronologically although nuLiga lists the newest first", async () => {
    const { assignRounds, roundLabel, roundParam, roundFromParam } = await import("../lib/rounds");
    const matches = assignRounds(parseSchedule(await fixture("schedule-cup.html")), 0);
    expect(roundLabel(matches, 1)).toBe("1. Runde");
    expect(roundLabel(matches, 2)).toBe("2. Runde");
    expect(roundParam(matches, 2)).toBe("2-runde");
    expect(roundFromParam(matches, "2-runde")).toBe(2);
  });

  it("a stage link stays valid when nuLiga adds a later stage above it", async () => {
    const { assignRounds, roundFromParam, roundLabel } = await import("../lib/rounds");
    const raw = parseSchedule(await fixture("schedule-cup.html"));
    const later = { ...raw[0], number: 999, date: "2027-03-01", stage: "Achtelfinale" };
    const matches = assignRounds([later, ...raw], 0);
    expect(roundLabel(matches, roundFromParam(matches, "2-runde")!)).toBe("2. Runde");
    expect(roundLabel(matches, 3)).toBe("Achtelfinale");
  });

  it("leagues keep numbered rounds", async () => {
    const { assignRounds, roundLabel, roundParam } = await import("../lib/rounds");
    const matches = assignRounds(parseSchedule(await fixture("schedule.html")), 8);
    expect(matches.every((m) => m.stage === null)).toBe(true);
    expect(roundLabel(matches, 7)).toBe("Runde 7");
    expect(roundParam(matches, 7)).toBe("7");
  });
});

describe("one finality decision (Codex code review 2026-12-14)", () => {
  it("an approved report wins although the schedule still shows the unapproved marker (same day)", async () => {
    const pages = await hlaPages();
    const s = await site(HLA, pages);
    // All schedule pages observed on match day 31.10.; reports other than 93135 are approved in the fake.
    const get = Object.assign(s.get, { observedAt: () => Date.parse("2026-10-31T19:30:00Z") });
    const r = await importGroup(HLA, get, null, new Set(), new Set(), new Date("2026-10-31T20:00:00Z"));
    const sameDay = r.group.matches.filter((m) => m.date === "2026-10-31");
    // 93135 (unapproved) is held; the approved ones of that day are final with their report linked.
    expect(sameDay.find((m) => m.number === 23)!.score).toBeNull();
    const approvedSameDay = sameDay.filter((m) => m.reportId);
    expect(approvedSameDay.length).toBeGreaterThan(0);
    expect(approvedSameDay.every((m) => m.reportApproved === true && r.reports[m.reportId!])).toBe(true);
    expect(r.reports["93135"]).toBeUndefined();
  });

  it("while a score is held, the stored table and statistics stay (nuLiga may already count it)", async () => {
    const first = await importTwice();
    const pages = await hlaPages();
    const s = await site(HLA, pages);
    const get = Object.assign(s.get, { observedAt: () => Date.parse("2026-10-31T19:30:00Z") });
    const stored = { group: { ...first.stored.group, standings: first.stored.group.standings.map((x) => ({ ...x, points: 99 })) }, reports: first.stored.reports };
    const r = await importGroup(HLA, get, stored, new Set(), new Set(), new Date("2026-10-31T20:00:00Z"));
    expect(r.group.standings.every((x) => x.points === 99)).toBe(true);
    expect(s.requested.some((u) => u.includes("groupMeetingStatistics"))).toBe(false);
  });
});


describe("stage URLs are unique (Codex code review 2026-12-14)", () => {
  it("stages that slug alike get distinct values and every value resolves to its own round", async () => {
    const { assignRounds, roundFromParam, roundParam, roundsOf } = await import("../lib/rounds");
    const base = { time: "10:00", venue: null, venueId: null, status: "scheduled" as const, score: null, halftime: null, reportId: null, reportApproved: null, note: null, home: "A", away: "B" };
    const matches = assignRounds([
      { ...base, number: 1, date: "2027-06-01", stage: "Spiel um Platz 3/4" },
      { ...base, number: 2, date: "2027-06-02", stage: "Spiel um Platz 3–4" },
      { ...base, number: 3, date: "2027-06-03", stage: "Finale" }
    ], 0);
    const values = roundsOf(matches).map((r) => roundParam(matches, r));
    expect(new Set(values).size).toBe(3);
    for (const r of roundsOf(matches)) expect(roundFromParam(matches, roundParam(matches, r))).toBe(r);
    expect(roundParam(matches, 3)).toBe("finale");
  });
});
