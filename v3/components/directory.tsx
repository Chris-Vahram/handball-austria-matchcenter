import Link from "next/link";
import { hasNoMatches } from "@/data";
import type { IndexEntry } from "@/domain/schema";
import { areasWithCounts } from "@/lib/overview";
import { Chevron, RIGHT } from "./chevron";
import { BewerbName } from "./shell";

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

/** One Bewerb row: name (short on phones, long on desktop) and phase/round/leader or the "no matches" note (owner "1a"). */
export function BewerbRow({ e }: { e: IndexEntry }) {
  return (
    <li id={e.slug} className={hasNoMatches(e) ? "no-matches" : undefined}>
      <Link href={`/${e.slug}`}>
        <span>
          <strong><BewerbName e={e} /></strong>
          <small>
            {hasNoMatches(e) ? NO_MATCHES : <>{e.phase && `${e.phase} `}{e.season} · {e.roundName ?? `Runde ${e.round} von ${e.rounds}`}{e.leader && <> · Erster: {e.leader}</>}</>}
          </small>
        </span>
        <Chevron d={RIGHT} size={16} />
      </Link>
    </li>
  );
}

/** Body of a Verband page (current or archived season): its Bewerbe under nuLiga's category headings. */
export function VerbandBody({ code, label, sections, season }: { code: string; label: string; sections: { heading: string; entries: IndexEntry[] }[]; season?: string }) {
  return (
    <main className="page bewerbe">
      <h1 className="page-title">{code} – {label}{season && <small className="season-tag"> Saison {season} · Archiv</small>}</h1>
      {!sections.length && <section className="panel"><p className="empty">Auf nuLiga sind für {code}{season ? ` in der Saison ${season}` : " derzeit"} keine Bewerbe veröffentlicht.</p></section>}
      {sections.map((s, i) => (
        <section key={s.heading} className="panel" aria-labelledby={`h-s${i}`}>
          <h2 className="day assoc" id={`h-s${i}`}>{s.heading}</h2>
          <ul className="comp-list">{s.entries.map((e) => <BewerbRow key={e.slug} e={e} />)}</ul>
        </section>
      ))}
    </main>
  );
}
