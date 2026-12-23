import { orderTable } from "../tableOrder";

const row = (teamId: string, points: number, won: number, netRunRate: number) => ({ teamId, teamName: teamId, points, won, netRunRate });
const beat = (winner: string, loser: string, stage = "league") => ({ team1Id: loser, team2Id: winner, winnerTeamId: winner, status: "completed", stage });
const order = (...args: Parameters<typeof orderTable>) => orderTable(...args).map((r) => r.teamId).join("");

test("points, then wins, then net run rate", () => {
  expect(order([row("a", 4, 1, 3), row("b", 4, 2, -1), row("c", 4, 2, 0.5), row("d", 6, 3, -2)], [])).toBe("dcba");
});

test("still level: the match between them, not a knockout match", () => {
  const rows = [row("a", 4, 2, 1), row("b", 4, 2, 1)];
  expect(order(rows, [])).toBe("ab");
  expect(order(rows, [beat("b", "a")])).toBe("ba");
  expect(order(rows, [beat("b", "a", "semi_final")])).toBe("ab");
});
