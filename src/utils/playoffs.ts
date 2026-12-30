import { buildTournamentSchedule, matchFixtures, type SavedSchedule } from "./fixtureSchedule";
import { knockoutTimeOf, type MatchSlot } from "./matchSlots";
import { activeGroups, type TournamentGroup } from "./tournamentGroups";

/**
 * The knockouts after the league stage: quarter-finals, semi-finals and the
 * final, decided from the points table (or from each group's table).
 *
 * How many teams go through is the tournament's `knockoutTeams` (0, 2, 3, 4 or
 * 8). Three: the 1st goes straight to the final, the 2nd and 3rd play one
 * semi-final for the other place. Older tournaments don't have it: 4 teams, or 2 when there are three.
 *
 * One table:      1st v 8th, 4th v 5th, 2nd v 7th, 3rd v 6th (or 1st v 4th, 2nd v 3rd).
 * Groups:         winners meet runners-up of another group, and teams of the
 *                 same group are kept apart for as long as possible.
 * Uneven numbers  (three groups into eight, say): the best next-placed teams
 *                 fill the last places, and teams are seeded 1 to 8.
 *
 * Shared by the organizer page, the public page and the stream so all show
 * the same plan. Until the league is finished, slots show placeholders
 * ("1st in Group A", "Winner SF1"). A match that has been started keeps
 * whatever teams it was started with.
 */

export const PLAYOFF_SLOT_IDS = ["QF1", "QF2", "QF3", "QF4", "SF1", "SF2", "F"] as const;
export type PlayoffSlotId = (typeof PLAYOFF_SLOT_IDS)[number];
export type PlayoffStage = "quarter_final" | "semi_final" | "final";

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
  /** "Quarter-final 1", "Semi-final 2", "Final" */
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
  /** Everything before it is finished. When not `ready`, a match before it had no winner: the organizer picks. */
  open: boolean;
  /** When it is planned. */
  when: MatchSlot;
};

export const isPlayoffSlot = (slot: unknown): slot is PlayoffSlotId =>
  (PLAYOFF_SLOT_IDS as readonly unknown[]).includes(slot);

export const stageOfSlot = (slot: PlayoffSlotId): PlayoffStage =>
  slot === "F" ? "final" : slot.startsWith("SF") ? "semi_final" : "quarter_final";

export const isPlayoffMatch = (m: { stage?: string }) =>
  m.stage === "quarter_final" || m.stage === "semi_final" || m.stage === "final";

export const playoffLabel = (slot?: string) =>
  !isPlayoffSlot(slot) ? "" : slot === "F" ? "Final" : `${slot.startsWith("SF") ? "Semi-final" : "Quarter-final"} ${slot.slice(2)}`;

type OversSettings = { oversPerMatch: number; matchType?: "limited" | "test"; matchLengthMode?: "overs" | "balls"; quarterFinalOvers?: number | null; semiFinalOvers?: number | null; finalOvers?: number | null };
/** Overs for a match: knockouts can be longer than league matches. */
export const oversForSlot = (t: OversSettings, slot?: string): number => {
  // By balls, and in Test matches, every match has the same length.
  if (!isPlayoffSlot(slot) || t.matchLengthMode === "balls" || t.matchType === "test") return t.oversPerMatch;
  const own = { quarter_final: t.quarterFinalOvers, semi_final: t.semiFinalOvers, final: t.finalOvers }[stageOfSlot(slot)];
  return own || t.oversPerMatch;
};

export type KnockoutSize = 0 | 2 | 3 | 4 | 8;

/** How many teams go through, never more than there are. */
export const knockoutSize = (teamCount: number, saved?: number | null): KnockoutSize => {
  if (saved === null || saved === undefined) return teamCount >= 4 ? 4 : teamCount === 3 ? 2 : 0;
  // Only when it was chosen: a tournament with 4 going through and a team less still gets a final.
  if (saved === 3 && teamCount >= 3) return 3;
  return ([8, 4, 2] as const).find((n) => n <= saved && n <= teamCount) ?? 0;
};

export const knockoutRoundName = (size: KnockoutSize) =>
  size === 8 ? "quarter-finals" : size === 4 ? "semi-finals" : size === 3 ? "semi-final and final" : size === 2 ? "final" : "";

export const ordinal = (n: number) => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
};

const stageOne = (teams: readonly { id: string }[], schedule?: SavedSchedule | null) => {
  const groups = activeGroups(teams, schedule?.groups);
  const count = groups.length ? groups.reduce((n, g) => n + g.teamIds.length, 0) : teams.length;
  return { groups, size: knockoutSize(count, schedule?.knockoutTeams) };
};

/** Places that always go through in every table; the rest are "best next-placed" teams. */
export const directPlaces = (size: KnockoutSize, groupCount: number) => (groupCount ? Math.floor(size / groupCount) : size);

/** "The top 2 of each group go to the semi-finals." Empty without knockouts. */
export const describeKnockouts = (size: KnockoutSize, groupCount: number): string => {
  if (!size) return "";
  if (size === 3) {
    if (!groupCount) return "The 1st goes straight to the final. The 2nd and 3rd play a semi-final for the other place.";
    const who =
      groupCount === 2 ? "Both group winners and the best runner-up go through" : groupCount === 3 ? "The winner of each group goes through" : "The best 3 group winners go through";
    return `${who}. The best of them goes straight to the final, the other two play a semi-final.`;
  }
  const goal = `to the ${knockoutRoundName(size)}`;
  if (!groupCount) return `The top ${size} go ${goal}.`;
  const direct = directPlaces(size, groupCount);
  const extra = size - direct * groupCount;
  if (!direct) return `The best ${size} group winners go ${goal}.`;
  const who = direct === 1 ? "The winner of each group" : `The top ${direct} of each group`;
  if (!extra) return `${who} ${direct === 1 ? "goes" : "go"} ${goal}.`;
  const next = direct === 1 ? "runner-up" : `${ordinal(direct + 1)}-placed team`;
  const extras = extra === 1 ? `the best ${next}` : `the ${extra} best ${next === "runner-up" ? "runners-up" : `${next}s`}`;
  return `${who} and ${extras} go ${goal}.`;
};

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
  // Nor is one where a group has no matches yet.
  const scheduled = new Set(fixtures.flatMap((f) => [f.team1.id, f.team2.id]));
  if (activeGroups(teams, schedule?.groups).some((g) => g.teamIds.length > 1 && !g.teamIds.some((id) => scheduled.has(id)))) return false;
  const completed = matches.filter((m) => !isPlayoffMatch(m) && m.status === "completed");
  const played = matchFixtures(fixtures, completed);
  return fixtures.every((f) => played.has(f.key));
};

/** League fixtures without a result yet, in playing order. */
export const leagueMatchesLeft = (
  teams: readonly PlayoffTeamLike[],
  matches: readonly PlayoffMatchLike[],
  schedule?: SavedSchedule | null,
): Array<{ team1Id: string; team2Id: string }> => {
  const fixtures = buildTournamentSchedule(teams, schedule);
  const done = matchFixtures(fixtures, matches.filter((m) => !isPlayoffMatch(m) && m.status === "completed"));
  return fixtures.filter((f) => !done.has(f.key)).map((f) => ({ team1Id: f.team1.id, team2Id: f.team2.id }));
};

type Seed = { label: string; id?: string };

/** Seeds in bracket order: the first two pairs meet in SF1, the last two in SF2. */
const SEED_PAIRS: Record<2 | 4 | 8, Array<[number, number]>> = {
  2: [[1, 2]],
  4: [[1, 4], [2, 3]],
  8: [[1, 8], [4, 5], [2, 7], [3, 6]],
};

/** [group, place] pairs, for "groups x teams from each". */
const GROUP_PAIRS: Record<string, Array<[[number, number], [number, number]]>> = {
  "2x1": [[[0, 1], [1, 1]]],
  "2x2": [[[0, 1], [1, 2]], [[1, 1], [0, 2]]],
  "2x4": [[[0, 1], [1, 4]], [[1, 2], [0, 3]], [[1, 1], [0, 4]], [[0, 2], [1, 3]]],
  "4x1": [[[0, 1], [1, 1]], [[2, 1], [3, 1]]],
  "4x2": [[[0, 1], [1, 2]], [[2, 1], [3, 2]], [[1, 1], [0, 2]], [[3, 1], [2, 2]]],
  "8x1": [[[0, 1], [1, 1]], [[2, 1], [3, 1]], [[4, 1], [5, 1]], [[6, 1], [7, 1]]],
};

/** Teams that go through, best first: all winners, then all runners-up, ... each in overall table order. */
const rankQualifiers = (size: number, groups: TournamentGroup[], standings: readonly string[]): string[] => {
  const tables = groups.map((g) => standings.filter((id) => g.teamIds.includes(id)));
  const deepest = Math.max(0, ...tables.map((t) => t.length));
  const ranked: string[] = [];
  for (let place = 0; place < deepest; place += 1) {
    const level = new Set(tables.flatMap((t) => (t[place] ? [t[place]] : [])));
    ranked.push(...standings.filter((id) => level.has(id)));
  }
  return ranked.slice(0, size);
};

const firstRound = (
  size: 2 | 4 | 8,
  groups: TournamentGroup[],
  standings: readonly string[],
  leagueDone: boolean,
): Array<[Seed, Seed]> => {
  const known = (id?: string) => (leagueDone ? id : undefined);
  if (!groups.length) {
    const seed = (n: number): Seed => ({ label: ordinal(n), id: known(standings[n - 1]) });
    return SEED_PAIRS[size].map(([a, b]) => [seed(a), seed(b)]);
  }
  const each = size / groups.length;
  const pairs = GROUP_PAIRS[`${groups.length}x${each}`];
  if (pairs && groups.every((g) => g.teamIds.length >= each)) {
    const seed = ([group, place]: [number, number]): Seed => ({
      label: `${ordinal(place)} in ${groups[group].name}`,
      id: known(standings.filter((id) => groups[group].teamIds.includes(id))[place - 1]),
    });
    return pairs.map(([a, b]) => [seed(a), seed(b)]);
  }
  const ranked = rankQualifiers(size, groups, standings);
  const seed = (n: number): Seed => ({ label: `Seed ${n}`, id: known(ranked[n - 1]) });
  const result = SEED_PAIRS[size].map(([a, b]): [Seed, Seed] => [seed(a), seed(b)]);
  if (!leagueDone) return result;
  // Two teams from the same group: swap the lower seed with another match, if that helps.
  const clash = (a: Seed, b: Seed) => Boolean(a.id && b.id && groups.some((g) => g.teamIds.includes(a.id!) && g.teamIds.includes(b.id!)));
  result.forEach((pair, i) => {
    if (!clash(...pair)) return;
    const other = result.find((o, j) => j !== i && !clash(pair[0], o[1]) && !clash(o[0], pair[1]));
    if (other) [pair[1], other[1]] = [other[1], pair[1]];
  });
  return result;
};

export function buildPlayoffPlan<T extends PlayoffTeamLike, M extends PlayoffMatchLike>(
  teams: readonly T[],
  /** Team ids in points-table order (1st first), all groups together. */
  standings: readonly string[],
  matches: readonly M[],
  schedule?: SavedSchedule | null,
): PlayoffSlotPlan<T, M>[] {
  const { groups, size } = stageOne(teams, schedule);
  if (!size) return [];
  const byId = new Map(teams.map((t) => [t.id, t]));
  const leagueDone = isLeagueComplete(teams, matches, schedule);
  const slotMatch = (slot: PlayoffSlotId) => {
    const inSlot = matches.filter((m) => m.playoffSlot === slot);
    // Prefer an in-progress or completed one over an abandoned scheduled one.
    return (
      inSlot.find((m) => m.status === "in_progress") ??
      inSlot.find((m) => m.status === "completed") ??
      inSlot[0]
    );
  };

  const make = (slot: PlayoffSlotId, [a, b]: [Seed, Seed], open: boolean): PlayoffSlotPlan<T, M> => {
    const match = slotMatch(slot);
    const side = (own: string | undefined, seed: Seed) => byId.get(own ?? "") ?? byId.get(seed.id ?? "");
    const team1 = side(match?.team1Id, a);
    const team2 = side(match?.team2Id, b);
    return {
      slot,
      stage: stageOfSlot(slot),
      label: playoffLabel(slot),
      seed1: a.label,
      seed2: b.label,
      team1,
      team2,
      match,
      ready: Boolean(team1 && team2 && team1.id !== team2.id),
      open,
      when: knockoutTimeOf(schedule?.knockoutTimes, slot),
    };
  };

  const slots: Record<2 | 4 | 8, PlayoffSlotId[]> = { 8: ["QF1", "QF2", "QF3", "QF4"], 4: ["SF1", "SF2"], 2: ["F"] };
  const winner = (p: PlayoffSlotPlan<T, M>): Seed => ({
    label: `Winner ${p.slot}`,
    id: p.match?.status === "completed" ? p.match.winnerTeamId : undefined,
  });
  if (size === 3) {
    const ranked = groups.length ? rankQualifiers(3, groups, standings) : standings;
    const seed = (n: number): Seed => ({ label: groups.length ? `Seed ${n}` : ordinal(n), id: leagueDone ? ranked[n - 1] : undefined });
    const semi = make("SF1", [seed(2), seed(3)], leagueDone);
    return [semi, make("F", [seed(1), winner(semi)], leagueDone && semi.match?.status === "completed")];
  }
  let round = firstRound(size, groups, standings, leagueDone).map((pair, i) => make(slots[size][i], pair, leagueDone));
  const plan = [...round];
  while (round.length > 1) {
    const next = slots[round.length as 2 | 4];
    const before = round;
    round = next.map((slot, i) => {
      const from = [before[i * 2], before[i * 2 + 1]];
      return make(slot, [winner(from[0]), winner(from[1])], from.every((p) => p.match?.status === "completed"));
    });
    plan.push(...round);
  }
  return plan;
}
