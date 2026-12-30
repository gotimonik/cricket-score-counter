import { useEffect, useState } from "react";
import { API_ROOT_URL } from "../services/AuthService";
import { resolveApiMediaUrl } from "./mediaUrl";
import { readScreenSettings, type ScreenSettings } from "./screenSettings";
import { readSponsors, type Sponsor } from "./sponsors";

const POLL_MS = 10_000;

type Channel = { valid?: boolean; code?: string; key?: string };
/** Of a tournament's big screen: what shows before the first match. */
export type ScreenInfo = {
  name: string;
  logoUrl: string;
  sponsors: Sponsor[];
  /** Turned off on the control panel. Undefined: an older server, which can't. */
  commentaryOff?: boolean;
  /** Design and sponsor animations. Undefined: an older server. */
  screen?: ScreenSettings;
};

/** The control panel's commentary switch, for every match of the tournament. */
export const saveCommentaryOff = (token: string, off: boolean): Promise<void> => save(token, "commentary", { off });
/** Its design and sponsor animations: only what is in `change`. */
export const saveScreenSettings = (token: string, change: Partial<ScreenSettings>): Promise<void> => save(token, "settings", change);
const save = async (token: string, what: "commentary" | "settings", body: object): Promise<void> => {
  const res = await fetch(`${API_ROOT_URL}/api/v1/live/tournament-screen/${encodeURIComponent(token)}/${what}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${what}: ${res.status}`);
};

/**
 * The match behind a link for every match (/overlay/my, /panel/my): the one
 * its owner is scoring now. Between matches the last one stays. `of`
 * "tournament": the match of a tournament that is on (/screen, /panel/tournament).
 */
export const useOverlayChannel = (
  token: string,
  of: "account" | "tournament" = "account",
): { valid: boolean; match: { code: string; key: string } | null; info: ScreenInfo | null } => {
  const [info, setInfo] = useState<ScreenInfo | null>(null);
  const [match, setMatch] = useState<{ code: string; key: string } | null>(null);
  const [valid, setValid] = useState(Boolean(token));
  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    let timer: number | undefined;
    const load = async () => {
      try {
        const res = await fetch(`${API_ROOT_URL}/api/v1/live/${of === "tournament" ? "tournament-screen" : "overlay-channel"}/${encodeURIComponent(token)}`);
        if (res.ok) {
          const body = (await res.json()) as Channel & { name?: string; logoUrl?: string; sponsors?: unknown; commentaryOff?: boolean; screen?: unknown };
          const { valid: ok, code, key } = body;
          if (cancelled) return;
          setValid(ok !== false);
          if (body.name) setInfo({ name: body.name, logoUrl: resolveApiMediaUrl(body.logoUrl ?? ""), sponsors: readSponsors(body.sponsors), commentaryOff: body.commentaryOff, screen: readScreenSettings(body.screen) });
          if (code && key) setMatch((now) => (now?.code === code && now.key === key ? now : { code, key }));
        }
      } catch {
        // offline: keep what is on screen
      }
      if (!cancelled) timer = window.setTimeout(load, POLL_MS);
    };
    load();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [token, of]);
  return { valid, match, info };
};
