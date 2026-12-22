import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VerbandBody } from "@ui/directory";
import { Footer, TopBar } from "@ui/shell";
import { getArchiveIndex, seasonFromKey } from "@/data";
import { AREAS } from "@/importer/config";
import { leagueSections } from "@/lib/overview";

type Props = { params: Promise<{ season: string; verband: string }> };

export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { season, verband } = await params;
  const s = seasonFromKey(season), area = AREAS.find((a) => a.slug === verband);
  return s && area ? { title: `${area.code} ${s} – Archiv` } : {};
}

/** One Verband of an archived season. */
export default async function ArchiveVerband({ params }: Props) {
  const { season, verband } = await params;
  const s = seasonFromKey(season);
  const area = AREAS.find((a) => a.slug === verband);
  if (!s || !area || !getArchiveIndex(s).length) notFound();
  return (
    <>
      <header className="app-head"><TopBar /></header>
      <VerbandBody code={area.code} label={area.label} sections={leagueSections(area.slug, getArchiveIndex(s))} season={s} />
      <Footer />
    </>
  );
}
