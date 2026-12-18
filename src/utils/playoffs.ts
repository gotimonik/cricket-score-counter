import { buildTournamentSchedule, matchFixtures, type SavedSchedule } from "./fixtureSchedule";

/**
 * Semi-finals and final, decided from the league points table.
 *
 * 4+ teams: SF1 = 1st v 4th, SF2 = 2nd v 3rd, Final = the two SF winners.
 * 3 teams:  Final = 1st v 2nd.
 * Fewer:    no playoffs.
 *
 * Shared by the organizer page and the public page so both show the same
 * plan. Until the league is finished, slots show seed placeholders ("1st",
 * "Winner SF1"); once it is, the real teams fill in. A playoff that has been
 * started keeps whatever teams it was started with.
 */

export type PlayoffSlotId = "SF1" | "SF2" | "F";
export type PlayoffStage = "semi_final" | "final";

export type PlayoffMatchLike = {
  id: string;
  team1Id: string;
  team2Id: string;
  status: string;
  stage?: string;
  playoffSlot?: string;
  winnerTeamId?: string;
  fixtureId?: string;
};

export type PlayoffTeamLike = { id: string; name: string };

export type PlayoffSlotPlan<T extends PlayoffTeamLike, M extends PlayoffMatchLike> = {
  slot: PlayoffSlotId;
  stage: PlayoffStage;
  /** "Semi-final 1", "Semi-final 2", "Final" */
  label: string;
  /** What decides each side, e.g. "1st" / "Winner SF1". */
  seed1: string;
  seed2: string;
  team1?: T;
  team2?: T;
  /** The latest match played (or being played) in this slot. */
  match?: M;
  /** Both teams are known, so the organizer can start it. */
  ready: boolean;
};

export const isPlayoffMatch = (m: { stage?: string }) =>
  m.stage === "semi_final" || m.stage === "final";

export const playoffLabel = (slot?: string) =>
  slot === "SF1" ? "Semi-final 1" : slot === "SF2" ? "Semi-final 2" : slot === "F" ? "Final" : "";

/** Every league fixture (saved or automatic) has a completed league match. */
export const isLeagueComplete = (
  teams: readonly PlayoffTeamLike[],
  matches: readonly PlayoffMatchLike[],
  schedule?: SavedSchedule | null,
) => {
  if (teams.length < 2) return false;
  const fixtures = buildTournamentSchedule(teams, schedule);
  // An empty saved schedule isn't a finished league.
  if (fixtures.length === 0) return false;
  const completed = matches.filter((m) => !isPlayoffMatch(m) && m.status === "completed");
  const played = matchFixtures(fixtures, completed);
  return fixtures.every((f) => played.has(f.key));
};

export function buildPlayoffPlan<T extends PlayoffTeamLike, M extends PlayoffMatchLike>(
  teams: readonly T[],
  /** Team ids in points-table order (1st first). */
  standings: readonly string[],
  matches: readonly M[],
  schedule?: SavedSchedule | null,
): PlayoffSlotPlan<T, M>[] {
  if (teams.length < 3) return [];
  const byId = new Map(teams.map((t) => [t.id, t]));
  const leagueDone = isLeagueComplete(teams, matches, schedule);
  const seed = (rank: number) => (leagueDone ? byId.get(standings[rank - 1] ?? "") : undefined);
  const slotMatch = (slot: PlayoffSlotId) => {
    const inSlot = matches.filter((m) => m.playoffSlot === slot);
    // Prefer an in-progress or completed one over an abandoned scheduled one.
    return (
      inSlot.find((m) => m.status === "in_progress") ??
      inSlot.find((m) => m.status === "completed") ??
      inSlot[0]
    );
  };
  const winnerOf = (m?: M) => (m?.status === "completed" && m.winnerTeamId ? byId.get(m.winnerTeamId) : undefined);

  const make = (
    slot: PlayoffSlotId,
    seed1: string,
    seed2: string,
    default1?: T,
    default2?: T,
  ): PlayoffSlotPlan<T, M> => {
    const match = slotMatch(slot);
    const team1 = match ? byId.get(match.team1Id) ?? default1 : default1;
    const team2 = match ? byId.get(match.team2Id) ?? default2 : default2;
    return {
      slot,
      stage: slot === "F" ? "final" : "semi_final",
      label: playoffLabel(slot),
      seed1,
      seed2,
      team1,
      team2,
      match,
      ready: Boolean(team1 && team2 && team1.id !== team2.id),
    };
  };

  if (teams.length === 3) {
    return [make("F", "1st", "2nd", seed(1), seed(2))];
  }

  const sf1 = make("SF1", "1st", "4th", seed(1), seed(4));
  const sf2 = make("SF2", "2nd", "3rd", seed(2), seed(3));
  return [sf1, sf2, make("F", "Winner SF1", "Winner SF2", winnerOf(sf1.match), winnerOf(sf2.match))];
}
