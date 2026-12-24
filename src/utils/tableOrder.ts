import { isPlayoffMatch } from "./playoffs";

type Row = { teamId: string; teamName: string; points: number; won: number; netRunRate: number };
type Played = { team1Id: string; team2Id: string; winnerTeamId?: string; status: string; stage?: string };

/** Above a points table: how teams level on points are split, and what a result is worth when it isn't 2 and 1. */
export const tableRules = (test: boolean): string =>
  test
    ? "A win is 12 points, a tie 6 and a draw 4. Sorted by points, then wins, then runs per wicket."
    : "Sorted by points, then wins, then net run rate.";

/** Test matches have no net run rate: the server keeps runs per wicket in its place. */
export const rateColumn = (test: boolean) =>
  test
    ? { label: "R/W", title: "Runs per wicket: made for each wicket lost, minus given for each wicket taken" }
    : { label: "NRR", title: "Net run rate" };

/**
 * Points table order as in ICC playing conditions: points, then most wins,
 * then net run rate, then the matches between the teams that are level.
 * The backend's utils/pointsTable.ts sorts the same way.
 */
export const orderTable = <R extends Row>(rows: readonly R[], matches: readonly Played[]): R[] => {
  const level = (a: R, b: R) => b.points - a.points || b.won - a.won || b.netRunRate - a.netRunRate;
  const winsAgainst = (row: R, others: R[]) => {
    const ids = new Set(others.map((r) => r.teamId));
    return matches.filter(
      (m) => m.status === "completed" && !isPlayoffMatch(m) && m.winnerTeamId === row.teamId && ids.has(m.team1Id) && ids.has(m.team2Id),
    ).length;
  };
  return [...rows].sort((a, b) => {
    const diff = level(a, b);
    if (diff) return diff;
    const tied = rows.filter((r) => level(r, a) === 0);
    return winsAgainst(b, tied) - winsAgainst(a, tied) || a.teamName.localeCompare(b.teamName);
  });
};
