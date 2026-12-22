import type { BallEvent, RainCut, RainState, ScoreState } from "../../types/cricket";
import { getWinningSummaryFromSnapshot } from "../completedMatches";
import { dlsResource } from "../dlsTable";
import { firstInningsRuns, hasWinner, isRevisedTarget, methodSuffix, NO_RESULT, revisedTargetText } from "../rain";
import { cutFirstInnings, defaultChaseBalls, lastCutOf, reviseChase, startChase, targetFor, undoCut } from "../rainMath";
import { decodeScoreStateWire, encodeScoreStateForWire } from "../scoreStateWire";

const cut = (innings: 1 | 2, before: number, after: number, bowled: number, wickets: number): RainCut => ({ innings, before, after, bowled, wickets, events: bowled });

describe("DLS Standard Edition", () => {
  test("the table matches the printed one", () => {
    // overs left, wickets lost, percent
    ([
      [50, 0, 100], [50, 9, 4.7], [45, 0, 95], [40, 2, 77.8], [30, 3, 61.6], [30, 5, 44.7], [25, 7, 21.6],
      [20, 0, 56.6], [20, 4, 44.6], [15, 1, 44.1], [10, 5, 26.1], [10, 8, 11.4], [5, 0, 17.2], [5, 9, 4.6], [1, 0, 3.6], [1, 9, 2.5],
    ] as const).forEach(([overs, wickets, percent]) => expect(dlsResource(overs * 6, wickets)).toBe(Math.round(percent * 10)));
    // During an over: 2.5 overs left, 8 down; 7.4 left, 6 down.
    expect(dlsResource(17, 8)).toBe(69);
    expect(dlsResource(46, 6)).toBe(194);
    expect([dlsResource(0, 0), dlsResource(60, 10)]).toEqual([0, 0]);
  });

  test("the ICC's worked examples", () => {
    const dls = (runs: number, cuts: RainCut[], firstBalls: number) => targetFor(runs, cuts, firstBalls, "dls", 245);
    // 1. First innings cut from 50 to 40 overs at 79/3 after 20.
    expect(dls(180, [cut(1, 300, 240, 120, 3)], 240)).toBe(185);
    // 2. A 45-over match, chase of 35.
    expect(dls(212, [cut(2, 270, 210, 0, 0)], 270)).toBe(185);
    // 3 and 4. The chase stops at 40/1 after 12 (10 overs lost), then at 98/3 (2 lost), then for good.
    const third = [cut(2, 300, 240, 72, 1)];
    expect(dls(250, third, 300)).toBe(218);
    const fourth = [...third, cut(2, 240, 228, 132, 3)];
    expect(dls(250, fourth, 300)).toBe(209);
    expect(dls(250, [...fourth, cut(2, 228, 182, 182, 6)], 300)).toBe(160); // par 159
    // 5 and 6. First innings ended at 47.1 overs, 8 down; chase of 33, then 5 more lost at 25 overs, 2 down.
    const fifth = [cut(1, 300, 283, 283, 8), cut(2, 283, 198, 0, 0)];
    expect(dls(226, fifth, 283)).toBe(194);
    expect(dls(226, [...fifth, cut(2, 198, 168, 150, 2)], 283)).toBe(158);
  });
});

test("run rate method: the first side's rate over the chase", () => {
  expect(targetFor(152, [cut(2, 120, 72, 0, 0)], 120, "run-rate")).toBe(92);
  // Both sides cut alike: the ordinary target.
  expect(targetFor(90, [cut(1, 120, 60, 30, 2)], 60, "run-rate")).toBe(91);
});

test("a match without rain starts its chase as always", () => {
  expect(startChase({ score: 140, totalBalls: 120 }, "overs")).toEqual({ targetScore: 141, totalBalls: 120, targetOvers: 20, remainingBalls: 120 });
});

test("rain before a ball is bowled only shortens the match", () => {
  const rain = cutFirstInnings(undefined, 120, 60, { bowled: 0, wickets: 0, events: 0 });
  const chase = startChase({ score: 80, totalBalls: 60, rain }, "overs");
  expect(chase).toMatchObject({ targetScore: 81, totalBalls: 60 });
  expect(isRevisedTarget(chase)).toBe(false);
});

test("a first innings stopped during an over: the chase gets whole overs", () => {
  expect([defaultChaseBalls(63, "overs"), defaultChaseBalls(4, "overs"), defaultChaseBalls(63, "balls")]).toEqual([60, 4, 63]);
  const rain = cutFirstInnings(undefined, 120, 63, { bowled: 63, wickets: 3, events: 65 });
  const chase = startChase({ score: 80, totalBalls: 63, rain }, "overs");
  expect(chase).toMatchObject({ totalBalls: 60, remainingBalls: 60, targetOvers: 10 });
  // They lost overs they were counting on, so the chase needs more than 81.
  expect(chase.targetScore).toBeGreaterThan(81);
  expect(firstInningsRuns(chase)).toBe(80);
  expect(revisedTargetText(chase)).toBe(`Revised target ${chase.targetScore} from 10 overs (DLS method)`);
});

const chaseOf160 = { totalBalls: 120, targetScore: 161 };
const at = { bowled: 60, wickets: 2, events: 62 };

test("a rain change can be taken back, one at a time", () => {
  const first = reviseChase(160, chaseOf160, at, { after: 90, method: "dls" }, "overs");
  expect(first).toMatchObject({ totalBalls: 90, remainingBalls: 30, targetOvers: 15 });
  expect(first.targetScore).toBeLessThan(161);
  const second = reviseChase(160, first, { bowled: 72, wickets: 2, events: 74 }, { after: 84, method: "umpires", typedTarget: 120 }, "overs");
  expect(second).toMatchObject({ targetScore: 120, totalBalls: 84, remainingBalls: 12 });
  const back = undoCut(second.rain!, 120, 72, "overs");
  expect(back).toMatchObject({ targetScore: first.targetScore, totalBalls: 90, remainingBalls: 18, rain: { method: "dls" } });
  expect(undoCut(back.rain!, back.targetScore, 60, "overs")).toEqual({ targetScore: 161, totalBalls: 120, targetOvers: 20, remainingBalls: 60, rain: undefined });
  // Only changes of the innings being played.
  expect(lastCutOf(cutFirstInnings(undefined, 120, 60, at), true)).toBeUndefined();
});

test("rain that ended the first innings can be told later", () => {
  const told = reviseChase(90, { totalBalls: 120, targetScore: 91 }, { bowled: 0, wickets: 0, events: 0 }, { after: 72, method: "run-rate", firstStopped: { bowled: 72, wickets: 4 } }, "overs");
  expect(told).toMatchObject({ targetScore: 91, totalBalls: 72 });
  expect(undoCut(told.rain!, 91, 0, "overs").rain).toBeUndefined();
});

// --- Result text ----------------------------------------------------------------
const balls = (n: number, runs: number, wickets = 0): BallEvent[] =>
  Array.from({ length: n }, (_, i) => (i < wickets ? { type: "wicket", value: 0 } : { type: "run", value: i === wickets ? runs : 0 }) as BallEvent);
const match = (second: BallEvent[], targetScore: number, rain?: RainState): ScoreState =>
  ({
    teams: ["Tigers", "Lions"], targetScore, rain, totalBalls: 72, targetOvers: 12, winningTeam: "",
    recentEventsByTeams: { Tigers: { 0: balls(120, 180) }, Lions: { 0: second } },
  }) as unknown as ScoreState;
const text = (s: ScoreState, winner: string) => getWinningSummaryFromSnapshot(s, winner).resultText;
const rainOf = (method: RainState["method"], extra: Partial<RainState> = {}): RainState => ({ method, firstRuns: 180, firstBalls: 120, cuts: [cut(2, 120, 72, 30, 1)], ...extra });

test("the result says how the target was made", () => {
  expect(text(match(balls(72, 107), 120, rainOf("dls")), "Tigers")).toBe("Tigers won by 12 runs (DLS method)");
  expect(text(match(balls(60, 121, 3), 120, rainOf("run-rate")), "Lions")).toBe("Lions won by 7 wickets (run rate method)");
  expect(text(match(balls(72, 119), 120, rainOf("umpires")), "Tied")).toBe("Match tied (revised target)");
  expect(text(match([], 0), NO_RESULT)).toBe("No result");
});

test("rain ends the chase: ahead of par wins by runs", () => {
  const stopped = rainOf("dls", { stopped: true });
  expect(text(match(balls(40, 85, 2), 80, stopped), "Lions")).toBe("Lions won by 6 runs (DLS method)");
  expect(text(match(balls(40, 78, 2), 80, stopped), "Tigers")).toBe("Tigers won by 1 run (DLS method)");
  expect(revisedTargetText({ ...match([], 80, stopped), totalBalls: 40 })).toBe("Par score 79 after 6.4 overs (DLS method)");
});

test("matches without rain read exactly as before", () => {
  const old = match(balls(72, 107), 181);
  expect(text(old, "Tigers")).toBe("Tigers won by 73 runs");
  expect(text(match(balls(60, 181, 3), 181), "Lions")).toBe("Lions won by 7 wickets");
  expect(text(old, "Tied")).toBe("Match tied");
  expect([firstInningsRuns(old), methodSuffix(old), revisedTargetText(old)]).toEqual([180, "", ""]);
  expect(["Tigers", "Tied", NO_RESULT, ""].map(hasWinner)).toEqual([true, false, false, false]);
});

test("a super over after a rain-hit tie is judged on its own", () => {
  const s = {
    ...match(balls(72, 119), 120, rainOf("dls")),
    superOvers: [{ teams: ["Lions", "Tigers"], winningTeam: "Lions", targetScore: 11, recentEventsByTeams: { Lions: { 0: balls(6, 10) }, Tigers: { 0: balls(6, 7) } } }],
  } as unknown as ScoreState;
  expect(text(s, "Lions")).toBe("Match tied. Lions won the Super Over (Lions won by 3 runs).");
});

test("the rain state travels to viewers and other phones", () => {
  const s = match(balls(30, 40, 1), 120, rainOf("dls"));
  expect(decodeScoreStateWire(JSON.parse(JSON.stringify(encodeScoreStateForWire(s)))).rain).toEqual(s.rain);
});
