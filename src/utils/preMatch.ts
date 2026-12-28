// A friendly match's link can be shared before the match starts: viewers see
// the teams, then the toss as it happens, then the live score on the same link.
import { decodeScoreStateWire } from "./scoreStateWire";
import type { MatchLengthMode, MatchToss, PreMatchToss, ScoreState } from "../types/cricket";

/** What the "New match" form tells viewers while it is being filled in. */
export interface PreMatchDraft {
  teams: [string, string];
  overs: number;
  matchLengthMode: MatchLengthMode;
  totalBalls: number;
  ballType?: ScoreState["ballType"];
  /** Only with "Add players" on. */
  players?: Record<string, string[]>;
  toss?: PreMatchToss;
}

export const preMatchState = (draft: PreMatchDraft): ScoreState => ({
  ...decodeScoreStateWire({
    score: 0,
    targetScore: 0,
    wickets: 0,
    currentOver: 0,
    currentBallOfOver: 0,
    targetOvers: draft.overs,
    matchLengthMode: draft.matchLengthMode,
    totalBalls: draft.totalBalls,
    teams: draft.teams,
    remainingBalls: 0,
    winningTeam: "",
    recentEventsByTeams: {},
    playerRosterByTeam: draft.players ?? {},
    activePlayers: { striker: "", nonStriker: "", bowler: "" },
    ...(draft.ballType ? { ballType: draft.ballType } : {}),
  }),
  preMatch: draft.toss ? { toss: draft.toss } : {},
});

/** "Lions won the toss and chose to bat", as a translation key and its values. */
export const tossText = (toss: MatchToss): [string, { team: string }] => [
  toss.decision === "bat" ? "{{team}} won the toss and chose to bat" : "{{team}} won the toss and chose to bowl",
  { team: toss.winner },
];

// The code of a link shared before the match, so that a refresh, or the phone
// closing the app, doesn't leave people with a dead link.
const EARLY_LINK_KEY = "csc-early-link";
const EARLY_LINK_MS = 12 * 60 * 60 * 1000;

export const rememberEarlyLink = (code: string): void => {
  try {
    localStorage.setItem(EARLY_LINK_KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    // storage full or blocked: the link still works until the page is closed
  }
};

export const earlyLink = (): string => {
  try {
    const saved = JSON.parse(localStorage.getItem(EARLY_LINK_KEY) || "null") as { code?: unknown; at?: unknown } | null;
    if (!saved || typeof saved.code !== "string" || !/^[A-Z0-9]{3,6}$/.test(saved.code)) return "";
    return Date.now() - Number(saved.at) < EARLY_LINK_MS ? saved.code : "";
  } catch {
    return "";
  }
};

export const forgetEarlyLink = (): void => {
  try {
    localStorage.removeItem(EARLY_LINK_KEY);
  } catch {
    // ignore
  }
};
