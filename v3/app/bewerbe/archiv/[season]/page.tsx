import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AreaList } from "@ui/directory";
import { Footer, TopBar } from "@ui/shell";
import { getArchiveIndex, seasonFromKey } from "@/data";
import { seasonKey } from "@/importer/config";

type Props = { params: Promise<{ season: string }> };

export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const season = seasonFromKey((await params).season);
  return season ? { title: `Bewerbe ${season} – Archiv` } : {};
}

/** An archived season's Verbände (add-archive-cups-density, design 12). */
export default async function ArchiveSeason({ params }: Props) {
  const season = seasonFromKey((await params).season);
  if (!season || !getArchiveIndex(season).length) notFound();
  const index = getArchiveIndex(season);
  return (
    <>
      <header className="app-head"><TopBar /></header>
      <main className="page bewerbe">
        <h1 className="page-title">Bewerbe <small className="season-tag">Saison {season} · Archiv</small></h1>
        <p className="scope">{index.length} Bewerbe der abgeschlossenen Saison {season} aus nuLiga. Unabhängiges Projekt, kein Angebot von ÖHB oder nuLiga.</p>
        <section className="panel" aria-label="Verbände">
          <AreaList index={index} base={`/bewerbe/archiv/${seasonKey(season)}`} />
        </section>
      </main>
      <Footer />
    </>
  );
}
