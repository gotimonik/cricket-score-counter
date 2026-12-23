import TournamentService from "../../services/TournamentService";
import type { SavedPlayerTeam } from "../../types/playerTeam";
import type { TournamentRecord } from "../../types/tournament";

const key = (name: string) => name.trim().toLowerCase();

/** Same name, or the same players under another name. */
export const isInTournament = (team: SavedPlayerTeam, tournament: Pick<TournamentRecord, "teams">) => {
  const ids = team.players.map((p) => p.playerId).filter(Boolean);
  return (tournament.teams ?? []).some((other) => {
    if (key(other.name) === key(team.name)) return true;
    const theirs = new Set((other.players ?? []).map((p) => p.playerId).filter(Boolean));
    return ids.length > 0 && theirs.size > 0 && ids.every((id) => theirs.has(id));
  });
};

/** Puts a saved team, with its players, into a tournament. */
export const joinTournament = async (team: SavedPlayerTeam, tournament: Pick<TournamentRecord, "id" | "teamSetup">) => {
  const captain = team.players.find((p) => key(p.role ?? "") === "captain") ?? team.players[0];
  const players = team.players.map((p) => ({
    playerId: p.playerId,
    username: p.username,
    name: p.name,
    role: p.role ?? "",
    contactNumber: p.contactNumber ?? "",
  }));
  await TournamentService.addTeam(tournament.id, {
    sourceTeamId: team.id,
    name: team.name,
    logoUrl: team.logoUrl ?? "",
    captainName: team.captainName || captain?.name || "",
    contactNumber: team.contactNumber || captain?.contactNumber || players.find((p) => p.contactNumber)?.contactNumber || "",
    players,
  });
  if (tournament.teamSetup !== "players") return;
  // "Start with players": they belong on its player list as well. The team is
  // in already, so a problem here must not look like it failed.
  try {
    const { playerPool } = await TournamentService.getTournament(tournament.id);
    const known = new Set(playerPool.flatMap((p) => [p.playerId ?? "", key(p.name)]));
    const missing = players.filter((p) => !known.has(p.playerId) && !known.has(key(p.name)));
    if (missing.length) {
      const asListed = missing.map((p) => (["captain", "vice captain"].includes(key(p.role)) ? { ...p, role: "" } : p));
      await TournamentService.updatePlayerPool(tournament.id, [...playerPool, ...asListed]);
    }
  } catch {
    // The organizer can still add them to the list by hand.
  }
};
