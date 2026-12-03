import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BewerbRow } from "@ui/directory";
import { Footer, TopBar } from "@ui/shell";
import { AREAS } from "@/importer/config";
import { areaSections } from "@/lib/overview";

type Props = { params: Promise<{ verband: string }> };

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return AREAS.map((a) => ({ verband: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { verband } = await params;
  const area = AREAS.find((a) => a.slug === verband);
  return area ? { title: `${area.code} – Bewerbe` } : {};
}

/** One Verband: its Bewerbe under nuLiga's category headings, in nuLiga order. */
export default async function VerbandPage({ params }: Props) {
  const { verband } = await params;
  const area = AREAS.find((a) => a.slug === verband);
  if (!area) notFound();
  const sections = areaSections(area.slug);
  return (
    <>
      <header className="app-head"><TopBar /></header>
      <main className="page bewerbe">
        <h1 className="page-title">{area.code} – {area.label}</h1>
        {!sections.length && <section className="panel"><p className="empty">Auf nuLiga sind für {area.code} derzeit keine Bewerbe veröffentlicht.</p></section>}
        {sections.map((s, i) => (
          <section key={s.heading} className="panel" aria-labelledby={`h-s${i}`}>
            <h2 className="day assoc" id={`h-s${i}`}>{s.heading}</h2>
            <ul className="comp-list">{s.entries.map((e) => <BewerbRow key={e.slug} e={e} />)}</ul>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
