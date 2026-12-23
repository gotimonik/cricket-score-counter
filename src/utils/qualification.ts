import type { TournamentGroup } from "./tournamentGroups";

/**
 * Who can still go through to the knockouts, worked out from every way the
 * remaining matches can end (win, loss, or a point each). Exact, never a
 * guess: with too many matches left it says so instead.
 */

export type Standing = { teamId: string; points: number; won: number };
export type Pairing = { team1Id: string; team2Id: string };
/** in: through on points and wins. nrr: level on both, net run rate decides. */
type Verdict = "in" | "nrr" | "out";
export type TeamChance = "through" | "out" | "open";
/** What a number of wins is worth. */
export type WinsOutcome = "through" | "nrr" | "others" | "others-nrr" | "out";

/** Different final tables looked at before giving up (keeps phones quick). */
const MAX_TABLES = 20000;

// Points come first, then wins, so both fit in one number: 4 points with 2
// wins (4 x 100 + 2) beats 4 points with 1 win and two ties (4 x 100 + 1).
const POINT = 100;
const WIN = 2 * POINT + 1;

type Setup = { ids: string[]; start: number[]; tables: number[][]; direct: number; extra: number };

const setupFor = (rows: readonly Standing[], groups: readonly TournamentGroup[], size: number): Setup => {
  const ids = rows.map((r) => r.teamId);
  const at = new Map(ids.map((id, i) => [id, i]));
  const tables = groups.length
    ? groups.map((g) => g.teamIds.flatMap((id) => (at.has(id) ? [at.get(id)!] : [])))
    : [ids.map((_, i) => i)];
  const direct = Math.floor(size / tables.length);
  return { ids, start: rows.map((r) => r.points * POINT + r.won), tables, direct, extra: size - direct * tables.length };
};

/** Every total (points and wins) the teams can finish on; null when there are too many. `me` never ties, so its wins can be counted. */
const finalPoints = (setup: Setup, left: readonly Pairing[], me = -1): number[][] | null => {
  const at = new Map(setup.ids.map((id, i) => [id, i]));
  let tables = [setup.start];
  for (const match of left) {
    const a = at.get(match.team1Id);
    const b = at.get(match.team2Id);
    if (a === undefined || b === undefined) continue;
    const next = new Map<string, number[]>();
    const outcomes = a === me || b === me ? [[WIN, 0], [0, WIN]] : [[WIN, 0], [0, WIN], [POINT, POINT]];
    for (const points of tables) {
      for (const [forA, forB] of outcomes) {
        const after = [...points];
        after[a] += forA;
        after[b] += forB;
        next.set(after.join(), after);
      }
      if (next.size > MAX_TABLES) return null;
    }
    tables = Array.from(next.values());
  }
  return tables;
};

const judge = (setup: Setup, points: number[], me: number): Verdict => {
  const { tables, direct, extra } = setup;
  const mine = points[me];
  const own = tables.find((t) => t.includes(me));
  if (!own) return "out";
  const best = own.filter((i) => i !== me && points[i] > mine).length + 1;
  const worst = own.filter((i) => i !== me && points[i] >= mine).length + 1;
  if (worst <= direct) return "in";
  if (best <= direct && !extra) return "nrr";
  if (!extra) return "out";
  // The best next-placed teams of all groups take the last places.
  const rivals = tables.filter((t) => t !== own).map((t) => t.map((i) => points[i]).sort((x, y) => y - x)[direct] ?? -1);
  if (worst === direct + 1 && rivals.filter((p) => p >= mine).length < extra) return "in";
  if (best <= direct) return "nrr";
  return best === direct + 1 && rivals.filter((p) => p > mine).length < extra ? "nrr" : "out";
};

/** Matches that can change who goes through from this team's table. */
const relevant = (setup: Setup, left: readonly Pairing[], me: number) => {
  if (setup.extra) return left;
  const own = new Set((setup.tables.find((t) => t.includes(me)) ?? []).map((i) => setup.ids[i]));
  return left.filter((m) => own.has(m.team1Id) || own.has(m.team2Id));
};

/** Every team: through already, out, or still open. null = too many matches left to say. */
export const teamChances = (
  rows: readonly Standing[],
  left: readonly Pairing[],
  size: number,
  groups: readonly TournamentGroup[] = [],
): Map<string, TeamChance> | null => {
  const setup = setupFor(rows, groups, size);
  const result = new Map<string, TeamChance>();
  for (const table of setup.tables) {
    if (!table.length) continue;
    const ends = finalPoints(setup, relevant(setup, left, table[0]));
    if (!ends) return null;
    for (const team of table) {
      const seen = new Set(ends.map((points) => judge(setup, points, team)));
      result.set(setup.ids[team], seen.size > 1 || seen.has("nrr") ? "open" : seen.has("in") ? "through" : "out");
    }
  }
  return result;
};

/** What each number of wins in the team's own remaining matches is worth, most wins first. */
export const winsNeeded = (
  rows: readonly Standing[],
  left: readonly Pairing[],
  size: number,
  groups: readonly TournamentGroup[],
  teamId: string,
): Array<{ wins: number; outcome: WinsOutcome }> | null => {
  const setup = setupFor(rows, groups, size);
  const me = setup.ids.indexOf(teamId);
  const own = left.filter((m) => m.team1Id === teamId || m.team2Id === teamId).length;
  const ends = me < 0 ? null : finalPoints(setup, relevant(setup, left, me), me);
  if (!ends) return null;
  return Array.from({ length: own + 1 }, (_, i) => own - i).map((wins) => {
    const seen = new Set(ends.filter((points) => points[me] === setup.start[me] + wins * WIN).map((points) => judge(setup, points, me)));
    const outcome: WinsOutcome = !seen.has("out")
      ? seen.has("nrr") ? "nrr" : "through"
      : seen.has("in") ? "others" : seen.has("nrr") ? "others-nrr" : "out";
    return { wins, outcome };
  });
};

// ---------------------------------------------------------------- net run rate

export type RateFigures = { runsFor: number; ballsFaced: number; runsAgainst: number; ballsBowled: number };

/** The same sum as the server's points table. */
export const netRunRate = (f: RateFigures): number =>
  Number(((f.ballsFaced ? (f.runsFor * 6) / f.ballsFaced : 0) - (f.ballsBowled ? (f.runsAgainst * 6) / f.ballsBowled : 0)).toFixed(3));

const add = (f: RateFigures, made: number, faced: number, conceded: number, bowled: number): RateFigures => ({
  runsFor: f.runsFor + made,
  ballsFaced: f.ballsFaced + faced,
  runsAgainst: f.runsAgainst + conceded,
  ballsBowled: f.ballsBowled + bowled,
});

type Ask = {
  me: RateFigures;
  /** The team to pass. Its figures move too when it is the opponent. */
  rival: RateFigures;
  rivalIsOpponent: boolean;
  /** Balls in a full innings. */
  balls: number;
};
const passes = (ask: Ask, made: number, faced: number, conceded: number, bowled: number) =>
  netRunRate(add(ask.me, made, faced, conceded, bowled)) >
  netRunRate(ask.rivalIsOpponent ? add(ask.rival, conceded, bowled, made, faced) : ask.rival);

/** Batting first and making `score`: the most the opponent may make. null = no win is big enough. */
export const mostToConcede = (ask: Ask, score: number): number | null => {
  for (let theirs = score - 1; theirs >= 0; theirs -= 1) {
    if (passes(ask, score, ask.balls, theirs, ask.balls)) return theirs;
  }
  return null;
};

/** Chasing after they made `score`: the most balls the winning run may take. null = no win is quick enough. */
export const mostBallsToChase = (ask: Ask, score: number): number | null => {
  for (let used = ask.balls; used >= 1; used -= 1) {
    if (passes(ask, score + 1, used, score, ask.balls)) return used;
  }
  return null;
};
