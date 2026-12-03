import { upcomingMatches, type LiveFixturesResponse } from "../tournamentFixtures";

// Ids sort in registration order (a < b < c < d).
const teams = [
  { id: "a", name: "Tigers", logoUrl: "" },
  { id: "b", name: "Lions", logoUrl: "" },
  { id: "c", name: "Eagles", logoUrl: "" },
  { id: "d", name: "Hawks", logoUrl: "" },
];
const base = (matches: LiveFixturesResponse["matches"]): LiveFixturesResponse => ({
  tournament: { name: "Cup", logoUrl: "", format: "league" },
  currentMatchId: "m1",
  teams,
  standings: ["a", "b", "c", "d"],
  matches,
});
const match = (id: string, t1: string, t2: string, status: string, extra: Partial<LiveFixturesResponse["matches"][number]> = {}) => ({
  id, team1Id: t1, team2Id: t2, team1Name: "", team2Name: "", status, stage: "league", playoffSlot: "", winnerTeamId: "", date: "2026-12-01T10:00:00Z", ...extra,
});
const sideName = (s: { name?: string; seed?: string }) => ("name" in s ? s.name : s.seed);

test("league fixtures in playing order, then the playoffs with seeds", () => {
  const list = upcomingMatches(base([]));
  expect(list.map((m) => m.label)).toEqual([
    "Match 1", "Match 2", "Match 3", "Match 4", "Match 5", "Match 6", "Semi-final 1", "Semi-final 2", "Final",
  ]);
  const sf1 = list.find((m) => m.label === "Semi-final 1")!;
  expect([sideName(sf1.team1), sideName(sf1.team2)]).toEqual(["1st", "4th"]);
});

test("matches started or finished drop out; their numbers stay", () => {
  const all = upcomingMatches(base([]));
  const first = all[0];
  const ids = (s: typeof first.team1) => ("name" in s ? teams.find((t) => t.name === s.name)!.id : "");
  const played = match("m0", ids(first.team1), ids(first.team2), "completed");
  const second = all[1];
  const live = match("m1", ids(second.team1), ids(second.team2), "in_progress");
  const list = upcomingMatches(base([played, live]));
  expect(list[0].label).toBe("Match 3");
  expect(list.some((m) => m.label === "Match 1" || m.label === "Match 2")).toBe(false);
});

test("knockout tournaments have no league playoffs; no data, no list", () => {
  const ko = { ...base([]), tournament: { name: "KO", logoUrl: "", format: "knockout" } };
  expect(upcomingMatches(ko).some((m) => m.label === "Final")).toBe(false);
  expect(upcomingMatches(null)).toEqual([]);
});
