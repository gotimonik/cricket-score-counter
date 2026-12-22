import type { TournamentTeam } from "../types/tournament";

/**
 * Playing team for one tournament match, picked from a bigger squad. Any
 * size works (11, 12, 8...): the innings ends when one batter is left, and
 * only picked players count as having played.
 */
export const MIN_PLAYING = 2;
/** Squads up to this size play as a whole unless the organizer changes it. */
const USUAL_SIZE = 11;

type Squad = Pick<TournamentTeam, "players" | "defaultLineup">;

/** The saved default, else everyone in a small squad, else nobody yet. */
export const initialLineup = (team: Squad): string[] => {
  const ids = team.players.map((player) => player.id);
  const saved = ids.filter((id) => team.defaultLineup?.includes(id));
  if (saved.length >= MIN_PLAYING) return saved;
  return ids.length <= USUAL_SIZE ? ids : [];
};

/** Picked ids → names, in squad order. */
export const pickedNames = (team: Squad, ids: string[]): string[] =>
  team.players.filter((player) => ids.includes(player.id)).map((player) => player.name);

/** Names for a match already started: its own team, or the whole squad (older matches). */
export const playingNames = (team: Squad | undefined, lineup: string[] | undefined): string[] =>
  lineup?.length ? lineup : (team?.players ?? []).map((player) => player.name);

export const isDefaultLineup = (team: Squad, ids: string[]): boolean => {
  const saved = team.players.filter((player) => team.defaultLineup?.includes(player.id));
  return saved.length > 0 && saved.length === ids.length && saved.every((player) => ids.includes(player.id));
};

/** Worth offering "use every match": not the default already, nor simply the whole small squad. */
export const canKeepLineup = (team: Squad, ids: string[]): boolean =>
  ids.length >= MIN_PLAYING &&
  !isDefaultLineup(team, ids) &&
  (Boolean(team.defaultLineup?.length) || ids.length < team.players.length || team.players.length > USUAL_SIZE);
