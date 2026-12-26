// A match without player names: how many play in each team, and so how many
// wickets end an innings (`ScoreState.allOutAt`). With names, the player list
// decides and `allOutAt` isn't set.
export const MIN_TEAM_SIZE = 2;
export const MAX_TEAM_SIZE = 30;
/** Older matches never asked: eleven a side. */
export const DEFAULT_ALL_OUT = 10;

const KEY = "csc-last-team-sizes";

export const isTeamSize = (size: unknown): size is number =>
  Number.isInteger(size) && (size as number) >= MIN_TEAM_SIZE && (size as number) <= MAX_TEAM_SIZE;

/** One batter can't bat alone, unless the last batter may. */
export const wicketsForSize = (size: number, lastBatsAlone: boolean): number => (lastBatsAlone ? size : size - 1);

/** The last match's numbers: most people play with the same group. */
export const lastTeamSizes = (): [number, number] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (Array.isArray(saved) && isTeamSize(saved[0]) && isTeamSize(saved[1])) return [saved[0], saved[1]];
  } catch {
    // ignore invalid local data
  }
  return [11, 11];
};
export const rememberTeamSizes = (sizes: [number, number]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(sizes));
  } catch {
    // ignore storage failures
  }
};
