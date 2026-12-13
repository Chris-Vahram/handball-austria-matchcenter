import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VerbandBody } from "@ui/directory";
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
  return (
    <>
      <header className="app-head"><TopBar /></header>
      <VerbandBody code={area.code} label={area.label} sections={areaSections(area.slug)} />
      <Footer />
    </>
  );
}
