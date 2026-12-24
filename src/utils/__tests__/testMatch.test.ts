import type { ScoreState } from "../../types/cricket";
import { getWinningSummaryFromSnapshot, buildInningsSummaries } from "../completedMatches";
import { aggregatePerformances, extractInnings, getPlayerPerformance } from "../matchStats";
import { mvpPoints, performanceSummary } from "../mvpPoints";
import { hasWinner } from "../rain";
import { decodeScoreStateWire, encodeScoreStateForWire } from "../scoreStateWire";
import {
  DRAW, followOnChoice, followOnLead, nextTargetScore, situationText, testInnings, testOutcome, testResultText, testScoreLine,
} from "../testMatch";
import { freezeHalf, testHalves, testHeader } from "../testView";

type Balls = ScoreState["recentEventsByTeams"][string];
/** An innings of `runs` in singles by `name` and then `wickets` wickets, bowled by `bowler`. */
const innings = (runs: number, wickets: number, name = "Bat", bowler = "Bowl"): Balls => {
  const events = [
    ...Array.from({ length: runs }, () => ({ type: "run", value: 1, striker: name, nonStriker: "Other", bowler })),
    ...Array.from({ length: wickets }, () => ({ type: "wicket", value: 0, striker: name, nonStriker: "Other", outBatsman: name, wicketType: "bowled", bowler })),
  ];
  return Object.fromEntries(Array.from({ length: Math.ceil(events.length / 6) }, (_, o) => [o, events.slice(o * 6, o * 6 + 6)])) as unknown as Balls;
};
const half = (teams: string[], a: Balls, b?: Balls) => ({ teams, recentEventsByTeams: { [teams[0]]: a, ...(b ? { [teams[1]]: b } : {}) } });
const state = (now: ReturnType<typeof half>, targetScore = 0, test: Partial<ScoreState["test"]> = {}) =>
  ({
    ...now, targetScore, score: 0, wickets: 0, currentOver: 0, currentBallOfOver: 0, targetOvers: 90, totalBalls: 0, remainingBalls: 0,
    winningTeam: "", recentEvents: {}, playerRosterByTeam: {}, test: { days: 5, day: 1, ...test },
  }) as unknown as ScoreState;
const AB = ["Lions", "Tigers"];

test("the follow-on needs the lead in Law 14", () => {
  expect([1, 2, 3, 4, 5].map(followOnLead)).toEqual([75, 100, 150, 150, 200]);
  const after = (first: number, second: number, days = 5) => followOnChoice(state(half(AB, innings(first, 10), innings(second, 10)), first + 1, { days }));
  expect(after(300, 100)).toEqual({ lead: 200, allowed: true });
  expect(after(300, 101)).toEqual({ lead: 199, allowed: false });
  expect(after(300, 200, 2)).toEqual({ lead: 100, allowed: true });
});

test("where the match stands in every innings", () => {
  expect(situationText(state(half(AB, innings(50, 2))))).toBe("");
  const second = state(half(AB, innings(200, 10), innings(155, 3)), 201);
  expect(situationText(second)).toBe("Tigers trail by 45 runs");
  // Passing the first innings doesn't win anything.
  const ahead = state(half(AB, innings(200, 10), innings(210, 3)), 201);
  expect(situationText(ahead)).toBe("Tigers lead by 10 runs");
  expect(testOutcome(ahead, false)).toBe("");
  expect(testOutcome(ahead, true)).toBe("");
  const first = freezeHalf(half(AB, innings(200, 10), innings(150, 10)));
  const third = state(half(AB, innings(80, 4)), 0, { first });
  expect(situationText(third)).toBe("Lions lead by 130 runs");
  expect(nextTargetScore(third)).toBe(131);
  const fourth = state(half(AB, innings(80, 10), innings(31, 1)), 131, { first });
  expect(situationText(fourth)).toBe("Tigers need 100 runs to win");
  expect(testScoreLine(fourth, "Tigers")).toBe("150 & 31/1");
  expect(testHeader(fourth)).toEqual({ day: "Day 1", situation: "Tigers need 100 runs to win", scores: "Lions 200 & 80 · Tigers 150 & 31/1" });
});

describe("results", () => {
  const first = freezeHalf(half(AB, innings(200, 10), innings(150, 10)));
  const result = (s: ScoreState, over: boolean) => {
    const winner = testOutcome(s, over);
    return [winner, getWinningSummaryFromSnapshot({ ...s, winningTeam: winner }, winner).resultText];
  };
  test("by wickets, by runs, tied", () => {
    expect(result(state(half(AB, innings(80, 10), innings(131, 4)), 131, { first }), false)).toEqual(["Tigers", "Tigers won by 6 wickets"]);
    expect(result(state(half(AB, innings(80, 10), innings(100, 10)), 131, { first }), true)).toEqual(["Lions", "Lions won by 30 runs"]);
    expect(result(state(half(AB, innings(80, 10), innings(130, 10)), 131, { first }), true)).toEqual(["Tied", "Match tied"]);
    expect(testOutcome(state(half(AB, innings(80, 10), innings(130, 9)), 131, { first }), false)).toBe("");
  });
  test("by an innings, also after a follow-on", () => {
    const big = freezeHalf(half(AB, innings(400, 5), innings(100, 10)));
    const followOn = state(half(["Tigers", "Lions"], innings(255, 10)), 0, { first: big, followOn: true, declared: [1] });
    expect(situationText(followOn)).toBe("Tigers trail by 45 runs");
    expect(testOutcome(followOn, false)).toBe("");
    expect(result(followOn, true)).toEqual(["Lions", "Lions won by an innings and 45 runs"]);
    expect(testScoreLine(followOn, "Lions")).toBe("400/5d");
    // Level: the other side still needs one run.
    const level = state(half(["Tigers", "Lions"], innings(300, 10)), 0, { first: big });
    expect(testOutcome(level, true)).toBe("");
    expect(nextTargetScore(level)).toBe(1);
  });
  test("a draw names the first innings lead only once it is settled", () => {
    expect(testResultText(state(half(AB, innings(80, 1)), 0, { first }), DRAW)).toBe("Match drawn (Lions led on first innings)");
    expect(testResultText(state(half(AB, innings(200, 10), innings(20, 1)), 201), DRAW)).toBe("Match drawn");
    expect(testResultText(state(half(AB, innings(20, 10), innings(21, 1)), 21), DRAW)).toBe("Match drawn (Tigers led on first innings)");
    expect(hasWinner(DRAW)).toBe(false);
  });
});

test("smaller squads are all out with one batter left", () => {
  const s = { ...state(half(AB, innings(30, 5))), playerRosterByTeam: { Lions: ["a", "b", "c", "d", "e", "f"], Tigers: [] } };
  expect(testInnings(s)[0]).toMatchObject({ allOut: true, wickets: 5 });
});

describe("figures", () => {
  const first = freezeHalf(half(AB, innings(120, 1, "Asha", "Tara"), innings(60, 1, "Tara", "Asha")));
  const s = {
    ...state(half(["Tigers", "Lions"], innings(40, 1, "Tara", "Asha"), innings(10, 0, "Asha", "Tara")), 1, { first, followOn: true }),
    winningTeam: "Lions",
  };
  test("four innings, in the order they were played", () => {
    expect(extractInnings(s as never).map((i) => [i.battingTeam, i.teamInnings, i.runs])).toEqual([["Lions", 1, 120], ["Tigers", 1, 60], ["Tigers", 2, 40], ["Lions", 2, 10]]);
    expect(buildInningsSummaries(s).map((i) => [i.battingTeam, i.teamInnings])).toEqual([["Lions", 1], ["Tigers", 1], ["Tigers", 2], ["Lions", 2]]);
  });
  test("both innings count for the player, one match", () => {
    const perf = getPlayerPerformance(s as never, "Lions", "Asha")!;
    expect(perf.batting?.runs).toBe(120);
    expect(perf.batting2).toMatchObject({ runs: 10, out: false });
    expect(performanceSummary(perf)).toBe("120 (121) & 10* (10) · 1/60 & 1/40");
    const career = aggregatePerformances([perf]);
    expect(career).toMatchObject({ matches: 1, wins: 1 });
    expect(career.batting).toMatchObject({ innings: 2, runs: 130, hundreds: 1, notOuts: 1, highest: 120, average: 130 });
    expect(career.bowling).toMatchObject({ innings: 2, wickets: 2, runs: 100, bestWickets: 1, bestRuns: 40 });
    expect(mvpPoints(perf).batting).toBeGreaterThan(mvpPoints({ ...perf, batting2: undefined }).batting);
  });
  test("viewers get the same match, and each half as a match of its own", () => {
    const back = decodeScoreStateWire(JSON.parse(JSON.stringify(encodeScoreStateForWire(s))));
    expect(testInnings(back)).toEqual(testInnings(s));
    const [one, two] = testHalves(back);
    expect(one).toMatchObject({ teams: AB, targetScore: 121, score: 60, winningTeam: "" });
    expect(one.playerScorecardByTeam?.Lions.batting.Asha.runs).toBe(120);
    expect(one.test).toBeUndefined();
    expect(two).toBe(back);
  });
});
