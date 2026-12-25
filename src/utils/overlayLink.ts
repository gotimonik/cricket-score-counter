import { Capacitor } from "@capacitor/core";
import { AuthService } from "../services/AuthService";
import { APP_URL } from "./constant";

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
  "Only the person scoring this match, signed in with the same account, or the tournament's organizer and scorers can get its overlay link.";

/** The public website's address, also from inside the apps (capacitor://…). */
const siteOrigin = (): string =>
  Capacitor.isNativePlatform() || typeof window === "undefined" ? APP_URL : window.location.origin;

/**
 * One link for every match this account scores (/overlay/my, OverlayChannel).
 * "" when it can't be had (signed out, offline, an older server).
 */
export const requestChannelLink = async (): Promise<string> => {
  if (!AuthService.isLoggedIn()) return "";
  try {
    const { token } = await AuthService.request<{ token?: string }>("/live/overlay-channel");
    return token ? `${siteOrigin()}/overlay/my?key=${encodeURIComponent(token)}` : "";
  } catch {
    return "";
  }
};

export const requestOverlayLink = async (gameId: string): Promise<OverlayLinkResult> => {
  if (!AuthService.isLoggedIn()) return { status: "login" };
  try {
    const { key } = await AuthService.request<{ key: string }>(
      `/live/${encodeURIComponent(gameId)}/overlay-key`,
      { method: "POST" },
    );
    if (!key) return { status: "error", message: "Couldn't get the overlay link. Please try again." };
    // The apps run from a local address (capacitor://…); streaming software
    // needs the public website.
    return { status: "ready", url: `${siteOrigin()}/overlay/${encodeURIComponent(gameId)}?key=${encodeURIComponent(key)}` };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unauthori[sz]ed/i.test(message)) return { status: "login" };
    if (/only the person scoring/i.test(message)) return { status: "denied", message: DENIED_MESSAGE };
    return { status: "error", message: message || "Couldn't get the overlay link. Please try again." };
  }
};
