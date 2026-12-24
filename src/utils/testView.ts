// Test matches on screen (the rules are in utils/testMatch.ts).
import type { ScoreState } from "../types/cricket";
import { decodeScoreStateWire, encodeScoreStateForWire } from "./scoreStateWire";
import { summarizeInning } from "./completedMatches";
import { isTestMatch, situationText, testDayText, testInnings, testResultText, testScoreLine, type TestHalf } from "./testMatch";

/** Innings 1 and 2 as they are kept once the third starts: only what can't be worked out again. */
export const freezeHalf = (s: Pick<ScoreState, "teams" | "recentEventsByTeams" | "retiredByTeam">): TestHalf => ({
  teams: s.teams,
  recentEventsByTeams: encodeScoreStateForWire(s as ScoreState).recentEventsByTeams as unknown as TestHalf["recentEventsByTeams"],
  ...(Object.values(s.retiredByTeam ?? {}).some((list) => list.length) ? { retiredByTeam: s.retiredByTeam } : {}),
});

/**
 * The match as one or two ordinary matches of an innings each, for the
 * scorecards, commentary and graphs. The last one is the match itself.
 */
export const testHalves = (s: ScoreState): ScoreState[] => {
  const first = s.test?.first;
  if (!first) return [s];
  const half = decodeScoreStateWire({
    ...encodeScoreStateForWire(s),
    teams: first.teams,
    recentEventsByTeams: first.recentEventsByTeams as never,
    retiredByTeam: first.retiredByTeam,
    targetScore: 1, // the second side has batted
    winningTeam: "",
    activePlayers: undefined,
    test: undefined,
  });
  const a = summarizeInning(first.teams[0] ?? "", half.recentEventsByTeams);
  const b = summarizeInning(first.teams[1] ?? "", half.recentEventsByTeams);
  return [
    { ...half, targetScore: a.runs + 1, score: b.runs, wickets: b.wickets, currentOver: Math.floor(b.balls / 6), currentBallOfOver: b.balls % 6 },
    s,
  ];
};

export interface TestHeader {
  /** "Day 2 · Tea" */
  day: string;
  /** "Lions trail by 45 runs" */
  situation: string;
  /** "Tigers 312 · Lions 145/3" */
  scores: string;
}

type Shown = Pick<ScoreState, "teams" | "targetScore" | "recentEventsByTeams" | "playerRosterByTeam" | "test"> & { winningTeam?: string };

export const testScores = (s: Shown): string => {
  // In the order they first batted, also after a follow-on.
  const order = s.test?.first?.teams ?? s.teams;
  return order
    .map((team) => [team, testScoreLine(s, team)])
    .filter(([, score]) => score)
    .map(([team, score]) => `${team} ${score}`)
    .join(" · ");
};

export const testHeader = (s: Shown): TestHeader | undefined => {
  if (!isTestMatch(s)) return undefined;
  if (s.winningTeam) return { day: "", situation: testResultText(s, s.winningTeam), scores: testScores(s) };
  const now = testInnings(s).pop();
  const breakText = now?.allOut && !s.winningTeam && !s.test?.pause ? "Innings break" : "";
  return { day: testDayText(s.test), situation: [breakText, situationText(s)].filter(Boolean).join(" · "), scores: testScores(s) };
};

/** Only the fourth innings of a Test match has a target; any other match has one in the chase. */
export const realTarget = (s: Shown): number =>
  isTestMatch(s) && testInnings(s).length < 4 ? 0 : s.targetScore || 0;
