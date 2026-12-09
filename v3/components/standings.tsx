import Link from "next/link";
import type { Match, StandingRow } from "@/domain/schema";
import { lastFive } from "@/lib/form";
import { teamKey } from "@/lib/favorites";
import { formatDiff } from "@/lib/format";

const RESULT = { S: "Sieg", U: "Unentschieden", N: "Niederlage" } as const;

/** `matches` adds the desktop-only form column; `id` enables favorite highlighting (omitted in print). */
export function Standings({ rows, id, matches, teamHref }: { rows: StandingRow[]; id?: string; matches?: Match[]; teamHref?: (team: string) => string }) {
  return (
    <table className="standings">
      <caption className="sr-only">Tabelle</caption>
      <thead>
        <tr>
          <th scope="col" className="rk"><abbr title="Rang">#</abbr></th>
          <th scope="col" className="tm">Team</th>
          <th scope="col"><abbr title="Spiele">Sp</abbr></th>
          <th scope="col"><abbr title="Siege-Unentschieden-Niederlagen">S-U-N</abbr></th>
          <th scope="col">Tore</th>
          <th scope="col"><abbr title="Tordifferenz">+/−</abbr></th>
          <th scope="col" className="pts"><abbr title="Punkte">Pkt</abbr></th>
          {matches && <th scope="col" className="form"><abbr title="Letzte 5 Spiele, neuestes rechts">Form</abbr></th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
            <tr key={r.team} data-team={id ? teamKey(id, r.team) : undefined}>
              <td className="rk">{r.rank}</td>
              <th scope="row" className="tm">{teamHref ? <Link href={teamHref(r.team)}>{r.team}</Link> : r.team}</th>
              <td className="sp">{r.played}</td>
              <td className="sun">{r.won}-{r.drawn}-{r.lost}</td>
              <td className="goals">{r.goalsFor === null ? "–" : `${r.goalsFor}:${r.goalsAgainst}`}</td>
              <td className="diff">{r.goalDiff === null ? "–" : formatDiff(r.goalDiff)}</td>
              <td className="pts">{r.points}</td>
              {matches && (
                <td className="form">
                  <span className="sr-only">Letzte Spiele: {lastFive(matches, r.team).map((x) => RESULT[x]).join(", ")}</span>
                  <span aria-hidden="true">{lastFive(matches, r.team).map((x, i) => <i key={i} className={`f-${x}`}>{x}</i>)}</span>
                </td>
              )}
            </tr>
        ))}
      </tbody>
    </table>
  );
}
