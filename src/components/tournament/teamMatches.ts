import { isPlayoffMatch, playoffLabel } from "../../utils/playoffs";

type Match = Parameters<typeof isPlayoffMatch>[0] & {
  id: string;
  team1Id: string;
  team2Id: string;
  team1Name: string;
  team2Name: string;
  status: string;
  playoffSlot?: string;
  winnerTeamId?: string;
  resultText?: string;
};
type Fixture = { key: string; number?: number; status?: string; team1: { id: string; name: string }; team2: { id: string; name: string } };

export interface TeamMatchRow {
  key: string;
  opponentId: string;
  opponent: string;
  /** "Final", "Match 3". */
  label: string;
  /** "Lions won by 12 runs"; empty before the match. */
  result: string;
  state: "live" | "won" | "lost" | "even" | "next";
}

/** One team's matches in a tournament: the one on now, those finished, then those to come. */
export const teamMatches = (teamId: string, matches: readonly Match[], upcoming: readonly Fixture[]): TeamMatchRow[] => {
  const played = matches
    .filter((m) => (m.team1Id === teamId || m.team2Id === teamId) && (m.status === "in_progress" || m.status === "completed"))
    .map((m): TeamMatchRow => {
      const first = m.team1Id === teamId;
      return {
        key: m.id,
        opponentId: first ? m.team2Id : m.team1Id,
        opponent: first ? m.team2Name : m.team1Name,
        label: m.playoffSlot ? playoffLabel(m.playoffSlot) : "",
        result: m.status === "completed" ? m.resultText || "Completed" : "Live now",
        state: m.status === "in_progress" ? "live" : !m.winnerTeamId ? "even" : m.winnerTeamId === teamId ? "won" : "lost",
      };
    });
  const next = upcoming
    .filter((f) => f.status !== "in_progress" && (f.team1.id === teamId || f.team2.id === teamId))
    .map((f): TeamMatchRow => {
      const other = f.team1.id === teamId ? f.team2 : f.team1;
      return { key: f.key, opponentId: other.id, opponent: other.name, label: f.number ? `Match ${f.number}` : "", result: "", state: "next" };
    });
  return [...played.filter((m) => m.state === "live"), ...played.filter((m) => m.state !== "live"), ...next];
};
