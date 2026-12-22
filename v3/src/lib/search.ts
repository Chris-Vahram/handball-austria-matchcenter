import { areaOf, getEntry, getIndex, getSearchIndex, hasNoMatches, type CompetitionId } from "../data";
import type { Dataset, IndexEntry } from "../domain/schema";
import { displayName } from "./format";
import { bewerbName } from "./structure";
import { teamSlug } from "./teams";

export type TeamHit = { team: string; competitionId: CompetitionId };
export type PlayerHit = { name: string; team: string; competitionId: CompetitionId };
export type Suggestion = { label: string; sub: string; href: string; kind: "Bewerb" | "Team" | "Spieler" };

export const MIN_QUERY = 2;
/** Hits per kind on the results page before "Weitere anzeigen". */
export const PAGE = 20;
export const MAX_SUGGESTIONS = 8;

/** Case-, diacritic- and hyphen-insensitive ("Jäger" = "jager", "SK-Handball" = "sk handball"). */
export const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/-/g, " ");

/** Official club ("Verein") names that the nuLiga rankings attribute to each team, e.g. "SK-Handball Traun". */
export function clubAliases(data: Pick<Dataset, "stats">): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const rows of Object.values(data.stats)) for (const r of rows) {
    if (!r.club || !r.team || r.club === r.team) continue;
    const list = out.get(r.team) ?? [];
    if (!list.includes(r.club)) list.push(r.club);
    out.set(r.team, list);
  }
  return out;
}

/** Text a Bewerb is found by: display, short, long and nuLiga name, category heading and Verband. */
export const competitionTerms = (e: IndexEntry) => [bewerbName(e), e.name, e.fullName, e.nuligaName, e.heading, areaOf(e).code, areaOf(e).label].join(" ");

// ponytail: youth is read from nuLiga's category heading and the ÖMS area (all youth); a per-group category field if this misfires.
const YOUTH = /jugend|\bu ?\d{1,2}\b|[mw]j?u\d{1,2}|minis|sch(ü|u)ler|schul|laz|future cup|nachwuchs/i;
export const isYouth = (e: IndexEntry) => areaOf(e).slug === "oems" || YOUTH.test(e.heading);
const adultFirst = (id: CompetitionId) => (isYouth(getEntry(id)!) ? 1 : 0);

/**
 * Bewerbe, teams (by name or Verein alias) and players from the nuLiga player rankings
 * (ADR-005 amendments: rankings as source, youth like adult), Erwachsene before Jugend.
 */
export function search(query: string): { competitions: IndexEntry[]; teams: TeamHit[]; players: PlayerHit[] } {
  const terms = normalize(query.trim()).split(/\s+/).filter(Boolean);
  if (terms.join("").length < MIN_QUERY) return { competitions: [], teams: [], players: [] };
  const match = (text: string) => { const n = normalize(text); return terms.every((t) => n.includes(t)); };
  const index = getSearchIndex();
  const competitions = getIndex().filter((e) => match(competitionTerms(e)));
  const teams = index.teams.filter((t) => match(t.team) || t.aliases.some(match)).map((t) => ({ team: t.team, competitionId: t.slug }));
  const players = index.players.filter((p) => match(p.name)).map((p) => ({ name: p.name, team: p.team, competitionId: p.slug }));
  return {
    competitions: competitions.sort((a, b) => adultFirst(a.slug) - adultFirst(b.slug)),
    teams: teams.sort((a, b) => adultFirst(a.competitionId) - adultFirst(b.competitionId)),
    players: players.sort((a, b) => adultFirst(a.competitionId) - adultFirst(b.competitionId) || a.name.localeCompare(b.name, "de"))
  };
}

/**
 * Player link: the team page when the ranking's team is a team of that Bewerb, else the Bewerb itself
 * (nuLiga rankings may name a Verein that matches no participant, e.g. in cups).
 */
export function playerHref(p: PlayerHit) {
  const teams = getSearchIndex().teams;
  return teams.some((t) => t.slug === p.competitionId && t.team === p.team) ? `/${p.competitionId}/team/${teamSlug(p.team)}#h-players` : `/${p.competitionId}`;
}

/** At most 8 suggestions while typing, filtered on the server: Bewerbe, then teams, then players. */
export function suggestions(query: string): Suggestion[] {
  const { competitions, teams, players } = search(query);
  const teamPath = (id: string, team: string) => `/${id}/team/${teamSlug(team)}`;
  const name = (id: string) => bewerbName(getEntry(id)!);
  return [
    ...competitions.map((e): Suggestion => ({ label: bewerbName(e), sub: hasNoMatches(e) ? `${areaOf(e).code} · keine Spiele` : `${areaOf(e).code} · ${e.heading}`, href: `/${e.slug}`, kind: "Bewerb" })),
    ...teams.map((t): Suggestion => ({ label: t.team, sub: name(t.competitionId), href: teamPath(t.competitionId, t.team), kind: "Team" })),
    ...players.map((p): Suggestion => ({ label: displayName(p.name), sub: `${p.team} · ${name(p.competitionId)}`, href: playerHref(p), kind: "Spieler" }))
  ].slice(0, MAX_SUGGESTIONS);
}
