import { situationText } from "../../utils/testMatch";
import { isRevisedTarget, methodSuffix } from "../../utils/rain";
import { getBallsPerOver, type BallEvent, type ScoreState } from "../../types/cricket";
import { computeInnings, normalizeName, type InningsStats, type OversMap } from "../../utils/matchStats";

/**
 * Broadcast "moments" for the stream overlay, found by comparing one score
 * update with the previous one: FOUR / SIX / WICKET flashes, milestones
 * (fifty, hundred, 3-fer, five-for, hat-trick, partnership and team
 * landmarks), the dismissed batter's innings, the new batter walking in and
 * the bowler starting a new over.
 *
 * Pure functions, no React: StreamOverlay queues what this returns.
 */

export type BatterLine = {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissal: string;
  position: number;
};

export type Moment =
  | { kind: "four" | "six"; batter: string; batterLine: string; bowler: string; noBall?: boolean }
  | { kind: "wicket"; batter: string; how: string; bowler: string; runOut?: boolean }
  | { kind: "noBall"; batter: string; bowler: string; detail: string }
  /** Never found in the score: the scorer or the person filming asks for it. */
  | { kind: "replay" }
  | { kind: "freeHit"; batter: string }
  | { kind: "milestone"; title: string; name: string; detail: string }
  | {
      kind: "out";
      batter: BatterLine;
      team: string;
      fallScore: string;
      partnership: string;
      /** "Duck", "Golden duck" (first ball) or "Diamond duck" (no ball faced). */
      duck?: string;
    }
  | {
      kind: "newBatter";
      name: string;
      team: string;
      position: number;
      teamScore: string;
      context: string;
    }
  | {
      kind: "bowler";
      name: string;
      team: string;
      figures: string;
      economy: string;
      firstOver: boolean;
    };

export type MomentKind = Moment["kind"];

/** How long each moment stays on screen. */
export const MOMENT_MS: Record<MomentKind, number> = {
  four: 2600,
  six: 2800,
  wicket: 2600,
  noBall: 1900,
  replay: 1800,
  freeHit: 2400,
  milestone: 4200,
  out: 7000,
  newBatter: 7000,
  bowler: 6000,
};

const flatten = (overs: { [over: number]: BallEvent[] } | undefined): BallEvent[] =>
  Object.keys(overs ?? {})
    .map(Number)
    .sort((a, b) => a - b)
    .flatMap((k) => overs?.[k] ?? []);

const battingTeamOf = (s: ScoreState) => (s.targetScore ? s.teams?.[1] : s.teams?.[0]) ?? "";
const bowlingTeamOf = (s: ScoreState) => (s.targetScore ? s.teams?.[0] : s.teams?.[1]) ?? "";

export const inningsFor = (s: ScoreState, team: string, other: string): InningsStats =>
  computeInnings(
    (s.recentEventsByTeams?.[team] ?? {}) as unknown as OversMap,
    team,
    other,
    getBallsPerOver(s.matchLengthMode),
  );

const oversText = (balls: number, bpo: number) => `${Math.floor(balls / bpo)}.${balls % bpo}`;

export const dismissalText = (b: InningsStats["batting"][number]): string => {
  if (!b.out) return "not out";
  const bowler = b.bowler ?? "";
  switch (b.wicketType) {
    case "bowled":
      return `b ${bowler}`;
    case "lbw":
      return `lbw b ${bowler}`;
    case "caught":
      if (b.fielder && b.fielder === bowler) return `c & b ${bowler}`;
      return b.fielder ? `c ${b.fielder} b ${bowler}` : `caught b ${bowler}`;
    case "stumped":
      return b.fielder ? `st ${b.fielder} b ${bowler}` : `stumped b ${bowler}`;
    case "hit-wicket":
      return `hit wicket b ${bowler}`;
    case "run-out":
      return b.fielder ? `run out (${b.fielder})` : "run out";
    default:
      return "out";
  }
};

const lineOf = (inn: InningsStats, name: string) =>
  inn.batting.find((b) => normalizeName(b.name) === normalizeName(name));
const bowlLineOf = (inn: InningsStats, name: string) =>
  inn.bowling.find((b) => normalizeName(b.name) === normalizeName(name));

const crossed = (before: number, after: number, mark: number) => before < mark && after >= mark;

const isNoBall = (e: BallEvent) => e.type === "no-ball" || e.extra_type === "no-ball-extra";

/** A wicket the bowler gets credit for (not a run out, not off a no-ball). */
const isBowlerWicket = (e: BallEvent) =>
  e.type === "wicket" && e.wicketType !== "run-out" && e.extra_type !== "no-ball-extra";

const isLegal = (e: BallEvent) =>
  e.type !== "wide" && e.type !== "no-ball" && e.type !== "penalty" && e.extra_type !== "no-ball-extra" && e.extra_type !== "wide";

/**
 * Moments between two score updates. Nothing for the first update, a new
 * innings, a reset, an undo, or a big jump (reconnecting after a gap):
 * those would replay stale celebrations.
 */
export function detectMoments(prev: ScoreState | null, next: ScoreState): Moment[] {
  if (!prev) return [];
  const team = battingTeamOf(next);
  const other = bowlingTeamOf(next);
  if (!team || team !== battingTeamOf(prev) || (prev.teams ?? []).join("|") !== (next.teams ?? []).join("|")) return [];
  if (next.winningTeam && prev.winningTeam) return [];

  const bpo = getBallsPerOver(next.matchLengthMode);
  const prevEvents = flatten(prev.recentEventsByTeams?.[team]);
  const nextEvents = flatten(next.recentEventsByTeams?.[team]);
  if (nextEvents.length < prevEvents.length) return []; // undo
  const added = nextEvents.slice(prevEvents.length);
  if (added.length > 6) return []; // catching up after a gap

  const before = inningsFor(prev, team, other);
  const after = inningsFor(next, team, other);
  const moments: Moment[] = [];

  // --- Ball events ---------------------------------------------------------
  added.forEach((e) => {
    const striker = e.striker ?? "";
    if (e.type === "wicket") {
      const outName = e.outBatsman || striker;
      const line = lineOf(after, outName);
      const how = line ? dismissalText(line) : e.wicketType === "run-out" ? "run out" : "";
      moments.push({
        kind: "wicket",
        batter: outName,
        how: isNoBall(e) ? `${how || "run out"} · off a no-ball` : how,
        bowler: e.bowler ?? "",
        runOut: e.wicketType === "run-out",
      });
      if (line) {
        const fow = after.fallOfWickets[after.fallOfWickets.length - 1];
        // The stand this wicket ended (the last broken one).
        const stand = [...after.partnerships].reverse().find((p) => !p.unbroken);
        moments.push({
          kind: "out",
          team,
          batter: {
            name: line.name,
            runs: line.runs,
            balls: line.balls,
            fours: line.fours,
            sixes: line.sixes,
            out: true,
            dismissal: dismissalText(line),
            position: line.position,
          },
          fallScore: fow ? `${fow.score}/${fow.wicket} (${fow.overs} ov)` : `${after.runs}/${after.wickets}`,
          partnership: stand ? `${stand.runs} (${stand.balls} ball${stand.balls === 1 ? "" : "s"})` : "",
          duck: line.runs > 0 ? "" : line.balls === 0 ? "Diamond duck" : line.balls === 1 ? "Golden duck" : "Duck",
        });
      }
    } else if (e.type === "run" && (e.value === 4 || e.value === 6)) {
      // Boundaries off a no-ball count too (the batter gets the runs).
      const line = lineOf(after, striker);
      moments.push({
        kind: e.value === 6 ? "six" : "four",
        batter: striker,
        batterLine: line ? `${line.runs}${line.out ? "" : "*"} (${line.balls})` : "",
        bowler: e.bowler ?? "",
        noBall: isNoBall(e),
      });
    }
    // Boundaries and wickets off one say so on their own ribbon.
    if (isNoBall(e) && e.type !== "wicket" && !(e.type === "run" && (e.value === 4 || e.value === 6))) {
      const runs = e.type === "run" ? Number(e.value) || 0 : 0;
      moments.push({
        kind: "noBall",
        batter: striker,
        bowler: e.bowler ?? "",
        detail: runs ? `${runs} run${runs === 1 ? "" : "s"} off the bat` : "",
      });
    }
    // A no-ball: the next ball is a free hit.
    if (isNoBall(e) && !next.winningTeam) {
      moments.push({ kind: "freeHit", batter: next.activePlayers?.striker || striker });
    }
  });

  // Boundaries in a row by the same batter (3 or more).
  const lastAdded = added[added.length - 1];
  if (lastAdded?.type === "run" && (lastAdded.value === 4 || lastAdded.value === 6) && lastAdded.striker) {
    const faced = nextEvents.filter((e) => normalizeName(e.striker) === normalizeName(lastAdded.striker) && e.type !== "wide");
    let streak = 0;
    for (let i = faced.length - 1; i >= 0 && faced[i].type === "run" && faced[i].value === lastAdded.value; i -= 1) streak += 1;
    if (streak >= 3) {
      const line = lineOf(after, lastAdded.striker);
      moments.push({
        kind: "milestone",
        title: `${streak} ${lastAdded.value === 6 ? "sixes" : "fours"} in a row`,
        name: lastAdded.striker,
        detail: line ? `${line.runs}* (${line.balls})` : "",
      });
    }
  }

  // --- Milestones ----------------------------------------------------------
  after.batting.forEach((b) => {
    const was = lineOf(before, b.name)?.runs ?? 0;
    const detail = `${b.runs}${b.out ? "" : "*"} (${b.balls}) · ${b.fours} × 4 · ${b.sixes} × 6`;
    if (crossed(was, b.runs, 100)) moments.push({ kind: "milestone", title: "Century", name: b.name, detail });
    else if (crossed(was, b.runs, 50)) moments.push({ kind: "milestone", title: "Fifty", name: b.name, detail });
  });
  after.bowling.forEach((b) => {
    const was = bowlLineOf(before, b.name);
    const figures = `${b.wickets}-${b.runs} (${oversText(b.balls, bpo)})`;
    if ((b.hatTricks ?? 0) > (was?.hatTricks ?? 0)) moments.push({ kind: "milestone", title: "Hat-trick", name: b.name, detail: figures });
    if (crossed(was?.wickets ?? 0, b.wickets, 5)) moments.push({ kind: "milestone", title: "5-wicket haul", name: b.name, detail: figures });
    else if (crossed(was?.wickets ?? 0, b.wickets, 4)) moments.push({ kind: "milestone", title: "4 wickets", name: b.name, detail: figures });
    else if (crossed(was?.wickets ?? 0, b.wickets, 3)) moments.push({ kind: "milestone", title: "3 wickets", name: b.name, detail: figures });
    if (b.maidens > (was?.maidens ?? 0)) {
      // The over that just finished: any wicket for this bowler makes it a wicket maiden.
      const overEvents = next.recentEventsByTeams?.[team]?.[next.currentOver - 1] ?? [];
      const wicketMaiden = overEvents.some((e) => normalizeName(e.bowler) === normalizeName(b.name) && isBowlerWicket(e));
      moments.push({ kind: "milestone", title: wicketMaiden ? "Wicket maiden" : "Maiden over", name: b.name, detail: figures });
    }
  });
  // On a hat-trick: the bowler's last two legal balls both took wickets (and
  // the one before didn't, or it's already a hat-trick).
  const lastBall = added[added.length - 1];
  if (lastBall && isBowlerWicket(lastBall) && lastBall.bowler) {
    const own = nextEvents.filter((e) => normalizeName(e.bowler) === normalizeName(lastBall.bowler) && isLegal(e));
    const n = own.length;
    if (n >= 2 && isBowlerWicket(own[n - 2]) && !(n >= 3 && isBowlerWicket(own[n - 3]))) {
      moments.push({ kind: "milestone", title: "On a hat-trick", name: lastBall.bowler, detail: "Two wickets in two balls" });
    }
  }
  const standBefore = before.partnerships[before.partnerships.length - 1];
  const standAfter = after.partnerships[after.partnerships.length - 1];
  if (standAfter?.unbroken && standBefore && standBefore.number === standAfter.number) {
    [100, 50].some((mark) => {
      if (!crossed(standBefore.runs, standAfter.runs, mark)) return false;
      moments.push({
        kind: "milestone",
        title: `${mark} partnership`,
        name: `${standAfter.batter1} & ${standAfter.batter2}`,
        detail: `${standAfter.runs} (${standAfter.balls} balls)`,
      });
      return true;
    });
  }
  // Rain: a new target or fewer overs, in the middle of the chase.
  if (
    next.targetScore > 0 &&
    !next.winningTeam &&
    isRevisedTarget(next) &&
    (next.targetScore !== prev.targetScore || next.totalBalls !== prev.totalBalls)
  ) {
    const left = Math.max((next.totalBalls ?? 0) - after.legalBalls, 0);
    const need = Math.max(next.targetScore - after.runs, 0);
    moments.push({
      kind: "milestone",
      title: `Revised target ${next.targetScore}`,
      name: team,
      detail: `Need ${need} from ${left} ball${left === 1 ? "" : "s"}${next.rain?.method === "umpires" ? "" : methodSuffix(next)}`,
    });
  }
  if (next.targetScore > 0 && !next.winningTeam) {
    const total = next.test ? 0 : next.totalBalls || Math.round((next.targetOvers || 0) * bpo);
    const need = next.targetScore - after.runs;
    if (total > bpo && need > 0 && crossed(before.legalBalls, after.legalBalls, total - bpo)) {
      const left = total - after.legalBalls;
      moments.push({
        kind: "milestone",
        title: "Last over",
        name: team,
        detail: `Need ${need} run${need === 1 ? "" : "s"} from ${left} ball${left === 1 ? "" : "s"}`,
      });
    }
  }
  const teamMark = [300, 250, 200, 150, 100, 50].find((m) => crossed(before.runs, after.runs, m));
  if (teamMark) {
    moments.push({
      kind: "milestone",
      title: `${teamMark} up`,
      name: team,
      detail: `${after.runs}/${after.wickets} (${oversText(after.legalBalls, bpo)} ov)`,
    });
  }

  // --- New batter walking in ------------------------------------------------
  if (prevEvents.length > 0) {
    const was = [prev.activePlayers?.striker, prev.activePlayers?.nonStriker].map((n) => normalizeName(n));
    [next.activePlayers?.striker, next.activePlayers?.nonStriker].forEach((name) => {
      if (!name || was.includes(normalizeName(name))) return;
      const line = lineOf(after, name);
      if (line && (line.balls > 0 || line.out)) return; // returning, not new
      const position = line?.position ?? after.batting.length + 1;
      const teamScore = `${after.runs}/${after.wickets} (${oversText(after.legalBalls, bpo)} ov)`;
      let context = "";
      if (next.targetScore > 0) {
        const total = next.test ? 0 : next.totalBalls || Math.round((next.targetOvers || 0) * bpo);
        const need = Math.max(next.targetScore - after.runs, 0);
        const left = Math.max(total - after.legalBalls, 0);
        context = next.test ? situationText(next) : total ? `Need ${need} from ${left} balls` : `Target ${next.targetScore}${methodSuffix(next)}`;
      }
      moments.push({ kind: "newBatter", name, team, position, teamScore, context });
    });
  }

  // --- Bowler starting an over --------------------------------------------------
  // Only when the scorer confirms a bowler: the opening bowler, or "Select
  // Next Bowler" → Confirm. The scorer app counts those in `bowlerPick`, so a
  // bowler filled in automatically or a "Change bowler" fix never shows the
  // card. (Older scorer apps without the counter: an empty bowler becoming a
  // name, which is how they confirm a new over.)
  const bowler = next.activePlayers?.bowler ?? "";
  const prevBowler = prev.activePlayers?.bowler ?? "";
  const counted = next.bowlerPick !== undefined || prev.bowlerPick !== undefined;
  const confirmed = counted ? (next.bowlerPick ?? 0) !== (prev.bowlerPick ?? 0) : !prevBowler;
  if (bowler && confirmed) {
    const thisOver = next.recentEventsByTeams?.[team]?.[next.currentOver] ?? [];
    // With the counter the pick is certain, even if the first ball of the
    // over arrived in the same update (the server sends at most one a second).
    if (counted || thisOver.length === 0) {
      const line = bowlLineOf(after, bowler);
      moments.push({
        kind: "bowler",
        name: bowler,
        team: other,
        figures: line && line.balls > 0 ? `${line.wickets}-${line.runs} (${oversText(line.balls, bpo)})` : "",
        economy: line && line.balls > 0 ? ((line.runs * bpo) / line.balls).toFixed(2) : "",
        firstOver: !line || line.balls === 0,
      });
    }
  }

  return moments;
}

/** Order on screen: the flash, a free hit, milestones (hat-trick, five-for...), the dismissal, the new faces. */
const ORDER: Record<MomentKind, number> = { replay: -1, wicket: 0, six: 0, four: 0, noBall: 0, freeHit: 1, milestone: 2, out: 3, newBatter: 4, bowler: 5 };
export const sortMoments = (moments: Moment[]) => [...moments].sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);

/** Keep the queue short: drop the least important ones when overs pile up. */
export const trimQueue = <T extends { moment: Moment }>(queue: T[], max = 6): T[] => {
  if (queue.length <= max) return queue;
  const rank = (m: Moment) =>
    m.kind === "wicket" || m.kind === "out" || m.kind === "newBatter" ? 3 : m.kind === "milestone" || m.kind === "six" ? 2 : 1;
  const keep = [...queue].sort((a, b) => rank(b.moment) - rank(a.moment)).slice(0, max);
  return queue.filter((q) => keep.includes(q));
};
