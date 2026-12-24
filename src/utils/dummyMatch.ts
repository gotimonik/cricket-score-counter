// Dummy matches for trying out long matches on a real phone
// (/admin/dummy-match): a match that is already well under way, with made-up
// balls that follow the rules. It opens in the normal scoring screen with
// `dummy: true`, which keeps it out of every save, list and alert.
import type { BallEvent } from "../types/cricket";
import { eventTotalRuns, isLegalBall } from "./matchStats";
import type { MatchHandoff } from "./scorerDevice";
import { nextTargetScore, type TestHalf, type TestSnapshot } from "./testMatch";

export type DummyKind = "t20" | "odi" | "test2" | "test4";

export const DUMMY_KINDS: { kind: DummyKind; title: string; detail: string }[] = [
  { kind: "test4", title: "Test match, last innings", detail: "Three innings of 90 overs done, 80 overs into the fourth" },
  { kind: "test2", title: "Test match, second innings", detail: "One innings of 90 overs done, 80 overs into the second" },
  { kind: "odi", title: "ODI, chase", detail: "50 overs done, 40 overs into the chase" },
  { kind: "t20", title: "T20, chase", detail: "20 overs done, 12 overs into the chase" },
];

export const dummyKindOf = (value: string | null): DummyKind | null => DUMMY_KINDS.find((k) => k.kind === value)?.kind ?? null;

export const DUMMY_TEAMS = ["Dummy Lions", "Dummy Tigers"];
const FIRST = ["Aarav", "Bilal", "Chris", "Dinesh", "Ethan", "Farhan", "Gaurav", "Harry", "Imran", "Jay", "Kunal"];
const LAST = [
  ["Shah", "Khan", "Patel", "Smith", "Mehta", "Ali", "Rao", "Brown", "Malik", "Desai", "Iyer"],
  ["Joshi", "Ahmed", "Taylor", "Nair", "Wilson", "Hussain", "Reddy", "Clark", "Sheikh", "Verma", "Pillai"],
];
const ROSTER: Record<string, string[]> = Object.fromEntries(DUMMY_TEAMS.map((team, t) => [team, FIRST.map((name, i) => `${name} ${LAST[t][i]}`)]));

type Overs = Record<number, BallEvent[]>;
type Random = () => number;
const randomFrom = (seed: number): Random => {
  let n = seed;
  return () => {
    n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff;
    return n / 0x7fffffff;
  };
};
const RUNS = [0, 0, 0, 0, 1, 1, 1, 2, 4, 0, 1, 6];

/** `limit`: stay under this many runs (a chase that isn't won yet). */
const playInnings = (team: string, balls: number, wicketEvery: number, random: Random, limit = Infinity) => {
  const bat = ROSTER[team];
  const bowl = ROSTER[DUMMY_TEAMS.find((t) => t !== team) as string];
  const overs: Overs = {};
  let [striker, nonStriker] = bat;
  let score = 0;
  let wickets = 0;
  let legal = 0;
  while (legal < balls) {
    const over = Math.floor(legal / 6);
    const bowler = bowl[6 + (over % 5)];
    const value = RUNS[Math.floor(random() * RUNS.length)];
    const who = { striker, nonStriker, bowler };
    let event: BallEvent;
    if (random() < 0.03 && score + 1 < limit) event = { type: "wide", value: 1, ...who };
    else if (wickets < 7 && random() < 1 / wicketEvery) {
      const caught = random() < 0.6;
      event = { type: "wicket", value: 0, ...who, outBatsman: striker, wicketType: caught ? "caught" : "bowled", ...(caught ? { dismissalBy: bowl[Math.floor(random() * 6)] } : {}) } as BallEvent;
    } else {
      const runs = score + value < limit ? value : 0;
      const angle = random() * 2 * Math.PI;
      const far = runs >= 4 ? 1 : 0.3 + random() * 0.5;
      event = { type: "run", value: runs, ...who, ...(runs ? { shot: { x: Number((Math.cos(angle) * far).toFixed(3)), y: Number((Math.sin(angle) * far).toFixed(3)) } } : {}) };
    }
    (overs[over] = overs[over] ?? []).push(event);
    score += eventTotalRuns(event);
    if (event.type === "wicket") {
      wickets += 1;
      striker = bat[wickets + 1];
    } else if (event.type === "run" && event.value % 2) [striker, nonStriker] = [nonStriker, striker];
    if (isLegalBall(event)) {
      legal += 1;
      if (legal % 6 === 0) [striker, nonStriker] = [nonStriker, striker];
    }
  }
  return { overs, score, wickets, activePlayers: { striker, nonStriker, bowler: legal % 6 ? bowl[6 + (Math.floor(legal / 6) % 5)] : "" } };
};

/** The match as the scoring screen opens it, two balls into an over. */
export const dummyMatch = (kind: DummyKind, seed = Date.now()): MatchHandoff => {
  const random = randomFrom(seed);
  const [one, two] = DUMMY_TEAMS;
  const isTest = kind === "test2" || kind === "test4";
  const inningsOvers = isTest ? 90 : kind === "odi" ? 50 : 20;
  const played = (isTest ? 80 : kind === "odi" ? 40 : 12) * 6 + 2;
  const wicketEvery = isTest ? 90 : kind === "odi" ? 50 : 24;

  let first: TestHalf | undefined;
  if (kind === "test4") {
    const byTeam = {
      [one]: playInnings(one, inningsOvers * 6, wicketEvery, random).overs,
      [two]: playInnings(two, inningsOvers * 6, wicketEvery, random).overs,
    };
    first = { teams: DUMMY_TEAMS, recentEventsByTeams: byTeam as unknown as TestHalf["recentEventsByTeams"] };
  }
  const before = playInnings(one, inningsOvers * 6, wicketEvery, random);
  const test = isTest
    ? { days: 5, day: first ? 5 : 2, declared: first ? [1, 2, 3] : [1], ...(first ? { first } : {}) }
    : undefined;
  const sofar = { teams: DUMMY_TEAMS, targetScore: 0, playerRosterByTeam: ROSTER, recentEventsByTeams: { [one]: before.overs }, test };
  const targetScore = test ? nextTargetScore(sofar as unknown as TestSnapshot) : before.score + 1;
  // Leave something to chase, except in a Test's second innings (no target there).
  const limit = kind === "test2" ? Infinity : Math.max(targetScore - (isTest ? 60 : 30), 1);
  const now = playInnings(two, played, wicketEvery, random, limit);
  const totalBalls = isTest ? 0 : inningsOvers * 6;

  return {
    setup: null,
    clientMatchId: "",
    state: {
      dummy: true,
      score: now.score,
      wickets: now.wickets,
      targetScore,
      currentOver: Math.floor(played / 6),
      currentBallOfOver: played % 6,
      targetOvers: inningsOvers,
      matchLengthMode: "overs",
      totalBalls,
      remainingBalls: Math.max(totalBalls - played, 0),
      teams: DUMMY_TEAMS,
      winningTeam: "",
      playerRosterByTeam: ROSTER,
      activePlayers: now.activePlayers,
      retiredByTeam: {},
      recentEventsByTeams: { [one]: before.overs, [two]: now.overs },
      ...(test ? { test } : {}),
    } as MatchHandoff["state"],
  };
};

/** Runs for "Play for me". No wickets or extras: those ask the scorer something. */
export const dummyRuns = (): number => RUNS[Math.floor(Math.random() * RUNS.length)];
