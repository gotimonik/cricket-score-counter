import { AuthService } from "../services/AuthService";

/**
 * Private stream-overlay links: /overlay/<code>?key=<key>.
 *
 * The server only hands the key to the account scoring the match (signed in,
 * on any device) or to the tournament's organizer, so other viewers can't put
 * someone else's match on their stream with this overlay.
 */
export type OverlayLinkResult =
  | { status: "ready"; url: string }
  | { status: "login" }
  | { status: "denied"; message: string }
  | { status: "error"; message: string };

const DENIED_MESSAGE =
  "Only the person scoring this match, signed in with the same account, or the tournament organizer can get its overlay link.";

export const requestOverlayLink = async (gameId: string): Promise<OverlayLinkResult> => {
  if (!AuthService.isLoggedIn()) return { status: "login" };
  try {
    const { key } = await AuthService.request<{ key: string }>(
      `/live/${encodeURIComponent(gameId)}/overlay-key`,
      { method: "POST" },
    );
    if (!key) return { status: "error", message: "Couldn't get the overlay link. Please try again." };
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return { status: "ready", url: `${origin}/overlay/${encodeURIComponent(gameId)}?key=${encodeURIComponent(key)}` };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unauthori[sz]ed/i.test(message)) return { status: "login" };
    if (/only the person scoring/i.test(message)) return { status: "denied", message: DENIED_MESSAGE };
    return { status: "error", message: message || "Couldn't get the overlay link. Please try again." };
  }
};
