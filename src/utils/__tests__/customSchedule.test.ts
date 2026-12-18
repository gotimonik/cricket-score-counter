import { buildTournamentSchedule, matchFixtures } from "../fixtureSchedule";
import { isLeagueComplete } from "../playoffs";
import { upcomingMatches, type LiveFixturesResponse } from "../tournamentFixtures";

const teams = [
  { id: "a", name: "A" },
  { id: "b", name: "B" },
  { id: "c", name: "C" },
];

const custom = {
  scheduleMode: "custom" as const,
  fixtures: [
    { id: "f1", team1Id: "a", team2Id: "b" },
    { id: "f2", team1Id: "b", team2Id: "c" },
    { id: "f3", team1Id: "a", team2Id: "b" }, // same pair again
  ],
};

describe("saved (custom) schedule", () => {
  it("keeps the organizer's order and numbers, without rounds", () => {
    const s = buildTournamentSchedule(teams, custom);
    expect(s.map((f) => [f.number, f.team1.id, f.team2.id, f.round])).toEqual([
      [1, "a", "b", 0],
      [2, "b", "c", 0],
      [3, "a", "b", 0],
    ]);
  });

  it("falls back to the round-robin when there's no saved schedule", () => {
    expect(buildTournamentSchedule(teams).length).toBe(3);
    expect(buildTournamentSchedule(teams, { scheduleMode: "auto", fixtures: [] }).length).toBe(3);
  });

  it("skips fixtures whose team was removed", () => {
    const s = buildTournamentSchedule(teams.slice(0, 2), custom);
    expect(s.map((f) => f.fixtureId)).toEqual(["f1", "f3"]);
  });

  it("pairs matches by fixture id first, then by teams for older matches", () => {
    const s = buildTournamentSchedule(teams, custom);
    const matches = [
      { id: "old", team1Id: "b", team2Id: "a" }, // no fixtureId: pairs with the first free A v B
      { id: "m3", team1Id: "a", team2Id: "b", fixtureId: "f3" },
    ];
    const played = matchFixtures(s, matches);
    expect(played.get("fx_f3")?.id).toBe("m3");
    expect(played.get("fx_f1")?.id).toBe("old");
    expect(played.has("fx_f2")).toBe(false);
  });

  it("league is complete only when every saved fixture is played", () => {
    const done = (id: string, t1: string, t2: string, fixtureId?: string) => ({
      id,
      team1Id: t1,
      team2Id: t2,
      fixtureId,
      status: "completed",
      stage: "league",
    });
    expect(isLeagueComplete(teams, [], { scheduleMode: "custom", fixtures: [] })).toBe(false);
    expect(isLeagueComplete(teams, [done("1", "a", "b", "f1"), done("2", "b", "c", "f2")], custom)).toBe(false);
    expect(
      isLeagueComplete(teams, [done("1", "a", "b", "f1"), done("2", "b", "c", "f2"), done("3", "a", "b", "f3")], custom),
    ).toBe(true);
  });

  it("the stream overlay lists the saved fixtures still to play", () => {
    const data: LiveFixturesResponse = {
      tournament: { name: "T", logoUrl: "", format: "knockout", ...custom },
      currentMatchId: "x",
      teams: teams.map((t) => ({ ...t, logoUrl: "" })),
      standings: ["a", "b", "c"],
      matches: [
        { id: "m1", team1Id: "a", team2Id: "b", fixtureId: "f1", team1Name: "A", team2Name: "B", status: "completed", stage: "league", playoffSlot: "", winnerTeamId: "a", date: "2026-01-01" },
      ],
    };
    expect(upcomingMatches(data).map((m) => m.label)).toEqual(["Match 2", "Match 3"]);
  });
});
