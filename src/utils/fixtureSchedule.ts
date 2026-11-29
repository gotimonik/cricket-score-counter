/**
 * Builds a fixed, numbered round-robin fixture list for a tournament so the
 * organiser and the public page show the same "Match 1, Match 2, ..." order.
 *
 * Uses the circle method: team order is the registration order (by id), the first
 * team stays put and the rest rotate each round. Within a round no team plays
 * twice, so teams get a rest between games instead of one team playing all
 * of its fixtures back to back. With an odd number of teams one team sits
 * out each round (a bye).
 *
 * The order only depends on the teams' registration order, so adding a team
 * reshuffles fixtures that haven't been played yet; played ones are matched
 * back to their pairing by team ids.
 */

export const fixtureKey = (team1Id: string, team2Id: string) =>
  [team1Id, team2Id].sort().join("__");

export type ScheduleTeam = { id: string };

export type ScheduledFixture<T extends ScheduleTeam> = {
  key: string;
  /** 1-based match number across the whole tournament. */
  number: number;
  /** 1-based round number. */
  round: number;
  team1: T;
  team2: T;
};

export function buildRoundRobinSchedule<T extends ScheduleTeam>(
  teams: readonly T[],
): ScheduledFixture<T>[] {
  if (teams.length < 2) return [];

  // APIs return teams sorted by points, which changes as results come in.
  // Mongo ObjectIds start with a creation timestamp, so sorting by id gives a
  // stable registration order that doesn't reshuffle the schedule mid-event.
  const slots: Array<T | null> = [...teams].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  if (slots.length % 2 === 1) slots.push(null); // bye

  const n = slots.length;
  const rounds = n - 1;
  const half = n / 2;
  const fixtures: ScheduledFixture<T>[] = [];
  let rotation = slots.slice(1);

  for (let round = 0; round < rounds; round += 1) {
    const current = [slots[0], ...rotation];
    const roundPairs: Array<[T, T]> = [];
    for (let i = 0; i < half; i += 1) {
      const a = current[i];
      const b = current[n - 1 - i];
      if (!a || !b) continue;
      // Alternate who is listed first so the fixed team isn't always team 1.
      roundPairs.push((round + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    // Avoid a team playing the last match of one round and the first of the
    // next: start the round with a pair that sat out the previous match.
    const previous = fixtures[fixtures.length - 1];
    if (previous) {
      const busy = new Set([previous.team1.id, previous.team2.id]);
      const freeIndex = roundPairs.findIndex(([x, y]) => !busy.has(x.id) && !busy.has(y.id));
      if (freeIndex > 0) roundPairs.unshift(...roundPairs.splice(freeIndex, 1));
    }
    for (const [team1, team2] of roundPairs) {
      fixtures.push({
        key: fixtureKey(team1.id, team2.id),
        number: fixtures.length + 1,
        round: round + 1,
        team1,
        team2,
      });
    }
    // Rotate everyone except the fixed first team one place clockwise.
    rotation = [rotation[rotation.length - 1], ...rotation.slice(0, -1)];
  }

  return fixtures;
}
