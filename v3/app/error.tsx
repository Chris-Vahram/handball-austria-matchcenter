"use client";

import Link from "next/link";

/** German error page with retry instead of a blank screen (pre-mortem 2026-12-13). */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="page home">
      <section className="panel entry" aria-labelledby="h-error">
        <h1 id="h-error">Da ist etwas schiefgegangen</h1>
        <p className="hint">Die Seite konnte gerade nicht geladen werden. Bitte versuche es noch einmal.</p>
        <p><button type="button" className="btn solid" onClick={() => reset()}>Nochmal versuchen</button> · <Link href="/">Zur Startseite</Link></p>
      </section>
    </main>
  );
}
