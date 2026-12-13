import { z } from "zod";

const count = z.number().int().min(0);
const score = z.object({ home: count, away: count }).strict();

export const standingRowSchema = z.object({
  rank: z.number().int().min(1),
  team: z.string().min(1),
  played: count, won: count, drawn: count, lost: count,
  // null: the table has no goals columns (HNDBL3BEAT groups, 2026-12-09).
  goalsFor: count.nullable(), goalsAgainst: count.nullable(), goalDiff: z.number().int().nullable(),
  points: count
}).strict();

export const matchSchema = z.object({
  number: z.number().int().min(1),
  round: z.number().int().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  venue: z.string().nullable(),
  venueId: z.string().regex(/^\d+$/).nullable(),
  home: z.string().min(1),
  away: z.string().min(1),
  status: z.enum(["played", "scheduled"]),
  score: score.nullable(),
  halftime: score.nullable(),
  reportId: z.string().regex(/^\d+$/).nullable(),
  reportApproved: z.boolean().nullable(),
  note: z.enum(["verlegt", "Heimrecht getauscht"]).nullable(),
  /** nuLiga's schedule section ("2. Runde", "Achtelfinale", "Finale"); null for leagues without sections. */
  stage: z.string().min(1).nullable().default(null)
}).strict();

export const reportPlayerSchema = z.object({
  shirt: z.string().min(1).max(3),
  name: z.string().min(1),
  goals: count,
  sevenMGoals: count,
  sevenMAttempts: count,
  yellow: count,
  twoMin: count,
  disqualified: z.boolean()
}).strict();

export const reportTeamSchema = z.object({
  name: z.string().min(1),
  players: z.array(reportPlayerSchema),
  totals: z.object({ sevenMAttempts: count, sevenMGoals: count, twoMin: count, yellow: count, timeouts: count, disqualifications: count }).strict()
}).strict();

export const timelineEventSchema = z.object({
  minute: z.string().regex(/^\d{1,2}:\d{2}$/),
  side: z.enum(["home", "away"]),
  score: score.nullable(),
  type: z.enum(["Tor", "7m-Tor", "7m vergeben", "Verwarnung", "2 Minuten", "Disqualifikation", "Disqualifikation mit Bericht"]),
  shirt: z.string().max(3).nullable(),
  name: z.string().nullable()
}).strict();

export const venueSchema = z.object({
  id: z.string().regex(/^\d+$/),
  name: z.string().min(1),
  address: z.array(z.string().min(1)).max(4),
  resin: z.string().nullable()
}).strict();

export const reportSchema = z.object({
  id: z.string().regex(/^\d+$/),
  number: z.number().int().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  venue: z.string().nullable(),
  approved: z.boolean(),
  score: score,
  halftime: score.nullable(),
  home: reportTeamSchema,
  away: reportTeamSchema,
  timeline: z.array(timelineEventSchema)
}).strict();

export const statRowSchema = z.object({
  rank: z.number().int().min(1),
  name: z.string().min(1),
  club: z.string().min(1),
  team: z.string().min(1),
  value: count,
  games: count.nullable(),
  attempts: count.nullable(),
  perGame: z.number().min(0).nullable()
}).strict();

export const teamStatsSchema = z.object({
  name: z.string().min(1),
  games: count,
  scheduled: count,
  goals: count,
  sevenMAttempts: count,
  sevenMGoals: count,
  twoMin: count,
  yellow: count,
  red: count,
  spectators: count.nullable(),
  homeWins: count,
  awayWins: count,
  draws: count
}).strict();

export const datasetSchema = z.object({
  competitionId: z.string().min(1),
  source: z.object({ urls: z.array(z.url()).min(1), importedAt: z.iso.datetime() }).strict(),
  standings: z.array(standingRowSchema),
  matches: z.array(matchSchema),
  reports: z.record(z.string(), reportSchema),
  stats: z.record(z.string(), z.array(statRowSchema)),
  groupStats: z.object({ group: teamStatsSchema, teams: z.array(teamStatsSchema) }).strict().nullable(),
  venues: z.record(z.string(), venueSchema)
}).strict();

/*
 * expand-v3-austria layout: snapshots/<slug>/group.json + reports/<meeting>.json, shared
 * venues.json, index.json. Groups without a table or schedule (youth tournament days)
 * have empty arrays, never missing fields.
 */
export const groupFileSchema = z.object({
  /** Time the content last changed; unchanged groups keep it so their file stays byte-identical. */
  source: z.object({ urls: z.array(z.url()).min(1), importedAt: z.iso.datetime() }).strict(),
  standings: z.array(standingRowSchema),
  matches: z.array(matchSchema),
  stats: z.record(z.string(), z.array(statRowSchema)),
  groupStats: z.object({ group: teamStatsSchema, teams: z.array(teamStatsSchema) }).strict().nullable()
}).strict();

export const venuesFileSchema = z.record(z.string(), venueSchema);

export const indexEntrySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  championship: z.string().min(1),
  verband: z.string().min(1),
  heading: z.string().min(1),
  grouping: z.string().nullable(),
  /** Short name (phone): curated or nuLiga name without sponsor suffix. */
  name: z.string().min(1),
  /** Long name (desktop): curated or full nuLiga name. */
  fullName: z.string().min(1),
  nuligaName: z.string().min(1),
  season: z.string().min(1),
  phase: z.string().nullable(),
  round: count,
  rounds: count,
  /** Current knockout stage name ("Achtelfinale"); null for numbered rounds. */
  roundName: z.string().nullable().default(null),
  leader: z.string().nullable(),
  teams: z.array(z.string().min(1)),
  hasTable: z.boolean(),
  hasStats: z.boolean(),
  importedAt: z.iso.datetime(),
  /** Last successful import run for this group (drives "Stand"/"veraltet"). */
  checkedAt: z.iso.datetime(),
  /** Finished earlier season, served from a gzip bundle (add-archive-cups-density). */
  archived: z.boolean().default(false)
}).strict();
export const indexFileSchema = z.array(indexEntrySchema);

/** search.json: teams (with Verein aliases from the rankings) and ranked players of every Bewerb. */
export const searchFileSchema = z.object({
  teams: z.array(z.object({ team: z.string().min(1), slug: z.string().min(1), aliases: z.array(z.string()) }).strict()),
  players: z.array(z.object({ name: z.string().min(1), team: z.string().min(1), slug: z.string().min(1) }).strict())
}).strict();

/** venue-matches.json: venue id → matches played there (Bewerb slug + match number). */
export const venueMatchesFileSchema = z.record(z.string(), z.array(z.object({ slug: z.string().min(1), number: z.number().int().min(1) }).strict()));

export type GroupFile = z.infer<typeof groupFileSchema>;
export type SearchFile = z.infer<typeof searchFileSchema>;
export type IndexEntry = z.infer<typeof indexEntrySchema>;
export type StandingRow = z.infer<typeof standingRowSchema>;
export type Match = z.infer<typeof matchSchema>;
export type Report = z.infer<typeof reportSchema>;
export type ReportTeam = z.infer<typeof reportTeamSchema>;
export type StatRow = z.infer<typeof statRowSchema>;
export type Dataset = z.infer<typeof datasetSchema>;
export type TeamStats = z.infer<typeof teamStatsSchema>;
export type Venue = z.infer<typeof venueSchema>;
export type TimelineEvent = z.infer<typeof timelineEventSchema>;
