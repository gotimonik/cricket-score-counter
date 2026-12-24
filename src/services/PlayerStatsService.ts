import AuthService from "./AuthService";
import type { PublicPlayer } from "./PlayerAccountService";
import type {
  Achievement,
  CareerInsights,
  MilestoneProgress,
} from "../utils/careerInsights";
import type { ProInsights } from "../utils/proInsights";
import type { PlayerVisibility, TournamentVisibility } from "../components/privacy/VisibilityPicker";
import type {
  BattingLine,
  BowlingLine,
  CareerStats,
  MatchResult,
} from "../utils/matchStats";

export interface CareerRecentMatch {
  matchId: string;
  source: "tournament" | "friendly";
  date: string;
  team: string;
  opponent: string;
  tournamentId?: string;
  tournamentName?: string;
  result: MatchResult;
  batting?: BattingLine;
  bowling?: BowlingLine;
  /** Test matches: the second innings. */
  batting2?: BattingLine;
  bowling2?: BowlingLine;
  fielding: { catches: number; runOuts: number };
}

export type BallKind = "tennis" | "leather" | "other" | "unknown";
export type LengthKind = "short" | "t20" | "long" | "unknown";
export interface CareerFilters {
  ball?: BallKind;
  length?: LengthKind;
}

export interface PlayerCareerResponse {
  /** Ball type / match length filter in use, and match counts per option (absent from older servers). */
  filters?: {
    ball: BallKind | null;
    length: LengthKind | null;
    available: { ball: Record<BallKind, number>; length: Record<LengthKind, number> };
  };
  player: PublicPlayer & { isOwner: boolean; visibility: PlayerVisibility; memberSince: string | null };
  /** Set when the id asked for was an old record now linked to this profile. */
  redirectTo?: string;
  overall: CareerStats;
  tournament: CareerStats;
  friendly: CareerStats;
  tournaments: Array<{
    tournamentId: string;
    name: string;
    logoUrl: string;
    status: string;
    visibility: TournamentVisibility;
    startDate: string;
    teamName: string;
    stats: CareerStats;
  }>;
  recentMatches: CareerRecentMatch[];
  /** Earned badges, newest first (whole career, whatever the scope). */
  achievements: Achievement[];
  nextMilestones: MilestoneProgress[];
  insights: Record<"overall" | "tournament" | "friendly", CareerInsights>;
  /** Premium analytics (absent from older servers). */
  proInsights?: Record<"overall" | "tournament" | "friendly", ProInsights>;
  /** Only sent to the profile's owner. */
  privacy?: { privateMatches: number };
}

interface RecordBase {
  matchId: string;
  playerKey?: string;
  playerId?: string;
  name?: string;
  teamName: string;
  opponent: string;
}

export interface TournamentPlayerRow {
  playerKey: string;
  playerId: string;
  name: string;
  role: string;
  teamId: string;
  teamName: string;
  teamLogoUrl: string;
  stats: CareerStats;
  /** MVP points over the tournament (absent from older servers). */
  mvp?: { batting: number; bowling: number; fielding: number; win: number; total: number; matches: number };
}

export interface PlayerPreview {
  playerId: string;
  name: string;
  /** Profile photo path ("" when none; older servers omit it). */
  avatarUrl?: string;
  hand: "left" | "right" | null;
  battingStyle: string;
  bowlingStyle: string;
  matches: number;
  batting: {
    innings: number;
    runs: number;
    average: number | null;
    strikeRate: number | null;
    highest: string;
    last: string | null;
    usualDismissal: { type: string; pct: number } | null;
    favouriteZone: { zone: string; pct: number } | null;
  } | null;
  bowling: {
    innings: number;
    wickets: number;
    economy: number | null;
    best: string;
    last: string | null;
  } | null;
}

export interface BoundaryHitter {
  playerKey: string;
  playerId: string;
  name: string;
  teamName: string;
  sixes: number;
  fours: number;
}

export interface TournamentPlayerStatsResponse {
  tournamentId: string;
  matchesCounted: number;
  players: TournamentPlayerRow[];
  /** Boundary tracker (absent from older servers). */
  boundaries?: {
    fours: number;
    sixes: number;
    teams: Array<{ teamId: string; teamName: string; fours: number; sixes: number }>;
    matches: Array<{ matchId: string; team1: string; team2: string; fours: number; sixes: number; date: string | null }>;
    topSixHitters: BoundaryHitter[];
    topFourHitters: BoundaryHitter[];
  };
  records: {
    topInnings: Array<RecordBase & { name: string; runs: number; balls: number; notOut: boolean; fours: number; sixes: number }>;
    bestBowling: Array<RecordBase & { name: string; wickets: number; runs: number; balls: number }>;
    partnerships: Array<RecordBase & {
      wicket: number;
      batter1: string;
      batter2: string;
      batter1Runs: number;
      batter2Runs: number;
      extras: number;
      runs: number;
      balls: number;
      unbroken: boolean;
    }>;
  };
}

export const PlayerStatsService = {
  getCareer: (playerId: string, filters: CareerFilters = {}) => {
    const q = [
      filters.ball ? `ball=${encodeURIComponent(filters.ball)}` : "",
      filters.length ? `length=${encodeURIComponent(filters.length)}` : "",
    ]
      .filter(Boolean)
      .join("&");
    return AuthService.request<PlayerCareerResponse>(
      `/players/${encodeURIComponent(playerId)}/stats${q ? `?${q}` : ""}`,
      { method: "GET" },
    );
  },
  getTournamentPlayerStats: (tournamentId: string) =>
    AuthService.request<TournamentPlayerStatsResponse>(
      `/tournaments/${encodeURIComponent(tournamentId)}/player-stats`,
      { method: "GET" },
    ),
  /** Batting hand per squad player, from their profiles (tournament squads, or my saved teams). */
  battingHands: (teams: string[], tournamentMatchId?: string) => {
    const params = [
      ...teams.filter(Boolean).map((t) => `team=${encodeURIComponent(t)}`),
      ...(tournamentMatchId ? [`tournamentMatchId=${encodeURIComponent(tournamentMatchId)}`] : []),
    ].join("&");
    return AuthService.request<{ hands: Record<string, Record<string, "left" | "right">> }>(
      `/players/batting-hands?${params}`,
      { method: "GET" },
    );
  },
  /** Career previews for squad players (new batter / new bowler cards). */
  squadPreviews: (teams: string[], opts: { tournamentMatchId?: string; code?: string } = {}) => {
    const params = [
      ...teams.filter(Boolean).map((t) => `team=${encodeURIComponent(t)}`),
      ...(opts.tournamentMatchId ? [`tournamentMatchId=${encodeURIComponent(opts.tournamentMatchId)}`] : []),
      ...(opts.code ? [`code=${encodeURIComponent(opts.code)}`] : []),
    ].join("&");
    return AuthService.request<{ previews: Record<string, Record<string, PlayerPreview>> }>(
      `/players/squad-previews?${params}`,
      { method: "GET" },
    );
  },
};

export default PlayerStatsService;
