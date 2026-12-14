import Link from "next/link";
import { Chevron, RIGHT } from "@ui/chevron";
import { SearchBox } from "@ui/client/search-box";
import { Footer, TopBar } from "@ui/shell";

/** German 404 (pre-mortem 2026-12-13: old or mistyped links landed on Next's English default page). */
export default function NotFound() {
  return (
    <>
      <header className="app-head"><TopBar /></header>
      <main className="page home">
        <section className="panel entry" aria-labelledby="h-404">
          <h1 id="h-404">Seite nicht gefunden</h1>
          <p className="hint">Diesen Bewerb, dieses Team oder diesen Spielbericht gibt es hier nicht (mehr). Vielleicht hilft die Suche:</p>
          <SearchBox placeholder="Team, Verein oder Bewerb" className="search big" />
        </section>
        <section className="panel">
          <Link className="more" href="/bewerbe">Alle Bewerbe<Chevron d={RIGHT} size={16} /></Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
