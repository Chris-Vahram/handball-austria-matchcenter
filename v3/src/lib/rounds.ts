import { todayInVienna } from "./format";
import type { Match } from "../domain/schema";

type Unrounded = Omit<Match, "round">;

/**
 * Runde per match. nuLiga numbers a round-robin group contiguously 1..N in round
 * order (HLA West: Nr. 21–24 = Runde 6), so Runde = ceil(Nr / games per round).
 * When numbering is not contiguous (e.g. an inserted game), fall back to
 * grouping by calendar week (Mon–Sun) in date order.
 */
export function assignRounds(matches: Unrounded[], teamCount: number): Match[] {
  // Knockout stages (add-archive-cups-density, design 2): rounds follow the stages in chronological order
  // (nuLiga lists the newest stage first), ties in reversed nuLiga order.
  if (matches.some((m) => m.stage)) {
    const seen = [...new Set(matches.map((m) => m.stage ?? ""))];
    // Earliest kick-off (date + time): finals days put Halbfinale before Finale on the same date.
    const first = (s: string) => matches.filter((m) => (m.stage ?? "") === s).map((m) => `${m.date} ${m.time ?? "99:99"}`).sort()[0];
    const order = seen.map((s, i) => ({ s, i })).sort((a, b) => first(a.s).localeCompare(first(b.s)) || b.i - a.i).map((x) => x.s);
    return matches.map((m) => ({ ...m, round: order.indexOf(m.stage ?? "") + 1 }));
  }
  const perRound = Math.floor(teamCount / 2);
  const numbers = matches.map((m) => m.number).sort((a, b) => a - b);
  const contiguous = perRound > 0 && numbers.every((n, i) => n === i + 1) && numbers.length % perRound === 0;
  if (contiguous) return matches.map((m) => ({ ...m, round: Math.ceil(m.number / perRound) }));

  const weekKey = (iso: string) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  };
  const weeks = [...new Set(matches.map((m) => weekKey(m.date)))].sort();
  return matches.map((m) => ({ ...m, round: weeks.indexOf(weekKey(m.date)) + 1 }));
}

/** Round of the earliest unplayed match dated today or later; the last round when none is left. Overdue matches don't hold it back. */
export function currentRound(matches: Match[], today = todayInVienna()): number {
  const upcoming = matches.filter((m) => isUpcoming(m, today)).sort((a, b) => a.date.localeCompare(b.date) || a.round - b.round);
  return upcoming[0]?.round ?? Math.max(1, ...matches.map((m) => m.round));
}

export const isUpcoming = (m: Match, today = todayInVienna()) => m.status === "scheduled" && m.date >= today;
/** Past date, no result yet: shown as "Ergebnis ausständig", never as the next match. */
export const isOverdue = (m: Match, today = todayInVienna()) => m.status === "scheduled" && m.date < today;

/**
 * Break before the current Runde: its first match is more than 10 days away and an earlier Runde has results.
 * A Runde that has started (some matches played or overdue, the rest postponed) is not "the next Runde", so no note.
 */
export function breakNote(matches: Match[], today = todayInVienna()): { from: string; lastRound: number } | null {
  const current = currentRound(matches, today);
  const from = matches.filter((m) => m.round === current).map((m) => m.date).sort()[0];
  const lastRound = roundsOf(matches.filter((m) => m.round < current && m.score)).at(-1);
  if (!from || !lastRound || Date.parse(from) - Date.parse(today) <= 10 * 24 * 60 * 60 * 1000) return null;
  return { from, lastRound };
}

export function roundsOf(matches: Match[]): number[] {
  return [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b);
}

const slug = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const stageOf = (matches: Pick<Match, "round" | "stage">[], round: number) => matches.find((m) => m.round === round)?.stage ?? null;

/** "Achtelfinale" for knockout stages, else "Runde 7". */
export const roundLabel = (matches: Pick<Match, "round" | "stage">[], round: number) => stageOf(matches, round) ?? `Runde ${round}`;

/** `?runde=` value of the whole-season view; never the value of a round. */
export const WHOLE_SEASON = "alle";

/**
 * URL value for a round: the stage slug (stable when nuLiga adds a stage), else the number. Two stages whose
 * names slug alike ("Platz 3/4", "Platz 3–4"), or one that slugs to WHOLE_SEASON, get the round appended, so every value maps back to one round.
 */
export const roundParam = (matches: Pick<Match, "round" | "stage">[], round: number) => {
  const s = stageOf(matches, round);
  if (!s) return String(round);
  const twin = [...new Set(matches.map((m) => m.stage).filter((x): x is string => !!x && x !== s))].some((x) => slug(x) === slug(s));
  return twin || slug(s) === WHOLE_SEASON ? `${slug(s)}-${round}` : slug(s);
};

/** Round from a `?runde=` value: stage slug or number; null when unknown. */
export function roundFromParam(matches: Pick<Match, "round" | "stage">[], value: string | undefined): number | null {
  if (!value) return null;
  // Exact inverse of roundParam, so a picker value always opens the round that produced it.
  return roundsOf(matches as Match[]).find((r) => roundParam(matches, r) === value) ?? null;
}
