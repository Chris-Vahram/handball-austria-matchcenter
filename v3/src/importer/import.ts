import { createHash } from "node:crypto";
import { groupFileSchema, reportSchema, venueSchema, type GroupFile, type Match, type Report, type StatRow, type Venue } from "../domain/schema";
import { todayInVienna } from "../lib/format";
import { assignRounds } from "../lib/rounds";
import { STAT_KINDS, sourceUrls, type GroupRef, type StatKind } from "./config";
import type { Getter } from "./fetcher";
import { STAT_VALUE_HEADER, isEmptyReport, parseGroupStats, parseReport, parseSchedule, parseStandings, parseStats, parseVenue } from "./parse";

/**
 * nuLiga statistics name a player's Verein ("SK-Handball Traun"), the table names the
 * team ("SK Konstant Traun / Edelweiss"). Resolve the team from the match reports:
 * the player's own lineup first, else the team most players of that Verein played for.
 */
export function teamResolver(reports: Report[]) {
  const teamsOf = new Map<string, Set<string>>();
  for (const r of reports) for (const t of [r.home, r.away]) for (const p of t.players) {
    teamsOf.set(p.name, (teamsOf.get(p.name) ?? new Set()).add(t.name));
  }
  // Same name in two teams = ambiguous; those players resolve via their Verein instead.
  const byPlayer = new Map([...teamsOf].filter(([, s]) => s.size === 1).map(([n, s]) => [n, [...s][0]]));
  return (row: { name: string; club: string }, rows?: { name: string; club: string }[]) => {
    const direct = byPlayer.get(row.name);
    if (direct) return direct;
    const votes = new Map<string, number>();
    for (const other of rows ?? []) {
      const team = other.club === row.club ? byPlayer.get(other.name) : undefined;
      if (team) votes.set(team, (votes.get(team) ?? 0) + 1);
    }
    return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? row.club;
  };
}

const normalize = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

/** Suppression-list entry (ADR-005 removal on request): one-way hash, never the name itself. */
export const removalHash = (name: string, team: string) =>
  createHash("sha256").update(`${normalize(name)}|${normalize(team)}`).digest("hex");

/**
 * Name-only entry (add-archive-cups-density, design 8): removes the player in every team and season,
 * also under a former team; homonyms are removed too (accepted, privacy first).
 */
export const removalNameKey = (name: string) => `name:${createHash("sha256").update(normalize(name)).digest("hex")}`;

/** Whether a player is on the suppression list, by name+team or by name only. */
export const isRemoved = (removed: Set<string>, name: string, team: string) =>
  removed.size > 0 && (removed.has(removalHash(name, team)) || removed.has(removalNameKey(name)));

/** Drops removed players from a report: lineup rows go, timeline events stay without the name. */
export function applyRemovalsToReport(report: Report, removed: Set<string>): Report {
  if (!removed.size) return report;
  const side = (s: "home" | "away") => ({ ...report[s], players: report[s].players.filter((p) => !isRemoved(removed, p.name, report[s].name)) });
  return {
    ...report, home: side("home"), away: side("away"),
    timeline: report.timeline.map((e) => (e.name && isRemoved(removed, e.name, report[e.side].name) ? { ...e, name: null } : e))
  };
}

export const applyRemovalsToStats = (stats: Record<string, StatRow[]>, removed: Set<string>) => !removed.size ? stats :
  Object.fromEntries(Object.entries(stats).map(([k, rows]) => [k, rows.filter((r) => !isRemoved(removed, r.name, r.team))]));

export interface StoredGroup { group: GroupFile; reports: Record<string, Report> }
export interface GroupImport { group: GroupFile; reports: Record<string, Report>; venues: Record<string, Venue>; requests: number }

/** Played results that drive the statistics pages; a change here is the only reason to refetch them. */
const resultKey = (matches: Match[]) => JSON.stringify(matches.filter((m) => m.score).map((m) => [m.number, m.score, m.reportId]));
const withoutTime = (g: GroupFile) => JSON.stringify({ ...g, source: { ...g.source, importedAt: "" } });

/**
 * Incremental import of one group (spec "Incremental import"): approved reports and known
 * venues are never refetched, statistics only when results changed, and an unchanged group
 * keeps its importedAt so its files stay byte-identical. Throws instead of returning invalid data.
 */
/**
 * Final-result rule (add-archive-cups-density, design 3): a score is final only with an approved report
 * or when it was observed on a later Vienna day than the match date; a 0:0 without report is never a score.
 * Provisional matches lose score, halftime and report link until a later run sees them final.
 */
export function finalizeResults(matches: Match[], observedDay: string, approvedReports: Set<string> = new Set()) {
  let held = 0;
  for (const m of matches) {
    if (!m.score) continue;
    const placeholder = m.score.home === 0 && m.score.away === 0 && !m.reportId;
    // Approval comes from the report page itself, never from the schedule's marker (Codex review 2026-12-14).
    const approved = !!m.reportId && approvedReports.has(m.reportId);
    const final = !placeholder && (approved || observedDay > m.date);
    if (!final) {
      if (!placeholder) held++;
      Object.assign(m, { score: null, halftime: null, status: "scheduled", reportId: null, reportApproved: null });
    }
  }
  return held;
}

export async function importGroup(
  ref: GroupRef, get: Getter, stored: StoredGroup | null,
  knownVenues: Set<string>, removed: Set<string>, now = new Date()
): Promise<GroupImport> {
  let requests = 0;
  const fetch = (url: string) => { requests++; return get(url); };

  const standings = parseStandings(await fetch(sourceUrls.groupPage(ref)));
  const raw = parseSchedule(await fetch(sourceUrls.schedule(ref)));
  const teamCount = standings.length || new Set(raw.flatMap((m) => [m.home, m.away])).size;
  const matches = assignRounds(raw, teamCount);
  // Observation time of the schedule page, not the run start (a long run or a cached match-day page must not finalize).
  const observedDay = todayInVienna(new Date(get.observedAt?.(sourceUrls.schedule(ref)) ?? now.getTime()));
  // An empty page where data was stored before means nuLiga or the parser broke, not a real reset.
  if ((stored?.group.standings.length && !standings.length) || (stored?.group.matches.length && !matches.length)) {
    throw new Error("Source lost its table or schedule; keeping the stored data");
  }

  // Reports first, then one finality decision (design 3/4): the candidate report link is kept until the report
  // page says whether it is approved; an approved report's score is shown everywhere.
  const reports: Record<string, Report> = {};
  for (const m of matches) {
    if (!m.reportId || !m.score) continue;
    const kept = stored?.reports[m.reportId];
    let report = kept?.approved ? kept : null;
    if (!report) {
      const html = await fetch(sourceUrls.report(ref, m.reportId));
      // A linked but empty report counts as no report until nuLiga fills it.
      if (isEmptyReport(html)) { m.reportId = null; m.reportApproved = null; continue; }
      report = parseReport(html, m.reportId);
    }
    m.reportApproved = report.approved;
    if (report.approved) Object.assign(m, { score: report.score, halftime: report.halftime ?? m.halftime });
    reports[m.reportId] = report;
  }
  const approved = new Set(Object.values(reports).filter((r) => r.approved).map((r) => r.id));
  const held = finalizeResults(matches, observedDay, approved);
  // Reports of provisional matches are not stored (their link was removed).
  for (const id of Object.keys(reports)) if (!matches.some((m) => m.reportId === id)) delete reports[id];

  let stats = stored?.group.stats ?? {};
  let groupStats = stored?.group.groupStats ?? null;
  // While a score is held back, nuLiga's table and statistics may already count it: keep the last
  // verified table and aggregates until the next run sees the match final (Codex review 2026-12-14).
  const holdAggregates = held > 0 && !!stored;
  if (holdAggregates) standings.splice(0, standings.length, ...stored.group.standings);
  if (!holdAggregates && resultKey(matches) !== resultKey(stored?.group.matches ?? [])) {
    stats = {};
    const teamOf = teamResolver(Object.values(reports));
    for (const kind of Object.keys(STAT_KINDS) as StatKind[]) {
      const rows = parseStats(await fetch(sourceUrls.stats(ref, kind)), STAT_VALUE_HEADER[kind]);
      stats[kind] = rows.map((row) => ({ ...row, team: teamOf(row, rows) }));
    }
    groupStats = await fetch(sourceUrls.groupStats(ref)).then(parseGroupStats, (error: unknown) => {
      // nuLiga answers some groups' statistics page with HTTP 500 (ÖMS 2026 group 216971, 2026-12-04): no group statistics.
      if (error instanceof Error && error.cause instanceof Error && /^HTTP 500 /.test(error.cause.message)) return null;
      throw error;
    });
  }

  const venues: Record<string, Venue> = {};
  for (const id of [...new Set(matches.map((m) => m.venueId).filter((v): v is string => v !== null && !knownVenues.has(v)))].sort()) {
    venues[id] = venueSchema.parse(parseVenue(await fetch(sourceUrls.venue(ref, id)), id));
  }

  const urls = [sourceUrls.groupPage(ref), sourceUrls.schedule(ref), ...Object.keys(reports).map((id) => sourceUrls.report(ref, id))];
  if (Object.keys(stats).length) urls.push(...(Object.keys(STAT_KINDS) as StatKind[]).map((k) => sourceUrls.stats(ref, k)), sourceUrls.groupStats(ref));
  const group = groupFileSchema.parse({ source: { urls, importedAt: now.toISOString() }, standings, matches, stats: applyRemovalsToStats(stats, removed), groupStats });
  if (stored && withoutTime(stored.group) === withoutTime(group)) group.source.importedAt = stored.group.source.importedAt;

  const cleanReports = Object.fromEntries(Object.entries(reports).map(([id, r]) => [id, reportSchema.parse(applyRemovalsToReport(r, removed))]));
  return { group, reports: cleanReports, venues, requests };
}
