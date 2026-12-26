import { getWinningSummaryFromSnapshot } from "../completedMatches";

const chase = (allOutAt?: Record<string, number>) =>
  getWinningSummaryFromSnapshot(
    {
      teams: ["Tigers", "Lions"], targetScore: 5, totalBalls: 12, winningTeam: "Lions", playerRosterByTeam: { Tigers: [], Lions: [] }, allOutAt,
      recentEventsByTeams: { Tigers: { 0: [{ type: "run", value: 4 }] }, Lions: { 0: [{ type: "wicket", value: 0 }, { type: "run", value: 6 }] } },
    } as any,
    "Lions",
  ).resultText;

test("won by wickets counts from the team's own size", () => {
  expect(chase({ Tigers: 5, Lions: 3 })).toBe("Lions won by 2 wickets");
  expect(chase()).toBe("Lions won by 9 wickets");
});
