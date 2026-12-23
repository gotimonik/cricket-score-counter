import AuthService from "./AuthService";
import type { PageMeta } from "./ExploreService";
import type { PublicPlayer } from "./PlayerAccountService";

export const LOOKING_KINDS = ["players", "team", "opponent", "umpire", "scorer"] as const;
export type LookingKind = (typeof LOOKING_KINDS)[number];
export const LOOKING_ROLES = ["Batter", "Bowler", "All-rounder", "Wicketkeeper"] as const;
export type LookingBall = "any" | "tennis" | "leather";
export type ReportReason = "spam" | "abuse" | "scam" | "other";

export interface LookingPerson {
  name: string;
  /** Only when their profile isn't hidden. */
  player: PublicPlayer | null;
}

export interface LookingPost {
  id: string;
  kind: LookingKind;
  city: string;
  /** Google Maps link to the ground, or "" (missing on older servers). */
  mapUrl?: string;
  /** "2027-01-09", or "" when it's not about one day. */
  date: string;
  roles: string[];
  ball: LookingBall;
  teamName: string;
  details: string;
  createdAt: string;
  expiresAt: string;
  by: LookingPerson;
  mine: boolean;
  replied: boolean;
  /** The poster's number: only filled in after replying (or on my own post). */
  contact: string;
}

export type LookingState = "open" | "closed" | "ended" | "hidden";

export interface LookingReply {
  id: string;
  message: string;
  contact: string;
  createdAt: string;
  by: LookingPerson;
}

export interface MyLooking {
  posts: Array<LookingPost & { state: LookingState; replies: LookingReply[] }>;
  sent: Array<{ message: string; contact: string; createdAt: string; post: LookingPost & { state: LookingState } }>;
  blocked: Array<{ id: string; name: string }>;
}

export interface NewLookingPost {
  kind: LookingKind;
  city: string;
  mapUrl?: string;
  date: string;
  roles: string[];
  ball: LookingBall;
  teamName: string;
  details: string;
  contact: string;
}

const send = <T,>(path: string, method: string, body?: unknown) =>
  AuthService.request<T>(`/looking${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const at = (id: string) => `/${encodeURIComponent(id)}`;

/** The "Looking for" board. Reading works without an account. */
const LookingService = {
  list: (p: { kind?: LookingKind | ""; q?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (p.kind) query.set("kind", p.kind);
    if (p.q) query.set("q", p.q);
    if (p.page && p.page > 1) query.set("page", String(p.page));
    const text = query.toString();
    return send<{ posts: LookingPost[]; pagination: PageMeta }>(text ? `?${text}` : "", "GET");
  },
  mine: () => send<MyLooking>("/mine", "GET"),
  create: (post: NewLookingPost) => send<{ post: LookingPost }>("", "POST", post),
  close: (id: string) => send<{ closed: boolean }>(`${at(id)}/close`, "POST"),
  remove: (id: string) => send<{ deleted: boolean }>(at(id), "DELETE"),
  reply: (id: string, message: string, contact: string) => send<{ contact: string }>(`${at(id)}/replies`, "POST", { message, contact }),
  /** `replyId`: about someone who replied to my post, instead of the poster. */
  report: (id: string, reason: ReportReason, replyId?: string) => send<{ reported: boolean }>(`${at(id)}/report`, "POST", { reason, replyId }),
  block: (id: string, replyId?: string) => send<{ blocked: boolean }>(`${at(id)}/block`, "POST", { replyId }),
  unblock: (blockId: string) => send<{ blocked: boolean }>(`/blocks${at(blockId)}`, "DELETE"),
};

export default LookingService;
