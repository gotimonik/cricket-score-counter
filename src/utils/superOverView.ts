// A tied match goes on to one or more super overs. Viewers get it in one
// of two shapes:
//   - saved (tournament /live/:code, match history): the base fields are the
//     regulation match and `superOvers` lists every super over, the last one
//     possibly still in progress;
//   - live from the scorer: the base fields are the super over being played
//     and `superOverContext` carries the regulation match and any earlier,
//     tied super overs.
// `splitSuperOvers` turns either into the same view: what the score bar
// shows now, the regulation match, and every super over in order.
import {
  getBallsPerOver,
  type ScoreState,
  type SuperOverPhase,
} from "../types/cricket";
import { buildScorecardsFromEvents, isLegalDelivery } from "./scorecard";
import {
  decodeScoreStateWire,
  encodeScoreStateForWire,
  type ScoreStateWirePayload,
} from "./scoreStateWire";

export interface SuperOverContext {
  /** The regulation match, frozen when it ended tied. */
  regulation: ScoreState;
  /** Earlier super overs that also ended tied. */
  completed: SuperOverPhase[];
}

/** On the wire the regulation match is trimmed like the live state itself. */
export interface SuperOverContextWire {
  regulation: ScoreStateWirePayload;
  completed: SuperOverPhase[];
}

export type ScoreStateWithContext = ScoreState & {
  superOverContext?: SuperOverContext | SuperOverContextWire;
};

export interface MatchPhaseView {
  /** What the score bar shows: the regulation match, or the latest super over. */
  current: ScoreState;
  /** The regulation match when the match went to a super over, else null. */
  regulation: ScoreState | null;
  /** Every super over in order (the last one may still be in progress). */
  superOvers: SuperOverPhase[];
  /** The latest super over hasn't been decided yet. */
  superOverLive: boolean;
}

export const encodeSuperOverContext = (
  ctx: SuperOverContext,
): SuperOverContextWire => ({
  regulation: encodeScoreStateForWire(ctx.regulation),
  completed: ctx.completed,
});

export const decodeSuperOverContext = (
  ctx: SuperOverContext | SuperOverContextWire,
): SuperOverContext => {
  const regulation = ctx.regulation as ScoreState;
  const full =
    regulation && regulation.playerScorecardByTeam && regulation.recentEvents
      ? regulation
      : decodeScoreStateWire(ctx.regulation as ScoreStateWirePayload);
  return {
    regulation: full,
    completed: Array.isArray(ctx.completed) ? ctx.completed : [],
  };
};

export const scoreStateToPhase = (
  s: ScoreState,
  winner = s.winningTeam || "",
): SuperOverPhase => ({
  teams: s.teams,
  score: s.score,
  targetScore: s.targetScore,
  wickets: s.wickets,
  matchLengthMode: s.matchLengthMode,
  totalBalls: s.totalBalls,
  remainingBalls: s.remainingBalls,
  recentEvents: s.recentEvents,
  recentEventsByTeams: s.recentEventsByTeams,
  playerRosterByTeam: s.playerRosterByTeam,
  playerScorecardByTeam: s.playerScorecardByTeam,
  activePlayers: s.activePlayers,
  winningTeam: winner,
});

/** A super over as a full score state, for the score bar and scorecards. */
export const phaseToScoreState = (
  phase: SuperOverPhase,
  winningTeam = "",
): ScoreState => {
  const teams = Array.isArray(phase.teams) ? phase.teams : [];
  const bpo = getBallsPerOver(phase.matchLengthMode);
  const battingTeam = phase.targetScore ? teams[1] : teams[0];
  const recentEventsByTeams = phase.recentEventsByTeams ?? {};
  const overs = recentEventsByTeams[battingTeam] ?? {};
  const legal = Object.values(overs).reduce(
    (n, balls) => n + (balls ?? []).filter(isLegalDelivery).length,
    0,
  );
  const totalBalls = phase.totalBalls ?? bpo;
  const roster = phase.playerRosterByTeam ?? {};
  return {
    score: phase.score ?? 0,
    targetScore: phase.targetScore ?? 0,
    wickets: phase.wickets ?? 0,
    currentOver: Math.floor(legal / bpo),
    currentBallOfOver: legal % bpo,
    targetOvers: Math.max(1, Math.round(totalBalls / bpo)),
    matchLengthMode: phase.matchLengthMode,
    totalBalls,
    teams,
    remainingBalls: phase.remainingBalls ?? Math.max(0, totalBalls - legal),
    winningTeam,
    recentEvents: phase.recentEvents ?? overs,
    recentEventsByTeams,
    playerRosterByTeam: roster,
    playerScorecardByTeam:
      phase.playerScorecardByTeam &&
      Object.keys(phase.playerScorecardByTeam).length
        ? phase.playerScorecardByTeam
        : buildScorecardsFromEvents(teams, roster, recentEventsByTeams),
    activePlayers: phase.activePlayers ?? {
      striker: "",
      nonStriker: "",
      bowler: "",
    },
  };
};

export const splitSuperOvers = (
  state: ScoreStateWithContext,
): MatchPhaseView => {
  const { superOverContext, ...rest } = state;
  const base = rest as ScoreState;
  if (superOverContext && superOverContext.regulation) {
    const ctx = decodeSuperOverContext(superOverContext);
    return {
      current: base,
      regulation: { ...ctx.regulation, superOvers: undefined },
      superOvers: [...ctx.completed, scoreStateToPhase(base)],
      superOverLive: !base.winningTeam || base.winningTeam === "Tied",
    };
  }
  const phases = Array.isArray(base.superOvers)
    ? base.superOvers.filter(Boolean)
    : [];
  if (phases.length) {
    const last = phases[phases.length - 1];
    const decided = Boolean(last.winningTeam) && last.winningTeam !== "Tied";
    return {
      current: phaseToScoreState(
        last,
        decided ? base.winningTeam || last.winningTeam : "",
      ),
      regulation: { ...base, superOvers: undefined },
      superOvers: phases,
      superOverLive: !decided,
    };
  }
  return {
    current: base,
    regulation: null,
    superOvers: [],
    superOverLive: false,
  };
};

/** The whole match in the saved shape (regulation + every super over), for the result text. */
export const mergedMatch = (view: MatchPhaseView): ScoreState =>
  view.regulation
    ? {
        ...view.regulation,
        winningTeam: view.current.winningTeam,
        superOvers: view.superOvers.map((p, i) =>
          i === view.superOvers.length - 1
            ? { ...p, winningTeam: view.current.winningTeam || p.winningTeam }
            : p,
        ),
      }
    : view.current;

/** "Super Over" or "Super Over 2" when there were several. */
export const superOverLabel = (index: number, count: number) =>
  count > 1 ? `Super Over ${index + 1}` : "Super Over";
