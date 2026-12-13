import { areaOf, getIndex, hasNoMatches } from "../data";
import type { IndexEntry } from "../domain/schema";
import { AREAS } from "../importer/config";

/** Every Verband/area in nuLiga order with its number of Bewerbe (areas without Bewerbe stay listed with 0). `index`: a season's Bewerbe. */
export function areasWithCounts(index: IndexEntry[] = getIndex()) {
  return AREAS.map((a) => ({ ...a, count: index.filter((e) => areaOf(e).slug === a.slug).length }));
}

/**
 * One area's Bewerbe under nuLiga's category headings, in nuLiga order. Areas spanning two
 * championships (ÖMS 2027 + 2026) name the season in the heading.
 */
export function areaSections(slug: string, index: IndexEntry[] = getIndex()): { heading: string; entries: IndexEntry[] }[] {
  const entries = index.filter((e) => areaOf(e).slug === slug);
  const multi = new Set(entries.map((e) => e.championship)).size > 1;
  const sections = new Map<string, IndexEntry[]>();
  for (const e of entries) {
    const heading = multi ? `${e.heading} · ${e.season}` : e.heading;
    sections.set(heading, [...(sections.get(heading) ?? []), e]);
  }
  return [...sections].map(([heading, list]) => ({ heading, entries: list }));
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
