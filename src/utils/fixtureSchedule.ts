import type { KnockoutTime, MatchSlot } from "./matchSlots";
import { activeGroups, sharedGroup, type TournamentGroup } from "./tournamentGroups";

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

/**
 * With groups: everyone plays the others in their own group. The groups take
 * turns (A, B, A, B, ...), so teams get a rest between matches.
 */
export function buildLeagueSchedule<T extends ScheduleTeam>(
  teams: readonly T[],
  groups?: readonly TournamentGroup[] | null,
): ScheduledFixture<T>[] {
  const active = activeGroups(teams, groups);
  if (!active.length) return buildRoundRobinSchedule(teams);
  const perGroup = active.map((g) => buildRoundRobinSchedule(teams.filter((t) => g.teamIds.includes(t.id))));
  const list: ScheduledFixture<T>[] = [];
  const rounds = Math.max(0, ...perGroup.flat().map((f) => f.round));
  for (let round = 1; round <= rounds; round += 1) {
    const now = perGroup.map((fixtures) => fixtures.filter((f) => f.round === round));
    for (let i = 0; now.some((fixtures) => fixtures[i]); i += 1) {
      now.forEach((fixtures) => fixtures[i] && list.push(fixtures[i]));
    }
  }
  return list.map((f, i) => ({ ...f, number: i + 1 }));
}

/** A tournament's saved schedule (from the API); missing means "auto". */
export type SavedSchedule = {
  scheduleMode?: "auto" | "custom";
  fixtures?: ReadonlyArray<{ id: string; team1Id: string; team2Id: string } & MatchSlot>;
  groups?: readonly TournamentGroup[];
  /** Days and times of the knockouts. */
  knockoutTimes?: readonly KnockoutTime[];
  /** Teams that go to the knockouts (0, 2, 4, 8); null or missing: see knockoutSize(). */
  knockoutTeams?: number | null;
};

export type TournamentFixtureSlot<T extends ScheduleTeam> = ScheduledFixture<T> & MatchSlot & {
  /** The saved fixture's id (custom schedule only). */
  fixtureId?: string;
  /** fixtureKey of the two teams, also for saved fixtures. */
  pairKey: string;
  /** "Group A" when both teams are in it, else "". */
  group: string;
};

/**
 * The league fixtures in playing order: the organizer's saved list for a
 * custom schedule, otherwise the automatic round-robin. Saved fixtures whose
 * team has been removed are left out.
 */
export function buildTournamentSchedule<T extends ScheduleTeam>(
  teams: readonly T[],
  schedule?: SavedSchedule | null,
): TournamentFixtureSlot<T>[] {
  const groups = activeGroups(teams, schedule?.groups);
  if (schedule?.scheduleMode !== "custom") {
    return buildLeagueSchedule(teams, groups).map((f) => ({ ...f, pairKey: f.key, group: sharedGroup(groups, f.team1.id, f.team2.id) }));
  }
  const byId = new Map(teams.map((t) => [t.id, t]));
  const list: TournamentFixtureSlot<T>[] = [];
  for (const saved of schedule.fixtures ?? []) {
    const team1 = byId.get(saved.team1Id);
    const team2 = byId.get(saved.team2Id);
    if (!team1 || !team2) continue;
    const number = list.length + 1;
    list.push({
      key: `fx_${saved.id}`,
      fixtureId: saved.id,
      pairKey: fixtureKey(team1.id, team2.id),
      group: sharedGroup(groups, team1.id, team2.id),
      number,
      // Saved fixtures aren't grouped into rounds.
      round: 0,
      team1,
      team2,
      ...(saved.day ? { day: saved.day } : {}),
      ...(saved.time ? { time: saved.time } : {}),
      ...(saved.minutes ? { minutes: saved.minutes } : {}),
    });
  }
  return list;
}

type MatchLike = { id: string; team1Id: string; team2Id: string; fixtureId?: string };

/**
 * Pairs each fixture with the league match that played it: first by the
 * saved fixture id, then (older matches, the automatic schedule, or a match
 * started without one) the earliest unused match between the same two teams.
 * Pass matches oldest first. Returns fixture key -> match.
 */
export function matchFixtures<M extends MatchLike>(
  fixtures: ReadonlyArray<{ key: string; fixtureId?: string; pairKey: string }>,
  matches: readonly M[],
): Map<string, M> {
  const result = new Map<string, M>();
  const used = new Set<string>();
  const fixtureIds = new Set(fixtures.flatMap((f) => (f.fixtureId ? [f.fixtureId] : [])));
  for (const fixture of fixtures) {
    if (!fixture.fixtureId) continue;
    const match = matches.find((m) => m.fixtureId === fixture.fixtureId && !used.has(m.id));
    if (match) {
      result.set(fixture.key, match);
      used.add(match.id);
    }
  }
  for (const fixture of fixtures) {
    if (result.has(fixture.key)) continue;
    const match = matches.find(
      (m) =>
        !used.has(m.id) &&
        !(m.fixtureId && fixtureIds.has(m.fixtureId)) &&
        fixtureKey(m.team1Id, m.team2Id) === fixture.pairKey,
    );
    if (match) {
      result.set(fixture.key, match);
      used.add(match.id);
    }
  }
  return result;
}
