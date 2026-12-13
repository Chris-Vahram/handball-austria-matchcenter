import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { IMPORT_LIMITS, USER_AGENT } from "./config";

export type Transport = (url: string) => Promise<string>;

export interface FetcherDeps {
  transport: Transport;
  cacheDir: string;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  /** ADR-004 allowlist (config.createAllowlist). */
  isAllowed: (url: string) => boolean;
}

const httpTransport: Transport = async (url) => {
  // Redirects are refused: the allowlist only vouches for the requested URL.
  const res = await fetch(url, { redirect: "manual", headers: { "Accept-Language": "de-AT,de;q=0.9", "User-Agent": USER_AGENT } });
  if (res.status >= 300 && res.status < 400) throw new Error(`Redirect refused (${res.status}) for ${url}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
};

export const defaultDeps = (cacheDir: string, isAllowed: (url: string) => boolean): FetcherDeps => ({
  transport: httpTransport,
  cacheDir,
  isAllowed,
  now: Date.now,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms))
});

/** A page getter that also tells when each page was observed at the source (cached pages keep their fetch time). */
export type Getter = ((url: string) => Promise<string>) & { observedAt?: (url: string) => number | undefined };

/** Cached, rate-limited, allowlisted fetcher (ADR-004). One instance per import run. */
export function createFetcher(deps: FetcherDeps): Getter {
  let lastRequestAt = -Infinity;
  const observed = new Map<string, number>();

  const get = async function get(url: string): Promise<string> {
    if (!deps.isAllowed(url)) throw new Error(`Not allowlisted: ${url}`);
    const file = path.join(deps.cacheDir, createHash("sha256").update(url).digest("hex").slice(0, 32) + ".html");
    try {
      const info = await stat(file);
      if (deps.now() - info.mtimeMs < IMPORT_LIMITS.cacheFreshnessMs) {
        observed.set(url, info.mtimeMs);
        return readFile(file, "utf8");
      }
    } catch { /* not cached */ }

    let lastError: unknown;
    for (let attempt = 0; attempt <= IMPORT_LIMITS.maximumRetries; attempt++) {
      const wait = lastRequestAt + IMPORT_LIMITS.minimumDelayMs - deps.now();
      if (wait > 0) await deps.sleep(wait);
      lastRequestAt = deps.now();
      try {
        const body = await deps.transport(url);
        await mkdir(deps.cacheDir, { recursive: true });
        await writeFile(file, body);
        observed.set(url, deps.now());
        return body;
      } catch (error) {
        lastError = error;
      }
    }
    throw new Error(`Failed after ${IMPORT_LIMITS.maximumRetries + 1} attempts: ${url}`, { cause: lastError });
  };
  return Object.assign(get, { observedAt: (url: string) => observed.get(url) });
}
