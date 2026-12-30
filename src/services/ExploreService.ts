import type { KnockoutTime } from "../utils/matchSlots";
import type { TournamentVisibility } from "../components/privacy/VisibilityPicker";
import type { PlayoffSlot, TournamentMatchStage } from "../types/tournament";
import type { TournamentGroup } from "../utils/tournamentGroups";
import type { InningsStats } from "../utils/matchStats";
import AuthService from "./AuthService";
import type { PublicPlayer } from "./PlayerAccountService";
import type { TournamentPlayerStatsResponse } from "./PlayerStatsService";

// Login-free discovery endpoints. A logged-in user's token is still sent, so
// organizers and squad players can open their private tournaments here too.

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface PublicTournamentSummary {
  id: string;
  name: string;
  organizerName: string;
  location: string;
  /** Google Maps link for the venue, when the organizer added one. */
  mapUrl?: string;
  startDate: string;
  endDate: string;
  logoUrl: string;
  status: "draft" | "active" | "completed";
  format: "league" | "knockout";
  ballType: string;
  oversPerMatch: number;
  matchLengthMode?: "overs" | "balls";
  ballsPerMatch?: number;
  matchType?: "limited" | "test";
  testDays?: number;
  quarterFinalOvers?: number | null;
  semiFinalOvers?: number | null;
  finalOvers?: number | null;
  visibility: TournamentVisibility;
  teamsCount?: number;
  matchesCompleted?: number;
}

/** A Man of the Match / Man of the Tournament award as shown publicly. */
export interface PublicAward {
  name: string;
  teamName: string;
  /** Linked profile, only when the player's profile isn't hidden. */
  playerId: string;
  summary: string;
}

export interface PublicTournamentResponse {
  tournament: PublicTournamentSummary & {
    isOrganizer: boolean;
    /** Missing from older servers (read with readSponsors). */
    sponsors?: unknown;
    manOfTheTournament?: PublicAward | null;
    /** Missing from older servers: the automatic round-robin. */
    scheduleMode?: "auto" | "custom";
    fixtures?: Array<{ id: string; team1Id: string; team2Id: string; day?: number; time?: string; minutes?: number }>;
    knockoutTimes?: KnockoutTime[];
    groups?: TournamentGroup[];
    knockoutTeams?: number | null;
  };
  pointsTable: Array<{
    rank: number;
    teamId: string;
    name: string;
    logoUrl: string;
    played: number;
    won: number;
    lost: number;
    tied: number;
    noResult: number;
    points: number;
    netRunRate: number;
    /** What net run rate is made of; missing from older servers. */
    runsFor?: number;
    ballsFaced?: number;
    runsAgainst?: number;
    ballsBowled?: number;
  }>;
  teams: Array<{
    id: string;
    name: string;
    logoUrl: string;
    captainName: string;
    players: Array<{ name: string; role: string; isIcon?: boolean; player: PublicPlayer | null }>;
  }>;
  matches: Array<{
    id: string;
    team1Id: string;
    team2Id: string;
    fixtureId?: string;
    team1Name: string;
    team2Name: string;
    status: "scheduled" | "in_progress" | "completed";
    stage?: TournamentMatchStage;
    playoffSlot?: PlayoffSlot | "";
    manOfTheMatch?: PublicAward | null;
    winnerTeamId: string;
    resultText: string;
    liveCode: string;
    date: string;
    innings: Array<{ team: string; runs: number; wickets: number; overs: string; teamInnings?: 1 | 2; declared?: boolean }>;
    /** Live Test match: "Day 2 · Lions lead by 45 runs". */
    statusText?: string;
    hasScorecard: boolean;
  }>;
}

export interface PublicScorecardResponse {
  matchId: string;
  team1Name: string;
  team2Name: string;
  resultText: string;
  date: string | null;
  innings: Array<Omit<InningsStats, "overs"> & { oversText: string }>;
}

export type LeaderboardKind =
  | "mvp"
  | "runs"
  | "wickets"
  | "sixes"
  | "highestScore"
  | "bestBowling"
  | "strikeRate"
  | "economy"
  | "catches";

export interface LeaderboardRow {
  rank: number;
  player: PublicPlayer;
  matches: number;
  value: number;
  display: string;
  detail: string;
}

export interface TeamInsightsResponse {
  team: string;
  matches: number;
  sources: { thisTournament: number; otherTournaments: number };
  won: number;
  lost: number;
  noResult: number;
  winPct: number | null;
  form: Array<"W" | "L" | "T">;
  toss: { won: number; bat: number; bowl: number; winsAfterToss: number; winPctAfterToss: number | null };
  battingFirst: { matches: number; won: number; avgScore: number | null };
  chasing: { matches: number; won: number; avgScore: number | null };
  avgConceded: number | null;
  highest: { runs: number; against: string; tournament: string } | null;
  lowest: { runs: number; against: string; tournament: string } | null;
  phases: {
    batting: { powerplay: number | null; middle: number | null; death: number | null };
    bowling: { powerplay: number | null; middle: number | null; death: number | null };
  };
  topBatters: Array<{ name: string; runs: number; innings: number; strikeRate: number | null }>;
  topBowlers: Array<{ name: string; wickets: number; economy: number }>;
  notes: Array<{ kind: "strength" | "weakness" | "info"; text: string }>;
}

export interface GroundInsightsResponse {
  location: string;
  mapUrl: string;
  tournaments: number;
  matches: number;
  avgFirstInnings: number | null;
  avgSecondInnings: number | null;
  avgFirstInningsRate: number | null;
  batFirstWins: number;
  chaseWins: number;
  ties: number;
  toss: { decided: number; winnerWon: number; winnerWonPct: number | null; choseBat: number; choseBowl: number };
  highestTotals: Array<{ runs: number; wickets: number; team: string; against: string; tournament: string }>;
  lowestDefended: { runs: number; team: string; against: string; tournament: string } | null;
  notes: string[];
}

export type TeamBoardKind = "teamWins" | "teamWinPct" | "teamHighest";

export interface TeamBoardRow {
  rank: number;
  team: string;
  matches: number;
  value: number;
  display: string;
  detail: string;
}

export interface LeaderboardsResponse {
  /** true (HTTP 202) while the server builds this board for the first time: ask again shortly. */
  preparing?: boolean;
  /** Team boards (absent from older servers). */
  teamBoards?: Record<TeamBoardKind, TeamBoardRow[]>;
  minTeamMatches?: number;
  /** The "mvp" board is a rating out of this. Missing on older servers, where it is a sum of points. */
  ratingMax?: number;
  /** Matches needed for a full rating in this period. */
  fullRatingMatches?: number;
  period: string;
  city: string;
  updatedAt: string;
  minBallsForRates: number;
  cities: string[];
  boards: Record<LeaderboardKind, LeaderboardRow[]>;
}

const qs = (params: Record<string, string | number | undefined>) => {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join("&")}` : "";
};

/** A match being scored right now (GET /explore/live). */
export interface LiveMatchSummary {
  /** Watch code: open /join-game/:code. */
  code: string;
  kind: "tournament" | "friendly";
  /** Team that batted first (or is batting, in the first innings). */
  team1Name: string;
  team2Name: string;
  team1LogoUrl: string;
  team2LogoUrl: string;
  battingTeam: string;
  innings: Array<{ team: string; runs: number; wickets: number; overs: string; declared?: boolean }>;
  target: number;
  statusText: string;
  /** False when the scorer is offline and this is the last saved over. */
  scorerOnline: boolean;
  tournament: { id: string; name: string; location: string; logoUrl: string } | null;
  updatedAt: string | null;
  /** When the match went live. The server orders the list by this, newest first. */
  startedAt?: string | null;
}

export type TournamentWhen = "live" | "upcoming" | "recent";

/**
 * Where a tournament falls by its dates alone (status is ignored), matching
 * the server's ?when= filter: dates are stored as UTC midnight of the day.
 */
export const tournamentWhen = (t: { startDate: string; endDate: string }, now = new Date()): TournamentWhen => {
  const today = now.toISOString().slice(0, 10);
  const start = String(t.startDate ?? "").slice(0, 10);
  const end = String(t.endDate ?? "").slice(0, 10) || start;
  if (start > today) return "upcoming";
  if (end < today) return "recent";
  return "live";
};

/** Explore shows the latest 12 players or tournaments, then "Show more". */
export const EXPLORE_PAGE_SIZE = 12;

export const ExploreService = {
  players: (q = "", page = 1) =>
    AuthService.request<{ players: PublicPlayer[]; pagination: PageMeta }>(
      `/explore/players${qs({ q, page, limit: EXPLORE_PAGE_SIZE })}`,
      { method: "GET" },
    ),
  /** when: live (started, not over), upcoming (starts after today) or recent (ended), by dates. */
  tournaments: (q = "", when: TournamentWhen | "" = "", page = 1) =>
    AuthService.request<{ tournaments: PublicTournamentSummary[]; pagination: PageMeta }>(
      `/explore/tournaments${qs({ q, when, page, limit: EXPLORE_PAGE_SIZE })}`,
      { method: "GET" },
    ),
  // no-store: scores change every ball, a cached list would hide new matches.
  /** Counts only: registered players, and unclaimed records matching a name (q ≥ 3 chars). */
  playersWaiting: (q = "") =>
    AuthService.request<{ registered: number; matches: number }>(`/explore/players/waiting${qs({ q })}`, { method: "GET" }),
  /** period: "all", "week", "month" or a year; city: exact city name, or "" for all. */
  leaderboards: (period = "all", city = "") =>
    AuthService.request<LeaderboardsResponse>(
      `/explore/leaderboards${qs({ period: period === "all" ? undefined : period, city })}`,
      { method: "GET" },
    ),
  teamInsights: (tournamentId: string, teamId: string) =>
    AuthService.request<TeamInsightsResponse>(
      `/explore/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}/insights`,
      { method: "GET" },
    ),
  groundInsights: (tournamentId: string) =>
    AuthService.request<GroundInsightsResponse>(`/explore/grounds/insights${qs({ tournamentId })}`, { method: "GET" }),
  live: (limit?: number) =>
    AuthService.request<{ matches: LiveMatchSummary[]; count: number }>(`/explore/live${qs({ limit })}`, {
      method: "GET",
      cache: "no-store",
    }),
  tournament: (id: string) =>
    AuthService.request<PublicTournamentResponse>(`/explore/tournaments/${encodeURIComponent(id)}`, { method: "GET" }),
  tournamentPlayerStats: (id: string) =>
    AuthService.request<TournamentPlayerStatsResponse>(
      `/explore/tournaments/${encodeURIComponent(id)}/player-stats`,
      { method: "GET" },
    ),
  scorecard: (tournamentId: string, matchId: string) =>
    AuthService.request<PublicScorecardResponse>(
      `/explore/tournaments/${encodeURIComponent(tournamentId)}/matches/${encodeURIComponent(matchId)}`,
      { method: "GET" },
    ),
};

export default ExploreService;
