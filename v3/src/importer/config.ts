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
  { championship: "ÖMS 2026", federation: "ÖHB", slug: "oems-2026", area: "oems" },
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
export const championshipOf = (name: string | null) => CHAMPIONSHIPS.find((c) => c.championship === name);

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
export function createAllowlist(seed: GroupRef[] = []) {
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
    const configured = championshipOf(p.get("championship"));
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

