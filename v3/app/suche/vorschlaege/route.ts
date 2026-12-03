import { MAX_SUGGESTIONS, suggestions } from "@/lib/search";

/** Suggestions while typing, filtered on the server (≤ 8 entries) so the page never downloads the full index. */
export function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 80);
  return Response.json(suggestions(q).slice(0, MAX_SUGGESTIONS), { headers: { "Cache-Control": "public, max-age=300" } });
}
