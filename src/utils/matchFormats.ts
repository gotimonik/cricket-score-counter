import type { MatchLengthMode } from "../types/cricket";

/** How long each side bats, by overs or by balls (5-ball overs, as in The Hundred). */
export interface MatchLength {
  mode: MatchLengthMode;
  overs: number;
  balls: number;
}

export interface MatchFormat {
  id: string;
  name: string;
  /** Under the name, when the name doesn't say it. */
  detail: string;
  mode: MatchLengthMode;
  /** Overs or balls. */
  length: number;
  /** In view at once; the others are behind "More formats". */
  common?: boolean;
}

export const MAX_OVERS = 100;
export const MIN_BALLS = 5;
export const MAX_BALLS = 300;
export const BALLS_STEP = 5;

const overs = (length: number, name = `${length} overs`, common = false): MatchFormat => ({
  id: `overs-${length}`,
  name,
  detail: /over(s)?$/.test(name) ? "each side" : `${length} overs`,
  mode: "overs",
  length,
  common,
});
const balls = (length: number, name = `${length} balls`, common = false): MatchFormat => ({
  id: `balls-${length}`,
  name,
  detail: name.includes("balls") ? "each side" : `${length} balls`,
  mode: "balls",
  length,
  common,
});

/** One innings each. */
export const MATCH_FORMATS: MatchFormat[] = [
  overs(5, undefined, true),
  overs(6, undefined, true),
  overs(8, undefined, true),
  overs(10, "T10", true),
  overs(12, undefined, true),
  overs(15, "T15", true),
  overs(20, "T20", true),
  overs(50, "One-day (ODI)", true),
  balls(100, "The Hundred", true),
  overs(1, "1 over"),
  overs(2),
  overs(3),
  overs(4),
  overs(7),
  overs(16),
  overs(25),
  overs(30),
  overs(35),
  overs(40),
  overs(45),
  balls(30),
  balls(60),
  balls(90),
  balls(120),
];

export const formatOf = ({ mode, overs: o, balls: b }: MatchLength) =>
  MATCH_FORMATS.find((f) => f.mode === mode && f.length === (mode === "balls" ? b : o));

export const withFormat = (value: MatchLength, format: MatchFormat): MatchLength =>
  format.mode === "balls" ? { ...value, mode: "balls", balls: format.length } : { ...value, mode: "overs", overs: format.length };

/** What is wrong with a length, or "". */
export const lengthProblem = ({ mode, overs: o, balls: b }: MatchLength) =>
  mode === "balls"
    ? Number.isInteger(b) && b >= MIN_BALLS && b <= MAX_BALLS && b % BALLS_STEP === 0
      ? ""
      : `Balls each side must be ${MIN_BALLS} to ${MAX_BALLS}, in steps of ${BALLS_STEP}.`
    : Number.isInteger(o) && o >= 1 && o <= MAX_OVERS
      ? ""
      : `Overs each side must be 1 to ${MAX_OVERS}.`;

type TournamentLength = { oversPerMatch: number; matchLengthMode?: MatchLengthMode; ballsPerMatch?: number };

/** Balls in a full innings of a tournament's match. */
export const ballsInMatch = (t: TournamentLength) =>
  t.matchLengthMode === "balls" && t.ballsPerMatch ? t.ballsPerMatch : t.oversPerMatch * 6;

/** "20 overs", "100 balls". */
export const lengthText = (t: TournamentLength) =>
  t.matchLengthMode === "balls" && t.ballsPerMatch ? `${t.ballsPerMatch} balls` : `${t.oversPerMatch} ${t.oversPerMatch === 1 ? "over" : "overs"}`;

/** "T20", "The Hundred", "8 overs". */
export const formatText = (t: TournamentLength) =>
  formatOf({ mode: t.matchLengthMode === "balls" && t.ballsPerMatch ? "balls" : "overs", overs: t.oversPerMatch, balls: t.ballsPerMatch ?? 0 })?.name ?? lengthText(t);
