import { curatedIds, getDataset, getEntry, getVenueMatches, getVenues, type CompetitionId } from "../data";
import type { Dataset, Match, Venue } from "../domain/schema";
import type { HomeCompetition, HomeTeam } from "./favorites";
import { bewerbName } from "./structure";
import { nextMatch, teamMatches, teamsOf } from "./teams";

export type VenueRef = { id: string; name: string; address: string[]; resin: string | null } | null;

export { teamKey } from "./favorites";
import { teamKey } from "./favorites";

export function venueOf(data: Dataset, m: Match): VenueRef {
  const v: Venue | undefined = m.venueId ? data.venues[m.venueId] : undefined;
  return v ? { id: v.id, name: v.name, address: v.address, resin: v.resin } : m.venue ? { id: "", name: m.venue, address: [], resin: null } : null;
}

export function mapsUrl(address: string[], name: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([name, ...address].join(", "))}`;
}

/**
 * Home data of one Bewerb (served per favorite as /<slug>/home.json): per team next match and last
 * result, plus the standings. Teams come from the table, else from the match participants.
 */
export function bewerbHome(competitionId: CompetitionId, today?: string): { competition: HomeCompetition; teams: HomeTeam[] } | null {
  const data = getDataset(competitionId);
  if (!data) return null;
  const competition = bewerbName(getEntry(competitionId)!);
  const teams = teamsOf(data).map((team): HomeTeam => {
    const next = nextMatch(data, team, today);
    const last = [...teamMatches(data, team)].reverse().find((m) => m.score);
    const atHome = (m: Match) => m.home === team;
    return {
      key: teamKey(competitionId, team),
      team,
      competitionId,
      competition,
      next: next ? { date: next.date, time: next.time, home: next.home, away: next.away, href: `/${competitionId}/vorschau/${next.number}` } : null,
      last: last?.score ? (() => {
        const own = atHome(last) ? last.score.home : last.score.away;
        const other = atHome(last) ? last.score.away : last.score.home;
        return { opponent: atHome(last) ? last.away : last.home, home: atHome(last), own, other, result: own > other ? "S" : own < other ? "N" : "U", href: last.reportId ? `/${competitionId}/spiel/${last.reportId}` : null };
      })() : null
    };
  });
  return {
    competition: { id: competitionId, name: competition, standings: data.standings.map((s) => ({ key: teamKey(competitionId, s.team), team: s.team, rank: s.rank, points: s.points })) },
    teams
  };
}

/** Resin text as published, split into the rule and an optional note ("Besonderes Haftmittel: …"). */
export function resinRule(resin: string | null): { rule: string; note: string | null } | null {
  if (!resin) return null;
  const i = resin.indexOf("Besonderes Haftmittel:");
  return i < 0 ? { rule: resin, note: null } : { rule: resin.slice(0, i).trim(), note: resin.slice(i).replace("Besonderes Haftmittel:", "").trim() };
}

/** A venue with the matches played there (venue-matches.json), or null. */
export function venueWithMatches(id: string) {
  const venue = getVenues()[id];
  if (!venue) return null;
  // Match numbers are not unique within a group, so take every match at this venue of the listed Bewerbe.
  const slugs = [...new Set((getVenueMatches()[id] ?? []).map((x) => x.slug))];
  const matches = slugs.flatMap((slug) => (getDataset(slug)?.matches ?? []).filter((m) => m.venueId === id).map((match) => ({ competitionId: slug, match })));
  return { venue, matches };
}

/** Venues of the prebuilt (curated) Bewerbe; all others render on first visit. */
export const curatedVenueIds = () => [...new Set(curatedIds().flatMap((id) => (getDataset(id)?.matches ?? []).map((m) => m.venueId).filter((v): v is string => v !== null)))];
