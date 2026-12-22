import { describe, expect, it } from "vitest";
import { getDataset } from "../data";
import type { Match } from "../domain/schema";
import { breakNote, roundFromParam, roundParam } from "./rounds";

const base = getDataset("hla-challenge-west")!.matches[0];
const match = (round: number, date: string, played = false, stage?: string): Match => ({
  ...base, number: round, round, date, stage: stage ?? null, status: played ? "played" : "scheduled", score: played ? { home: 30, away: 25 } : null
});

describe("breakNote (improve-v3-orientation, design 6)", () => {
  const season = [match(13, "2026-12-05", true), match(14, "2026-12-12", true), match(15, "2027-02-06"), match(15, "2027-02-05"), match(16, "2027-02-13")];

  it("winter break: first date of the next Runde and the last Runde with results", () => {
    expect(breakNote(season, "2026-12-22")).toEqual({ from: "2027-02-05", lastRound: 14 });
  });

  it("starts at 11 days, not at 10", () => {
    expect(breakNote(season, "2027-01-25")).not.toBeNull();
    expect(breakNote(season, "2027-01-26")).toBeNull();
    expect(breakNote(season, "2027-02-05")).toBeNull();
  });

  it("none before the season (no earlier results) and none after it", () => {
    expect(breakNote([match(1, "2026-09-05"), match(2, "2026-09-12")], "2026-08-01")).toBeNull();
    expect(breakNote([match(1, "2026-09-05", true), match(2, "2026-09-12", true)], "2026-12-22")).toBeNull();
    expect(breakNote([], "2026-12-22")).toBeNull();
  });

  it("a later Runde with a match played early is no earlier result", () => {
    expect(breakNote([match(1, "2026-10-02"), match(20, "2026-09-05", true)], "2026-09-10")).toBeNull();
    expect(breakNote([...season, match(20, "2026-10-24", true)], "2026-12-22")?.lastRound).toBe(14);
  });

  it("none when the current Runde has started: its postponed rest is not the next Runde", () => {
    // Runde 14 played except one match moved to February, before Runde 15.
    expect(breakNote([...season, match(14, "2027-02-03")], "2026-12-22")).toBeNull();
    // Same with a past match still waiting for its result.
    expect(breakNote([match(1, "2026-12-05", true), match(2, "2026-12-20"), match(2, "2027-02-03")], "2026-12-22")).toBeNull();
  });

  it("a postponed match of an earlier Runde does not hide the break", () => {
    expect(breakNote([...season, match(14, "2027-02-10")], "2026-12-22")).toEqual({ from: "2027-02-05", lastRound: 14 });
  });

  it("works on cup stages", () => {
    expect(breakNote([match(1, "2026-10-11", true, "1. Runde"), match(2, "2027-02-10", false, "Achtelfinale")], "2026-12-22")).toEqual({ from: "2027-02-10", lastRound: 1 });
  });
});

it("`alle` is reserved for the whole season, even for a stage of that name", () => {
  const cup = [match(1, "2026-10-11", true, "Alle"), match(2, "2026-11-11", true, "Finale")];
  expect(roundFromParam(cup, "alle")).toBeNull();
  expect(roundFromParam(cup, roundParam(cup, 1))).toBe(1);
});
