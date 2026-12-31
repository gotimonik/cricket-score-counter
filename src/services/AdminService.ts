import AuthService from "./AuthService";
import type { PaginationMeta } from "./TournamentService";
import type { LookingKind } from "./LookingService";

/** Platform admin API (/api/v1/admin) -- only works for ADMIN_EMAILS accounts. */

export type AdminContact = {
  id: string;
  name: string;
  email: string;
  phone: string;
  /** Account banned by an admin (can't sign in). */
  banned?: boolean;
  /** Platform admin account (can't be banned). */
  isAdmin?: boolean;
} | null;

export type AdminOverview = {
  users: { total: number; newThisWeek: number; banned?: number };
  players: { registered: number; records: number; suspended: number };
  tournaments: { total: number; byStatus: Record<string, number>; newThisWeek: number; hidden?: number };
  matches: {
    tournament: { total: number; byStatus: Record<string, number> };
    friendly: { total: number; byStatus: Record<string, number> };
    newThisWeek: number;
  };
  connectedNow: number;
  liveNow?: number;
  /** Missing on servers without the "Looking for" board. */
  looking?: { reported: number };
};

/** A post on the "Looking for" board, with the reports about it. */
export type AdminLookingPost = {
  id: string;
  kind: LookingKind;
  city: string;
  teamName: string;
  details: string;
  date: string;
  status: string;
  hiddenBy: "" | "admin" | "reports";
  createdAt: string;
  account: AdminContact;
  /** `replyText` is null when the report is about the post itself. */
  reports: Array<{ reason: string; at: string; replyText: string | null; replyBy: AdminContact }>;
};

export type AdminTournament = {
  id: string;
  name: string;
  location: string;
  status: "draft" | "active" | "completed";
  format: string;
  squadMode: string;
  oversPerMatch: number;
  logoUrl: string;
  organizerName: string;
  organizer: AdminContact;
  visibility?: string;
  /** Hidden from the public by an admin. */
  hidden?: boolean;
  teamsCount: number;
  matches: Record<string, number>;
  startDate: string | null;
  createdAt: string;
};

export type AdminPlayer = {
  id: string;
  name: string;
  username: string;
  role: string;
  city: string;
  contactNumber: string;
  avatarUrl: string;
  registered: boolean;
  account: AdminContact;
  createdBy: AdminContact;
  visibility: string;
  suspended: boolean;
  createdAt: string;
};

export type AdminMatch = {
  id: string;
  kind: "tournament" | "friendly";
  title: string;
  status: string;
  resultText: string;
  tournamentName: string;
  liveCode: string;
  scorer: AdminContact;
  startedAt: string;
  updatedAt: string;
};

export type AdminLiveGame = {
  code: string;
  kind: "tournament" | "friendly";
  title: string;
  score: string;
  overs: string;
  target: number;
  tournamentName: string;
  scorerOnline: boolean;
  scorer: AdminContact;
  startedAt: string | null;
  lastBallAt: string | null;
  /** Minutes since the score last changed. */
  idleMinutes: number | null;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  userType: "free" | "premium";
  /** "" = no end. */
  premiumUntil: string;
  banned: boolean;
  createdAt: string;
};

type Page<K extends string, T> = { [key in K]: T[] } & { pagination: PaginationMeta };

const query = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== "all") search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : "";
};

const AdminService = {
  overview: () => AuthService.request<AdminOverview>("/admin/overview", { method: "GET" }),
  tournaments: (p: { page: number; q?: string; status?: string }) =>
    AuthService.request<Page<"tournaments", AdminTournament>>(`/admin/tournaments${query(p)}`, { method: "GET" }),
  deleteTournament: (id: string) =>
    AuthService.request<{ teams: number; matches: number }>(`/admin/tournaments/${encodeURIComponent(id)}`, { method: "DELETE" }),
  players: (p: { page: number; q?: string; type?: string }) =>
    AuthService.request<Page<"players", AdminPlayer>>(`/admin/players${query(p)}`, { method: "GET" }),
  setSuspended: (id: string, suspended: boolean) =>
    AuthService.request<{ suspended: boolean }>(`/admin/players/${encodeURIComponent(id)}/suspension`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ suspended }),
    }),
  matches: (p: { page: number; kind: "tournament" | "friendly"; q?: string; status?: string }) =>
    AuthService.request<Page<"matches", AdminMatch>>(`/admin/matches${query(p)}`, { method: "GET" }),
  setTournamentHidden: (id: string, hidden: boolean) =>
    AuthService.request<{ hidden: boolean; visibility: string }>(`/admin/tournaments/${encodeURIComponent(id)}/hidden`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hidden }),
    }),
  users: (p: { page: number; q?: string; type?: string }) => AuthService.request<Page<"users", AdminUser>>(`/admin/users${query(p)}`, { method: "GET" }),
  /** Without `premiumUntil` premium has no end. */
  setUserType: (userId: string, userType: AdminUser["userType"], premiumUntil?: string) =>
    AuthService.request<Pick<AdminUser, "userType" | "premiumUntil">>(`/admin/users/${encodeURIComponent(userId)}/type`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userType, premiumUntil }),
    }),
  setUserBanned: (userId: string, banned: boolean, reason?: string) =>
    AuthService.request<{ banned: boolean }>(`/admin/users/${encodeURIComponent(userId)}/ban`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ banned, reason }),
    }),
  /** Leaves "all" in the address on purpose: without it the server shows the reported ones. */
  lookingPosts: (p: { page: number; q?: string; status: string }) =>
    AuthService.request<Page<"posts", AdminLookingPost>>(
      `/admin/looking?${new URLSearchParams({ status: p.status, page: String(p.page), ...(p.q ? { q: p.q } : {}) })}`,
      { method: "GET" },
    ),
  /** Showing a post again also clears its reports. */
  setLookingPostHidden: (id: string, hidden: boolean) =>
    AuthService.request<{ hidden: boolean }>(`/admin/looking/${encodeURIComponent(id)}/hidden`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hidden }),
    }),
  live: () =>
    AuthService.request<{ games: AdminLiveGame[]; autoEndAfterMinutes: number }>("/admin/live", { method: "GET" }),
  endLive: (code: string) =>
    AuthService.request<{ message: string }>(`/admin/live/${encodeURIComponent(code)}/end`, { method: "POST" }),
  deleteMatch: (kind: "tournament" | "friendly", id: string) =>
    AuthService.request<{ message: string }>(`/admin/matches/${kind}/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

export default AdminService;
