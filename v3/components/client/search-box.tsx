"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

type Entry = { label: string; sub: string; href: string; kind: "Bewerb" | "Team" | "Spieler" };

/**
 * Header search: a plain GET form to /suche (works without JS) that suggests Bewerbe, teams and
 * players while typing (ARIA combobox). Suggestions are filtered on the server (/suche/vorschlaege, ≤ 8).
 */
export function SearchBox({ initial = "", placeholder = "Team oder Spieler", label = placeholder, className = "search" }: { initial?: string; placeholder?: string; label?: string; className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [hits, setHits] = useState<Entry[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const inputId = `${listId}-q`;
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) { setHits([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/suche/vorschlaege?q=${encodeURIComponent(query)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : [])).then(setHits).catch(() => { /* aborted or offline: keep the form usable */ });
    }, 120);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const go = (href: string) => { setOpen(false); router.push(href); };

  return (
    <form ref={box} className={className} action="/suche" method="get" role="search"
      onSubmit={(e) => { if (active >= 0 && hits[active]) { e.preventDefault(); go(hits[active].href); } }}>
      <label htmlFor={inputId} className="sr-only">{label} suchen</label>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <input id={inputId} name="q" type="search" placeholder={placeholder} autoComplete="off" value={q} minLength={2} required
        role="combobox" aria-expanded={open && hits.length > 0} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setActive(-1); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
          else if (e.key === "Escape") { setOpen(false); setActive(-1); }
        }} />
      {open && hits.length > 0 && (
        <ul className="suggest" id={listId} role="listbox" aria-label="Vorschläge">
          {hits.map((h, i) => (
            <li key={h.href + h.label} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()} onClick={() => go(h.href)} onMouseEnter={() => setActive(i)}>
              <span className="kind">{h.kind}</span>
              <span className="lbl">{h.label}<small>{h.sub}</small></span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
