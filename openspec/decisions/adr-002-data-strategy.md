# ADR-002: Data Integration Strategy

## Status

Proposed

## Decision

Use manually curated, validated public sports data for MVP. Introduce a
replaceable adapter interface. Require an approved official source or written
permission before productive synchronization.

## Rationale

This enables UI/UX progress without creating an unapproved scraping dependency.
Source provenance stays visible and future integration remains isolated.

## Alternatives Considered

- Immediate scraping: rejected until legal and organizational review.
- Pure synthetic fixtures: rejected because a small real sample improves pilot
  credibility and has been explicitly allowed.

## Note 2026-12-01 (v3, `expand-v3-austria`)

For v3 the owner chose a scheduled, automated import of all public nuLiga AT
groups (ADR-004 amendment 2026-12-01) without an approved official source or
written permission. The preference order above (official API > export/widget >
authorized nuPortalRS > written permission) still applies: when any of them
becomes available, it replaces the HTML import.
