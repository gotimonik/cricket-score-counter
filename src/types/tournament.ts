import type { KnockoutTime } from "../utils/matchSlots";
import type { Sponsor } from "../utils/sponsors";
import type { PlayoffSlotId, PlayoffStage } from "../utils/playoffs";
import type { TournamentGroup } from "../utils/tournamentGroups";
import type { MatchLengthMode, ScoreState } from "./cricket";

export type TournamentBallType = "tennis" | "leather" | "custom";

/** Missing on older servers: "limited" (one innings each). */
export type TournamentMatchType = "limited" | "test";

export type TournamentFormat = "league" | "knockout";

export type TournamentStatus = "draft" | "active" | "completed";

export type TournamentSquadMode = "teams_only" | "with_players";
/** teams: add teams one by one · players: add one player list, then pick it into teams. */
export type TournamentTeamSetup = "teams" | "players";
/** auto: the automatic round-robin (older tournaments) · custom: the saved fixture list. */
export type TournamentScheduleMode = "auto" | "custom";

/** A saved league fixture (custom schedule), in playing order. */
export interface TournamentFixture {
  id: string;
  team1Id: string;
  team2Id: string;
  /** Day of the tournament, 1 is the start date (utils/matchSlots.ts). */
  day?: number;
  /** Start time at the ground, "14:30". */
  time?: string;
  /** How long it takes. */
  minutes?: number;
}

/** public: listed on Explore · unlisted: anyone with the link · private: organizer + squad players. */
export type TournamentVisibility = "public" | "unlisted" | "private";

export interface TournamentPlayer {
  id: string;
  playerId?: string;
  username?: string;
  name: string;
  role?: string;
  contactNumber?: string;
  /** Photo of a linked player; missing from older servers. */
  avatarUrl?: string;
  /** The team's icon player. */
  isIcon?: boolean;
  statistics?: TournamentPlayerStatistics;
}

export interface TournamentPlayerStatistics {
  matchesPlayed: number;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
}

export interface TournamentTeamStatistics {
  matchesPlayed: number;
  wins: number;
  losses: number;
  ties: number;
  noResults: number;
  /** Test matches. */
  draws?: number;
  points: number;
  runsFor: number;
  runsAgainst: number;
  wicketsTaken: number;
  wicketsLost: number;
  ballsFaced: number;
  ballsBowled: number;
  netRunRate: number;
}

export interface TournamentTeam {
  id: string;
  tournamentId?: string;
  name: string;
  logoUrl?: string;
  captainName: string;
  contactNumber: string;
  players: TournamentPlayer[];
  /** Usual playing team in this tournament: ids from `players`. */
  defaultLineup?: string[];
  playerCount?: number;
  stats: {
    played: number;
    won: number;
    lost: number;
    points: number;
    netRunRate: number;
  };
  statistics?: TournamentTeamStatistics;
  createdAt: string;
  updatedAt: string;
}

export interface TournamentRecord {
  id: string;
  name: string;
  organizerName: string;
  startDate: string;
  endDate: string;
  location: string;
  /** Google Maps link for the venue. */
  mapUrl?: string;
  logoUrl?: string;
  /** Main sponsor first. */
  sponsors: Sponsor[];
  ballType: TournamentBallType;
  customBallType?: string;
  oversPerMatch: number;
  matchLengthMode?: MatchLengthMode;
  ballsPerMatch?: number;
  /** "test": two innings a side with no limit on overs, over `testDays` days. */
  matchType?: TournamentMatchType;
  testDays?: number;
  /** Overs for the knockouts; null means the same as oversPerMatch. */
  quarterFinalOvers?: number | null;
  semiFinalOvers?: number | null;
  finalOvers?: number | null;
  format: TournamentFormat;
  status: TournamentStatus;
  squadMode: TournamentSquadMode;
  teamSetup: TournamentTeamSetup;
  /** "Start with players": the list teams are picked from. */
  playerPool: TournamentPlayer[];
  scheduleMode: TournamentScheduleMode;
  /** Missing from servers that don't know practice matches: those would count them. */
  practiceMatches?: TournamentMatch[];
  fixtures: TournamentFixture[];
  /** Days and times of the knockouts. */
  knockoutTimes?: KnockoutTime[];
  /** Empty: one points table for every team. */
  groups: TournamentGroup[];
  /** Teams that go to the knockouts (0, 2, 4, 8); null on older tournaments. */
  knockoutTeams: number | null;
  visibility: TournamentVisibility;
  manOfTheTournament?: PlayerAward | null;
  /** "scorer": invited to score its matches, nothing else. Missing = organizer. */
  myRole?: "organizer" | "scorer";
  teamsCount?: number;
  teams: TournamentTeam[];
  matches?: TournamentMatch[];
  createdAt: string;
  updatedAt: string;
}

export interface TournamentInput {
  name: string;
  organizerName: string;
  startDate: string;
  endDate: string;
  location: string;
  /** Google Maps link for the venue; empty clears it. */
  mapUrl?: string;
  logoUrl?: string;
  /** New logo upload (data: URL), or null to remove the logo. */
  logoData?: string | null;
  ballType: TournamentBallType;
  customBallType?: string;
  oversPerMatch: number;
  matchLengthMode?: MatchLengthMode;
  ballsPerMatch?: number;
  matchType?: TournamentMatchType;
  testDays?: number;
  quarterFinalOvers?: number | null;
  semiFinalOvers?: number | null;
  finalOvers?: number | null;
  format: TournamentFormat;
  status?: TournamentStatus;
  squadMode?: TournamentSquadMode;
  /** Only when creating. */
  teamSetup?: TournamentTeamSetup;
  visibility?: TournamentVisibility;
}

export type TournamentUpdateInput = Partial<TournamentInput>;

export interface TournamentTeamInput {
  sourceTeamId?: string;
  name: string;
  logoUrl?: string;
  captainName: string;
  contactNumber: string;
  players: Array<{
    playerId?: string;
    username?: string;
    name: string;
    role?: string;
    contactNumber?: string;
    isIcon?: boolean;
  }>;
  statistics?: Partial<TournamentTeamStatistics>;
  stats?: Partial<TournamentTeamStatistics>;
}

/** League fixture, or a playoff decided from the points table. */
export type TournamentMatchStage = "league" | PlayoffStage;
export type PlayoffSlot = PlayoffSlotId;

export interface PlayerAward {
  name: string;
  teamId: string;
  teamName: string;
  playerId: string;
  /** Short performance line, e.g. "56 (34) · 2/18". */
  summary: string;
  /** true while it's still the app's automatic pick. */
  auto: boolean;
}

export interface AwardCandidate {
  name: string;
  teamId: string;
  teamName: string;
  playerId: string;
  score: number;
  summary: string;
  runs: number;
  wickets: number;
}

export interface TournamentAwardsResponse {
  /** Top Man of the Match candidates per completed match id. */
  matches: Record<string, AwardCandidate[]>;
  manOfTheTournament: AwardCandidate[];
}

export type TournamentMatchStatus =
  | "scheduled"
  | "in_progress"
  | "completed";

export interface TournamentMatch {
  id: string;
  tournamentId: string;
  team1Id: string;
  team2Id: string;
  team1Name: string;
  team2Name: string;
  status: TournamentMatchStatus;
  /** The saved fixture it plays (custom schedule). */
  fixtureId?: string;
  winnerTeamId?: string;
  winnerTeamName?: string;
  resultText?: string;
  /** Names of the picked playing teams; empty when the whole squad plays. */
  team1Lineup?: string[];
  team2Lineup?: string[];
  stage: TournamentMatchStage;
  playoffSlot?: PlayoffSlot | "";
  /** Counts for nothing; only in `practiceMatches`. */
  practice?: boolean;
  /** A practice match's own length. */
  overs?: number;
  manOfTheMatch?: PlayerAward | null;
  scorerMatchId?: string;
  /** Permanent public watch code: anyone can follow at /join-game/<liveCode>. */
  liveCode?: string;
  snapshot?: ScoreState | null;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TournamentMatchInput {
  team1Id: string;
  team2Id: string;
  tossWinnerTeamId?: string;
  tossDecision?: "bat" | "bowl";
  battingFirstTeamId?: string;
  /** Set when starting a knockout match. */
  playoffSlot?: PlayoffSlot;
  /** Set when starting a saved fixture (custom schedule). */
  fixtureId?: string;
  /** A practice match: kept apart, counts for nothing. */
  practice?: boolean;
  overs?: number;
  /** Playing teams: squad entry ids by team id. */
  lineups?: Record<string, string[]>;
  /** Teams whose playing team becomes their default in this tournament. */
  defaultLineupTeamIds?: string[];
}

export interface TournamentMatchCompletionInput {
  winnerTeamId?: string;
  winnerTeamName: string;
  resultText?: string;
  scorerMatchId?: string;
  snapshot?: ScoreState;
  statistics?: {
    teams: Array<{
      teamName: string;
      runs: number;
      wickets: number;
      balls: number;
    }>;
    players: Array<{
      teamName: string;
      playerName: string;
      runs: number;
      ballsFaced: number;
      fours: number;
      sixes: number;
      wickets: number;
      ballsBowled: number;
      runsConceded: number;
    }>;
  };
}

export interface TournamentScorerSetup {
  tournamentId: string;
  tournamentName: string;
  tournamentMatchId: string;
  /** The match's permanent watch code; the scorer broadcasts under it. */
  liveCode?: string;
  resumeMatch?: boolean;
  /** Missing = the organizer. "guest": was handed only this match. */
  role?: "organizer" | "scorer" | "guest";
  oversPerMatch: number;
  matchLengthMode?: MatchLengthMode;
  ballsPerMatch?: number;
  matchType?: TournamentMatchType;
  testDays?: number;
  battingFirstTeamId: string;
  battingFirstTeamName: string;
  team1: {
    id: string;
    name: string;
    players: string[];
  };
  team2: {
    id: string;
    name: string;
    players: string[];
  };
}
