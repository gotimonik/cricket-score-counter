// Match centre: graphs (worm, Manhattan, run rate), chase win probability
// and auto-written ball-by-ball commentary, all from the ball-by-ball log.
// Pure code, no React.

import {
  batterRunsOf,
  eventTotalRuns,
  isLegalBall,
  isOffSideZone,
  isValidShot,
  shotZoneOf,
  type OversMap,
  type StatEvent,
} from "./matchStats";
import { wordsOf, type Area, type CommentaryLang, type CommentaryWords, type OutFacts } from "./commentaryWords";

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

const sortedOvers = (overs: OversMap | undefined): Array<{ over: number; events: StatEvent[] }> =>
  Object.keys(overs || {})
    .map((key) => ({ key, over: Number(key) }))
    .filter((o) => Number.isFinite(o.over))
    .sort((a, b) => a.over - b.over)
    .map(({ key, over }) => {
      const list = (overs as OversMap)[key];
      return { over, events: Array.isArray(list) ? list.filter((e) => e && typeof e === "object") : [] };
    });

// ---------------------------------------------------------------- graphs

export interface OverPoint {
  /** 1-based over number. */
  over: number;
  runs: number;
  wickets: number;
  /** Team total at the end of this over. */
  total: number;
  wicketsDown: number;
  /** Legal balls bowled up to the end of this over. */
  balls: number;
  /** Run rate (per over) at the end of this over. */
  runRate: number;
  /** Chase only: rate needed from here, null when decided or no balls left. */
  requiredRate: number | null;
}

export interface InningsSeries {
  team: string;
  points: OverPoint[];
}

export const buildInningsSeries = (
  team: string,
  overs: OversMap | undefined,
  ballsPerOver = 6,
  chase?: { target: number; totalBalls: number } | null,
): InningsSeries => {
  let total = 0;
  let wicketsDown = 0;
  let balls = 0;
  const points: OverPoint[] = sortedOvers(overs).map(({ over, events }) => {
    let runs = 0;
    let wickets = 0;
    events.forEach((e) => {
      runs += eventTotalRuns(e);
      if (e.type === "wicket") wickets += 1;
      if (isLegalBall(e)) balls += 1;
    });
    total += runs;
    wicketsDown += wickets;
    let requiredRate: number | null = null;
    if (chase && chase.totalBalls > 0) {
      const need = chase.target - total;
      const left = chase.totalBalls - balls;
      if (need > 0 && left > 0) requiredRate = Math.round(((need * ballsPerOver) / left) * 100) / 100;
    }
    return {
      over: over + 1,
      runs,
      wickets,
      total,
      wicketsDown,
      balls,
      runRate: balls > 0 ? Math.round(((total * ballsPerOver) / balls) * 100) / 100 : 0,
      requiredRate,
    };
  });
  return { team, points };
};

// --------------------------------------------------------- win probability

const erf = (x: number) => {
  // Abramowitz-Stegun 7.1.26
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
};
const normalCdf = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

export interface ChaseState {
  /** Runs to win (first-innings total + 1). */
  target: number;
  score: number;
  wicketsDown: number;
  /** Wickets the chasing side can lose (usually players − 1, max 10). */
  wicketsAvailable: number;
  ballsBowled: number;
  totalBalls: number;
}

/**
 * Chance (0–100) the chasing side wins from here. A simple, explainable
 * model: the runs they can expect from the balls left, at a scoring rate
 * blended from the first innings and their own chase so far, scaled down
 * when they are short of wickets, against the runs they need, with spread
 * that shrinks as the balls run out.
 */
export const chaseWinProbability = (s: ChaseState): number => {
  const need = s.target - s.score;
  const ballsLeft = s.totalBalls - s.ballsBowled;
  const wicketsLeft = s.wicketsAvailable - s.wicketsDown;
  if (need <= 0) return 100;
  if (ballsLeft <= 0 || wicketsLeft <= 0 || s.totalBalls <= 0) return 0;

  const parRate = Math.max(0.5, (s.target - 1) / s.totalBalls); // first-innings runs per ball
  const ownRate = s.ballsBowled >= 6 ? s.score / s.ballsBowled : parRate;
  const weight = Math.min(1, s.ballsBowled / s.totalBalls) * 0.6;
  const rate = parRate * (1 - weight) + ownRate * weight;

  // Wickets in hand: comfortable with about one wicket per 2 overs left.
  const comfortable = Math.max(1, ballsLeft / 12);
  const wicketFactor = Math.min(1, 0.45 + 0.55 * Math.min(1, wicketsLeft / comfortable));
  const lastPairPenalty = wicketsLeft === 1 ? 0.85 : 1;

  const expected = rate * ballsLeft * wicketFactor * lastPairPenalty;
  // Spread grows with the scoring rate: high-scoring games swing more.
  const sd = Math.max(1.5, Math.max(1.5, rate * 0.9) * Math.sqrt(ballsLeft));
  const p = normalCdf((expected - need + 0.5) / sd) * 100;
  return Math.round(Math.min(99, Math.max(1, p)));
};

export interface WinPoint {
  /** Legal balls into the chase. */
  ball: number;
  /** Chasing side's chance, 0–100. */
  chase: number;
  label: string;
}

/** Win probability after every legal ball of the chase (and at the start). */
export const buildWinSeries = (
  overs: OversMap | undefined,
  target: number,
  totalBalls: number,
  wicketsAvailable: number,
  ballsPerOver = 6,
): WinPoint[] => {
  const series: WinPoint[] = [
    {
      ball: 0,
      chase: chaseWinProbability({ target, score: 0, wicketsDown: 0, wicketsAvailable, ballsBowled: 0, totalBalls }),
      label: "Start",
    },
  ];
  let score = 0;
  let wickets = 0;
  let balls = 0;
  sortedOvers(overs).forEach(({ events }) =>
    events.forEach((e) => {
      score += eventTotalRuns(e);
      if (e.type === "wicket") wickets += 1;
      if (!isLegalBall(e)) {
        // Extras change the score but not the ball count: update the last point.
        const last = series[series.length - 1];
        last.chase = chaseWinProbability({ target, score, wicketsDown: wickets, wicketsAvailable, ballsBowled: balls, totalBalls });
        return;
      }
      balls += 1;
      series.push({
        ball: balls,
        chase: chaseWinProbability({ target, score, wicketsDown: wickets, wicketsAvailable, ballsBowled: balls, totalBalls }),
        label: `${Math.floor((balls - 1) / ballsPerOver)}.${((balls - 1) % ballsPerOver) + 1}`,
      });
    }),
  );
  return series;
};

// ------------------------------------------------------------- commentary

export type CommentaryTag = "dot" | "run" | "four" | "six" | "wicket" | "extra";

export type NoteKind = "duck" | "fall" | "hatTrick" | "onHatTrick" | "wickets" | "haul" | "pair" | "row" | "dropped" | "milestone" | "stand" | "team" | "target";

export interface CommentaryBall {
  kind: "ball";
  key: string;
  /** 0-based over this item belongs to (for paging by over). */
  overIndex: number;
  /** e.g. "3.4" */
  overBall: string;
  tag: CommentaryTag;
  /** Short badge text: "4", "W", "1wd" ... */
  badge: string;
  /** "Hardik to Ashok" (empty when the match has no player names). */
  who: string;
  text: string;
  /** Dismissal detail: "Ashok c Jay b Hardik 34 (21) · 4s 3 · 6s 1". */
  extra?: string;
  /** Striker's score after this ball, e.g. "Ashok 34 (21)". */
  batterScore?: string;
  /** Milestones and moments: fifties, team 100, hat-tricks, partnerships... */
  notes?: string[];
  /** What each note is about, in the same order. */
  noteKinds?: NoteKind[];
  /** Highlights filter: boundaries, wickets and milestones. */
  highlight: boolean;
  /** With a recorded direction: exactly where it went, and how often it has gone there. */
  detail?: string;
  // The facts, for the spoken commentary (utils/liveCommentary.ts).
  striker: string;
  bowler: string;
  /** Off the bat. */
  runs: number;
  /** Team score after the ball: "56/2". */
  total: string;
  freeHit?: boolean;
  noBall?: boolean;
  /** The striker's score after the ball. */
  batterRuns?: number;
  batterBalls?: number;
  out?: string;
  /** "caught by Jay" */
  how?: string;
  outFacts?: OutFacts;
  /** The bowler, when the wicket is theirs and `how` doesn't say so. */
  bowledBy?: string;
  outRuns?: number;
  outBalls?: number;
  /** The stumps were hit. */
  stumps?: boolean;
  /** Chase only: runs and balls left. */
  need?: number;
  left?: number;
}

export interface CommentaryOverEnd {
  kind: "overEnd";
  key: string;
  overIndex: number;
  over: number;
  runs: number;
  wickets: number;
  total: string;
  bowler?: string;
  bowlerFigures?: string;
  batters: string[];
  /** The over ball by ball, e.g. ["1", "4", "•", "W", "1wd", "2"]. */
  balls: string[];
  /** Chase only: "Need 62 from 30 balls · RRR 12.40". */
  chase?: string;
  need?: number;
  left?: number;
  rate?: string;
}

/** A line between balls: a new batter, a bowler into the attack. */
export interface CommentaryEvent {
  kind: "event";
  key: string;
  overIndex: number;
  text: string;
}

export type CommentaryItem = CommentaryBall | CommentaryOverEnd | CommentaryEvent;


/** The part of the ground, finer than the eight zones. "" = straight back past the bowler. */
const areaOf = (shot: { x: number; y: number; lh?: boolean }): Area => {
  let deg = (Math.atan2(shot.lh ? -shot.x : shot.x, shot.y) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  const areas: Array<[number, Area]> = [
    [8, ""], [45, "long off"], [67, "extra cover"], [82, "cover"], [103, "point"], [135, "backward point"], [168, "third man"],
    [192, "long stop"], [225, "fine leg"], [252, "backward square leg"], [270, "square leg"], [292, "mid-wicket"], [315, "cow corner"], [352, "long on"], [361, ""],
  ];
  return areas.find(([to]) => deg < to)![1];
};

/** Exactly where a ball with a recorded direction went. */
const shotDetail = (e: StatEvent, runs: number, say: CommentaryWords): string =>
  isValidShot(e.shot) && runs > 0 ? say.shotDetail(areaOf(e.shot), runs, Math.hypot(e.shot.x, e.shot.y)) : "";

const oversText = (balls: number, bpo: number) => `${Math.floor(balls / bpo)}.${balls % bpo}`;

export interface CommentaryOptions {
  /** Legal balls in the innings (0 when not fixed). */
  inningsBalls?: number;
  /** Chase only: runs to win. */
  target?: number;
  lang?: CommentaryLang;
}

/**
 * Ball-by-ball commentary for one innings, oldest first: each ball with the
 * striker's score, milestones and moments, lines for new batters and
 * bowlers, and an end-of-over summary (with the chase equation when
 * chasing). Reverse it for a live feed.
 */
export const buildCommentary = (
  team: string,
  overs: OversMap | undefined,
  ballsPerOver = 6,
  options: CommentaryOptions | number = {},
): CommentaryItem[] => {
  const opts: CommentaryOptions = typeof options === "number" ? { inningsBalls: options } : options;
  const inningsBalls = opts.inningsBalls ?? 0;
  const target = opts.target ?? 0;
  const say = wordsOf(opts.lang ?? "en");

  const items: CommentaryItem[] = [];
  const bat = new Map<string, { runs: number; balls: number; fours: number; sixes: number }>();
  const bowl = new Map<string, { balls: number; runs: number; wickets: number; maidens: number }>();
  const outBatters = new Set<string>();
  const seenBatters = new Set<string>();
  const seenBowlers = new Set<string>();
  const boundaryRun = new Map<string, number>();
  // Recorded directions per batter: boundaries by area, and runs on each side.
  const wheel = new Map<string, { boundaries: Map<string, number>; shots: number; off: number; leg: number }>();
  // Consecutive bowler wickets per bowler (hat-tricks): reset by any other legal ball they bowl.
  const wicketStreak = new Map<string, number>();
  let total = 0;
  let wicketsDown = 0;
  let legalTotal = 0;
  let freeHitNext = false;
  let pairKey = "";
  let pair = { runs: 0, balls: 0, names: [] as string[] };
  const teamMilestones = [50, 100, 150, 200, 250, 300];
  let started = false;

  sortedOvers(overs).forEach(({ over, events }) => {
    let legalInOver = 0;
    let overRuns = 0;
    let overWickets = 0;
    let overBowler = "";
    let bowlerConcededInOver = 0;
    const overBalls: string[] = [];

    events.forEach((e, i) => {
      const striker = str(e.striker);
      const nonStriker = str(e.nonStriker);
      const bowler = str(e.bowler);
      const key = `${team}-${over}-${i}`;

      // New batters and bowlers, before their first ball.
      const arrivals = [striker, nonStriker].filter((n) => n && !seenBatters.has(n));
      if (!started && (striker || bowler)) {
        started = true;
        if (arrivals.length) {
          items.push({
            kind: "event",
            key: `${key}-open`,
            overIndex: over,
            text: say.openers(arrivals, bowler),
          });
        }
        arrivals.forEach((n) => seenBatters.add(n));
        if (bowler) seenBowlers.add(bowler);
      } else {
        arrivals.forEach((n) => {
          seenBatters.add(n);
          items.push({ kind: "event", key: `${key}-in-${n}`, overIndex: over, text: say.newBatter(n) });
        });
        if (bowler && !seenBowlers.has(bowler)) {
          seenBowlers.add(bowler);
          items.push({ kind: "event", key: `${key}-bowl`, overIndex: over, text: say.newBowler(bowler) });
        }
      }
      if (bowler) overBowler = bowler;

      const legal = isLegalBall(e);
      const value = num(e.value);
      const totalRuns = eventTotalRuns(e);
      const batRuns = batterRunsOf(e);
      const isNoBall = e.type === "no-ball" || e.type === "no-ball-extra" || e.extra_type === "no-ball-extra";
      const conceded = e.type === "bye" || e.type === "leg-bye" || e.type === "penalty" ? 0 : totalRuns;
      const freeHit = freeHitNext;
      const totalBefore = total;
      total += totalRuns;
      overRuns += totalRuns;
      bowlerConcededInOver += conceded;
      const ballNo = legalInOver + 1;
      if (legal) {
        legalInOver += 1;
        legalTotal += 1;
      }
      freeHitNext = isNoBall ? true : legal ? false : freeHitNext;

      // Partnership: a new one whenever the pair changes.
      const pk = [striker, nonStriker].filter(Boolean).sort().join("|");
      if (pk && pk !== pairKey) {
        pairKey = pk;
        pair = { runs: 0, balls: 0, names: [striker, nonStriker].filter(Boolean) };
      }
      const pairBefore = pair.runs;
      pair.runs += totalRuns;
      if (legal) pair.balls += 1;

      let before = 0;
      if (striker) {
        const b = bat.get(striker) ?? { runs: 0, balls: 0, fours: 0, sixes: 0 };
        before = b.runs;
        b.runs += batRuns;
        if (legal) b.balls += 1;
        if (batRuns === 4 && e.type !== "wicket") b.fours += 1;
        if (batRuns === 6 && e.type !== "wicket") b.sixes += 1;
        bat.set(striker, b);
      }
      const isBowlerWicket = e.type === "wicket" && e.wicketType !== "run-out" && e.extra_type !== "no-ball-extra";
      let bowlerWicketsNow = 0;
      if (bowler) {
        const w = bowl.get(bowler) ?? { balls: 0, runs: 0, wickets: 0, maidens: 0 };
        w.runs += conceded;
        if (legal) w.balls += 1;
        if (isBowlerWicket) w.wickets += 1;
        bowlerWicketsNow = w.wickets;
        bowl.set(bowler, w);
        if (isBowlerWicket) wicketStreak.set(bowler, (wicketStreak.get(bowler) ?? 0) + 1);
        else if (legal) wicketStreak.set(bowler, 0);
      }

      let tag: CommentaryTag = "run";
      let badge = String(totalRuns);
      let text = "";
      let extra: string | undefined;
      let facts: Partial<CommentaryBall> = {};
      const notes: string[] = [];
      const noteKinds: NoteKind[] = [];
      const note = (kind: NoteKind, words: string) => {
        notes.push(words);
        noteKinds.push(kind);
      };
      const zone = isValidShot(e.shot) ? shotZoneOf(e.shot) : undefined;

      if (e.type === "wicket") {
        tag = "wicket";
        badge = "W";
        wicketsDown += 1;
        overWickets += 1;
        const out = str(e.outBatsman) || striker;
        if (out) outBatters.add(out);
        const offWide = e.extra_type === "wide";
        const fielder = str(e.dismissalBy);
        const outFacts: OutFacts = {
          type: e.wicketType,
          fielder: fielder !== bowler || e.wicketType !== "caught" ? fielder : "",
          bowler,
          completed: offWide ? value - 1 : value,
          off: isNoBall ? "no ball" : offWide ? "wide" : "",
        };
        const how = say.how(outFacts);
        text = say.out(outFacts);
        const o = out ? bat.get(out) : undefined;
        if (out) {
          const caughtBy = e.wicketType === "caught" && str(e.dismissalBy) && str(e.dismissalBy) !== bowler ? ` c ${str(e.dismissalBy)}` : "";
          const stumpedBy = e.wicketType === "stumped" && str(e.dismissalBy) ? ` st ${str(e.dismissalBy)}` : "";
          const bowledPart = e.wicketType === "run-out" ? "" : bowler ? ` b ${bowler}` : "";
          const boundaries = o && (o.fours || o.sixes) ? ` · 4s ${o.fours} · 6s ${o.sixes}` : "";
          extra = `${out}${caughtBy}${stumpedBy}${bowledPart} ${o ? `${o.runs} (${o.balls})` : ""}${boundaries}`.replace(/\s+/g, " ").trim();
          if (o && o.runs === 0) note("duck", o.balls <= 1 ? say.goldenDuck : say.duck);
        }
        facts = {
          outFacts,
          ...(out ? { out, how, ...(o ? { outRuns: o.runs, outBalls: o.balls } : {}) } : {}),
          ...(isBowlerWicket && bowler && (e.wicketType !== "caught" || outFacts.fielder) ? { bowledBy: bowler } : {}),
          stumps: e.wicketType === "bowled" || e.wicketType === "stumped" || e.wicketType === "run-out" || e.wicketType === "hit-wicket",
        };
        note("fall", say.fallOfWicket(total, wicketsDown, oversText(legalTotal, ballsPerOver)));
        if (isBowlerWicket && bowler) {
          const streak = wicketStreak.get(bowler) ?? 0;
          if (streak === 3) note("hatTrick", say.hatTrick(bowler));
          else if (streak === 2) note("onHatTrick", say.onHatTrick(bowler));
          if (bowlerWicketsNow === 3 || bowlerWicketsNow === 5) note(bowlerWicketsNow === 5 ? "haul" : "wickets", say.nthWicket(bowlerWicketsNow, bowler));
        }
      } else if (e.type === "wide") {
        tag = "extra";
        badge = `${totalRuns}wd`;
        text = say.wide(totalRuns - 1);
      } else if (isNoBall) {
        tag = batRuns >= 6 ? "six" : batRuns >= 4 ? "four" : "extra";
        badge = batRuns > 0 ? `${batRuns}nb` : "nb";
        text = say.noBall(batRuns, zone);
      } else if (e.type === "bye" || e.type === "leg-bye") {
        tag = "extra";
        badge = `${value}${e.type === "bye" ? "b" : "lb"}`;
        text = say.byes(value, e.type === "leg-bye");
      } else if (e.type === "penalty") {
        tag = "extra";
        badge = `${value}p`;
        text = say.penalty(value);
      } else if (value === 0) {
        tag = "dot";
        badge = "•";
        text = say.noRun;
      } else if (value === 6) {
        tag = "six";
        text = say.six(zone);
      } else if (value === 4) {
        tag = "four";
        text = say.four(zone);
      } else {
        text = say.runs(value, zone);
      }
      if (freeHit) text = say.freeHit(text);

      let detail = e.type === "wicket" ? "" : shotDetail(e, batRuns, say);
      if (detail && striker && isValidShot(e.shot)) {
        const w = wheel.get(striker) ?? { boundaries: new Map<string, number>(), shots: 0, off: 0, leg: 0 };
        wheel.set(striker, w);
        w.shots += 1;
        if (isOffSideZone(shotZoneOf(e.shot))) w.off += batRuns;
        else w.leg += batRuns;
        if (batRuns >= 4) {
          const place = shotZoneOf(e.shot);
          const there = (w.boundaries.get(place) ?? 0) + 1;
          w.boundaries.set(place, there);
          if (there >= 2) detail += ` ${say.boundaryThere(there, striker)}`;
        }
        // Now and then: where the runs come from, when one side stands out.
        const side = w.off >= w.leg ? "off" : "leg";
        const there = w[side];
        const all = w.off + w.leg;
        if (w.shots % 8 === 0 && there / all >= 0.7) detail += ` ${say.side(side, there, all, striker)}`;
      }

      // Boundaries in a row by the same batter.
      if (striker && (tag === "four" || tag === "six")) {
        const run = (boundaryRun.get(striker) ?? 0) + 1;
        boundaryRun.set(striker, run);
        if (run === 2) note("pair", say.backToBack);
        else if (run >= 3) note("row", say.inARow(run, striker));
      } else if (striker && legal) {
        boundaryRun.set(striker, 0);
      }

      if (str(e.dropped)) note("dropped", say.dropped(str(e.dropped), striker));

      // Batting milestones.
      if (striker && e.type !== "wicket") {
        const now = bat.get(striker)!;
        [50, 100].forEach((m) => {
          if (before < m && now.runs >= m) note("milestone", say.milestone(m, striker, now.runs, now.balls));
        });
      }
      // Partnership and team milestones.
      [50, 100, 150].forEach((m) => {
        if (pairBefore < m && pair.runs >= m && pair.names.length === 2 && e.type !== "wicket") {
          note("stand", say.stand(m, pair.names[0], pair.names[1], pair.balls));
        }
      });
      teamMilestones.forEach((m) => {
        if (totalBefore < m && total >= m) note("team", say.teamReach(team, m, oversText(legalTotal, ballsPerOver)));
      });
      if (target > 0 && totalBefore < target && total >= target) note("target", say.targetReached(team, target));

      const sb = striker && e.type !== "wicket" ? bat.get(striker) : undefined;
      overBalls.push(badge);
      items.push({
        kind: "ball",
        key,
        overIndex: over,
        overBall: `${over}.${ballNo}`,
        tag,
        badge,
        who: bowler && striker ? say.who(bowler, striker) : striker || bowler,
        text,
        ...(extra ? { extra } : {}),
        ...(sb ? { batterScore: `${striker} ${sb.runs} (${sb.balls})` } : {}),
        ...(notes.length ? { notes, noteKinds } : {}),
        ...(detail ? { detail } : {}),
        striker,
        bowler,
        runs: batRuns,
        total: `${total}/${wicketsDown}`,
        ...(freeHit ? { freeHit } : {}),
        ...(isNoBall ? { noBall: true } : {}),
        ...(sb ? { batterRuns: sb.runs, batterBalls: sb.balls } : {}),
        ...facts,
        ...(target > 0 && inningsBalls > 0 ? { need: Math.max(target - total, 0), left: Math.max(inningsBalls - legalTotal, 0) } : {}),
        highlight: tag === "four" || tag === "six" || tag === "wicket" || notes.length > 0,
      });
    });

    const overDone = legalInOver >= ballsPerOver || (inningsBalls > 0 && legalTotal >= inningsBalls);
    if (overDone) {
      if (overBowler && bowlerConcededInOver === 0 && legalInOver >= ballsPerOver) {
        const w = bowl.get(overBowler);
        if (w) w.maidens += 1;
      }
      const w = overBowler ? bowl.get(overBowler) : undefined;
      const lastStriker = [...events].reverse().find((e) => str(e.striker));
      const atCrease = lastStriker
        ? [str(lastStriker.striker), str(lastStriker.nonStriker)].filter((n) => n && !outBatters.has(n))
        : [];
      let chase: { chase: string; need: number; left: number; rate: string } | undefined;
      if (target > 0 && inningsBalls > 0 && total < target) {
        const need = target - total;
        const left = inningsBalls - legalTotal;
        if (left > 0) {
          const rate = ((need * ballsPerOver) / left).toFixed(2);
          chase = { chase: say.chase(need, left, rate), need, left, rate };
        }
      }
      items.push({
        kind: "overEnd",
        key: `${team}-${over}-end`,
        overIndex: over,
        over: over + 1,
        runs: overRuns,
        wickets: overWickets,
        total: `${total}/${wicketsDown}`,
        ...(overBowler && w
          ? {
              bowler: overBowler,
              bowlerFigures: `${Math.floor(w.balls / ballsPerOver)}${w.balls % ballsPerOver ? `.${w.balls % ballsPerOver}` : ""}-${w.maidens}-${w.runs}-${w.wickets}`,
            }
          : {}),
        batters: atCrease
          .map((name) => {
            const b = bat.get(name);
            return b ? `${name} ${b.runs} (${b.balls})` : "";
          })
          .filter(Boolean),
        balls: overBalls,
        ...(chase ?? {}),
      });
    }
  });
  return items;
};

/** True when any ball in these overs has a recorded shot direction. */
export const hasShotData = (overs: Record<string | number, Array<{ shot?: unknown } | undefined> | undefined> | undefined): boolean =>
  Object.values(overs ?? {}).some((list) => (list ?? []).some((e) => Boolean(e?.shot)));
