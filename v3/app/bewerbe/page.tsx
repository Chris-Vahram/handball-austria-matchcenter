import type { Metadata } from "next";
import Link from "next/link";
import { Chevron, RIGHT } from "@ui/chevron";
import { AreaList } from "@ui/directory";
import { Footer, TopBar } from "@ui/shell";
import { archivedSeasons, getArchiveIndex } from "@/data";
import { seasonKey } from "@/importer/config";
import { formatStand } from "@/lib/format";
import { coverage } from "@/lib/overview";

export const metadata: Metadata = { title: "Bewerbe" };
export const revalidate = 3600;

export default function Competitions() {
  const c = coverage();
  return (
    <>
      <header className="app-head"><TopBar /></header>
      <main className="page bewerbe">
        <h1 className="page-title">Bewerbe</h1>
        <p className="scope">
          Saison 2026/27 (dazu ÖMS 2026): {c.count} Bewerbe aus nuLiga, {c.withMatches} davon mit Spielen
          {c.lastImport && <> · Stand {formatStand(c.lastImport)}</>}. Unabhängiges Projekt, kein Angebot von ÖHB oder nuLiga.
        </p>
        <section className="panel" aria-label="Verbände">
          <AreaList withIds />
        </section>
        {archivedSeasons().length > 0 && (
          <section className="panel" aria-labelledby="h-archiv">
            <h2 className="section-title" id="h-archiv">Frühere Saisonen</h2>
            <ul className="comp-list">
              {archivedSeasons().map((s) => (
                <li key={s}><Link href={`/bewerbe/archiv/${seasonKey(s)}`}><span><strong>Saison {s}</strong><small>{getArchiveIndex(s).length} Bewerbe · Archiv</small></span><Chevron d={RIGHT} size={16} /></Link></li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
