import Link from "next/link";
import { hasNoMatches } from "@/data";
import type { IndexEntry } from "@/domain/schema";
import { areasWithCounts } from "@/lib/overview";
import { Chevron, RIGHT } from "./chevron";
import { BewerbName } from "./shell";

export const NO_MATCHES = "Keine Spiele auf nuLiga veröffentlicht";

const count = (n: number) => (n === 0 ? "Keine Bewerbe auf nuLiga" : n === 1 ? "1 Bewerb" : `${n} Bewerbe`);

/** Verbände/areas, each linking to its own page. `id` keeps old `/bewerbe#<verband>` anchors working. */
export function AreaList({ withIds = false }: { withIds?: boolean }) {
  return (
    <ul className="comp-list">
      {areasWithCounts().map((a) => (
        <li key={a.slug} id={withIds ? a.slug : undefined}>
          <Link href={`/bewerbe/${a.slug}`}>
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
