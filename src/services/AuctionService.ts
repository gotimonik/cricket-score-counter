import AuthService, { ApiError } from "./AuthService";
import type { AuctionRules, TeamMoney } from "../utils/auctionRules";
import type { Sponsor } from "../utils/sponsors";

export type AuctionStatus = "setup" | "live" | "paused" | "done";
export type PlayerStatus = "pending" | "rejected" | "available" | "sold" | "unsold";
export const AUCTION_ROLES = ["Batter", "Bowler", "All-rounder", "Wicketkeeper"] as const;

export interface AuctionInfo extends AuctionRules {
  code: string;
  name: string;
  organizerName: string;
  city: string;
  startsAt: string | null;
  logoUrl: string;
  unit: string;
  visibility: "public" | "unlisted";
  purse: number;
  order: "random" | "category" | "list";
  clock: number;
  autoSell: boolean;
  phoneBids: boolean;
  rtmCards: number;
  registration: boolean;
  questions: string[];
  fee: string;
  upiId: string;
  tradesOpen: boolean;
  practice: boolean;
  previousCode: string;
  tournamentId: string;
  sponsors: Sponsor[];
}

export interface AuctionTeam extends TeamMoney {
  id: string;
  name: string;
  color: string;
  logoUrl: string;
  owner: string;
  maxBid: number;
  rtmLeft: number;
}

export interface AuctionPlayer {
  id: string;
  no: number;
  name: string;
  role: string;
  category: string;
  base: number;
  city: string;
  batting: string;
  bowling: string;
  photoUrl: string;
  about: string;
  status: PlayerStatus;
  teamId: string;
  price: number;
  retained: boolean;
  /** Missing from an older server. */
  isIcon?: boolean;
  /** Bids before the hammer fell; missing from an older server. */
  bids?: number;
  lot: number;
  previousTeamId: string;
  profileId: string;
}
/** What the organizer sees of a player. */
export interface ManagedPlayer extends AuctionPlayer {
  ownBase: number;
  phone: string;
  answers: string[];
  payRef: string;
  paid: boolean;
}

export interface AuctionBid {
  teamId: string;
  amount: number;
  at: number;
  by: "team" | "host" | "auto";
}
export interface AuctionLive {
  playerId: string;
  phase: "bidding" | "rtm" | "sold" | "unsold";
  base: number;
  bids: AuctionBid[];
  endsAt: number | null;
  leftMs: number | null;
  rtmTeamId?: string;
  soldTo?: string;
  price?: number;
  usedRtm?: boolean;
}
export interface AuctionTrade {
  id: string;
  from: string;
  to: string;
  give: string[];
  take: string[];
  cash: number;
  status: "offered" | "accepted" | "done" | "refused";
  at: number;
}
export interface AuctionFan {
  name: string;
  points: number;
  hits: number;
}

/** The part that changes while bidding: also what the socket sends. */
export interface AuctionMoving {
  code: string;
  rev: number;
  now: number;
  /** The last time anything happened; missing from an older server. */
  touchedAt?: string;
  status: AuctionStatus;
  round: number;
  live: AuctionLive | null;
  /** The big screen shows all teams; missing from an older server. */
  summary?: boolean;
  guessing: boolean;
  teams: AuctionTeam[];
  fans: AuctionFan[];
  pending: number;
}
export interface AuctionEvent {
  kind: string;
  playerId?: string;
  teamId?: string;
  amount?: number;
  by?: string;
  text?: string;
}
export interface AuctionState extends AuctionMoving {
  auction: AuctionInfo;
  players: AuctionPlayer[];
  trades: AuctionTrade[];
  me: { host: boolean; owner: boolean; admin: boolean; teamId: string; signedIn: boolean; autoMax: number; hidden: boolean };
  manage?: { hostKey: string; keys: Record<string, string>; players: ManagedPlayer[]; trades: AuctionTrade[] };
}

export interface AuctionCard {
  code: string;
  name: string;
  organizerName: string;
  city: string;
  startsAt: string | null;
  logoUrl: string;
  status: AuctionStatus;
  practice: boolean;
  registration: boolean;
  /** The last time anything happened; missing from an older server. */
  touchedAt?: string | null;
  teams: { name: string; color: string; logoUrl: string }[];
}
/** My own auction that didn't start on time or was left halfway. */
export interface WaitingAuction extends AuctionCard {
  players: number;
  sold: number;
}
/** One this person put their name in for, or is listed in. */
export interface PlayingAuction extends AuctionCard {
  unit: string;
  me: { status: PlayerStatus; team: string; price: number };
}
export interface SquadVotes {
  votes: Record<string, number>;
  total: number;
  mine: string;
}
/** A running auction with what is on its stage. */
export interface LiveAuction extends AuctionCard {
  unit: string;
  players: number;
  sold: number;
  stage: { player: string; photoUrl: string; phase: AuctionLive["phase"]; amount: number; team: { name: string; color: string; logoUrl: string } | null } | null;
}
export interface AuctionLogRow {
  id: string;
  kind: string;
  player: string;
  team: string;
  amount: number;
  by: string;
  note: string;
  at: string;
}
export type PlayerDraft = Partial<Omit<ManagedPlayer, "base" | "id">> & { basePrice?: number | string };
type Json = Record<string, unknown>;

const send = async <T,>(path: string, method = "GET", body?: unknown): Promise<T> => {
  try {
    return await AuthService.request<T>(`/auctions${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  } catch (error) {
    // The server's own answers always say what is wrong. A bare "not found" comes from one that is older than this app.
    if (error instanceof ApiError && error.status === 404 && !error.data.message) throw new Error("Auctions aren't ready on the server yet. Please try again later.");
    throw error;
  }
};
const at = (code: string, rest = "") => `/${encodeURIComponent(code)}${rest}`;

const AuctionService = {
  list: () => send<{ mine: AuctionCard[]; playing?: PlayingAuction[]; wanted?: AuctionCard[]; live: AuctionCard[]; soon: AuctionCard[]; done: AuctionCard[] }>(""),
  live: () => send<{ live: LiveAuction[] }>("/live"),
  /** Public auctions, and the signed-in person's own, by name, city, organizer or team. */
  search: async (q: string): Promise<AuctionCard[]> => {
    try {
      return (await send<{ auctions: AuctionCard[] }>(`/search?q=${encodeURIComponent(q)}`)).auctions;
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404) throw error;
      // A server that can't search yet: look through its lists.
      const lists = await AuctionService.list();
      const found = new Map<string, AuctionCard>();
      [lists.mine, lists.live, lists.wanted, lists.soon, lists.done].forEach((cards) =>
        cards?.forEach((a) => {
          if ([a.name, a.city, a.organizerName, ...a.teams.map((team) => team.name)].some((v) => (v ?? "").toLowerCase().includes(q.toLowerCase()))) found.set(a.code, a);
        }),
      );
      return Array.from(found.values());
    }
  },
  waiting: () => send<{ waiting: WaitingAuction[] }>("/waiting"),
  create: (body: Json) => send<{ code: string }>("", "POST", body),
  get: (code: string, key = "") => send<AuctionState>(at(code, key ? `?key=${encodeURIComponent(key)}` : "")),
  log: (code: string) => send<{ log: AuctionLogRow[] }>(at(code, "/log")),
  update: (code: string, key: string, body: Json) => send<AuctionState>(at(code), "PATCH", { ...body, key }),
  remove: (code: string) => send<unknown>(at(code), "DELETE"),
  hide: (code: string, hidden: boolean) => send<unknown>(at(code, "/hidden"), "POST", { hidden }),
  renewKey: (code: string, key: string, of: string) => send<AuctionState>(at(code, "/keys"), "POST", { key, of }),
  addTeam: (code: string, key: string, team: Json) => send<AuctionState>(at(code, "/teams"), "POST", { ...team, key }),
  updateTeam: (code: string, key: string, id: string, team: Json) => send<AuctionState>(at(code, `/teams/${id}`), "PATCH", { ...team, key }),
  removeTeam: (code: string, key: string, id: string) => send<AuctionState>(at(code, `/teams/${id}`), "DELETE", { key }),
  addPlayers: (code: string, key: string, players: PlayerDraft[]) => send<AuctionState & { added: number; skipped: number }>(at(code, "/players"), "POST", { key, players }),
  updatePlayers: (code: string, key: string, ids: string[], changes: PlayerDraft & { accept?: boolean }) => send<AuctionState>(at(code, "/players"), "PATCH", { ...changes, key, ids }),
  removePlayers: (code: string, key: string, ids: string[]) => send<AuctionState>(at(code, "/players/remove"), "POST", { key, ids }),
  register: (code: string, body: Json) => send<{ registered: boolean }>(at(code, "/register"), "POST", body),
  host: (code: string, key: string, action: string, more: Json = {}) => send<{ ok: boolean; event: AuctionEvent | null }>(at(code, "/host"), "POST", { ...more, key, action }),
  bid: (code: string, key: string, amount: number) => send<unknown>(at(code, "/bid"), "POST", { key, amount }),
  auto: (code: string, key: string, max: number) => send<{ autoMax: number }>(at(code, "/auto"), "POST", { key, max }),
  rtm: (code: string, key: string, use: boolean) => send<unknown>(at(code, "/rtm"), "POST", { key, use }),
  offerTrade: (code: string, key: string, trade: Json) => send<AuctionState>(at(code, "/trades"), "POST", { ...trade, key }),
  answerTrade: (code: string, key: string, id: string, ok: boolean) => send<AuctionState>(at(code, `/trades/${id}`), "POST", { key, ok }),
  guess: (code: string, body: { fan: string; name: string; amount: number }) => send<{ guess: number; playing: number }>(at(code, "/guess"), "POST", body),
  votes: (code: string, fan: string) => send<SquadVotes>(at(code, `/votes?fan=${encodeURIComponent(fan)}`)),
  vote: (code: string, fan: string, teamId: string) => send<SquadVotes>(at(code, "/vote"), "POST", { fan, teamId }),
  importTournament: (code: string, body: Json) => send<AuctionState & { added: number; addedTeams: number }>(at(code, "/import"), "POST", body),
  makeTournament: (code: string, body: Json) => send<{ tournamentId: string }>(at(code, "/tournament"), "POST", body),
  copy: (code: string, name: string) => send<{ code: string }>(at(code, "/copy"), "POST", { name }),
};

export default AuctionService;
