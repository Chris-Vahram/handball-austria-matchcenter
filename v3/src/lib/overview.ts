import { areaOf, getIndex, hasNoMatches } from "../data";
import type { IndexEntry } from "../domain/schema";
import { AREAS } from "../importer/config";
import { LEAGUES, structureOf } from "./structure";

/** Every Verband/area in nuLiga order with its number of Bewerbe (areas without Bewerbe stay listed with 0). `index`: a season's Bewerbe. */
export function areasWithCounts(index: IndexEntry[] = getIndex()) {
  return AREAS.map((a) => ({ ...a, count: index.filter((e) => areaOf(e).slug === a.slug).length }));
}

export interface LeagueSection { key: string; league: string; sponsor: string | null; regions: { region: string | null; entries: IndexEntry[] }[] }

/**
 * One area's Bewerbe by league, then region (improve-v3-orientation, design 3). Leagues of the correction
 * list come first in its order, the rest in nuLiga order; within a region Bewerbe without matches come last,
 * and Bewerbe without region follow the regions. `key` is the anchor, unique also against the row ids (slugs).
 */
export function leagueSections(slug: string, index: IndexEntry[] = getIndex()): LeagueSection[] {
  const rows = index.filter((e) => areaOf(e).slug === slug).map((e) => ({ e, ...structureOf(e) }));
  const position = (key: string) => { const i = LEAGUES.findIndex((l) => l.key === key); return i < 0 ? LEAGUES.length : i; };
  const taken = new Set(rows.map((r) => r.e.slug));
  return [...new Set(rows.map((r) => r.leagueKey))].sort((a, b) => position(a) - position(b)).map((leagueKey) => {
    const mine = rows.filter((r) => r.leagueKey === leagueKey);
    const regions = [...new Set(mine.map((r) => r.region))].sort((a, b) => Number(a === null) - Number(b === null));
    let key = leagueKey;
    for (let n = 2; taken.has(key); n++) key = `${leagueKey}-${n}`;
    return {
      key,
      league: mine[0].league,
      sponsor: [...new Set(mine.map((r) => r.sponsor).filter(Boolean))].join(" · ") || null,
      regions: regions.map((region) => ({
        region,
        entries: mine.filter((r) => r.region === region).map((r) => r.e).sort((a, b) => Number(hasNoMatches(a)) - Number(hasNoMatches(b)))
      }))
    };
  });
}

/** Coverage line: Bewerbe count, seasons and the latest successful import. */
export function coverage() {
  const index = getIndex();
  return {
    count: index.length,
    withMatches: index.filter((e) => !hasNoMatches(e)).length,
    lastImport: index.map((e) => e.checkedAt).sort().at(-1) ?? null
  };
}
