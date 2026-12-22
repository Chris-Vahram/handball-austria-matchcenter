import type { Metadata } from "next";
import Link from "next/link";
import { NO_MATCHES } from "@ui/directory";
import { TopBar } from "@ui/shell";
import { areaOf, getEntry, hasNoMatches } from "@/data";
import { displayName, formatStand } from "@/lib/format";
import { coverage } from "@/lib/overview";
import { MIN_QUERY, PAGE, playerHref, search } from "@/lib/search";
import { bewerbName } from "@/lib/structure";
import { teamSlug } from "@/lib/teams";

export const metadata: Metadata = { title: "Suche", robots: { index: false } };

type Props = { searchParams: Promise<{ q?: string | string[]; alle?: string | string[] }> };
type Kind = "bewerbe" | "teams" | "spieler";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? "" : v ?? "");

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = first(sp.q).slice(0, 80);
  const all = first(sp.alle) as Kind | "";
  const tooShort = q.trim().length < MIN_QUERY;
  const { competitions, teams, players } = search(q);
  const cut = <T,>(list: T[], kind: Kind) => (all === kind ? list : list.slice(0, PAGE));
  const more = (count: number, kind: Kind) => count > PAGE && all !== kind &&
    <Link className="more" href={`/suche?q=${encodeURIComponent(q)}&alle=${kind}`}>Weitere anzeigen ({count - PAGE})</Link>;
  const stand = coverage().lastImport;

  return (
    <>
      <header className="app-head"><TopBar query={q} /></header>
      <main className="page results">
        <section className="panel" aria-labelledby="h-results">
          <h1 className="section-title" id="h-results">{tooShort ? "Suche" : <>Suche: „{q}“</>}</h1>
          {tooShort && <p className="empty">Mindestens {MIN_QUERY} Zeichen eingeben, z. B. einen Bewerb, Team- oder Vereinsnamen oder Spieler-Nachnamen.</p>}
          {!tooShort && competitions.length === 0 && teams.length === 0 && players.length === 0 && <p className="empty">Nichts gefunden für „{q}“.</p>}
          {competitions.length > 0 && (
            <>
              <h2 className="day">Bewerbe</h2>
              <ul className="hits">
                {cut(competitions, "bewerbe").map((e) => (
                  <li key={e.slug}>
                    <Link href={`/${e.slug}`}>{bewerbName(e)}<small>{areaOf(e).code} · {e.heading}{hasNoMatches(e) && ` · ${NO_MATCHES}`}</small></Link>
                  </li>
                ))}
              </ul>
              {more(competitions.length, "bewerbe")}
            </>
          )}
          {teams.length > 0 && (
            <>
              <h2 className="day">Teams</h2>
              <ul className="hits">
                {cut(teams, "teams").map((t) => (
                  <li key={`${t.competitionId}|${t.team}`}>
                    <Link href={`/${t.competitionId}/team/${teamSlug(t.team)}`}>{t.team}<small>{bewerbName(getEntry(t.competitionId)!)} · {areaOf(getEntry(t.competitionId)!).code}</small></Link>
                  </li>
                ))}
              </ul>
              {more(teams.length, "teams")}
            </>
          )}
          {players.length > 0 && (
            <>
              <h2 className="day">Spieler</h2>
              <ul className="hits">
                {cut(players, "spieler").map((p) => (
                  <li key={`${p.competitionId}|${p.team}|${p.name}`}>
                    <Link href={playerHref(p)}>{displayName(p.name)}<small>{p.team} · {bewerbName(getEntry(p.competitionId)!)}</small></Link>
                  </li>
                ))}
              </ul>
              {more(players.length, "spieler")}
            </>
          )}
        </section>
      </main>
      <footer className="foot">
        <span>Quelle: nuLiga{stand && <> · Stand {formatStand(stand)}</>}. Unabhängiger Prototyp, kein Angebot von ÖHB oder nuLiga.</span>
      </footer>
    </>
  );
}
