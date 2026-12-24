// Test matches: two innings a side and no limit on overs.
//
// The engine plays one innings each: `teams[0]` bats first and
// `targetScore > 0` means `teams[1]` is batting. A Test match is two halves
// of that. The live fields are always the half being played; innings 1 and 2
// move to `test.first` when the third innings starts, and `teams` is then the
// order of the second half (turned round after a follow-on).
// `targetScore` is a real target only in the fourth innings. In the second it
// is the first innings plus one: the score that takes the lead.
//
// THIS FILE IS MIRRORED VERBATIM in the backend at
// cricket-score-counter-backend-server/src/utils/testMatch.ts — keep the two
// copies identical.
import { eventTotalRuns, formatOvers, isLegalBall, matchHalves, normalizeName, type OversMap, type SnapshotLike } from "./matchStats";

/** Stored as `winningTeam` when nobody wins and the match isn't tied. */
export const DRAW = "Draw";
export const MAX_TEST_DAYS = 5;

export interface TestHalf {
  teams: string[];
  recentEventsByTeams: Record<string, OversMap>;
  retiredByTeam?: Record<string, string[]>;
}

export type TestBreak = "lunch" | "tea" | "stumps";

export interface TestState {
  /** How many days the match is planned for (1 to 5). */
  days: number;
  /** The day being played, from 1. */
  day: number;
  /** Play has stopped for now. */
  pause?: TestBreak;
  /** Innings (1 to 4) the batting side closed itself. */
  declared?: number[];
  /** The side that batted second was sent in again. */
  followOn?: boolean;
  /** Innings 1 and 2, once the third has started. */
  first?: TestHalf;
}

export interface TestInnings {
  no: 1 | 2 | 3 | 4;
  team: string;
  runs: number;
  wickets: number;
  balls: number;
  declared: boolean;
  allOut: boolean;
}

export type TestSnapshot = SnapshotLike & { targetScore?: unknown };

const testOf = (state: TestSnapshot | null | undefined): Partial<TestState> | null => {
  const test = state?.test;
  return test && typeof test === "object" ? (test as Partial<TestState>) : null;
};
export const isTestMatch = (state: TestSnapshot | null | undefined): boolean => Boolean(testOf(state));

/** Law 14: the lead that lets a side enforce the follow-on. */
export const followOnLead = (days: number): number => (days >= 5 ? 200 : days >= 3 ? 150 : days === 2 ? 100 : 75);

const squadOf = (state: TestSnapshot, team: string): number => {
  const rosters = (state.playerRosterByTeam ?? {}) as Record<string, unknown>;
  const key = Object.keys(rosters).find((name) => normalizeName(name) === normalizeName(team));
  const list = key ? rosters[key] : undefined;
  return Array.isArray(list) ? list.length : 0;
};
/** Wickets that end an innings: one batter left, or ten without player names. */
const wicketsToEnd = (state: TestSnapshot, team: string) => Math.max(1, (squadOf(state, team) || 11) - 1);

/** Every innings that has started, in order. The last one is being played, or was the last of the match. */
export const testInnings = (state: TestSnapshot): TestInnings[] => {
  const declared = testOf(state)?.declared ?? [];
  const halves = matchHalves(state);
  return halves.flatMap((half, h) => {
    const teams = (Array.isArray(half.teams) ? half.teams : []).filter((t): t is string => typeof t === "string");
    const byTeam = (half.recentEventsByTeams ?? {}) as Record<string, OversMap | undefined>;
    const both = h < halves.length - 1 || Number(state.targetScore) > 0;
    return teams.slice(0, both ? 2 : 1).map((team, i) => {
      const no = (h * 2 + i + 1) as TestInnings["no"];
      let runs = 0;
      let wickets = 0;
      let balls = 0;
      Object.values(byTeam[team] ?? {}).forEach((list) =>
        (Array.isArray(list) ? list : []).forEach((e) => {
          runs += eventTotalRuns(e);
          if (e.type === "wicket") wickets += 1;
          if (isLegalBall(e)) balls += 1;
        }),
      );
      return { no, team, runs, wickets, balls, declared: declared.includes(no), allOut: wickets >= wicketsToEnd(state, team) };
    });
  });
};

const standing = (state: TestSnapshot) => {
  const innings = testInnings(state);
  const now = innings[innings.length - 1];
  const sum = (own: boolean) => innings.filter((i) => (i.team === now?.team) === own).reduce((n, i) => n + i.runs, 0);
  const teams = Array.isArray(state.teams) ? (state.teams as string[]) : [];
  return { innings, now, own: sum(true), theirs: sum(false), other: teams.find((t) => t !== now?.team) ?? "" };
};

export interface TestSituation {
  kind: "lead" | "trail" | "level" | "need";
  team: string;
  runs: number;
}

/** Where the side that is batting stands, over all innings. Null in the first innings. */
export const testSituation = (state: TestSnapshot): TestSituation | null => {
  const { now, own, theirs } = standing(state);
  if (!now || now.no === 1) return null;
  if (now.no === 4) return { kind: "need", team: now.team, runs: Math.max(theirs - own + 1, 0) };
  const diff = own - theirs;
  return { kind: diff > 0 ? "lead" : diff < 0 ? "trail" : "level", team: now.team, runs: Math.abs(diff) };
};

const runsText = (n: number) => `${n} run${n === 1 ? "" : "s"}`;

/** "Lions trail by 45 runs", "Lions need 120 runs to win", or "" in the first innings. */
export const situationText = (state: TestSnapshot): string => {
  const s = testSituation(state);
  if (!s) return "";
  if (s.kind === "level") return "Scores level";
  if (s.kind === "need") return `${s.team} need ${runsText(s.runs)} to win`;
  return `${s.team} ${s.kind} by ${runsText(s.runs)}`;
};

/**
 * The winner, "Tied", or "" while the match goes on. `over`: the innings being
 * played has ended (all out or declared). A draw is never worked out: the
 * scorer ends the match when time is up.
 */
export const testOutcome = (state: TestSnapshot, over: boolean): string => {
  const { now, own, theirs, other } = standing(state);
  if (!now) return "";
  if (now.no === 4) return own > theirs ? now.team : !over ? "" : own === theirs ? "Tied" : other;
  return now.no === 3 && over && own < theirs ? other : "";
};

/** What the next innings of this half starts with: the first innings plus one, or the runs needed to win. */
export const nextTargetScore = (state: TestSnapshot): number => {
  const { own, theirs } = standing(state);
  return Math.max(own - theirs + 1, 1);
};

/** After the second innings: how far ahead the side that batted first is, and whether it may enforce the follow-on. */
export const followOnChoice = (state: TestSnapshot): { lead: number; allowed: boolean } => {
  const [a, b] = testInnings(state);
  const lead = (a?.runs ?? 0) - (b?.runs ?? 0);
  return { lead, allowed: lead >= followOnLead(testOf(state)?.days ?? MAX_TEST_DAYS) };
};

/** "Lions won by an innings and 45 runs", "Lions won by 3 wickets", "Match drawn (Lions led on first innings)". */
export const testResultText = (state: TestSnapshot, winner: string): string => {
  const { innings, now, own, theirs } = standing(state);
  if (winner === "Tied") return "Match tied";
  if (!winner || winner === DRAW) {
    const [a, b] = innings;
    // Only when the first innings lead can't change any more.
    if (!a || !b || !(innings.length > 2 || b.allOut || b.declared || b.runs > a.runs)) return "Match drawn";
    return a.runs === b.runs ? "Match drawn (level on first innings)" : `Match drawn (${a.runs > b.runs ? a.team : b.team} led on first innings)`;
  }
  const same = Boolean(now) && normalizeName(now.team) === normalizeName(winner);
  if (now?.no === 3 && !same && theirs > own) return `${winner} won by an innings and ${runsText(theirs - own)}`;
  if (now?.no === 4 && !same && theirs > own) return `${winner} won by ${runsText(theirs - own)}`;
  if (now?.no === 4 && same) {
    const left = Math.max(wicketsToEnd(state, now.team) - now.wickets, 0);
    return left ? `${winner} won by ${left} wicket${left === 1 ? "" : "s"}` : `${winner} won`;
  }
  return `${winner} won`;
};

/** "312", "245/6d", "88/3" */
export const inningsScore = (i: TestInnings): string => (i.allOut ? `${i.runs}` : `${i.runs}/${i.wickets}${i.declared ? "d" : ""}`);

/** Both innings of a side: "312 & 88/3", or "" before it has batted. `overs` adds the overs of the innings being played. */
export const testScoreLine = (state: TestSnapshot, team: string, overs = false): string => {
  const innings = testInnings(state);
  const last = innings[innings.length - 1];
  return innings
    .filter((i) => normalizeName(i.team) === normalizeName(team))
    .map((i) => `${inningsScore(i)}${overs && i === last ? ` (${formatOvers(i.balls)})` : ""}`)
    .join(" & ");
};

const BREAK_NAMES: Record<TestBreak, string> = { lunch: "Lunch", tea: "Tea", stumps: "Stumps" };

/** "Day 2", "Day 2 · Stumps" */
export const testDayText = (test: Pick<TestState, "day" | "pause"> | null | undefined): string =>
  test ? [`Day ${test.day || 1}`, test.pause ? BREAK_NAMES[test.pause] : ""].filter(Boolean).join(" · ") : "";

const ORDINALS = ["1st", "2nd"];
/** "Lions 1st innings" */
export const testInningsName = (team: string, teamInnings: 1 | 2 | undefined): string =>
  teamInnings ? `${team} ${ORDINALS[teamInnings - 1]} innings` : team;
