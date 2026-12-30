import { DEFAULT_ALL_OUT } from "./teamSize";
import type { BallEvent, MatchLengthMode, ScoreState } from "../types/cricket";
import { methodSuffix, NO_RESULT, stoppedResult } from "./rain";
import { DRAW, isTestMatch, testInnings, testResultText } from "./testMatch";

export interface MatchInningSummary {
  battingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  balls: number;
  // Set only on a Super Over's own mini-innings, appended after the two
  // regulation innings when the match was decided by one or more Super
  // Overs -- lets the UI label these distinctly instead of a 3rd/4th
  // entry being mislabeled as another regulation innings.
  phase?: "super-over";
  superOverNumber?: number;
  /** Test matches: the team's first or second innings. */
  teamInnings?: 1 | 2;
  declared?: boolean;
}

export interface CompletedMatchRecord {
  id: string;
  savedAt: string;
  teams: string[];
  winningTeam: string;
  winType: "runs" | "wickets" | "tie" | "super-over" | "no-result" | "draw" | "unknown";
  winBy: number;
  resultText: string;
  innings: MatchInningSummary[];
  snapshot: ScoreState;
  /** Not in anyone's account yet (utils/keepMatches.ts). */
  phoneOnly?: true;
  /** The id the server knows this match by, when it was saved while scoring. */
  clientMatchId?: string;
}

const COMPLETED_MATCHES_KEY = "cricket-completed-matches";
const MAX_COMPLETED_MATCHES = 100;

const getEventTotalRuns = (event: BallEvent) =>
  event.extra_type === "no-ball-extra" ? event.value + 1 : event.value;

const isLegalDelivery = (event: BallEvent) =>
  event.type !== "wide" &&
  event.type !== "no-ball" &&
  event.type !== "no-ball-extra" &&
  event.type !== "penalty" &&
  event.extra_type !== "no-ball-extra" &&
  event.extra_type !== "wide";

const toOvers = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

// Shared by every place that renders an innings summary (match history,
// recent matches, saved-match viewer): shows the classic "X.Y" overs
// notation for "by overs" matches, or a plain ball count for "by balls"
// matches, since fractional-over notation doesn't map cleanly onto a ball
// count that may not be a multiple of 6.
export const formatInningsOvers = (
  balls: number,
  matchLengthMode?: MatchLengthMode,
): string => (matchLengthMode === "balls" ? `${balls} balls` : toOvers(balls));

export const summarizeInning = (
  battingTeam: string,
  recentEventsByTeams: { [team: string]: { [key: number]: BallEvent[] } }
): MatchInningSummary => {
  const overs = recentEventsByTeams[battingTeam] ?? {};
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  Object.values(overs).forEach((events) => {
    events.forEach((event) => {
      if (event.type === "wicket") wickets += 1;
      runs += getEventTotalRuns(event);
      if (isLegalDelivery(event)) legalBalls += 1;
    });
  });

  return {
    battingTeam,
    runs,
    wickets,
    overs: toOvers(legalBalls),
    balls: legalBalls,
  };
};

const getPlural = (value: number, singular: string, plural: string) =>
  `${value} ${value === 1 ? singular : plural}`;

// Shared by every place that shows a full innings-by-innings breakdown
// (the saved-match viewer today) -- the two regulation innings, plus each
// Super Over's own mini-innings tacked on afterward when the match went
// to one or more of them, so a tie decided by a Super Over doesn't just
// disappear from the detailed scorecard once the one-line result text is
// past you.
export const buildInningsSummaries = (
  snapshot: ScoreState,
): MatchInningSummary[] => {
  if (isTestMatch(snapshot)) {
    return testInnings(snapshot).map((i) => ({
      battingTeam: i.team,
      runs: i.runs,
      wickets: i.wickets,
      overs: toOvers(i.balls),
      balls: i.balls,
      teamInnings: i.no > 2 ? 2 : 1,
      declared: i.declared,
    }));
  }
  const [team1 = "", team2 = ""] = snapshot.teams;
  const innings: MatchInningSummary[] = [
    summarizeInning(team1, snapshot.recentEventsByTeams ?? {}),
    summarizeInning(team2, snapshot.recentEventsByTeams ?? {}),
  ];

  (snapshot.superOvers ?? []).forEach((superOver, index) => {
    const [superTeam1 = "", superTeam2 = ""] = superOver.teams;
    const superOverEvents = superOver.recentEventsByTeams ?? {};
    innings.push(
      {
        ...summarizeInning(superTeam1, superOverEvents),
        phase: "super-over",
        superOverNumber: index + 1,
      },
      {
        ...summarizeInning(superTeam2, superOverEvents),
        phase: "super-over",
        superOverNumber: index + 1,
      },
    );
  });

  return innings;
};

const getWinningSummary = (
  snapshot: ScoreState,
  innings: MatchInningSummary[],
  winningTeam: string
): Pick<CompletedMatchRecord, "winType" | "winBy" | "resultText"> => {
  const firstInnings = innings[0];
  const secondInnings = innings[1];

  if (winningTeam === NO_RESULT) {
    return { winType: "no-result", winBy: 0, resultText: "No result" };
  }

  if (isTestMatch(snapshot)) {
    return {
      winType: winningTeam === DRAW ? "draw" : winningTeam === "Tied" ? "tie" : "unknown",
      winBy: 0,
      resultText: testResultText(snapshot, winningTeam),
    };
  }

  // " (DLS method)" when rain changed the target, else "".
  const suffix = methodSuffix(snapshot);

  if (!winningTeam || winningTeam === "Tied") {
    return {
      winType: "tie",
      winBy: 0,
      resultText: `Match tied${suffix}`,
    };
  }

  // The regulation match (the fields summarized in `innings`) ended tied and
  // one or more super overs decided it — describe the result in terms of the
  // final, decisive super over rather than as a plain runs/wickets margin
  // over the regulation innings (which would be misleading, since those two
  // innings were already level).
  const decidingSuperOver = snapshot.superOvers?.[snapshot.superOvers.length - 1];
  if (decidingSuperOver && decidingSuperOver.winningTeam === winningTeam) {
    const superOverInnings = [
      summarizeInning(
        decidingSuperOver.teams[0] ?? "",
        decidingSuperOver.recentEventsByTeams ?? {},
      ),
      summarizeInning(
        decidingSuperOver.teams[1] ?? "",
        decidingSuperOver.recentEventsByTeams ?? {},
      ),
    ];
    const superOverMargin = getWinningSummary(
      {
        ...snapshot,
        superOvers: undefined,
        rain: undefined,
        playerRosterByTeam:
          decidingSuperOver.playerRosterByTeam ?? snapshot.playerRosterByTeam,
      },
      superOverInnings,
      winningTeam,
    );
    return {
      winType: "super-over",
      winBy: superOverMargin.winBy,
      resultText:
        superOverMargin.resultText === "Match tied"
          ? `Match tied. Scores level after the Super Over — ${winningTeam} won.`
          : `Match tied. ${winningTeam} won the Super Over (${superOverMargin.resultText}).`,
    };
  }

  if (!firstInnings || !secondInnings) {
    return {
      winType: "unknown",
      winBy: 0,
      resultText: `${winningTeam} won`,
    };
  }

  // Rain ended the chase: whoever is ahead of par wins by runs.
  if (snapshot.rain?.stopped) {
    const { runs } = stoppedResult(snapshot.teams, secondInnings.runs, snapshot.targetScore);
    return { winType: "runs", winBy: runs, resultText: `${winningTeam} won by ${getPlural(runs, "run", "runs")}${suffix}` };
  }

  if (winningTeam === firstInnings.battingTeam) {
    // With a revised target the margin is how far short of par they were.
    const toBeat = suffix ? snapshot.targetScore - 1 : firstInnings.runs;
    const runs = Math.max(toBeat - secondInnings.runs, 0);
    return {
      winType: "runs",
      winBy: runs,
      resultText: `${winningTeam} won by ${getPlural(runs, "run", "runs")}${suffix}`,
    };
  }

  if (winningTeam === secondInnings.battingTeam) {
    const teamPlayers = snapshot.playerRosterByTeam?.[winningTeam]?.length;
    const allOutAt = teamPlayers ? teamPlayers - 1 : snapshot.allOutAt?.[winningTeam] ?? DEFAULT_ALL_OUT;
    const wicketsRemaining = Math.max(allOutAt - secondInnings.wickets, 0);
    return {
      winType: "wickets",
      winBy: wicketsRemaining,
      resultText: `${winningTeam} won by ${getPlural(
        wicketsRemaining,
        "wicket",
        "wickets"
      )}${suffix}`,
    };
  }

  return {
    winType: "unknown",
    winBy: 0,
    resultText: `${winningTeam} won`,
  };
};

export const getWinningSummaryFromSnapshot = (
  snapshot: ScoreState,
  winningTeam: string
): Pick<CompletedMatchRecord, "winType" | "winBy" | "resultText"> => {
  const [team1 = "", team2 = ""] = snapshot.teams;
  const innings = [
    summarizeInning(team1, snapshot.recentEventsByTeams ?? {}),
    summarizeInning(team2, snapshot.recentEventsByTeams ?? {}),
  ];
  return getWinningSummary(snapshot, innings, winningTeam);
};

export const getCompletedMatches = (): CompletedMatchRecord[] => {
  try {
    const raw = localStorage.getItem(COMPLETED_MATCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CompletedMatchRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const getCompletedMatchById = (
  id: string
): CompletedMatchRecord | undefined => getCompletedMatches().find((m) => m.id === id);

export const saveCompletedMatch = (
  snapshot: ScoreState,
  winningTeam: string,
  more: Pick<CompletedMatchRecord, "phoneOnly" | "clientMatchId"> = {},
): CompletedMatchRecord => {
  const innings = buildInningsSummaries(snapshot);
  const winningSummary = getWinningSummary(snapshot, innings, winningTeam);

  const record: CompletedMatchRecord = {
    id: `M-${Date.now().toString(36).toUpperCase()}`,
    savedAt: new Date().toISOString(),
    teams: snapshot.teams,
    winningTeam,
    winType: winningSummary.winType,
    winBy: winningSummary.winBy,
    resultText: winningSummary.resultText,
    innings,
    snapshot,
    ...more,
  };

  let matches = [record, ...getCompletedMatches()].slice(0, MAX_COMPLETED_MATCHES);
  // The browser keeps about 5 MB and a Test match is big: let the oldest go
  // when it doesn't fit, and never stop the match from being finished.
  while (matches.length) {
    try {
      localStorage.setItem(COMPLETED_MATCHES_KEY, JSON.stringify(matches));
      break;
    } catch {
      matches = matches.slice(0, Math.floor(matches.length / 2));
    }
  }
  return record;
};

/** It is in someone's account now. */
export const markMatchKept = (id: string): void => {
  try {
    localStorage.setItem(
      COMPLETED_MATCHES_KEY,
      JSON.stringify(getCompletedMatches().map(({ phoneOnly, ...match }) => (phoneOnly && match.id !== id ? { ...match, phoneOnly } : match))),
    );
  } catch {
    // Asked again later: saving it twice changes nothing.
  }
};
