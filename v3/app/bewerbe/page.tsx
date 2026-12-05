import type { Metadata } from "next";
import { AreaList } from "@ui/directory";
import { Footer, TopBar } from "@ui/shell";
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
      </main>
      <Footer />
    </>
  );
}
