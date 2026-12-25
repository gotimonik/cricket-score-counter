import { useEffect, useState } from "react";
import { API_ROOT_URL } from "../services/AuthService";

const POLL_MS = 10_000;

type Channel = { valid?: boolean; code?: string; key?: string };

/**
 * The match behind a link for every match (/overlay/my, /panel/my): the one
 * its owner is scoring now. Between matches the last one stays.
 */
export const useOverlayChannel = (token: string): { valid: boolean; match: { code: string; key: string } | null } => {
  const [match, setMatch] = useState<{ code: string; key: string } | null>(null);
  const [valid, setValid] = useState(Boolean(token));
  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    let timer: number | undefined;
    const load = async () => {
      try {
        const res = await fetch(`${API_ROOT_URL}/api/v1/live/overlay-channel/${encodeURIComponent(token)}`);
        if (res.ok) {
          const { valid: ok, code, key } = (await res.json()) as Channel;
          if (cancelled) return;
          setValid(ok !== false);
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
  }, [token]);
  return { valid, match };
};
