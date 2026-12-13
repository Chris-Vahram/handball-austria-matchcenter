import { parse, type HTMLElement } from "node-html-parser";
import type { Match, Report, ReportTeam, StandingRow, StatRow, TeamStats, TimelineEvent, Venue } from "../domain/schema";

/*
 * Privacy by construction (ADR-005): every parser copies only whitelisted fields.
 * Referees, Zeitnehmer, Sekretär, team officials, birthdates, pass numbers,
 * person IDs, portrait links and event timelines are never read.
 */

const clean = (s: string) => s.replace(/&nbsp;| /g, " ").replace(/\s+/g, " ").trim();
const text = (el: HTMLElement | null | undefined) => clean(el?.text ?? "");
const int = (s: string) => (/^-?\d+$/.test(s) ? Number(s) : 0);
const isoDate = (d: string) => {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(d);
  if (!m) throw new Error(`Unexpected date: ${d}`);
  return `${m[3]}-${m[2]}-${m[1]}`;
};
const pair = (s: string) => {
  const m = /^(\d+):(\d+)$/.exec(s);
  return m ? { home: Number(m[1]), away: Number(m[2]) } : null;
};

function resultTables(html: string) {
  return parse(html).querySelectorAll("table.result-set");
}

/**
 * nuLiga renders a group without table or schedule (youth tournament days, "Teilnehmer"
 * lists) as an empty content area: #content-row2 present, no result-set table
 * (fixtures minis-group.html, minis-schedule.html, 2026-12-01). Anything else without a
 * table is treated as broken markup.
 */
const isEmptyGroupPage = (html: string) => !!parse(html).querySelector("#content-row2") && resultTables(html).length === 0;

function headerIndex(table: HTMLElement) {
  const headers = table.querySelectorAll("th").map((th) => text(th));
  return (name: string) => {
    let i = headers.indexOf(name);
    if (i < 0) i = headers.findIndex((h) => h.startsWith(name));
    if (i < 0) throw new Error(`Column "${name}" not found in [${headers.join(", ")}]`);
    return i;
  };
}

const headersOf = (table: HTMLElement) => table.querySelectorAll("th").map((th) => text(th));

/**
 * Standings from a groupPage: the first result-set table with "Rang" and "Punkte" columns.
 * Cups and knockout groups show their matches (fixture cup-group.html) or a draw list
 * (ehf-group.html) there instead; those have no table.
 */
export function parseStandings(html: string): StandingRow[] {
  if (isEmptyGroupPage(html)) return [];
  const tables = resultTables(html);
  if (!tables.length) throw new Error("Standings table not found");
  const table = tables.find((tb) => { const h = headersOf(tb); return h.includes("Rang") && h.includes("Punkte"); });
  if (!table) return [];
  const col = headerIndex(table);
  const [rank, team, played, won, drawn, lost, points] = ["Rang", "Mannschaft", "Begegnungen", "S", "U", "N", "Punkte"].map(col);
  // Some tables have no goals columns (HNDBL3BEAT groups, fixture standings-no-goals.html): goals stay null.
  const hasGoals = headersOf(table).includes("Tore");
  const [goals, diff] = hasGoals ? [col("Tore"), col("+/-")] : [-1, -1];
  const rows = table.querySelectorAll("tr").filter((tr) => tr.querySelectorAll("td").length > points);
  if (rows.length < 2) throw new Error("Standings table has fewer than 2 teams");
  return rows.map((tr) => {
    const cells = tr.querySelectorAll("td").map((td) => text(td));
    const g = hasGoals ? pair(cells[goals].replace(/\s/g, "")) : null;
    if (hasGoals && !g) throw new Error(`Bad goals cell: ${cells[goals]}`);
    return {
      rank: int(cells[rank]), team: cells[team],
      played: int(cells[played]), won: int(cells[won]), drawn: int(cells[drawn]), lost: int(cells[lost]),
      goalsFor: g ? g.home : null, goalsAgainst: g ? g.away : null, goalDiff: hasGoals ? int(cells[diff].replace("+", "")) : null, points: int(cells[points])
    };
  });
}

type RawMatch = Omit<Match, "round">;

/** Full-season schedule from groupPage?displayTyp=vorrunde&displayDetail=meetings. */
export function parseSchedule(html: string): RawMatch[] {
  if (isEmptyGroupPage(html)) return [];
  const table = resultTables(html)[0];
  if (!table) throw new Error("Schedule table not found");
  const col = headerIndex(table);
  const [dateCol, timeCol, venueCol, nrCol, homeCol, awayCol, scoreCol] =
    ["Datum", "Zeit", "Ort", "Nr.", "Heimmannschaft", "Gastmannschaft", "Tore"].map(col);
  let date = "";
  let dataRows = 0;
  let stage: string | null = null;
  const out: RawMatch[] = [];
  for (const tr of table.querySelectorAll("tr")) {
    // Section headings inside the schedule table name knockout stages (cups: "1. Runde", "Achtelfinale").
    // Bye sections ("Freilose …") list no numbered matches, so they never end up as a stage.
    // Leagues use tr.table-split on ordinary match rows (round breaks); only a row with an h2 is a heading.
    const heading = tr.querySelector("h2");
    if (heading) { stage = text(heading) || stage; continue; }
    // Expand colspan so column indexes stay aligned ("Termin offen" spans Tag + Datum).
    const tds = tr.querySelectorAll("td").flatMap((td) => Array<HTMLElement>(Math.max(1, Number(td.getAttribute("colspan")) || 1)).fill(td));
    if (tds.length <= scoreCol) continue;
    dataRows++;
    const d = text(tds[dateCol]);
    // A match row has a positive "Nr." and an empty (same day) or real date. Skipped (2026-12-04 import):
    // round headings ("2. Runde", "Finale"), byes ("Freilose"), undated fixtures ("Termin offen",
    // "nicht terminiert") and tournament-day lists without match numbers (NÖ U9 "alle Termine").
    // ponytail: undated fixtures stay hidden until nuLiga sets a date; a nullable date if they must show.
    // Rows below an undated row inherit "no date" and are skipped with it.
    if (d && !/^\d{2}\.\d{2}\.\d{4}$/.test(d)) { date = ""; continue; }
    if (!(int(text(tds[nrCol])) > 0) || (!d && !date)) continue;
    if (d) date = isoDate(d);
    const scoreCell = tds[scoreCol];
    const score = pair(text(scoreCell).replace(/\s/g, ""));
    const link = scoreCell.querySelector("a[href*=groupMeetingReport]")?.getAttribute("href") ?? null;
    const halftimeTitle = scoreCell.querySelector("span[title]")?.getAttribute("title") ?? "";
    const rowAlts = tr.querySelectorAll("img[alt], span[alt]").map((el) => el.getAttribute("alt") ?? "");
    const time = /\d{2}:\d{2}/.exec(text(tds[timeCol]))?.[0] ?? null;
    out.push({
      number: int(text(tds[nrCol])),
      date,
      time,
      venue: tds[venueCol].querySelector("span[title]")?.getAttribute("title") ?? null,
      venueId: /location=(\d+)/.exec(tds[venueCol].querySelector("a")?.getAttribute("href") ?? "")?.[1] ?? null,
      home: text(tds[homeCol]),
      away: text(tds[awayCol]),
      // Any non-score text (e.g. referee initials "BÖSC./SZÜC.") is discarded: no result.
      status: score ? "played" : "scheduled",
      score,
      halftime: score ? pair(halftimeTitle.replace(" zur Halbzeit", "").trim()) : null,
      reportId: score && link ? /meeting=(\d+)/.exec(link)?.[1] ?? null : null,
      reportApproved: score && link ? rowAlts.includes("Spielbericht genehmigt") : null,
      note: rowAlts.some((a) => a.startsWith("verlegt")) ? "verlegt" : rowAlts.includes("Heimrecht getauscht") ? "Heimrecht getauscht" : null,
      stage
    });
  }
  // In a sectioned table, matches above the first heading get a neutral section of their own.
  if (out.some((m) => m.stage)) for (const m of out) m.stage ??= "Weitere Spiele";
  // A table without any data row is broken markup; rows that are all non-matches (tournament-day lists) are real.
  if (!dataRows) throw new Error("Schedule table has no matches");
  return out;
}

/** nuLiga links some reports that have no content yet (report 94927, StHV, 2026-12-04): heading only, no table. */
export const isEmptyReport = (html: string) => resultTables(html).length === 0;

/** Public match report. Reads only match info, player rows (allowed columns), team totals. */
export function parseReport(html: string, id: string): Report {
  const root = parse(html);
  const rows = root.querySelectorAll("tr").map((tr) => tr.querySelectorAll("td").map((td) => text(td)));
  const after = (label: string) => {
    for (const r of rows) {
      const i = r.indexOf(label);
      if (i >= 0 && i + 1 < r.length) return r[i + 1];
    }
    return "";
  };
  const teamNames = [after("Heimmannschaft"), after("Gastmannschaft")];
  if (!teamNames[0] || !teamNames[1]) throw new Error(`Report ${id}: team names not found`);

  const teams: ReportTeam[] = teamNames.map((name) => ({
    name, players: [], totals: { sevenMAttempts: 0, sevenMGoals: 0, twoMin: 0, yellow: 0, timeouts: 0, disqualifications: 0 }
  }));
  let t = 0;
  for (const r of rows) {
    if (t > 1) break;
    // A lineup row starts with a shirt number and has exactly 12 cells; anything else is broken markup.
    if (/^\d{1,3}$/.test(r[0]) && r.length !== 12) throw new Error(`Report ${id}: malformed lineup row (${r.length} cells)`);
    if (r.length === 12 && /^\d{1,3}$/.test(r[0])) {
      const [g7, a7] = r[5].split("/").map(int);
      teams[t].players.push({
        shirt: r[0], name: r[1], goals: int(r[4]), sevenMGoals: g7 ?? 0, sevenMAttempts: a7 ?? 0,
        yellow: r[6] ? 1 : 0, twoMin: [r[7], r[8], r[9]].filter(Boolean).length, disqualified: Boolean(r[10] || r[11])
      });
    } else if (r[0] === "7-Meter") {
      teams[t].totals.sevenMAttempts = int(r[1]);
      if (r[4]) teams[t].totals.timeouts++;
    } else if (r[0] === "7-Meter-Tore") {
      teams[t].totals.sevenMGoals = int(r[1]);
      if (r[4]) teams[t].totals.timeouts++;
    } else if (r[0] === "2-Minuten") {
      teams[t].totals.twoMin = int(r[1]);
      if (r[4]) teams[t].totals.timeouts++;
    } else if (r[0] === "gelbe Karten") {
      teams[t].totals.yellow = int(r[1]);
      teams[t].totals.disqualifications = int(r[4]);
      t++;
    }
  }

  const result = /^(\d+:\d+)(?:\s*\((\d+:\d+)\))?/.exec(after("Ergebnis"));
  const score = result ? pair(result[1]) : null;
  if (!score) throw new Error(`Report ${id}: no result`);
  // More lineup goals than the score means misread columns. Fewer is real nuLiga data (an unattributed goal,
  // or no lineup at all for a result set by the federation: reports 83798, 93486 in the 2026-12-04 import).
  for (const [team, goals] of [[teams[0], score.home], [teams[1], score.away]] as const) {
    const sum = team.players.reduce((s, p) => s + p.goals, 0);
    if (sum > goals) throw new Error(`Report ${id}: ${team.name} lineup goals ${sum} > score ${goals} (malformed lineup?)`);
  }
  const dateCell = after("Datum");
  const timeline = parseTimeline(rows);
  // Cross-check: every shirt in the Spielverlauf must be in that team's lineup (a lost lineup row shows up here).
  for (const e of timeline) {
    const team = e.side === "home" ? teams[0] : teams[1];
    if (e.shirt && team.players.length && !team.players.some((p) => p.shirt === e.shirt)) {
      throw new Error(`Report ${id}: ${team.name} lineup misses shirt ${e.shirt} from the Spielverlauf (malformed lineup?)`);
    }
  }
  return {
    id,
    number: int(after("Spielnummer")),
    date: isoDate(dateCell.slice(0, 10)),
    time: /\d{2}:\d{2}/.exec(dateCell)?.[0] ?? null,
    venue: after("Spielort") || null,
    approved: !/noch nicht genehmigt/.test(root.text),
    score,
    halftime: result?.[2] ? pair(result[2]) : null,
    home: teams[0],
    away: teams[1],
    timeline
  };
}

const EVENT: Record<string, TimelineEvent["type"]> = {
  "Tor": "Tor", "7m mit Tor": "7m-Tor", "7m ohne Tor": "7m vergeben", "Verwarnung": "Verwarnung",
  "2 Minuten": "2 Minuten", "ohne Bericht": "Disqualifikation", "mit Bericht": "Disqualifikation mit Bericht"
};

/**
 * "Spielverlauf" rows: Team | Zeit | Stand | Ereignis | Person (ADR-005 amendment 2026-11-01).
 * Persons without a numeric shirt are team officials: their name is dropped.
 */
function parseTimeline(rows: string[][]): TimelineEvent[] {
  return rows.filter((r) => r.length >= 5 && (r[0] === "Heim" || r[0] === "Gast") && /^\d{1,2}:\d{2}$/.test(r[1])).flatMap((r) => {
    const type = EVENT[r[3]];
    if (!type) return [];
    const person = /^(\d{1,3}) (.+)$/.exec(r[4]);
    return [{ minute: r[1], side: r[0] === "Heim" ? "home" as const : "away" as const, score: pair(r[2].replace(/\s/g, "")), type, shirt: person?.[1] ?? null, name: person?.[2] ?? null }];
  });
}

/** The value column of each nuLiga ranking, by exact header (column order differs per list). */
export const STAT_VALUE_HEADER = { tore: "Tore", "7m": "7m-Tore", zeitstrafen: "Zeitstrafen", gelb: "Gelbe Karten", rot: "Rote Karten" } as const;

/** Player ranking from groupMeetingStatistics. Portrait links and person IDs are dropped. */
export function parseStats(html: string, valueHeader: string): Omit<StatRow, "team">[] {
  if (isEmptyGroupPage(html)) return [];
  const table = resultTables(html)[0];
  if (!table) throw new Error("Statistics table not found");
  const headers = table.querySelectorAll("th").map((th) => text(th));
  const exact = (h: string) => headers.indexOf(h);
  const [rank, name, club, value] = ["Rang", "Spieler", "Verein", valueHeader].map(exact);
  if ([rank, name, club, value].some((i) => i < 0)) throw new Error(`Statistics columns missing (need ${valueHeader}) in [${headers.join(", ")}]`);
  const games = exact("Spiele"); // the 7m list has no games column
  const attempts = exact("7m-Versuche");
  const perGame = exact("∅ pro Spiel");
  const last = Math.max(rank, name, club, value, games, attempts);
  let previous = 0;
  return table.querySelectorAll("tr").filter((tr) => tr.querySelectorAll("td").length > last).map((tr) => {
    const c = tr.querySelectorAll("td").map((td) => text(td));
    previous = int(c[rank].replace(".", "")) || previous; // tied ranks may be left blank
    return {
      rank: previous, name: c[name], club: c[club], value: int(c[value]),
      games: games >= 0 ? int(c[games]) : null,
      attempts: attempts >= 0 ? int(c[attempts]) : null,
      perGame: perGame >= 0 && /^\d+(,\d+)?$/.test(c[perGame]) ? Number(c[perGame].replace(",", ".")) : null
    };
  });
}

/** "Gruppen- und Mannschaftsstatistik": one table per block, first the group, then each team. Aggregates only. */
export function parseGroupStats(html: string): { group: TeamStats; teams: TeamStats[] } | null {
  if (isEmptyGroupPage(html)) return null;
  const blocks = resultTables(html).map((table) => {
    const head = /^(.+?) \((\d+)\/(\d+) Spiele\)$/.exec(text(table.querySelector("th")));
    if (!head) return null;
    const rows = new Map(table.querySelectorAll("tr").map((tr) => tr.querySelectorAll("td").map((td) => text(td))).filter((c) => c.length >= 2).map((c) => [c[0], c[1]]));
    const all = table.querySelectorAll("td").map((td) => text(td)).join(" ");
    const split = /(\d+) Heimsieg\(e\) \/ (\d+) Auswärtssieg\(e\) \/ (\d+) Unentschieden/.exec(all);
    const n = (label: string) => int((rows.get(label) ?? "").replace(/\s/g, ""));
    return {
      name: head[1].trim(), games: Number(head[2]), scheduled: Number(head[3]),
      goals: n("Tore"), sevenMAttempts: n("7m-Versuche"), sevenMGoals: n("7m-Tore"),
      twoMin: n("Zeitstrafen gesamt"), yellow: n("Gelbe Karten"), red: n("Rote Karten"),
      spectators: rows.has("Zuschauer") ? n("Zuschauer") : null,
      homeWins: split ? Number(split[1]) : 0, awayWins: split ? Number(split[2]) : 0, draws: split ? Number(split[3]) : 0
    };
  }).filter((b): b is TeamStats => b !== null);
  const group = blocks.find((b) => b.name === "Gruppenstatistik");
  if (!group) throw new Error("Group statistics block not found");
  return { group, teams: blocks.filter((b) => b !== group) };
}

/** courtInfo: venue name, address and resin rule only. The court schedule (other competitions, referee initials) is never read. */
export function parseVenue(html: string, id: string): Venue {
  const root = parse(html);
  const name = text(root.querySelector("h1")).replace(/\s*Hallenspielplan\s*$/, "").replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!name) throw new Error(`Venue ${id}: name not found`);
  const section = (title: string) => {
    const h2 = root.querySelectorAll("h2").find((h) => text(h) === title);
    const p = h2?.nextElementSibling;
    return p && p.tagName === "P" ? p : null;
  };
  const addressP = section("Hallenadresse");
  // Whitelist: street line(s) and the postcode line. Phone numbers, e-mail scripts and links that
  // some halls publish below the address are contacts and never kept (CLAUDE.md privacy rules).
  const lines = addressP ? addressP.innerHTML.split(/<br\s*\/?>/i).map((part) => clean(parse(part).text)).filter(Boolean) : [];
  const postcode = lines.findIndex((l) => /^\d{4} \S/.test(l));
  const address = postcode > 0 ? lines.slice(Math.max(0, postcode - 1), postcode + 1) : [];
  return { id, name, address, resin: section("Haftmittelverwendung") ? text(section("Haftmittelverwendung")) || null : null };
}
