import type { IndexEntry } from "../domain/schema";

type Keyed = Pick<IndexEntry, "verband" | "grouping" | "heading" | "nuligaName">;

/** Name without sponsor words, year numbers, case and punctuation (add-season-switch design 1). */
const norm = (s: string | null) => (s ?? "").toLowerCase()
  .replace(/powered by .*?(?= - |$)/g, " ")
  .replace(/mehr ?leben|druck\.at/g, " ")
  .replace(/\b(?:\d{4}\/\d{2}|\d{2}\/\d{2}|\d{4})\b/g, " ")
  .replace(/[^a-z0-9äöüß]/g, "");

/**
 * Same Bewerb across seasons. Phase is left out: it is only set on the two hand-configured
 * pilot slugs and is already part of nuligaName ("… Hauptrunde"), so it would only block matches.
 * Without a grouping the source heading stands in, so generic names ("Gruppe A") of different
 * tournaments never link across seasons (Codex review 2026-12-18).
 */
export const seasonKeyOf = (e: Keyed) => `${e.verband}|${norm(e.grouping) || norm(e.heading)}|${norm(e.nuligaName)}`;

/** The entry plus its unique match in every other season (0 or ≥ 2 matches → season skipped), newest first. */
export function seasonSiblings<T extends Keyed & Pick<IndexEntry, "season">>(entry: T, entries: T[]): T[] {
  const key = seasonKeyOf(entry);
  const bySeason = new Map<string, T[]>();
  for (const e of entries) if (seasonKeyOf(e) === key) bySeason.set(e.season, [...(bySeason.get(e.season) ?? []), e]);
  if (bySeason.get(entry.season)?.length !== 1) return [entry];
  return [...bySeason.values()].filter((list) => list.length === 1).map((list) => list[0])
    .sort((a, b) => b.season.localeCompare(a.season));
}
