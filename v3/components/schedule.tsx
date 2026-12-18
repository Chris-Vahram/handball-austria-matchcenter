import Link from "next/link";
import { getVenues } from "@/data";
import type { Dataset, Match, Venue } from "@/domain/schema";
import { teamKey } from "@/lib/favorites";
import { isOverdue, roundLabel, roundParam } from "@/lib/rounds";
import { formatDay, formatShortDate, formatShortDay, formatWeekdayDate, todayInVienna } from "@/lib/format";
import { roundsOf } from "@/lib/rounds";
import { Chevron, LEFT, RIGHT } from "./chevron";
import { AutoSubmitSelect } from "./client/auto-submit";

/** Venue name, linked only when a venue page exists (archive bundles carry venues missing from venues.json). */
export function VenueLink({ venue, className }: { venue: Pick<Venue, "id" | "name">; className?: string }) {
  return venue.id && venue.id in getVenues() ? <Link href={`/halle/${venue.id}`} className={className}>{venue.name}</Link> : <>{venue.name}</>;
}

const byTime = (a: Match, b: Match) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")) || a.number - b.number;

const span = (matches: Match[]) => {
  const days = [...new Set(matches.map((m) => m.date))].sort();
  return days.length ? `${formatShortDate(days[0]).slice(0, 6)} – ${formatShortDate(days.at(-1)!)}` : "";
};

/** Matches of one round, grouped by day ("Heute" in red on match day). */
export function RoundMatches({ id, data, round }: { id: string; data: Dataset; round: number }) {
  const inRound = data.matches.filter((m) => m.round === round).sort(byTime);
  const days = [...new Set(inRound.map((m) => m.date))];
  const today = todayInVienna();
  return (
    <>
      {days.map((day) => (
        <div key={day}>
          <h3 className={day === today ? "day today" : "day"}>{day === today ? <><span>Heute</span> · </> : null}{formatDay(day)}</h3>
          {inRound.filter((m) => m.date === day).map((m) => <MatchRow key={`${m.number}-${m.date}-${m.home}`} id={id} m={m} data={data} />)}
        </div>
      ))}
      <PendingNote matches={inRound} />
    </>
  );
}

/** One footnote per list instead of a note on every row. */
export function PendingNote({ matches }: { matches: Match[] }) {
  return matches.some((m) => m.reportApproved === false) ? <p className="footnote">* Spielbericht noch nicht genehmigt</p> : null;
}

const Pending = ({ m }: { m: Match }) => (m.reportApproved === false ? <><sup aria-hidden="true">*</sup><span className="sr-only"> (Bericht noch nicht genehmigt)</span></> : null);

/** Stepper plus a direct round picker (GET form; submits on change, button for no-JS). */
export function RoundPicker({ id, data, round }: { id: string; data: Dataset; round: number }) {
  const rounds = roundsOf(data.matches);
  const prev = rounds.filter((r) => r < round).at(-1);
  const next = rounds.find((r) => r > round);
  const href = (r: number) => `/${id}/spielplan?runde=${roundParam(data.matches, r)}`;
  return (
    <div className="round-nav">
      {prev ? <Link href={href(prev)} aria-label={roundLabel(data.matches, prev)} scroll={false}><Chevron d={LEFT} /></Link> : <span className="off" aria-hidden="true"><Chevron d={LEFT} /></span>}
      <form method="get" action={`/${id}/spielplan`} className="round-pick">
        <label htmlFor="runde" className="sr-only">Runde wählen</label>
        <AutoSubmitSelect id="runde" name="runde" defaultValue={roundParam(data.matches, round)} key={round}>
          {rounds.map((r) => (
            <option key={r} value={roundParam(data.matches, r)}>{roundLabel(data.matches, r)} · {span(data.matches.filter((m) => m.round === r))}</option>
          ))}
        </AutoSubmitSelect>
        <noscript><button type="submit">Anzeigen</button></noscript>
      </form>
      {next ? <Link href={href(next)} aria-label={roundLabel(data.matches, next)} scroll={false}><Chevron d={RIGHT} /></Link> : <span className="off" aria-hidden="true"><Chevron d={RIGHT} /></span>}
    </div>
  );
}

/**
 * One match in Flashscore form. The report link stretches over the whole row (visible chevron);
 * the venue link sits above it so both stay tappable. `showDate` puts the date in the time column.
 */
export function MatchRow({ id, m, data, showDate = false }: { id: string; m: Match; data: Dataset; showDate?: boolean }) {
  const homeWin = !!m.score && m.score.home > m.score.away;
  const awayWin = !!m.score && m.score.away > m.score.home;
  const cls = (win: boolean) => (win ? "t win" : "t");
  const venue = m.venueId ? data.venues[m.venueId] : undefined;
  const label = `${m.home} gegen ${m.away}${m.score ? `, ${m.score.home}:${m.score.away}` : ", angesetzt"} – ${m.reportId ? "Spielbericht" : "Vorschau"}`;
  return (
    <div className="match linked">
      <time dateTime={`${m.date}${m.time ? `T${m.time}` : ""}`}>{showDate ? <>{formatWeekdayDate(m.date)}<br /></> : null}{m.time ?? "–"}</time>
      <span className={`${cls(homeWin)} r1`} data-team={teamKey(id, m.home)}>{m.home}</span>
      {m.score && <span className={`s r1${homeWin ? " win" : ""}`}>{m.score.home}</span>}
      <span className={`${cls(awayWin)} r2`} data-team={teamKey(id, m.away)}>{m.away}</span>
      {m.score && <span className={`s r2${awayWin ? " win" : ""}`}>{m.score.away}<Pending m={m} /></span>}
      {isOverdue(m) && <span className="s pending">Ergebnis ausständig</span>}
      <span className="meta">
        Nr. {m.number} · {venue ? <VenueLink venue={venue} className="venue" /> : m.venue}
        {m.note && <> · {m.note}</>}
      </span>
      <Link className="stretch" href={m.reportId ? `/${id}/spiel/${m.reportId}` : `/${id}/vorschau/${m.number}`} aria-label={label}>
        <Chevron d={RIGHT} size={16} />
      </Link>
    </div>
  );
}

/**
 * Team-page fixture row: the team itself is implied, so the row names only the opponent with
 * H (Heim) / A (Auswärts), the own score first. Played rows link to the report.
 */
/**
 * Team page rows (add-archive-cups-density, design 11): `compact` puts the date on one line ("Sa 12.12.");
 * `result` (played matches) drops the venue, upcoming compact rows keep it and show the kick-off time on the right.
 */
export function FixtureRow({ id, m, data, team, result = false, compact = result }: { id: string; m: Match; data: Dataset; team: string; result?: boolean; compact?: boolean }) {
  const atHome = m.home === team;
  const opponent = atHome ? m.away : m.home;
  const own = m.score ? (atHome ? m.score.home : m.score.away) : null;
  const other = m.score ? (atHome ? m.score.away : m.score.home) : null;
  const venue = m.venueId ? data.venues[m.venueId] : undefined;
  return (
    <div className={compact ? "fixture linked compact" : "fixture linked"}>
      <time dateTime={`${m.date}${m.time ? `T${m.time}` : ""}`}>{compact ? formatShortDay(m.date) : <>{formatWeekdayDate(m.date)}<br />{m.time ?? "–"}</>}</time>
      <span className="ha" title={atHome ? "Heimspiel" : "Auswärtsspiel"}><span aria-hidden="true">{atHome ? "H" : "A"}</span><span className="sr-only">{atHome ? "Heimspiel gegen" : "Auswärts bei"}</span></span>
      <span className="opp">{opponent}
        {result ? m.note && <small>{m.note}</small> : <small>{venue ? <VenueLink venue={venue} className="venue" /> : m.venue}{m.note && <> · {m.note}</>}</small>}
      </span>
      {own !== null && <span className="s">{own}:{other}<Pending m={m} /></span>}
      {compact && !result && own === null && !isOverdue(m) && <span className="s kick">{m.time ?? "–"}</span>}
      {isOverdue(m) && <span className="s pending">Ergebnis ausständig</span>}
      <Link className="stretch" href={m.reportId ? `/${id}/spiel/${m.reportId}` : `/${id}/vorschau/${m.number}`}
        aria-label={m.reportId ? `${opponent}, ${own}:${other} – Spielbericht` : `${atHome ? "Heim gegen" : "Auswärts bei"} ${opponent} – Vorschau`}>
        <Chevron d={RIGHT} size={16} />
      </Link>
    </div>
  );
}
