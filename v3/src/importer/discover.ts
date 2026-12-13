import { parse } from "node-html-parser";
import { CHAMPIONSHIPS, championshipOf, sourceUrls, type GroupRef } from "./config";

/*
 * Discovery (ADR-004 amendment 2026-12-01): which groups exist is read from each configured
 * championship's leaguePage, expanding groupsGroupingPage links one level. Only names,
 * headings and group ids are read.
 */

const clean = (s: string) => s.replace(/&nbsp;| /g, " ").replace(/\s+/g, " ").trim();

export interface LeagueEntry { heading: string; name: string; href: string }
export interface DiscoveredGroup extends GroupRef { name: string; heading: string; grouping: string | null; order: number }

const absolute = (href: string) => new URL(href, "https://oehb-handball.liga.nu").toString();

/** Category headings (h2) and their group/grouping links, in page order. Empty headings yield nothing. */
export function parseLeaguePage(html: string): LeagueEntry[] {
  const matrix = parse(html).querySelector("table.matrix");
  if (!matrix) throw new Error("leaguePage matrix not found");
  const entries: LeagueEntry[] = [];
  for (const h2 of matrix.querySelectorAll("h2")) {
    // A heading owns every list up to the next heading (one <ul> per nuLiga league).
    for (let list = h2.nextElementSibling; list && list.tagName === "UL"; list = list.nextElementSibling) {
      for (const a of list.querySelectorAll("a")) {
        const href = a.getAttribute("href") ?? "";
        if (/\/wa\/(groupPage|groupsGroupingPage)\?/.test(href)) entries.push({ heading: clean(h2.text), name: clean(a.text), href: absolute(href) });
      }
    }
  }
  return entries;
}

/** Groups listed on a groupsGroupingPage. */
export function parseGroupingPage(html: string): { name: string; href: string }[] {
  const content = parse(html).querySelector("#content");
  if (!content) throw new Error("grouping page content not found");
  return content.querySelectorAll("a")
    .filter((a) => /\/wa\/groupPage\?/.test(a.getAttribute("href") ?? ""))
    .map((a) => ({ name: clean(a.text), href: absolute(a.getAttribute("href")!) }));
}

const refOf = (href: string): GroupRef | null => {
  const p = new URL(href).searchParams;
  const championship = p.get("championship"), group = p.get("group");
  return championship && group && /^\d+$/.test(group) ? { championship, group } : null;
};

interface Allowlist { allowGroup: (g: GroupRef) => void; allowGrouping: (url: string) => void }

/** All groups of the configured championships. A failing championship is reported, not fatal. */
export async function discover(get: (url: string) => Promise<string>, allowlist: Allowlist, championships: string[] = CHAMPIONSHIPS.map((c) => c.championship)) {
  const groups: DiscoveredGroup[] = [];
  // `absent`: the page answered HTTP 404 (confirmed absence); every other failure is retried later.
  const failed: { url: string; error: string; absent: boolean }[] = [];
  const failure = (url: string, error: unknown) => ({
    url, error: error instanceof Error ? error.message : String(error),
    absent: error instanceof Error && error.cause instanceof Error && /^HTTP 404 /.test(error.cause.message)
  });
  const seen = new Set<string>();
  const add = (championship: string, href: string, name: string, heading: string, grouping: string | null) => {
    const ref = refOf(href);
    // Links into another championship are ignored: each group belongs to the page that owns it.
    if (!ref || ref.championship !== championship || seen.has(`${ref.championship}|${ref.group}`)) return;
    seen.add(`${ref.championship}|${ref.group}`);
    allowlist.allowGroup(ref);
    groups.push({ ...ref, name, heading, grouping, order: groups.length });
  };

  for (const championship of championships) {
    const url = sourceUrls.leaguePage(championship);
    try {
      for (const e of parseLeaguePage(await get(url))) {
        if (!e.href.includes("/groupsGroupingPage?")) { add(championship, e.href, e.name, e.heading, null); continue; }
        if (new URL(e.href).searchParams.get("championship") !== championship) continue;
        allowlist.allowGrouping(e.href);
        try {
          for (const g of parseGroupingPage(await get(e.href))) add(championship, g.href, g.name, e.heading, e.name);
        } catch (error) {
          failed.push(failure(e.href, error));
        }
      }
    } catch (error) {
      failed.push(failure(url, error));
    }
  }
  return { groups, failed };
}

export const slugify = (s: string) => s.toLowerCase()
  .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
  .normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** nuLiga name without the sponsor suffix ("… West Hauptrunde powered by Finanzfuchsgruppe" → "… West Hauptrunde"). */
export const shortName = (name: string) => name.replace(/\s*powered by \S+/gi, "").replace(/\s+/g, " ").trim();

/** Curated display names (names.json, owner-reviewed). Missing fields fall back to nuLiga. */
export interface CuratedName { name: string; fullName?: string; phase?: string }

/** "OÖHV 26/27" → "2026/27", "International 2026/27" → "2026/27", "ÖMS 2027" → "2027". */
export function seasonOf(championship: string) {
  const short = /(\d{2})\/(\d{2})$/.exec(championship);
  if (short && !/\d{4}\/\d{2}$/.test(championship)) return `20${short[1]}/${short[2]}`;
  return /(\d{4}(?:\/\d{2})?)$/.exec(championship)?.[1] ?? championship;
}

export const registryKey = (g: GroupRef) => `${g.championship}|${g.group}`;

/**
 * Append-only slug registry: a group keeps its slug forever (renames in nuLiga never change
 * URLs). New slug = `<championship slug>-<curated or nuLiga name>`, `-2`, `-3` … on collision.
 */
export function assignSlugs(registry: Record<string, string>, groups: (GroupRef & { name: string })[], names: Record<string, CuratedName> = {}) {
  const next = { ...registry };
  const taken = new Set(Object.values(next));
  for (const g of groups) {
    const key = registryKey(g);
    if (next[key]) continue;
    const prefix = championshipOf(g.championship)!.slug;
    const name = slugify(names[key]?.name ?? shortName(g.name));
    // "WHV-ML" → "whv-ml", not "whv-whv-ml".
    const base = name === prefix || name.startsWith(`${prefix}-`) ? name : `${prefix}-${name}`;
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    next[key] = slug;
    taken.add(slug);
  }
  return next;
}
