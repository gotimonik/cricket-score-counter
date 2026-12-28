import type { TestState } from "../utils/testMatch";

export type BallEventType =
  | "run"
  | "wide"
  | "no-ball"
  | "wicket"
  | "no-ball-extra"
  | "bye"
  | "leg-bye"
  | "penalty";

export type WicketType = "bowled" | "caught" | "lbw" | "run-out" | "stumped" | "hit-wicket";
export type RetiredByTeam = { [team: string]: string[] };

// "overs" is the classic mode (targetOvers is a whole number of 6-ball
// overs). "balls" lets the match length be any number of legal deliveries
// (e.g. a 25-ball innings), which does not necessarily line up with a whole
// over. `totalBalls` is always the authoritative innings length in legal
// deliveries; `targetOvers` is kept in sync (possibly fractional in "balls"
// mode) purely so older "is the match configured?" checks keep working.
export type MatchLengthMode = "overs" | "balls";

// The number of legal deliveries that make up one over. Standard cricket
// overs are 6 balls; "by balls" matches use a shorter 5-ball over instead,
// so bowlers rotate and figures ("X.Y overs") are expressed in that same
// unit throughout the match.
export const getBallsPerOver = (mode?: MatchLengthMode): number =>
  mode === "balls" ? 5 : 6;

export interface BallEvent {
  type: BallEventType;
  /** "no-ball-extra": off a no-ball (1 run on top of `value`). "wide": a wicket
   *  off a wide (`value` already has the wide run, as for a plain wide). */
  extra_type?: BallEventType;
  value: number;
  striker?: string;
  nonStriker?: string;
  bowler?: string;
  battingTeam?: string;
  bowlingTeam?: string;
  outBatsman?: string;
  wicketType?: WicketType;
  dismissalBy?: string;
  /** The fielder who put a catch down off this ball. */
  dropped?: string;
  /** Run outs only: the end where the wicket was broken. The new batter
   *  comes in at this end; the surviving batter is at the other one. */
  runOutEnd?: RunOutEnd;
  /** Where a scoring shot went, when the match tracks shot directions.
   *  Ground seen from behind the keeper: batter at (0, 0), y = 1 straight
   *  down the ground, x = 1 the right-hand boundary; `lh` = left-hander.
   *  See utils/matchStats.ts (ShotPoint). */
  shot?: { x: number; y: number; lh?: boolean };
}

export type RunOutEnd = "striker" | "non-striker";

export interface PlayerBattingStats {
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissalText?: string;
  /** Left the field retired hurt (not out); can come back in later. */
  retired?: boolean;
}

export interface PlayerBowlingStats {
  balls: number;
  runsConceded: number;
  wickets: number;
}

export interface PlayerScorecard {
  batting: Record<string, PlayerBattingStats>;
  bowling: Record<string, PlayerBowlingStats>;
}

export interface PlayerRosterByTeam {
  [teamName: string]: string[];
}

export interface Match {
  id: string;
  team1: string;
  team2: string;
  score: number;
  wickets: number;
  overs: number;
  targetScore: number;
  targetOvers: number;
  matchLengthMode?: MatchLengthMode;
  totalBalls?: number;
  currentOver: number;
  currentBallOfOver: number;
  teams: string[];
  winningTeam: string;
  remainingBalls: number;
  recentEvents: {
    [key: number]: BallEvent[];
  };
}

// A completed super-over phase, played to break a tie. Each phase is its
// own tiny (usually 1-over) mini-match between the same two teams; several
// can chain together if a super over itself ends tied. The very first tied
// result (the regulation match) is captured as the base `ScoreState` fields
// rather than as a phase here, so a match that was never tied has an empty
// `superOvers` list and looks exactly like it always has.
export interface SuperOverPhase {
  teams: string[];
  score: number;
  targetScore: number;
  wickets: number;
  matchLengthMode?: MatchLengthMode;
  totalBalls?: number;
  remainingBalls: number;
  recentEvents: { [key: number]: BallEvent[] };
  recentEventsByTeams: { [team: string]: { [key: number]: BallEvent[] } };
  playerRosterByTeam?: PlayerRosterByTeam;
  playerScorecardByTeam?: { [team: string]: PlayerScorecard };
  activePlayers?: {
    striker: string;
    nonStriker: string;
    bowler: string;
  };
  // The real winner of this phase, or "Tied" if it also ended level and
  // another super over followed.
  winningTeam: string;
}

/** How a revised target was set. DLS = Duckworth-Lewis-Stern Standard Edition. */
export type TargetMethod = "dls" | "run-rate" | "umpires";

/** Rain made an innings shorter (or ended it: `after` = `bowled`). Lengths in legal balls. */
export interface RainCut {
  innings: 1 | 2;
  /** Length of the innings before and after. */
  before: number;
  after: number;
  /** Where the innings was: legal balls bowled, wickets down, all deliveries logged. */
  bowled: number;
  wickets: number;
  events: number;
  /** What to go back to when the scorer takes the change back. */
  undo?: { kept: number; targetScore?: number; method?: TargetMethod; g50?: number };
}

export interface RainState {
  cuts: RainCut[];
  method?: TargetMethod;
  /** Average 50-over score, used by DLS when the chasing side gets more resources. */
  g50?: number;
  /** Set when the chase starts: what the first side made, and its innings length. */
  firstRuns?: number;
  firstBalls?: number;
  /** Rain ended the chase: the result is by the par score (the target minus one). */
  stopped?: boolean;
}

/** Who won the toss and what they chose. */
export interface MatchToss {
  winner: string;
  decision: "bat" | "bowl";
}

/** The toss while it happens, for viewers (modals/TossDialog.tsx). */
export interface PreMatchToss {
  phase: "call" | "flying" | "landed";
  /** What is tossed: a TossKindId. */
  kind: string;
  /** Calls the side, or takes the first step. */
  caller: string;
  call?: 0 | 1;
  result?: 0 | 1;
  winner?: string;
}

export interface ScoreState {
  score: number;
  targetScore: number;
  wickets: number;
  currentOver: number;
  currentBallOfOver: number;
  targetOvers: number;
  matchLengthMode?: MatchLengthMode;
  totalBalls?: number;
  teams: string[];
  remainingBalls: number;
  winningTeam: string;
  recentEvents: { [key: number]: BallEvent[] };
  recentEventsByTeams: { [team: string]: { [key: number]: BallEvent[] } };
  playerRosterByTeam?: PlayerRosterByTeam;
  playerScorecardByTeam?: { [team: string]: PlayerScorecard };
  activePlayers?: {
    striker: string;
    nonStriker: string;
    bowler: string;
  };
  /** Batters currently retired hurt, per batting team. Not a wicket and not
   *  a ball, so it lives here rather than in the ball-by-ball log. */
  retiredByTeam?: RetiredByTeam;
  /** Counts the scorer's bowler confirmations: the opening bowler and each
   *  "Select Next Bowler" Confirm. The stream overlay shows its bowler card
   *  when this changes, never for a bowler filled in automatically. */
  bowlerPick?: number;
  /** Colours of the stream overlay and TV view, picked by the scorer (utils/overlayThemes.ts). */
  overlayTheme?: string;
  /** Shape of the score bar on the stream overlay and TV view (utils/overlayBars.ts). */
  overlayBar?: string;
  /** The scorer records where each scoring shot went (wagon wheel). */
  shotTracking?: boolean;
  /** Tennis-ball or leather-ball cricket (friendly matches; tournaments set it once). */
  ballType?: "tennis" | "leather" | "other";
  /** Without player names: the wickets that end each team's innings (utils/teamSize.ts). Missing = ten. */
  allOutAt?: Record<string, number>;
  /** Friendly matches whose toss was done in the app. */
  toss?: MatchToss;
  /** Only sent to viewers, never saved: the link was shared before the match
   *  started and the scorer is still setting it up (utils/preMatch.ts). */
  preMatch?: { toss?: PreMatchToss };
  /** Only when rain made the match shorter. `targetScore` and `totalBalls` are
   *  always the current ones; the first innings score is in here. */
  rain?: RainState;
  /** Test match (utils/testMatch.ts): the fields above are the half being
   *  played (innings 1 and 2, or 3 and 4); innings 1 and 2 are kept in here
   *  once the third starts. `totalBalls` is 0: there is no limit on overs. */
  test?: TestState;
  // Present only when the regulation match (the fields above) ended tied
  // and the match was decided by one or more super overs. The base fields
  // above always stay frozen as the regulation match's own result — only
  // `winningTeam` is updated to the eventual real winner — so the full
  // regulation scorecard is never lost or overwritten by the tie-breaker.
  superOvers?: SuperOverPhase[];
}
