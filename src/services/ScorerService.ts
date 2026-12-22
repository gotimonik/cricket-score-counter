import { scorerDevice, type MatchHandoff } from "../utils/scorerDevice";
import AuthService from "./AuthService";

export interface TournamentScorer {
  userId: string;
  name: string;
  addedAt: string;
}
export type ScorersResponse = { scorers: TournamentScorer[]; inviteToken: string };
export interface MovePreview {
  teams: string[];
  batting: string;
  score: number;
  wickets: number;
  overs: string;
  /** Tournament matches need an account, to save the result. */
  needsLogin: boolean;
}

const live = (code: string, path: string) => `/live/${encodeURIComponent(code)}/${path}`;
const scorers = (tournamentId: string, path = "") => `/tournaments/${encodeURIComponent(tournamentId)}/scorers${path}`;
const post = (body?: unknown): RequestInit => ({ method: "POST", ...(body ? { body: JSON.stringify(body) } : {}) });

const ScorerService = {
  // Moving a live match to another phone
  createMove: (code: string, clientMatchId: string) =>
    AuthService.request<{ token: string; expiresInSeconds: number }>(live(code, "move"), post({ device: scorerDevice(), clientMatchId })),
  previewMove: (code: string, token: string) =>
    AuthService.request<MovePreview>(`${live(code, "move")}?k=${encodeURIComponent(token)}`, { method: "GET" }),
  /** Score this match on this phone from now on. */
  claim: (code: string, token?: string) =>
    AuthService.request<MatchHandoff>(live(code, "claim"), post({ device: scorerDevice(), ...(token ? { token } : {}) })),

  // Extra scorers for a tournament
  list: (tournamentId: string) => AuthService.request<ScorersResponse>(scorers(tournamentId), { method: "GET" }),
  createInvite: (tournamentId: string) => AuthService.request<ScorersResponse>(scorers(tournamentId, "/invite"), post()),
  deleteInvite: (tournamentId: string) => AuthService.request<ScorersResponse>(scorers(tournamentId, "/invite"), { method: "DELETE" }),
  remove: (tournamentId: string, userId: string) =>
    AuthService.request<ScorersResponse>(scorers(tournamentId, `/${encodeURIComponent(userId)}`), { method: "DELETE" }),
  previewInvite: (tournamentId: string, token: string) =>
    AuthService.request<{ name: string; organizerName: string; logoUrl: string }>(
      `${scorers(tournamentId, "/invite")}?k=${encodeURIComponent(token)}`,
      { method: "GET" },
    ),
  join: (tournamentId: string, token: string) =>
    AuthService.request<{ tournamentId: string }>(scorers(tournamentId, "/join"), post({ token })),
};

export default ScorerService;
