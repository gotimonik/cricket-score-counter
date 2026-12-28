import AuthService from "./AuthService";

export type FollowKind = "player" | "tournament" | "match" | "auction";
export type AlertPrefs = {
  matchStart: boolean;
  wickets: boolean;
  milestones: boolean;
  results: boolean;
  /** These three are missing from an older server. */
  reminders?: boolean;
  myFigures?: boolean;
  nearby?: boolean;
};
export interface FollowItem {
  kind: FollowKind;
  id: string;
  name: string;
  detail: string;
  imageUrl: string;
}

const path = (kind: FollowKind, id: string) => `/me/follows/${kind}/${encodeURIComponent(id)}`;

const asking = new Map<string, Promise<{ following: boolean }>>();

/** Players, tournaments, matches and auctions this account follows, and which alerts it wants. */
const FollowService = {
  list: () => AuthService.request<{ prefs: AlertPrefs; follows: FollowItem[] }>("/me/follows", { method: "GET" }),
  /** The tournament header has a phone and a desktop button: both asking at once is one request. */
  isFollowing: (kind: FollowKind, id: string) => {
    const key = path(kind, id);
    let request = asking.get(key);
    if (!request) {
      request = AuthService.request<{ following: boolean }>(key, { method: "GET" }).finally(() => asking.delete(key));
      asking.set(key, request);
    }
    return request;
  },
  follow: (kind: FollowKind, id: string) => AuthService.request<{ following: boolean }>(path(kind, id), { method: "PUT" }),
  unfollow: (kind: FollowKind, id: string) => AuthService.request<{ following: boolean }>(path(kind, id), { method: "DELETE" }),
  setPrefs: (prefs: Partial<AlertPrefs>) =>
    AuthService.request<{ prefs: AlertPrefs }>("/me/alert-prefs", { method: "PUT", body: JSON.stringify(prefs) }),
};

export default FollowService;
