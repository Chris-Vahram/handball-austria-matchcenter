import Link from "next/link";
import { areaOf, getEntry, groupRefOf, isStale, seasonVersions, type CompetitionId } from "@/data";
import type { IndexEntry } from "@/domain/schema";
import { archiveSeasonOf, seasonKey, sourceUrls } from "@/importer/config";
import { formatStand } from "@/lib/format";
import { Chevron, DOWN, LEFT } from "./chevron";
import { FollowStar } from "./client/favorites";
import { SearchBox } from "./client/search-box";

export type Tab = "tabelle" | "spielplan" | "statistik" | null;

/** Wordmark, optional middle slot (competition switch) and search with suggestions. */
export function TopBar({ query = "", children }: { query?: string; children?: React.ReactNode }) {
  return (
    <div className="bar">
      <Link href="/" className="brand" aria-label="Matchcenter Startseite">Match<span>center</span></Link>
      {children}
      {/* Short placeholder: "Team oder Spieler" was cut at 320 px (pre-mortem); the label keeps the full text. */}
      <SearchBox initial={query} placeholder="Suchen" label="Team oder Spieler" />
    </div>
  );
}

const TABS: { tab: Exclude<Tab, null>; label: string; path: string }[] = [
  { tab: "tabelle", label: "Tabelle", path: "" },
  { tab: "spielplan", label: "Spielplan", path: "/spielplan" },
  { tab: "statistik", label: "Statistik", path: "/statistik" }
];

/** Short name on phones, long name from 900 px (owner 2026-12-04); one span when both are equal. */
export function BewerbName({ e }: { e: IndexEntry }) {
  if (e.name === e.fullName) return <>{e.name}</>;
  return <><span className="n-short">{e.name}</span><span className="n-long">{e.fullName}</span></>;
}

/** Tabs follow the data: Tabelle only with a table, Statistik only with statistics (expand-v3-austria). */
function Tabs({ id, tab }: { id: CompetitionId; tab: Tab }) {
  const e = getEntry(id)!;
  const shown = TABS.filter((t) => (t.tab !== "tabelle" || e.hasTable) && (t.tab !== "statistik" || e.hasStats));
  return (
    <div className="tabs-wrap">
      <nav className="tabs" aria-label="Ansicht">
        {shown.map((t) => (
          <Link key={t.tab} href={`/${id}${t.path}`} aria-current={t.tab === tab ? "page" : undefined}>{t.label}</Link>
        ))}
      </nav>
    </div>
  );
}

function StandLine({ id, importedAt }: { id: CompetitionId; importedAt: string | null }) {
  const c = getEntry(id)!;
  // Archived seasons are finished: season label instead of "Stand" and never "veraltet".
  if (c.archived) return <>{c.phase && `${c.phase} `}Saison {c.season} · Archiv</>;
  return (
    <>
      {c.phase && `${c.phase} `}{c.season}
      {importedAt && <> · Stand {formatStand(importedAt)}</>}
      {importedAt && isStale(importedAt) && <span className="stale"> · veraltet</span>}
    </>
  );
}

/** Season line; with the same Bewerb in other seasons a native disclosure lists them (add-season-switch), keeping the tab where the target has it. */
function SeasonLine({ id, importedAt, tab }: { id: CompetitionId; importedAt: string | null; tab: Tab }) {
  const versions = seasonVersions(id);
  if (versions.length < 2) return <p><StandLine id={id} importedAt={importedAt} /></p>;
  const hrefOf = (v: IndexEntry) => {
    const keep = tab === "spielplan" || (tab === "tabelle" && v.hasTable) || (tab === "statistik" && v.hasStats);
    return `/${v.slug}${keep ? TABS.find((t) => t.tab === tab)!.path : ""}`;
  };
  return (
    <details className="season-switch">
      <summary><StandLine id={id} importedAt={importedAt} /><Chevron d={DOWN} size={16} /><span className="sr-only">, andere Saison wählen</span></summary>
      <ul>
        {versions.map((v) => (
          <li key={v.slug}><Link href={hrefOf(v)} aria-current={v.slug === id ? "true" : undefined}>Saison {v.season}</Link></li>
        ))}
      </ul>
    </details>
  );
}

/** Competition pages (Tabelle, Spielplan, Ranglisten, Statistik): big competition title + tabs. */
export function Header({ id, importedAt, tab }: { id: CompetitionId; importedAt: string | null; tab: Tab }) {
  const e = getEntry(id)!;
  return (
    <>
      <header className="app-head">
        <TopBar />
        <div className="head-inner">
          <div className="title">
            <p className="verband"><Link href={e.archived ? `/bewerbe/archiv/${seasonKey(archiveSeasonOf(e.championship)!)}/${areaOf(e).slug}` : `/bewerbe/${areaOf(e).slug}`}>{areaOf(e).code}</Link><span aria-hidden="true"> › </span><span className="sr-only">, </span>{e.name}</p>
            <div className="title-row"><h1 className="h1"><BewerbName e={e} /></h1><FollowStar kind="competition" id={id} label={e.name} /></div>
            <SeasonLine id={id} importedAt={importedAt} tab={tab} />
          </div>
        </div>
      </header>
      <Tabs id={id} tab={tab} />
    </>
  );
}

/** Sub-pages (team, report): a one-line breadcrumb instead of a second large heading; the page owns its h1. */
export function SubHeader({ id, importedAt, crumb }: { id: CompetitionId; importedAt: string | null; crumb: string }) {
  return (
    <>
      <header className="app-head">
        <TopBar />
        <nav className="crumb" aria-label="Brotkrumen">
          <Link href={`/${id}`}><Chevron d={LEFT} size={16} />{getEntry(id)!.name}</Link>
          <span aria-current="page">{crumb}</span>
          <small><StandLine id={id} importedAt={importedAt} /></small>
        </nav>
      </header>
      <Tabs id={id} tab={null} />
    </>
  );
}

/** `pdf` shows the "Tabelle & Spielplan als PDF" link (Tabelle and Spielplan pages only). */
export function Footer({ id, importedAt, pdf = false }: { id?: CompetitionId; importedAt?: string | null; pdf?: boolean }) {
  return (
    <footer className="foot">
      {id && pdf && getEntry(id)?.hasTable && <a className="link-action pdf" href={`/${id}/druck`}>Tabelle &amp; Spielplan als PDF</a>}
      <span>
        Quelle: {id && groupRefOf(id) ? <a href={sourceUrls.groupPage(groupRefOf(id)!)} rel="noopener noreferrer">nuLiga ({getEntry(id)!.nuligaName})</a> : "nuLiga"}
        {id && importedAt && <> · Stand {formatStand(importedAt)}</>}.
        Unabhängiger Prototyp, kein Angebot von ÖHB oder nuLiga.
      </span>
    </footer>
  );
}
