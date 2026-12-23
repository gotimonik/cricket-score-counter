/** Groups in the league stage: teams only play their own group, each with its own points table. */
export type TournamentGroup = { id: string; name: string; teamIds: string[] };

export const MAX_GROUPS = 8;

/** Groups of teams still in the tournament; fewer than two groups means one table for everyone. */
export const activeGroups = (
  teams: readonly { id: string }[],
  groups?: readonly TournamentGroup[] | null,
): TournamentGroup[] => {
  if (!groups || groups.length < 2) return [];
  const here = new Set(teams.map((t) => t.id));
  return groups.map((g) => ({ ...g, teamIds: g.teamIds.filter((id) => here.has(id)) }));
};

/** The name of the group both teams are in, or "". */
export const sharedGroup = (groups: readonly TournamentGroup[], team1Id: string, team2Id: string): string =>
  groups.find((g) => g.teamIds.includes(team1Id) && g.teamIds.includes(team2Id))?.name ?? "";

export const groupLetterName = (index: number) => `Group ${String.fromCharCode(65 + index)}`;

/** Deals teams out like cards (A B C, C B A, ...), so every group has the same number, give or take one. */
export const dealIntoGroups = (teamIds: readonly string[], count: number): string[][] => {
  const result: string[][] = Array.from({ length: count }, () => []);
  teamIds.forEach((id, i) => {
    const round = Math.floor(i / count);
    const at = i % count;
    result[round % 2 ? count - 1 - at : at].push(id);
  });
  return result;
};

/** Splits points-table rows (already in order) into one table per group, plus the teams not in a group. */
export const tablesByGroup = <R extends { teamId: string }>(
  rows: readonly R[],
  groups: readonly TournamentGroup[],
): Array<{ name: string; rows: R[] }> => {
  if (!groups.length) return [{ name: "", rows: [...rows] }];
  const tables = groups.map((g) => ({ name: g.name, rows: rows.filter((r) => g.teamIds.includes(r.teamId)) }));
  const rest = rows.filter((r) => !groups.some((g) => g.teamIds.includes(r.teamId)));
  return rest.length ? [...tables, { name: "Not in a group", rows: rest }] : tables;
};
