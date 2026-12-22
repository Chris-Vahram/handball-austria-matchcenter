import Link from "next/link";
import { Fragment } from "react";
import { hasNoMatches } from "@/data";
import type { IndexEntry } from "@/domain/schema";
import { areasWithCounts, leagueSections, type LeagueSection } from "@/lib/overview";
import { LEAGUES, phasePrefix, structureOf } from "@/lib/structure";
import { Chevron, RIGHT } from "./chevron";

export const NO_MATCHES = "Keine Spiele auf nuLiga veröffentlicht";

const count = (n: number) => (n === 0 ? "Keine Bewerbe auf nuLiga" : n === 1 ? "1 Bewerb" : `${n} Bewerbe`);

/**
 * Verbände/areas, each linking to its own page. `id` keeps old `/bewerbe#<verband>` anchors working.
 * `index` + `base`: an archived season's Bewerbe under `/bewerbe/archiv/<season>` (add-archive-cups-density).
 */
export function AreaList({ withIds = false, index, base = "/bewerbe" }: { withIds?: boolean; index?: IndexEntry[]; base?: string }) {
  return (
    <ul className="comp-list">
      {areasWithCounts(index).map((a) => (
        <li key={a.slug} id={withIds ? a.slug : undefined}>
          <Link href={`${base}/${a.slug}`}>
            <span><strong>{a.code} – {a.label}</strong><small>{count(a.count)}</small></span>
            <Chevron d={RIGHT} size={16} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** First visit: the main national leagues. A league missing from the index has no anchor, so its link vanishes (season change). */
export function TopLeagues() {
  const shown = LEAGUES.filter((l) => l.top && leagueSections(l.verband).some((s) => s.key === l.key));
  if (!shown.length) return null;
  return (
    <nav className="top-leagues" aria-label="Top-Ligen">
      {shown.map((l) => <Link key={l.key} href={`/bewerbe/${l.verband}#${l.key}`}>{l.league}</Link>)}
    </nav>
  );
}

/** One Bewerb row: phase/group within its league, then round/leader or the "no matches" note (owner "1a"). */
function BewerbRow({ e }: { e: IndexEntry }) {
  const { league, region, label } = structureOf(e);
  return (
    <li id={e.slug} className={hasNoMatches(e) ? "no-matches" : undefined}>
      <Link href={`/${e.slug}`}>
        <span>
          {/* Links read alone (screen reader link list): "Abstiegsrunde" exists in several leagues. */}
          {label !== league && <span className="sr-only">{league}{region && ` ${region}`}: </span>}
          <strong>{label}</strong>
          <small>
            {hasNoMatches(e) ? NO_MATCHES : <>{phasePrefix(e)}{e.season} · {e.roundName ?? `Runde ${e.round} von ${e.rounds}`}{e.leader && <> · Erster: {e.leader}</>}</>}
          </small>
        </span>
        <Chevron d={RIGHT} size={16} />
      </Link>
    </li>
  );
}

/** Body of a Verband page (current or archived season): league (sponsor small) → region → Bewerbe. */
export function VerbandBody({ code, label, sections, season }: { code: string; label: string; sections: LeagueSection[]; season?: string }) {
  return (
    <main className="page bewerbe">
      <h1 className="page-title">{code} – {label}{season && <small className="season-tag"> Saison {season} · Archiv</small>}</h1>
      {!sections.length && <section className="panel"><p className="empty">Auf nuLiga sind für {code}{season ? ` in der Saison ${season}` : " derzeit"} keine Bewerbe veröffentlicht.</p></section>}
      {sections.map((s) => (
        <section key={s.key} className="panel" aria-labelledby={s.key}>
          <h2 className="league" id={s.key}>{s.league}{s.sponsor && <> <small>{s.sponsor}</small></>}</h2>
          {s.regions.map((r) => (
            <Fragment key={r.region}>
              {s.regions.some((x) => x.region) && <h3 className="day">{r.region ?? "Überregional"}</h3>}
              <ul className="comp-list">{r.entries.map((e) => <BewerbRow key={e.slug} e={e} />)}</ul>
            </Fragment>
          ))}
        </section>
      ))}
    </main>
  );
}
