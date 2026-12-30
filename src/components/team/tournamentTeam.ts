import type { TournamentMatch, TournamentTeam } from "../../types/tournament";

const key = (name: string) => name.trim().toLowerCase();

/**
 * Who has played for a team, by lower-case name; null while it has not started
 * a match. Scorecards are kept by team and player name, so from then on the
 * team's name and these players' names have to stay as they are.
 */
export const playedFor = (team: TournamentTeam, matches: TournamentMatch[]): Set<string> | null => {
  const own = matches.filter((m) => (m.status === "in_progress" || m.status === "completed") && (m.team1Id === team.id || m.team2Id === team.id));
  if (!own.length) return null;
  return new Set(
    own.flatMap((m) => {
      const lineup = m.team1Id === team.id ? m.team1Lineup : m.team2Lineup;
      // Older matches don't say who played: the whole squad did.
      return (lineup?.length ? lineup : team.players.map((p) => p.name)).map(key);
    }),
  );
};
