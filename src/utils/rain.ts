// A match shortened by rain: what every screen needs to show the revised
// target. The sums are in utils/rainMath.ts. Old matches have no `rain`, and
// everything here then gives the same answer as before.
import { DRAW } from "./testMatch";
import { getBallsPerOver, type MatchLengthMode, type RainState, type ScoreState, type TargetMethod } from "../types/cricket";

/** Stored as `winningTeam` when rain ends a match without a result. */
export const NO_RESULT = "No result";
/** A team won: not a tie, not "No result", not a drawn Test match, not still being played. */
export const hasWinner = (winningTeam: string | undefined): boolean =>
  Boolean(winningTeam) && winningTeam !== "Tied" && winningTeam !== NO_RESULT && winningTeam !== DRAW;

type WithRain = Pick<ScoreState, "targetScore"> & { rain?: RainState };

/** What the side batting first made. Not always the target minus one. */
export const firstInningsRuns = (s: WithRain): number =>
  s.rain?.firstRuns ?? Math.max((s.targetScore || 0) - 1, 0);

/** The chase is for something else than the first innings plus one, or was worked out by DLS. */
export const isRevisedTarget = (s: WithRain): boolean => {
  const { rain, targetScore } = s;
  if (!rain || !targetScore || rain.firstRuns === undefined) return false;
  return (
    Boolean(rain.stopped) ||
    targetScore !== rain.firstRuns + 1 ||
    (rain.method === "dls" && rain.cuts.some((c) => (c.innings === 2 ? c.after < c.before : c.bowled > 0)))
  );
};

const LABELS: Record<TargetMethod, string> = {
  dls: "DLS method",
  "run-rate": "run rate method",
  umpires: "revised target",
};
export const methodLabel = (method: TargetMethod | undefined): string => LABELS[method ?? "umpires"] ?? LABELS.umpires;
/** " (DLS method)" after a result or a target, or "" when it wasn't revised. */
export const methodSuffix = (s: WithRain): string => (isRevisedTarget(s) ? ` (${methodLabel(s.rain?.method)})` : "");

/** "12 overs", "12.3 overs", or "60 balls" in a by-balls match. */
export const lengthText = (balls: number, mode?: MatchLengthMode): string => {
  if (mode === "balls") return `${balls} ball${balls === 1 ? "" : "s"}`;
  const bpo = getBallsPerOver(mode);
  const overs = balls % bpo ? `${Math.floor(balls / bpo)}.${balls % bpo}` : String(balls / bpo);
  return `${overs} over${overs === "1" ? "" : "s"}`;
};

/** "Revised target 120 from 12 overs (DLS method)", or "" when it wasn't revised. */
export const revisedTargetText = (
  s: WithRain & Pick<ScoreState, "totalBalls" | "targetOvers" | "matchLengthMode">,
): string => {
  if (!isRevisedTarget(s)) return "";
  const balls = s.totalBalls || Math.round((s.targetOvers || 0) * getBallsPerOver(s.matchLengthMode));
  const length = balls ? lengthText(balls, s.matchLengthMode) : "";
  // Rain ended the chase: the score is judged against par at that moment.
  if (s.rain?.stopped) return `Par score ${s.targetScore - 1}${length ? ` after ${length}` : ""}${methodSuffix(s)}`;
  // The method "umpires" is already called "revised target".
  const by = s.rain?.method === "umpires" ? "" : methodSuffix(s);
  return `Revised target ${s.targetScore}${length ? ` from ${length}` : ""}${by}`;
};

/** Rain ended the chase: who won against par, and by how many runs. */
export const stoppedResult = (teams: string[], score: number, targetScore: number): { winner: string; runs: number } => {
  const diff = score - (targetScore - 1);
  return { winner: diff === 0 ? "Tied" : (diff > 0 ? teams[1] : teams[0]) ?? "", runs: Math.abs(diff) };
};
