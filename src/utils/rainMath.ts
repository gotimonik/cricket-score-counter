// Revised targets after rain: the sums, without React.
//
// DLS: the Duckworth-Lewis-Stern Standard Edition as published by the ICC
// (see dlsTable.ts). R1 and R2 are the resources each side had:
//   R2 < R1: target = S x R2 / R1, rounded down, + 1
//   R2 = R1: target = S + 1
//   R2 > R1: target = S + (R2 - R1) x G50 / 100, rounded down, + 1
// Run rate: S x (balls for the chase / balls for the first innings), rounded
// down, + 1. The par score is always the target minus one.
//
// A chase that rain ends is "cut" to the balls already bowled, so the same
// sums give the par score at that moment.
import { getBallsPerOver, type MatchLengthMode, type RainCut, type RainState, type TargetMethod } from "../types/cricket";
import { DLS_MAX_BALLS, dlsResource } from "./dlsTable";

/** Average 50-over score: 245 for top-level matches, 200 for most others. */
export const DEFAULT_G50 = 200;

const lost = (c: RainCut) => dlsResource(c.before - c.bowled, c.wickets) - dlsResource(c.after - c.bowled, c.wickets);
const inInnings = (cuts: RainCut[], innings: 1 | 2) => cuts.filter((c) => c.innings === innings);
const firstStart = (cuts: RainCut[], firstBalls: number) => inInnings(cuts, 1)[0]?.before ?? firstBalls;

/** The table stops at 50 overs a side. */
export const canUseDls = (cuts: RainCut[], firstBalls: number): boolean => firstStart(cuts, firstBalls) <= DLS_MAX_BALLS;

/** Resources of both sides, in tenths of a percent. */
export const resourcesOf = (cuts: RainCut[], firstBalls: number): { r1: number; r2: number } => ({
  r1: inInnings(cuts, 1).reduce((r, c) => r - lost(c), dlsResource(firstStart(cuts, firstBalls), 0)),
  r2: inInnings(cuts, 2).reduce((r, c) => r - lost(c), dlsResource(firstBalls, 0)),
});

export const targetFor = (
  firstRuns: number,
  cuts: RainCut[],
  firstBalls: number,
  method: Exclude<TargetMethod, "umpires">,
  g50 = DEFAULT_G50,
): number => {
  if (method === "dls") {
    const { r1, r2 } = resourcesOf(cuts, firstBalls);
    if (r2 > r1 || r1 <= 0) return firstRuns + Math.floor((Math.max(r2 - r1, 0) * g50) / 1000) + 1;
    return Math.floor((firstRuns * r2) / r1) + 1;
  }
  const lastOf = (innings: 1 | 2) => inInnings(cuts, innings).slice(-1)[0]?.after ?? firstBalls;
  const [balls1, balls2] = [lastOf(1), lastOf(2)];
  return (balls1 > 0 ? Math.floor((firstRuns * balls2) / balls1) : firstRuns) + 1;
};

export interface TargetChoice {
  /** Balls for the whole chase from now on. */
  after: number;
  method: TargetMethod;
  g50?: number;
  /** The umpires' target (method "umpires"). */
  typedTarget?: number;
  /** The match can't go on: the target becomes par + 1 at this point. */
  stopped?: boolean;
  /** The first innings was stopped by rain without the app being told: how far it got. */
  firstStopped?: { bowled: number; wickets: number };
}
/** Where the chase is when it is cut. */
export interface ChasePoint {
  bowled: number;
  wickets: number;
  events: number;
}
export interface ChaseSetup {
  targetScore: number;
  totalBalls: number;
  targetOvers: number;
  remainingBalls: number;
  rain?: RainState;
}

const setupOf = (rain: RainState, targetScore: number, totalBalls: number, mode: MatchLengthMode, bowled = 0): ChaseSetup => ({
  targetScore,
  totalBalls,
  targetOvers: Math.ceil(totalBalls / getBallsPerOver(mode)),
  remainingBalls: Math.max(totalBalls - bowled, 0),
  // Nothing was lost and the target is the usual one: an ordinary match.
  rain: !rain.cuts.length && !rain.stopped && targetScore === (rain.firstRuns ?? 0) + 1 ? undefined : rain,
});

/** A chase starts at a whole over, even when rain stopped the first innings during one. */
export const defaultChaseBalls = (firstBalls: number, mode: MatchLengthMode): number => {
  const bpo = getBallsPerOver(mode);
  return mode === "balls" || firstBalls < bpo ? firstBalls : Math.floor(firstBalls / bpo) * bpo;
};

/** The chase after the scorer's choice. `now` is its length and target until this moment. */
export const reviseChase = (
  firstRuns: number,
  now: { totalBalls: number; targetScore: number; rain?: RainState },
  at: ChasePoint,
  choice: TargetChoice,
  mode: MatchLengthMode,
): ChaseSetup => {
  const old = now.rain;
  const firstBalls = old?.firstBalls ?? now.totalBalls;
  const cuts = [...(old?.cuts ?? [])];
  const undo = { kept: cuts.length, targetScore: now.targetScore, method: old?.method, g50: old?.g50 };
  if (choice.firstStopped) {
    cuts.push({ innings: 1, before: firstBalls, after: choice.firstStopped.bowled, events: 0, ...choice.firstStopped });
  }
  const after = Math.min(Math.max(choice.stopped ? at.bowled : choice.after, at.bowled), now.totalBalls);
  cuts.push({ innings: 2, before: now.totalBalls, after, ...at, undo });
  const g50 = choice.g50 ?? old?.g50 ?? DEFAULT_G50;
  const targetScore =
    choice.method === "umpires"
      ? Math.max(1, Math.round(choice.typedTarget ?? now.targetScore))
      : targetFor(firstRuns, cuts, firstBalls, choice.method, g50);
  const rain: RainState = {
    method: choice.method,
    g50,
    cuts,
    firstRuns,
    firstBalls,
    ...(choice.stopped ? { stopped: true } : {}),
  };
  return setupOf(rain, targetScore, after, mode, at.bowled);
};

/** The first innings is over: the target and length of the chase. */
export const startChase = (
  first: { score: number; totalBalls: number; rain?: RainState },
  mode: MatchLengthMode,
  choice?: TargetChoice,
): ChaseSetup => {
  const { score, totalBalls, rain } = first;
  if (!rain && !choice) {
    return { targetScore: score + 1, totalBalls, targetOvers: Math.ceil(totalBalls / getBallsPerOver(mode)), remainingBalls: totalBalls };
  }
  const cuts = rain?.cuts ?? [];
  const method = choice?.method ?? rain?.method ?? (canUseDls(cuts, totalBalls) ? "dls" : "run-rate");
  const g50 = choice?.g50 ?? rain?.g50 ?? DEFAULT_G50;
  const auto = method === "umpires" ? "dls" : method;
  const base: RainState = { method: auto, g50, cuts, firstRuns: score, firstBalls: totalBalls };
  const targetScore = targetFor(score, cuts, totalBalls, auto, g50);
  const after = Math.min(choice?.after ?? defaultChaseBalls(totalBalls, mode), totalBalls);
  if (after === totalBalls && method !== "umpires") return setupOf(base, targetScore, totalBalls, mode);
  return reviseChase(
    score,
    { totalBalls, targetScore, rain: base },
    { bowled: 0, wickets: 0, events: 0 },
    { ...choice, after, method, g50 },
    mode,
  );
};

/** Rain during the first innings: both sides get `after` balls (= balls bowled: the innings is over). */
export const cutFirstInnings = (
  rain: RainState | undefined,
  totalBalls: number,
  after: number,
  at: ChasePoint,
): RainState => {
  const cuts = rain?.cuts ?? [];
  return { ...rain, cuts: [...cuts, { innings: 1, before: totalBalls, after, ...at, undo: { kept: cuts.length } }] };
};

/** The rain change that can be taken back now, if any: the latest one of this innings. */
export const lastCutOf = (rain: RainState | undefined, chasing: boolean): RainCut | undefined => {
  const cut = rain?.cuts[rain.cuts.length - 1];
  return cut?.undo && cut.innings === (chasing ? 2 : 1) ? cut : undefined;
};

/** Takes the latest rain change back. */
export const undoCut = (
  rain: RainState,
  targetScore: number,
  bowled: number,
  mode: MatchLengthMode,
): ChaseSetup => {
  const cut = rain.cuts[rain.cuts.length - 1];
  const undo = cut.undo ?? { kept: rain.cuts.length - 1 };
  const { stopped: _stopped, ...rest } = rain;
  const next: RainState = { ...rest, cuts: rain.cuts.slice(0, undo.kept), method: undo.method, g50: undo.g50 };
  if (cut.innings === 2) return setupOf(next, undo.targetScore ?? targetScore, cut.before, mode, bowled);
  return { ...setupOf(next, targetScore, cut.before, mode, bowled), remainingBalls: 0, rain: next.cuts.length ? next : undefined };
};
