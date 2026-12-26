import React from "react";
import AuctionService, { type AuctionEvent, type AuctionMoving, type AuctionPlayer, type AuctionState } from "../services/AuctionService";
import WebSocketService from "../services/WebSocketService";

type Update = (AuctionMoving & { players: AuctionPlayer[]; event: AuctionEvent | null; refresh?: false }) | { code: string; rev: number; refresh: true };

/** Puts what the socket sent into what is on the screen. */
export const mergeUpdate = (state: AuctionState, update: AuctionMoving & { players: AuctionPlayer[] }): AuctionState => {
  const { players: changed, event, refresh, ...moving } = update as AuctionMoving & { players: AuctionPlayer[]; event?: unknown; refresh?: unknown };
  const byId = new Map(changed.map((p) => [p.id, p]));
  const swap = <T extends AuctionPlayer>(list: T[]): T[] => (changed.length ? list.map((p) => (byId.has(p.id) ? { ...p, ...byId.get(p.id)! } : p)) : list);
  return {
    ...state,
    ...moving,
    players: swap(state.players),
    ...(state.manage ? { manage: { ...state.manage, players: swap(state.manage.players) } } : {}),
  };
};

const keyName = (code: string, kind: string) => `csc-auction-${kind}:${code}`;

/**
 * The private key of a helper or a team: from the link, or remembered on this
 * phone from the last time that link was opened.
 */
export const rememberKey = (code: string, kind: "host" | "team", fromLink: string | null): string => {
  try {
    if (fromLink) localStorage.setItem(keyName(code, kind), fromLink);
    return fromLink || localStorage.getItem(keyName(code, kind)) || "";
  } catch {
    return fromLink || "";
  }
};

/** A team this phone bids for, so its page is found again without the link. */
export interface KnownTeam {
  code: string;
  name: string;
  team: string;
  color: string;
  logoUrl: string;
  at: number;
}
const TEAMS = "csc-auction-teams";
export const knownTeams = (): KnownTeam[] => {
  try {
    const list = JSON.parse(localStorage.getItem(TEAMS) ?? "[]") as KnownTeam[];
    return Array.isArray(list) ? list.filter((t) => t?.code && t.team && Date.now() - t.at < 90 * 24 * 60 * 60_000) : [];
  } catch {
    return [];
  }
};
export const rememberTeam = (team: Omit<KnownTeam, "at">) => {
  try {
    localStorage.setItem(TEAMS, JSON.stringify([{ ...team, at: Date.now() }, ...knownTeams().filter((t) => t.code !== team.code)].slice(0, 6)));
  } catch {
    // Only for this visit then.
  }
};

interface Options {
  key?: string;
  onEvent?: (event: AuctionEvent, state: AuctionState) => void;
}

/** An auction, kept up to date while the page is open. */
export default function useAuction(code: string, { key = "", onEvent }: Options = {}) {
  const [state, setState] = React.useState<AuctionState | null>(null);
  const [problem, setProblem] = React.useState("");
  const [online, setOnline] = React.useState(true);
  const [watching, setWatching] = React.useState(0);
  /** Server clock minus this phone's clock. */
  const [offset, setOffset] = React.useState(0);
  const latest = React.useRef<AuctionState | null>(null);
  const onEventRef = React.useRef(onEvent);
  onEventRef.current = onEvent;
  const cheerListeners = React.useRef(new Set<(counts: number[]) => void>());
  const socket = React.useRef<WebSocketService | null>(null);

  const show = React.useCallback((next: AuctionState) => {
    // An answer that was overtaken by a newer update.
    if (latest.current && latest.current.code === next.code && latest.current.rev > next.rev) return;
    latest.current = next;
    setState(next);
    setOffset(next.now - Date.now());
    setProblem("");
  }, []);

  const load = React.useCallback(async () => {
    try {
      show(await AuctionService.get(code, key));
    } catch (error) {
      if (!latest.current) setProblem(error instanceof Error ? error.message : "Couldn't load the auction.");
      if ((error as { status?: number })?.status === 404) {
        latest.current = null;
        setState(null);
        setProblem("This auction doesn't exist or was deleted.");
      }
    }
  }, [code, key, show]);

  React.useEffect(() => {
    latest.current = null;
    setState(null);
    void load();
    const ws = new WebSocketService();
    socket.current = ws;
    let timer = 0;
    let first = true;
    ws.sendOnEveryConnect("AUCTION_JOIN", code);
    const connected = () => {
      setOnline(true);
      if (!first) void load(); // Something may have been missed.
      first = false;
    };
    const lost = () => setOnline(false);
    ws.startListening("connect", connected);
    ws.startListening("disconnect", lost);
    ws.startListening("AUCTION_STATE", (raw: string) => {
      const update = JSON.parse(raw) as Update;
      const now = latest.current;
      if (update.code !== code || !now || update.rev <= now.rev) return;
      if (update.refresh || update.rev !== now.rev + 1) {
        // A full house shouldn't ask at the same moment; the people running it don't wait.
        window.clearTimeout(timer);
        timer = window.setTimeout(load, now.me.host || now.me.teamId ? 0 : Math.random() * 1200);
        if (update.refresh) return;
      }
      // Someone put their name in: only the organizer's own list has them, and that isn't sent around.
      if (now.manage && update.pending !== now.pending) {
        window.clearTimeout(timer);
        timer = window.setTimeout(load, 0);
      }
      const next = mergeUpdate(now, update);
      show(next);
      if (update.event) onEventRef.current?.(update.event, next);
    });
    ws.startListening("AUCTION_WATCHING", (raw: string) => {
      const m = JSON.parse(raw) as { code: string; count: number };
      if (m.code === code) setWatching(m.count);
    });
    ws.startListening("AUCTION_CHEERS", (raw: string) => {
      const m = JSON.parse(raw) as { code: string; counts: number[] };
      if (m.code === code) cheerListeners.current.forEach((f) => f(m.counts));
    });
    // A phone that was asleep comes back to old news.
    const awake = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", awake);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", awake);
      ws.close();
      socket.current = null;
    };
  }, [code, load, show]);

  const cheer = React.useCallback((n: number) => socket.current?.send("AUCTION_CHEER", { code, cheer: n }), [code]);
  const onCheers = React.useCallback((f: (counts: number[]) => void) => {
    cheerListeners.current.add(f);
    return () => void cheerListeners.current.delete(f);
  }, []);
  return { state, problem, online, watching, offset, reload: load, show, cheer, onCheers };
}

/** Seconds left on the clock, or null without one. */
export const useSecondsLeft = (endsAt: number | null | undefined, offset: number): number | null => {
  const [, tick] = React.useState(0);
  React.useEffect(() => {
    if (!endsAt) return undefined;
    const timer = window.setInterval(() => tick((n) => n + 1), 200);
    return () => window.clearInterval(timer);
  }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((endsAt - Date.now() - offset) / 1000)) : null;
};
