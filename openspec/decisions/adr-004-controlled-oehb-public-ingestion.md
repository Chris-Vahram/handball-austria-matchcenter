# ADR-004: Controlled OEHB Public Ingestion

## Status

Reviewed for pilot implementation

## Decision

Import only configured public `https://www.oehb.at/de/bewerbe/...` pages through
an explicit operator CLI. Never fetch OEHB pages while rendering web requests.
Never authenticate, follow login-protected links, or crawl unconfigured URLs.

Use these conservative defaults:

- Cache freshness: 24 hours.
- Minimum delay between network requests: 1500 milliseconds.
- Retries after a failed request: at most 2.
- Failure behavior: stop the requested import after bounded retries and retain
  the last validated normalized output.
- Raw snapshots and normalized outputs: `data/import-cache/`, excluded from Git.

The parser extracts only allowlisted sports data. It must ignore and never
normalize contacts, phone numbers, email addresses, referee data, private data,
or unrelated personal fields. Player-level publication remains globally
disabled while privacy and legal review is pending.

## Source Allowlist

| Competition | Public OEHB page |
| --- | --- |
| OOHV Maenner Landesliga | `https://www.oehb.at/de/bewerbe/lv/nul-OOoeHV-LLM` |
| OOHV mU18 Grunddurchgang 25/26 | `https://www.oehb.at/de/bewerbe/lv/nul-OOoeHV-mU18` |
| Elite Cup MU18 B-Bewerb | `https://www.oehb.at/de/bewerbe/oems/nul-OeHB-OoeHB--Elite--Cup--MU18` |
| HLA CHALLENGE | `https://www.oehb.at/de/bewerbe/maennerbewerbe/nul-OoeHB-HLA--CHALLENGE` |
| HLA CHALLENGE Aufstiegsspiele und Regionalligen | `https://www.oehb.at/de/bewerbe/maennerbewerbe/nul-OoeHB-HLA--CHALLENGE--Aufstiegsspiele--u.--Regionalligen` |

The HLA CHALLENGE frontend hub also names the publicly documented 2025/26
structure using reviewed public nuLiga group pages:

| HLA CHALLENGE phase | Public nuLiga group page |
| --- | --- |
| Ost Hauptrunde | `https://oehb-handball.liga.nu/cgi-bin/WebObjects/nuLigaHBAT.woa/wa/groupPage?championship=%C3%96HB+25%2F26&group=216473` |
| West Hauptrunde | `https://oehb-handball.liga.nu/cgi-bin/WebObjects/nuLigaHBAT.woa/wa/groupPage?championship=%C3%96HB+25%2F26&group=216502` |
| Aufstiegsrunde | `https://oehb-handball.liga.nu/cgi-bin/WebObjects/nuLigaHBAT.woa/wa/groupPage?championship=%C3%96HB+25%2F26&group=216503` |
| Ost Abstiegsrunde | `https://oehb-handball.liga.nu/cgi-bin/WebObjects/nuLigaHBAT.woa/wa/groupPage?championship=%C3%96HB+25%2F26&group=216490` |
| West Abstiegsrunde | `https://oehb-handball.liga.nu/cgi-bin/WebObjects/nuLigaHBAT.woa/wa/groupPage?championship=%C3%96HB+25%2F26&group=216460` |

The committed frontend fixture contains reviewed normalized tables and a small
schedule sample only. It must not copy contact sections, addresses, officials,
player statistics, or broader page content. Do not invent schedules or tables.

Subresources such as public report links require separate parser validation and
must match the same OEHB host before retrieval.

## Rollback

If fetching, parsing, or validation fails, do not publish new output. Keep the
last validated normalized cache and the committed reviewed demo fixture. An
operator can disable imports without changing the frontend adapter contract.

## Rationale

OEHB competition pages contain useful sports records and can also contain
excluded personal fields. Separate fetching, normalization, validation, and
publication decisions reduce source traffic and prevent accidental exposure.

## 2026/27 nuLiga Allowlist (v3, change `add-matchcenter-v3`, 2026-10-31)

The v3 operator importer (`v3/src/importer/`) may fetch these public nuLiga
pages on `oehb-handball.liga.nu`, under the same limits as above (operator CLI
only, 24h cache, ≥1500 ms between requests, max 2 retries, no login, no
crawling of unconfigured URLs). The root `src/importer/` allowlist is unchanged.

| Competition | Group page |
| --- | --- |
| MEHRLEBEN HLA CHALLENGE West Hauptrunde 26/27 | `https://oehb-handball.liga.nu/cgi-bin/WebObjects/nuLigaHBAT.woa/wa/groupPage?championship=%C3%96HB+26%2F27&group=218583` |
| OÖHV Landesliga Männer, LLM-Grunddurchgang 26/27 | `https://oehb-handball.liga.nu/cgi-bin/WebObjects/nuLigaHBAT.woa/wa/groupPage?championship=O%C3%96HV+26%2F27&group=218721` |

Per configured group, these subpages are also allowed (same `championship`
and `group` parameters only):

- Spielplan (Gesamt): `groupPage?displayTyp=vorrunde&displayDetail=meetings&championship=…&group=…`
- Match reports: `groupMeetingReport?meeting=<id>&championship=…&group=…`
- Player statistics: `groupMeetingStatistics?displayType=<playerGoals|playerSevenMeterGoals|playerSuspensions|playerYellowCards|playerRedCards>&championship=…&group=…`
- Group and team statistics (added 2026-10-31, aggregate team data only): `groupMeetingStatistics?displayType=groupAndTeams&championship=…&group=…`
- Venue facts (added 2026-11-01, change `improve-v3-usability`): `courtInfo?federation=<ÖHB|OÖHV>&roundTyp=0&championship=…&location=<id>` for venues referenced in the configured schedules. Only name, address and "Haftmittelverwendung" are read; the court schedule on that page (other competitions, referee initials) is never parsed.

Not allowed: `nuDokument` PDFs, `teamPortrait` (publishes team officials with phone numbers; team pages are derived from the schedule instead), contact/officials pages ("Spielleiter und
Schiedsrichter-Einteiler", "Kontaktadressen, Hallen …"), `playerPortrait`,
and any other group. Player-level data from these pages is governed by
ADR-005.

## Amendment 2026-12-01: National 26/27 allowlist + scheduled import (v3, change `expand-v3-austria`)

**Status:** accepted by the owner. Replaces the two-group table above for v3 once
`expand-v3-austria` ships; the root `src/importer/` allowlist stays unchanged.

Owner decisions (2026-11-21, knowingly changing this ADR's "no crawling of
unconfigured URLs / operator CLI only" rule for v3):

- Scope: **"Alles voll"** — every group of every configured championship, full data.
- Storage: **"Viele Dateien im Git"** — one JSON per group and per report.
- Import: **"Automatisch (GitHub Action)"** — nightly scheduled run, accepting the
  higher legal risk without written permission from ÖHB/nu.

Owner answers 2026-12-01: User-Agent **"Name + Repo-URL"**, ÖMS 2026 **"Jetzt mit"**,
curated names **"Alle Erwachsenen-Ligen"**.

**Allowlist.** Host `oehb-handball.liga.nu` only. The 13 configured championships
(ÖHB, WHV, NÖHV, HVB, OÖHV, SHV, StHV, KHV, THV, VHV 26/27, ÖMS 2027,
International 2026/27, finished ÖMS 2026): their `leaguePage`,
`groupsGroupingPage` (expanded one level), and for every group discovered from
them the subpages already listed above (group page, Spielplan Gesamt, match
reports, the five player statistics, `groupAndTeams`, `courtInfo`). A group URL
is accepted only if its group id is in the current discovery result for that
championship. Still rejected: unconfigured championships, `regionMeetingFilter`,
login (`hbat-id.liga.nu`), club, person, team-portrait, officials/contact pages,
`nuDokument` PDFs.

**Limits unchanged:** 24 h cache, ≥ 1500 ms between sequential requests, max 2
retries, no login. Incremental: approved reports and venues are never refetched.
`robots.txt` (checked 2026-11-21) disallows only `*.inc` and `*.csi`; neither is
fetched.

**Identification.** User-Agent
`handball-austria-matchcenter-import/1.0 (+https://github.com/Chris-Vahram/handball-austria-matchcenter)`;
no personal contact data.

**Scheduled runs.** `.github/workflows/import.yml` may run the importer nightly.
Kill switch: repository variable `IMPORT_ENABLED` gates the whole job
(job-level `if`); setting it to anything but `true` stops all requests, commits
and issues without a deploy. Recommended: enable only after the owner's wave-2
outreach to nu/ÖHB is sent. If ÖHB or nu object, set `IMPORT_ENABLED=false`
immediately.

**Privacy.** Never-stored list unchanged (contacts, referees/officials,
birthdates, source person IDs, portraits). Removal requests are enforced on
every run via `v3/src/data/removals.json` (hashes only).

## Amendment 2026-12-13: Season archive (v3, change `add-archive-cups-density`)

**Status:** accepted by the owner ("Saison-Archiv … Alles, was nuLiga hat", 2026-12-13).

**Allowlist (archive runs only).** For each season `16/17 … 25/26` (checked 2026-12-13: 14/15 answers 404): the leaguePages of the ten Verbände `<code> yy/yy`, `International 20yy/yy` and `ÖMS 20yy+1`, the grouping pages linked from them and, for discovered groups, the same subpages and parameters as the 2026-12-01 amendment. Archive runs use only that season's list (`createAllowlist(…, archiveChampionships(season))`); the nightly job's allowlist never contains an archive championship (unit test).

**Limits unchanged:** ≥ 1.5 s between sequential requests, max 2 retries, 24 h cache, no login, same User-Agent. Archive runs are **manual only** (`import-archive.yml`, `workflow_dispatch`), share the nightly job's concurrency group and kill switch `IMPORT_ENABLED`, and fetch each finished group once (status ledger per season).

**Privacy.** ADR-005 rules unchanged (youth like adult). Before the first archive import, name-only removal entries and the history/deployment removal steps must exist (operations doc); `verify` covers archive bundles.
