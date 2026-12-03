import { curatedIds } from "@/data";
import { bewerbHome } from "@/lib/dashboard";

export const revalidate = 3600;

export function generateStaticParams() {
  return curatedIds().map((competition) => ({ competition }));
}

/** Home rows of one Bewerb, fetched by the client per favorite (expand-v3-austria decision 8). */
export async function GET(_: Request, { params }: { params: Promise<{ competition: string }> }) {
  const data = bewerbHome((await params).competition);
  return data ? Response.json(data) : Response.json(null, { status: 404 });
}
