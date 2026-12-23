import { isPlayoffMatch } from "./playoffs";

type Row = { teamId: string; teamName: string; points: number; won: number; netRunRate: number };
type Played = { team1Id: string; team2Id: string; winnerTeamId?: string; status: string; stage?: string };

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
