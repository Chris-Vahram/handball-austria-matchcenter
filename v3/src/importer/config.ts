export const IMPORT_LIMITS = {
  cacheFreshnessMs: 24 * 60 * 60 * 1000,
  minimumDelayMs: 1500,
  maximumRetries: 2
} as const;

const HOST = "oehb-handball.liga.nu";
export const BASE = `https://${HOST}/cgi-bin/WebObjects/nuLigaHBAT.woa/wa`;

export const STAT_KINDS = {
  tore: "playerGoals",
  "7m": "playerSevenMeterGoals",
  zeitstrafen: "playerSuspensions",
  gelb: "playerYellowCards",
  rot: "playerRedCards"
} as const;
export type StatKind = keyof typeof STAT_KINDS;

/**
 * ADR-004 amendment 2026-12-01: the 13 configured championships, in nuLiga's navigation order
 * (ÖHB, Landesverbände, then ÖMS and International). `federation` addresses courtInfo (codes
 * checked against each championship's schedule links 2026-12-04), `slug` prefixes Bewerb slugs,
 * `area` groups championships on /bewerbe (both ÖMS seasons share one area).
 */
export const CHAMPIONSHIPS = [
  { championship: "ÖHB 26/27", federation: "ÖHB", slug: "oehb", area: "oehb" },
  { championship: "WHV 26/27", federation: "WHV", slug: "whv", area: "whv" },
  { championship: "NÖHV 26/27", federation: "NÖHV", slug: "noehv", area: "noehv" },
  { championship: "OÖHV 26/27", federation: "OÖHV", slug: "ooehv", area: "ooehv" },
  { championship: "StHV 26/27", federation: "STHV", slug: "sthv", area: "sthv" },
  { championship: "KHV 26/27", federation: "KHV", slug: "khv", area: "khv" },
  { championship: "SHV 26/27", federation: "SHV", slug: "shv", area: "shv" },
  { championship: "THV 26/27", federation: "THV", slug: "thv", area: "thv" },
  { championship: "VHV 26/27", federation: "VHV", slug: "vhv", area: "vhv" },
  { championship: "HVB 26/27", federation: "HVB", slug: "hvb", area: "hvb" },
  { championship: "ÖMS 2027", federation: "ÖHB", slug: "oems-2027", area: "oems" },
  // ÖMS 2026 (finished) moved to the 25/26 archive on 2026-12-13 (add-archive-cups-density, design 5).
  { championship: "International 2026/27", federation: "ÖHB", slug: "international", area: "international" }
] as const;

/** Display label per area: code + Bundesland as nuLiga's navigation names it. */
export const AREAS: { slug: string; code: string; label: string }[] = [
  { slug: "oehb", code: "ÖHB", label: "Österreichischer Handballbund" },
  { slug: "whv", code: "WHV", label: "Wien" },
  { slug: "noehv", code: "NÖHV", label: "Niederösterreich" },
  { slug: "ooehv", code: "OÖHV", label: "Oberösterreich" },
  { slug: "sthv", code: "StHV", label: "Steiermark" },
  { slug: "khv", code: "KHV", label: "Kärnten" },
  { slug: "shv", code: "SHV", label: "Salzburg" },
  { slug: "thv", code: "THV", label: "Tirol" },
  { slug: "vhv", code: "VHV", label: "Vorarlberg" },
  { slug: "hvb", code: "HVB", label: "Burgenland" },
  { slug: "oems", code: "ÖMS", label: "Österreichische Meisterschaften" },
  { slug: "international", code: "International", label: "Internationale Bewerbe" }
];
export interface Championship { championship: string; federation: string; slug: string; area: string }

/**
 * Archive seasons (add-archive-cups-density, design 5): manual runs only, never nightly. Checked
 * 2026-12-13: nuLiga has league pages 16/17–25/26 (14/15 answers 404).
 */
export const ARCHIVE_SEASONS = ["16/17", "17/18", "18/19", "19/20", "20/21", "21/22", "22/23", "23/24", "24/25", "25/26"] as const;
export type ArchiveSeason = (typeof ARCHIVE_SEASONS)[number];
/** "25/26" → "25-26" (directory and URL form). */
export const seasonKey = (season: string) => season.replace("/", "-");

/**
 * Championships a past season owns: the ten Verbände's `<code> yy/yy`, `International 20yy/yy` and
 * `ÖMS 20yy+1` (the youth championship played in that season). Slugs carry the season.
 */
export function archiveChampionships(season: ArchiveSeason): Championship[] {
  const [a, b] = season.split("/");
  const verbaende = CHAMPIONSHIPS.filter((c) => !["oems", "international"].includes(c.area))
    .map((c) => ({ championship: `${c.championship.replace(/ \d{2}\/\d{2}$/, "")} ${season}`, federation: c.federation, slug: `${c.slug}-${a}-${b}`, area: c.area }));
  return [
    ...verbaende,
    { championship: `ÖMS 20${b}`, federation: "ÖHB", slug: `oems-20${b}`, area: "oems" },
    { championship: `International 20${a}/${b}`, federation: "ÖHB", slug: `international-${a}-${b}`, area: "international" }
  ];
}

const ALL: Championship[] = [...CHAMPIONSHIPS, ...ARCHIVE_SEASONS.flatMap(archiveChampionships).filter((c) => !CHAMPIONSHIPS.some((x) => x.championship === c.championship))];
/** Any known championship (current or archive), for labels, areas and venue federations. */
export const championshipOf = (name: string | null) => ALL.find((c) => c.championship === name);
/** Archive season that owns a championship, or null for the current season. */
export const archiveSeasonOf = (name: string): ArchiveSeason | null =>
  CHAMPIONSHIPS.some((c) => c.championship === name) ? null : ARCHIVE_SEASONS.find((s) => archiveChampionships(s).some((c) => c.championship === name)) ?? null;

export const USER_AGENT = "handball-austria-matchcenter-import/1.0 (+https://github.com/Chris-Vahram/handball-austria-matchcenter)";

/** A nuLiga group: championship string as shown in URLs ("ÖHB 26/27") + numeric group id. */
export interface GroupRef { championship: string; group: string }

const enc = (s: string) => encodeURIComponent(s).replace(/%20/g, "+");
const query = (g: GroupRef) => `championship=${enc(g.championship)}&group=${g.group}`;

export const sourceUrls = {
  leaguePage: (championship: string) => `${BASE}/leaguePage?championship=${enc(championship)}`,
  groupPage: (g: GroupRef) => `${BASE}/groupPage?${query(g)}`,
  schedule: (g: GroupRef) => `${BASE}/groupPage?displayTyp=vorrunde&displayDetail=meetings&${query(g)}`,
  report: (g: GroupRef, meeting: string) => `${BASE}/groupMeetingReport?meeting=${meeting}&${query(g)}`,
  stats: (g: GroupRef, kind: StatKind) => `${BASE}/groupMeetingStatistics?displayType=${STAT_KINDS[kind]}&${query(g)}`,
  groupStats: (g: GroupRef) => `${BASE}/groupMeetingStatistics?displayType=groupAndTeams&${query(g)}`,
  venue: (g: GroupRef, location: string) =>
    `${BASE}/courtInfo?federation=${enc(championshipOf(g.championship)!.federation)}&roundTyp=0&championship=${enc(g.championship)}&location=${location}`
};

/**
 * ADR-004 amendment 2026-12-01: leaguePages of configured championships, grouping pages
 * linked from them, and subpages of groups discovered from either. Discovery calls
 * allowGrouping/allowGroup as it parses; nothing else is ever fetched.
 */
/** `scope`: the championships this run may touch — nightly runs use CHAMPIONSHIPS, archive runs one season's list. */
export function createAllowlist(seed: GroupRef[] = [], scope: readonly { championship: string; federation: string }[] = CHAMPIONSHIPS) {
  const groups = new Set(seed.map((g) => `${g.championship}|${g.group}`));
  const groupings = new Set<string>();
  const groupingKey = (p: URLSearchParams) => `${p.get("championship")}|${p.get("league")}|${p.get("leagueMatrixGrouping")}`;

  function isAllowed(raw: string): boolean {
    let url: URL;
    try { url = new URL(raw); } catch { return false; }
    if (url.protocol !== "https:" || url.hostname !== HOST) return false;
    const page = url.pathname.replace("/cgi-bin/WebObjects/nuLigaHBAT.woa/wa/", "");
    const p = url.searchParams;
    const keys = [...p.keys()].sort().join(",");
    const configured = scope.find((c) => c.championship === p.get("championship"));
    if (!configured) return false;
    switch (page) {
      case "leaguePage":
        return keys === "championship";
      case "groupsGroupingPage":
        return keys === "championship,league,leagueMatrixGrouping" && groupings.has(groupingKey(p));
      case "courtInfo":
        // Venue facts: one location of a configured championship.
        return keys === "championship,federation,location,roundTyp" && p.get("roundTyp") === "0" &&
          /^\d+$/.test(p.get("location") ?? "") && configured.federation === p.get("federation");
    }
    if (!groups.has(`${p.get("championship")}|${p.get("group")}`)) return false;
    switch (page) {
      case "groupPage":
        return keys === "championship,group" ||
          (keys === "championship,displayDetail,displayTyp,group" && p.get("displayTyp") === "vorrunde" && p.get("displayDetail") === "meetings");
      case "groupMeetingReport":
        return keys === "championship,group,meeting" && /^\d+$/.test(p.get("meeting") ?? "");
      case "groupMeetingStatistics":
        return keys === "championship,displayType,group" &&
          (p.get("displayType") === "groupAndTeams" || Object.values(STAT_KINDS).includes(p.get("displayType") as never));
      default:
        return false;
    }
  }

  return {
    isAllowed,
    allowGroup: (g: GroupRef) => { groups.add(`${g.championship}|${g.group}`); },
    /** Only grouping links found on a configured leaguePage. */
    allowGrouping: (raw: string) => { groupings.add(groupingKey(new URL(raw).searchParams)); }
  };
}

