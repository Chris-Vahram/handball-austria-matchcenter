import type { IndexEntry } from "../domain/schema";

/*
 * League → region → phase, derived from nuLiga's free-text names (improve-v3-orientation, design 1–2).
 * Pure: no file access, safe in client components.
 */

export interface League { verband: string; key: string; league: string; match: RegExp; top?: true }

/**
 * Correction list for the national leagues, in page order. `match` runs on the sponsor-free group name
 * (the matched part is the league prefix), else on the whole sponsor-free grouping.
 * `top` = first-visit row on the home page, linking `/bewerbe/<verband>#<key>`.
 */
export const LEAGUES: League[] = [
  { verband: "oehb", key: "hla-meisterliga", league: "HLA Meisterliga", match: /^HLA (?:MEISTERLIGA(?! Future)|(?=SUPERCUP))/i, top: true },
  { verband: "oehb", key: "hla-challenge", league: "HLA Challenge", match: /^HLA CHALLENGE(?! Future)/i, top: true },
  { verband: "oehb", key: "wha-meisterliga", league: "WHA Meisterliga", match: /^WHA (?:MEISTERLIGA(?! U\d)|(?=SUPERCUP))/i, top: true },
  { verband: "oehb", key: "wha-challenge", league: "WHA Challenge", match: /^WHA CHALLENGE(?! U\d)/i, top: true },
  { verband: "oehb", key: "cup-maenner", league: "ÖHB Cup Männer", match: /^ÖHB Cup Männer/i, top: true },
  { verband: "oehb", key: "cup-frauen", league: "ÖHB Cup Frauen", match: /^ÖHB Cup Frauen/i, top: true },
  { verband: "oehb", key: "hndbl3beat", league: "HNDBL3BEAT", match: /^HNDBL3BEAT/i },
  { verband: "oehb", key: "regionalliga-ost-maenner", league: "Regionalliga Ost Männer", match: /^Regionalliga Ost(?: - Männer| \(NÖ-W\))/i },
  { verband: "oehb", key: "regionalliga-ost-frauen", league: "Regionalliga Ost Frauen", match: /^Regionalliga Ost - Frauen/i },
  { verband: "oehb", key: "hla-meisterliga-future-teams", league: "HLA Meisterliga Future Teams", match: /^HLA MEISTERLIGA Future Teams/i },
  { verband: "oehb", key: "hla-challenge-future-teams", league: "HLA Challenge Future Teams", match: /^HLA CHALLENGE Future Teams/i },
  { verband: "oehb", key: "wha-meisterliga-u18", league: "WHA Meisterliga U18", match: /^WHA MEISTERLIGA U18/i },
  { verband: "oehb", key: "wha-challenge-u18", league: "WHA Challenge U18", match: /^WHA CHALLENGE U18/i },
  { verband: "oehb", key: "hla-future-cup", league: "HLA Future Cup", match: /^(?:HLA )?FUTURE CUP/i }
];

// ponytail: sponsors that stand before the league name are a fixed list; a new one shows up as part of the name until added here.
const SPONSOR_PREFIX = /^(?:MEHR ?LEBEN|druck\.at|FINN[’']S|ZTE|fanreisen\.com|IMMOunited)(?=\s)/i;
/** One word, like the importer's shortName: a longer sponsor leaves words behind instead of swallowing the phase. */
const POWERED_BY = /\s*\bpowered by \S+/i;

function splitSponsor(text: string): { rest: string; sponsor: string | null } {
  const parts = [text.match(SPONSOR_PREFIX)?.[0], text.match(POWERED_BY)?.[0].trim()].filter(Boolean);
  return { rest: text.replace(SPONSOR_PREFIX, "").replace(POWERED_BY, "").replace(/\s+/g, " ").trim(), sponsor: parts.join(" … ") || null };
}

const slug = (s: string) => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
  .normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const AREA = "(?:Ost|West|Süd|Nord|Mitte)";
const REGION_FIRST = new RegExp(`^(${AREA}(?:/${AREA})?) (.+)$`);
const REGION_LAST = new RegExp(`^(.*(?<!Gruppe|Bewerb|Turnier)) (${AREA}(?:/${AREA})?)$`);
const REGION_INSIDE = new RegExp(`(?<!Gruppe|Bewerb|Turnier) (${AREA}(?:/${AREA})?) (?!Wien)`);
/** "Ost Hauptrunde" / "Hauptrunde Ost" → region + phase; "Gruppe Ost" and a bare "West" stay labels.
 * "1. Spieltag Ost männlich" → region Ost, label kept whole (cutting the word out would garble it). */
function splitRegion(label: string): { region: string | null; label: string } {
  const first = label.match(REGION_FIRST), last = label.match(REGION_LAST);
  return first ? { region: first[1], label: first[2] } : last ? { region: last[2], label: last[1] } : { region: label.match(REGION_INSIDE)?.[1] ?? null, label };
}

/** Remarks nuLiga operators typed into the grouping field ("abgesagt", "nicht für diese Saison"). */
const NO_LEAGUE = /^(?:abgesagt|nicht )/i;
/** A bare stage names no competition at all ("Finale" in a cup category). */
const BARE_STAGE = /^(?:Final ?\d|(?:Viertel|Halb|Klein(?:es )?)?finale)$/i;
/** The own name says which age group or team it belongs to ("wU16 - GD", "S10-1 …", "… Mädchen", "… NF08"). */
const SELF_EXPLAINING = /U\d|^S\d|N[MF]\d|männlich|weiblich|Burschen|Mädchen|Nationalteam/i;

export interface Structure { league: string; leagueKey: string; sponsor: string | null; region: string | null; label: string; display: string }

export function structureOf(e: Pick<IndexEntry, "verband" | "heading" | "grouping" | "nuligaName" | "name">): Structure {
  const { rest: name, sponsor: ownSponsor } = splitSponsor(e.nuligaName);
  const { rest: grouping, sponsor: groupingSponsor } = splitSponsor(e.grouping && !NO_LEAGUE.test(e.grouping) ? e.grouping : "");
  const sponsor = ownSponsor ?? groupingSponsor;

  const own = LEAGUES.filter((l) => l.verband === e.verband);
  const known = own.find((l) => l.match.test(name)) ?? own.find((l) => grouping.replace(l.match, "") === "" && grouping !== "");
  const league = known?.league ?? (grouping || e.heading);
  const leagueKey = known?.key ?? `${e.verband}-${slug(league)}`;

  if (!known && !grouping) {
    const display = BARE_STAGE.test(e.name) || (/U ?\d|Nationalteam/.test(e.heading) && !SELF_EXPLAINING.test(e.name)) ? `${e.heading} · ${e.name}` : e.name;
    return { league, leagueKey, sponsor, region: null, label: e.name, display };
  }

  const prefix = known?.match.exec(name)?.[0] ?? (name.toLowerCase().startsWith(grouping.toLowerCase()) ? name.slice(0, grouping.length) : "");
  if (!prefix && !known && league.split(" ").some((w) => w.length > 3 && name.includes(w))) {
    return { league, leagueKey, sponsor, region: null, label: name, display: name };
  }
  const rest = name.slice(prefix.length).replace(/^[\s–-]+/, "").replace(/SUPERCUP/, "Supercup");
  const split = splitRegion(rest);
  // Without the league prefix the name is a sentence of its own: only read the region, keep the label.
  const { region, label } = prefix ? split : { region: split.region, label: rest };
  const base = region && label !== rest ? `${league} ${region}` : league;
  return { league, leagueKey, sponsor, region, label: label || league, display: label ? `${base} · ${label}` : base };
}

/** The one name of a Bewerb on every screen (owner 2026-12-22: "Kurz überall, voll klein"). */
export const bewerbName = (e: IndexEntry) => structureOf(e).display;

/** Curated phase as a prefix for the season ("Grunddurchgang 2026/27"), unless the title already names it. */
export const phasePrefix = (e: IndexEntry) => (e.phase && !bewerbName(e).includes(e.phase) ? `${e.phase} ` : "");
