import type React from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { API_ROOT_URL } from "../services/AuthService";
import WebSocketService from "../services/WebSocketService";
import { SocketIOClientEvents, SocketIOServerEvents } from "../utils/constant";
import { normalizeGameId } from "../utils/gameId";
import {
  getBallsPerOver,
  type BallEvent,
  type ScoreState,
} from "../types/cricket";
import {
  decodeScoreStateWire,
  type ScoreStateWirePayload,
} from "../utils/scoreStateWire";
import { getWinningSummaryFromSnapshot } from "../utils/completedMatches";
import { upcomingMatches, type LiveFixturesResponse, type UpcomingMatch } from "../utils/tournamentFixtures";
import { isLegalDelivery } from "../utils/scorecard";
import { computeInnings, type InningsStats, type OversMap } from "../utils/matchStats";
import { detectMoments, dismissalText, inningsFor, MOMENT_MS, sortMoments, trimQueue, type Moment } from "./streamOverlay/moments";
import MomentView, { type Squad, type SquadPlayer } from "./streamOverlay/MomentView";
import PlayerCard, { type OverlayPlayerPreview } from "./streamOverlay/PlayerCard";
import TvBackdrop, { TV_BASE } from "./streamOverlay/TvBackdrop";
import TvMenu, { type TvPick } from "./streamOverlay/TvMenu";
import { CompareCard, SquadsCard, teamLists, TeamSquadCard, type TvPlayer } from "./streamOverlay/TvCards";
import {
  OVERLAY_PREVIEW_MESSAGE,
  OVERLAY_PREVIEW_READY,
  parseOverlayBg,
  type OverlayNextMatch,
  type OverlayOptions,
  type OverlayPlayerPick,
  type OverlayScenePayload,
  type OverlaySceneKind,
} from "../utils/streamOverlay";

/**
 * /overlay/:gameId — a live scorebug for YouTube / Facebook live streams.
 *
 * Streamers add this URL as a "Browser source" in OBS, Streamlabs, Prism
 * and similar tools, and it is drawn on top of their camera video. So the
 * page has a transparent background, no app chrome, no ads. The bar is laid
 * out at a fixed design size and scaled as one piece to the source size, so
 * it never changes width between balls and fits 16:9, 4:3, 9:16 and 1:1.
 *
 * URL options (all optional):
 *   ?pos=bottom|top        where the bar sits (default bottom)
 *   ?x=0..100&y=0..100     exact spot for the bar's centre, in % of the
 *                          frame (set by the drag-to-place editor in the
 *                          share sheet); kept inside the frame edges
 *   ?theme=dark|light      bar colours (default dark)
 *   ?scale=0.6..2          make the whole bar bigger or smaller (default 1)
 *   ?bg=green|blue|black|pitch|navy|white or a hex colour (?bg=1e3a5f)
 *                          solid background: for apps that can't do
 *                          transparency (use the app's chroma key on it),
 *                          or to show the score on its own without a video
 *   ?layout=wide|stacked   force a layout (default: wide for landscape
 *                          sources, stacked for portrait / square ones)
 *   ?players=0             hide batters / bowler, show the score only
 *   ?balls=0               hide the last-balls strip
 *   ?key=…                 required: the match's private overlay key, which
 *                          only its scorer or tournament organizer can get
 *                          (share sheet); without a valid key the page says
 *                          the link isn't valid instead of showing the score
 *   ?anim=0                no animations and player moments (FOUR / SIX /
 *                          WICKET, milestones, out / new batter / bowler)
 *   ?cards=0               no automatic cards (match starting / innings
 *                          break / result); the scorer's cards still show
 *
 * TV view (/tv/:gameId, the `tv` prop): the same broadcast look for anyone
 * watching, on a big screen or a phone. No key: the score is public on the
 * live score page anyway. It always sits on a branded stage (never
 * transparent, never a flat colour) with the match title, a way back to the
 * live score, an on-screen rotate (the iPhone app is portrait-only) and
 * full screen on the web. URL options other than ?players=0 / ?balls=0 are
 * ignored. Opened by turning a phone sideways on the live score page, it
 * goes back when the phone is turned upright again.
 *
 * Cards: besides the score bar the overlay shows bigger cards, like a TV
 * graphic. Automatic ones come from the score itself (before the first
 * ball, at the innings break, at the result). The scorer can also push one
 * from the app (OVERLAY_SCENE: summary, batting, bowling, partnership, up
 * next, or hide) for a set time.
 *
 * It listens on the same live socket as the /join-game viewer page. It
 * stays connected while hidden (OBS sources are often "not visible" in the
 * browser sense) and socket.io reconnects by itself after network drops,
 * re-sending GAME_JOIN on every connect.
 */

type PublicLiveMatch = {
  status: "scheduled" | "in_progress" | "completed";
  tournamentName: string;
  resultText: string;
  snapshot: unknown;
  team1?: { name: string; players?: SquadPlayer[] };
  team2?: { name: string; players?: SquadPlayer[] };
};

type LiveStatus = "live" | "scorer_offline" | "ended" | "not_found";

const isTournamentCode = (id: string) => /^T[A-Z0-9]{6}$/.test(id);

const cacheKeyFor = (gameId: string) => `cricket-overlay-score-state:${gameId}`;

const ballLabel = (e: BallEvent): string => {
  if (e.type === "wicket") return "W";
  if (e.type === "wide") return e.value > 1 ? `${e.value - 1}wd` : "wd";
  if (e.type === "no-ball") return "nb";
  if (e.extra_type === "no-ball-extra") return `${e.value}nb`;
  if (e.type === "bye") return `${e.value}b`;
  if (e.type === "leg-bye") return `${e.value}lb`;
  if (e.type === "penalty") return `${e.value}p`;
  return String(e.value);
};

const ballTone = (e: BallEvent) => {
  if (e.type === "wicket") return { bg: "#d32f2f", fg: "#fff" };
  if (e.type === "run" && e.value === 6) return { bg: "#7b3fe4", fg: "#fff" };
  if (e.type === "run" && e.value === 4) return { bg: "#1e88e5", fg: "#fff" };
  if (e.type !== "run") return { bg: "#f0b429", fg: "#1a1a1a" };
  return null;
};

const formatOvers = (balls: number, ballsPerOver: number) =>
  `${Math.floor(balls / ballsPerOver)}.${balls % ballsPerOver}`;

const StreamOverlay: React.FC<{ tv?: boolean }> = ({ tv = false }) => {
  const { gameId: rawGameId = "" } = useParams();
  const gameId = normalizeGameId(rawGameId);
  const { search, state: routeState } = useLocation();
  const navigate = useNavigate();
  const urlOpts = useMemo<OverlayOptions>(() => {
    const q = new URLSearchParams(search);
    const scale = Math.min(2, Math.max(0.6, Number(q.get("scale")) || 1));
    return {
      x: percentParam(q.get("x")),
      y: percentParam(q.get("y")),
      preview: q.get("preview") === "1",
      top: q.get("pos") === "top",
      light: q.get("theme") === "light",
      scale,
      bg: parseOverlayBg(q.get("bg")),
      players: q.get("players") !== "0",
      layout: (["wide", "stacked"].includes(q.get("layout") ?? "")
        ? q.get("layout")
        : "auto") as "wide" | "stacked" | "auto",
      balls: q.get("balls") !== "0",
      cards: q.get("cards") !== "0",
      anim: q.get("anim") !== "0",
      // TV view: fixed placement on the branded stage, a little bigger.
      ...(tv
        ? { x: null, y: null, preview: false, top: false, light: false, scale: 1.2, bg: TV_BASE, layout: "auto" as const, cards: true, anim: true }
        : {}),
    };
  }, [search, tv]);

  // Editor preview (share sheet → "Adjust position & size"): the editor shows
  // this page in an iframe and sends new settings as the user drags, so the
  // bar moves instantly without reconnecting. Same-origin messages only.
  const [overrides, setOverrides] = useState<Partial<OverlayOptions>>({});
  useEffect(() => {
    if (!urlOpts.preview) return undefined;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as {
        type?: string;
        settings?: Partial<OverlayOptions>;
      } | null;
      if (data?.type === OVERLAY_PREVIEW_MESSAGE && data.settings)
        setOverrides(data.settings);
    };
    window.addEventListener("message", onMessage);
    window.parent?.postMessage(
      { type: OVERLAY_PREVIEW_READY },
      window.location.origin,
    );
    return () => window.removeEventListener("message", onMessage);
  }, [urlOpts.preview]);
  const opts: OverlayOptions = { ...urlOpts, ...overrides };

  // The app's global CSS paints the page green; a browser source must be
  // see-through so only the bar shows over the video.
  useEffect(() => {
    const els = [
      document.documentElement,
      document.body,
      document.getElementById("root"),
    ];
    const previous = els.map((el) => el?.style.background ?? "");
    els.forEach((el) => {
      if (el) el.style.background = opts.bg;
    });
    document.body.style.overflow = "hidden";
    return () => {
      els.forEach((el, i) => {
        if (el) el.style.background = previous[i];
      });
      document.body.style.overflow = "";
    };
  }, [opts.bg]);

  const [state, setState] = useState<ScoreState | null>(() => {
    try {
      const raw = gameId ? localStorage.getItem(cacheKeyFor(gameId)) : null;
      const parsed = raw ? (JSON.parse(raw) as ScoreState) : null;
      return parsed && Array.isArray(parsed.teams) ? parsed : null;
    } catch {
      return null;
    }
  });
  const [status, setStatus] = useState<LiveStatus | null>(null);
  const [tournamentName, setTournamentName] = useState("");
  const liveReceivedRef = useRef(false);

  // Private link check. Shown optimistically while checking (and if the
  // check can't reach the server); a missing or wrong key hides the score.
  const overlayKey = useMemo(() => new URLSearchParams(search).get("key") ?? "", [search]);
  const [keyValid, setKeyValid] = useState<boolean | null>(tv ? true : overlayKey ? null : false);
  useEffect(() => {
    if (tv) {
      setKeyValid(true);
      return undefined;
    }
    if (!gameId || !overlayKey) {
      setKeyValid(false);
      return undefined;
    }
    let cancelled = false;
    let retry: number | undefined;
    const check = async () => {
      try {
        const res = await fetch(
          `${API_ROOT_URL}/api/v1/live/${encodeURIComponent(gameId)}/overlay-key/check?key=${encodeURIComponent(overlayKey)}`,
        );
        if (!res.ok) throw new Error(String(res.status));
        const { valid } = (await res.json()) as { valid?: boolean };
        if (!cancelled) setKeyValid(Boolean(valid));
      } catch {
        if (!cancelled) retry = window.setTimeout(check, 15_000);
      }
    };
    check();
    return () => {
      cancelled = true;
      window.clearTimeout(retry);
    };
  }, [gameId, overlayKey, tv]);

  // Card pushed by the scorer, until it expires.
  const [manualScene, setManualScene] = useState<{
    id: string;
    kind: Exclude<OverlaySceneKind, "hide">;
    next?: OverlayNextMatch;
    player?: OverlayPlayerPick;
    until: number;
  } | null>(null);
  // Career previews for the "player" card, loaded the first time one is shown.
  const [previews, setPreviews] = useState<Record<string, OverlayPlayerPreview> | null>(null);
  // An automatic card the scorer hid with "Back to score bar"; it stays
  // hidden until the next automatic moment (e.g. hid the innings-break card,
  // still get the result card).
  const [dismissedAuto, setDismissedAuto] = useState<string | null>(null);
  const autoKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!manualScene) return undefined;
    const timer = window.setTimeout(() => setManualScene(null), Math.max(manualScene.until - Date.now(), 0));
    return () => window.clearTimeout(timer);
  }, [manualScene]);

  // Broadcast moments (FOUR / SIX / WICKET, milestones, out / new batter /
  // bowler), found by comparing each score update with the previous one and
  // shown one after another above the bar.
  const [squads, setSquads] = useState<Squad[]>([]);
  const [momentQueue, setMomentQueue] = useState<{ id: number; moment: Moment }[]>([]);
  const prevForMomentsRef = useRef<ScoreState | null>(null);
  const momentIdRef = useRef(0);
  const momentsOnRef = useRef(true);
  momentsOnRef.current = urlOpts.anim && !urlOpts.preview;
  const currentMoment = momentQueue[0];
  useEffect(() => {
    if (!currentMoment) return undefined;
    const timer = window.setTimeout(
      () => setMomentQueue((q) => q.slice(1)),
      MOMENT_MS[currentMoment.moment.kind],
    );
    return () => window.clearTimeout(timer);
  }, [currentMoment]);

  // The bar's extra stat (projected score, partnership, last 5 overs, ...)
  // changes every few seconds.
  const [statTick, setStatTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStatTick((n) => n + 1), 7000);
    return () => window.clearInterval(timer);
  }, []);

  // Tournament matches: the tournament's upcoming matches, for the
  // "Upcoming matches" card. Fetched with the overlay key (works for private
  // tournaments too) and refreshed every minute and when a match finishes.
  const [fixturesData, setFixturesData] = useState<LiveFixturesResponse | null>(null);
  const upcoming = useMemo(() => upcomingMatches(fixturesData), [fixturesData]);
  const finishedFlag = Boolean(state?.winningTeam);
  useEffect(() => {
    if (!gameId || !isTournamentCode(gameId) || !overlayKey || keyValid === false) return undefined;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `${API_ROOT_URL}/api/v1/live/${encodeURIComponent(gameId)}/fixtures?key=${encodeURIComponent(overlayKey)}`,
        );
        if (!res.ok) return;
        const data = (await res.json()) as LiveFixturesResponse;
        if (!cancelled && Array.isArray(data?.teams)) setFixturesData(data);
      } catch {
        // offline: keep the last list
      }
    };
    load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [gameId, overlayKey, keyValid, finishedFlag]);

  const socket = useMemo(() => new WebSocketService(), []);
  useEffect(() => () => socket.close(), [socket]);

  useEffect(() => {
    if (!gameId) return undefined;
    const onScore = (data: unknown) => {
      try {
        const payload = (
          typeof data === "string" ? JSON.parse(data) : data
        ) as ScoreStateWirePayload;
        const next = decodeScoreStateWire(payload) as ScoreState;
        const found = momentsOnRef.current ? sortMoments(detectMoments(prevForMomentsRef.current, next)) : [];
        prevForMomentsRef.current = next;
        if (found.length) {
          setMomentQueue((q) =>
            trimQueue([...q, ...found.map((moment) => ({ id: ++momentIdRef.current, moment }))]),
          );
        }
        liveReceivedRef.current = true;
        setStatus("live");
        setState(next);
        try {
          localStorage.setItem(cacheKeyFor(gameId), JSON.stringify(next));
        } catch {
          // storage full or blocked: the overlay still works
        }
      } catch {
        // ignore a malformed message, keep the last good score on screen
      }
    };
    const onStatus = (data: unknown) => {
      try {
        const p = (typeof data === "string" ? JSON.parse(data) : data) as {
          gameId?: string;
          status?: LiveStatus;
        };
        if (!p?.status || (p.gameId && p.gameId !== gameId)) return;
        setStatus(p.status);
        if (p.status !== "live") liveReceivedRef.current = false;
      } catch {
        // ignore
      }
    };
    const onScene = (data: unknown) => {
      try {
        const p = (typeof data === "string" ? JSON.parse(data) : data) as OverlayScenePayload;
        if (!p?.kind || (p.gameId && p.gameId !== gameId)) return;
        if (p.kind === "hide") {
          setManualScene(null);
          setDismissedAuto(autoKeyRef.current);
          return;
        }
        setManualScene({
          id: p.id || String(Date.now()),
          kind: p.kind,
          next: p.next,
          player: p.player,
          until: Date.now() + Math.max(Number(p.remainingMs) || 0, 0),
        });
      } catch {
        // ignore
      }
    };
    socket.startListening(SocketIOServerEvents.GAME_SCORE_UPDATED, onScore);
    socket.startListening(SocketIOServerEvents.GAME_STATUS, onStatus);
    socket.startListening(SocketIOServerEvents.OVERLAY_SCENE, onScene);
    socket.sendOnEveryConnect(SocketIOClientEvents.GAME_JOIN, gameId);
    return () => {
      socket.stopListening(SocketIOServerEvents.GAME_SCORE_UPDATED, onScore);
      socket.stopListening(SocketIOServerEvents.GAME_STATUS, onStatus);
      socket.stopListening(SocketIOServerEvents.OVERLAY_SCENE, onScene);
    };
  }, [gameId, socket]);

  // Tournament codes: also load the saved score / result from the public
  // API, so the bar has something to show while the scorer is offline.
  useEffect(() => {
    if (!gameId || !isTournamentCode(gameId)) return undefined;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `${API_ROOT_URL}/api/v1/live/${encodeURIComponent(gameId)}`,
        );
        if (!res.ok) return;
        const { match } = (await res.json()) as { match?: PublicLiveMatch };
        if (cancelled || !match) return;
        setTournamentName(match.tournamentName || "");
        setSquads(
          [match.team1, match.team2]
            .filter((t): t is { name: string; players?: SquadPlayer[] } => Boolean(t?.name))
            .map((t) => ({ name: t.name, players: t.players ?? [] })),
        );
        const snap = match.snapshot as ScoreState | null;
        if (snap && Array.isArray(snap.teams) && !liveReceivedRef.current)
          setState(snap);
      } catch {
        // offline: live socket / cached score still apply
      }
    };
    load();
    const timer = window.setInterval(() => {
      if (!liveReceivedRef.current) load();
    }, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [gameId]);

  const previewTeams = (state?.teams ?? []).slice(0, 2).join("|");
  // TV view loads them straight away, for "Compare players".
  const wantPreviews = (manualScene?.kind === "player" || tv) && previews === null;
  useEffect(() => {
    if (!wantPreviews || !gameId || !previewTeams) return undefined;
    let cancelled = false;
    const teamsQuery = previewTeams
      .split("|")
      .map((t) => `team=${encodeURIComponent(t)}`)
      .join("&");
    fetch(`${API_ROOT_URL}/api/v1/players/squad-previews?code=${encodeURIComponent(gameId)}&${teamsQuery}`)
      .then((res) => (res.ok ? res.json() : { previews: {} }))
      .then((body: { previews?: Record<string, Record<string, OverlayPlayerPreview>> }) => {
        if (cancelled) return;
        const map: Record<string, OverlayPlayerPreview> = {};
        Object.entries(body.previews ?? {}).forEach(([team, players]) =>
          Object.entries(players ?? {}).forEach(([name, p]) => {
            map[`${team.trim().toLowerCase()}|${name.trim().toLowerCase()}`] = p;
          }),
        );
        setPreviews(map);
      })
      .catch(() => !cancelled && setPreviews({}));
    return () => {
      cancelled = true;
    };
  }, [wantPreviews, gameId, previewTeams]);

  // TV view: "Rotate" lays the stage out sideways on an upright screen.
  const [rotated, setRotated] = useState(false);
  // TV view: what the viewer picked from "Cards" (Auto = broadcast mode).
  const [tvPick, setTvPick] = useState<TvPick>({ kind: "auto" });
  const [tvMenuOpen, setTvMenuOpen] = useState(false);
  const screenSize = useViewportSize();
  const viewport = tv && rotated ? { w: screenSize.h, h: screenSize.w } : screenSize;
  const fromRotate = Boolean((routeState as { fromRotate?: boolean } | null)?.fromRotate);
  const fromViewer = Boolean((routeState as { from?: string } | null)?.from === "viewer");
  const closeTv = () => {
    if (fromViewer || fromRotate) navigate(-1);
    else navigate(`/join-game/${encodeURIComponent(gameId)}`, { replace: true });
  };
  const closeTvRef = useRef(closeTv);
  closeTvRef.current = closeTv;
  // Opened by turning the phone sideways: turning it upright goes back.
  useEffect(() => {
    if (!tv || !fromRotate || typeof window.matchMedia !== "function") return undefined;
    const portrait = window.matchMedia("(orientation: portrait)");
    const onChange = () => portrait.matches && closeTvRef.current();
    portrait.addEventListener?.("change", onChange);
    return () => portrait.removeEventListener?.("change", onChange);
  }, [tv, fromRotate]);
  const canFullscreen =
    tv && !Capacitor.isNativePlatform() && typeof document !== "undefined" && Boolean(document.fullscreenEnabled);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };
  // Natural (unscaled) height of the bar, for keeping a dragged bar in frame.
  // Measured with a ResizeObserver (offsetHeight ignores the scale
  // transform), so it updates whenever the bar or a card changes height.
  const [barRef, barH] = useMeasuredHeight();
  // The score bar alone (without a moment panel above/below it), so a moment
  // can grow away from the bar instead of shifting it.
  const [barOnlyRef, barOnlyH] = useMeasuredHeight();
  // Landscape frames (OBS 16:9, 4:3) get one wide bar; portrait and square
  // frames (phone streams, Shorts, 1:1) get a stacked card that fits the width.
  const stacked =
    opts.layout === "stacked" ||
    (opts.layout === "auto" && viewport.w / viewport.h < 1.25);
  // The editor preview shows a sample match until real scoring starts.
  const shownState = state ?? (urlOpts.preview ? SAMPLE_STATE : null);
  const autoKey = shownState && opts.cards && !urlOpts.preview ? autoSceneKey(shownState) : null;
  autoKeyRef.current = autoKey;
  const autoScene: SceneKind | "bar" =
    autoKey && autoKey !== dismissedAuto ? (autoKey.split(":")[0] as SceneKind) : "bar";
  // Before the first ball and after the result, tournament streams take turns
  // between that card and the upcoming matches (about 20s each).
  const rotateFixtures =
    (autoScene === "pre" || autoScene === "result") && upcoming.length > 0 && statTick % 6 >= 3;
  // TV view. Auto: the score bar for three stat ticks (~21s), then a card
  // for two (~14s), going round summary, batting, bowling, partnership,
  // squads and the batters head to head. Waits while a moment is showing.
  const tvLists = tv && shownState ? teamLists(shownState, squads) : [];
  const tvTeams = (shownState?.teams ?? []).slice(0, 2).filter(Boolean);
  const tvBatTeam = (shownState?.targetScore ? tvTeams[1] : tvTeams[0]) ?? "";
  const tvBowlTeam = tvTeams.find((t) => t !== tvBatTeam) ?? "";
  const tvHasBalls = Object.values(shownState?.recentEventsByTeams ?? {}).some((overs) =>
    Object.values(overs ?? {}).some((events) => (events ?? []).length > 0),
  );
  const tvHasPlayers = tvLists.some((l) => l.players.length > 0);
  const tvPairs: { label: string; a: TvPlayer; b: TvPlayer }[] = [];
  if (tv && shownState && !shownState.winningTeam) {
    const { striker = "", nonStriker = "", bowler = "" } = shownState.activePlayers ?? {};
    if (striker && nonStriker)
      tvPairs.push({ label: "Batters at the crease", a: { name: striker, team: tvBatTeam }, b: { name: nonStriker, team: tvBatTeam } });
    if (striker && bowler)
      tvPairs.push({ label: "Striker vs bowler", a: { name: striker, team: tvBatTeam }, b: { name: bowler, team: tvBowlTeam } });
  }
  const tvAutoList: TvPick[] = [{ kind: "summary" }];
  if (tvHasBalls && tvBatTeam) {
    tvAutoList.push({ kind: "batting", team: tvBatTeam }, { kind: "bowling", team: tvBowlTeam }, { kind: "partnership" });
  }
  if (tvHasPlayers) tvAutoList.push({ kind: "squads" });
  if (tvPairs[0]) tvAutoList.push({ kind: "compare", a: tvPairs[0].a, b: tvPairs[0].b });
  let tvShown: TvPick | null = null;
  if (tv && shownState) {
    if (tvPick.kind === "auto") {
      const slot = statTick % (tvAutoList.length * 5);
      if (slot % 5 >= 3 && !currentMoment) tvShown = tvAutoList[Math.floor(slot / 5)] ?? null;
    } else if (tvPick.kind !== "bar") {
      tvShown = tvPick;
    }
  }
  const tvChosen = tvPick.kind !== "auto" && tvPick.kind !== "bar";
  const scene: SceneKind | TvSceneKind | "bar" = manualScene
    ? manualScene.kind
    : tvChosen && tvShown && tvShown.kind !== "auto" && tvShown.kind !== "bar"
      ? tvShown.kind
      : rotateFixtures
        ? "fixtures"
        : autoScene !== "bar"
          ? autoScene
          : tvShown && tvShown.kind !== "auto" && tvShown.kind !== "bar"
            ? tvShown.kind
            : "bar";
  // The TV card on screen, when the TV view (not the scorer or an automatic
  // card) chose it.
  const tvCard = !manualScene && tvShown && scene === tvShown.kind ? tvShown : null;
  const showingCard = Boolean(shownState) && scene !== "bar";
  const designW = stacked ? STACKED_W : showingCard ? CARD_W : WIDE_W;
  // Everything inside is laid out in fixed design pixels and then scaled as
  // one piece, so the bar never changes size between balls and looks the
  // same at 720p, 1080p, 4K or on a phone-sized source.
  // Wide: 1:1 on a 1920px source. Stacked: fills ~92% of a portrait width.
  const fit = (viewport.w * 0.96) / designW;
  const base = stacked ? (viewport.w * 0.92) / designW : viewport.w / 1920;
  // TV view: cards are the main thing on screen, so they get as big as the
  // width and the height below the stage's buttons allow; a tall card
  // (squads, head to head) still fits the height. The bar keeps its size.
  const tvRoom = Math.max(viewport.h - TV_TOP - 2 * Math.round(Math.min(viewport.w, viewport.h) * 0.025), 100);
  const scale = tv
    ? showingCard
      ? Math.min(fit, tvRoom / Math.max(barH, 1), 1.6)
      : Math.min(base * opts.scale, fit, tvRoom / Math.max(barH, 1))
    : Math.min(base * opts.scale, fit);

  const dark = !opts.light;
  const ink = dark ? "#ffffff" : "#0c2a1f";
  const sub = dark ? "rgba(255,255,255,0.72)" : "rgba(12,42,31,0.68)";
  // Broadcast look in the app's Pavilion colours: deep board green, gold leaf.
  const panel = dark
    ? "linear-gradient(180deg, rgba(20,52,41,0.97) 0%, rgba(8,24,19,0.97) 100%)"
    : "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(243,240,230,0.98) 100%)";
  const strip = dark ? "rgba(255,255,255,0.08)" : "rgba(12,42,31,0.06)";
  const line = dark ? "rgba(255,255,255,0.12)" : "rgba(12,42,31,0.12)";
  const accent = "linear-gradient(135deg, #1f5443 0%, #0F2E25 100%)";
  const gold = "#D9B45A";
  const goldInk = dark ? "#F1D68A" : "#8a6412";
  const goldBar = "linear-gradient(180deg, #F6E1A2 0%, #D9B45A 100%)";
  const band = dark ? "rgba(0,0,0,0.32)" : "rgba(12,42,31,0.07)";

  const margin = Math.round(Math.min(viewport.w, viewport.h) * 0.025);
  const placed = opts.x !== null || opts.y !== null;
  // Free placement (?x / ?y): centre the bar on that point, but never let it
  // leave the frame.
  const clampAxis = (centre: number, size: number, total: number) =>
    size + 2 * margin >= total
      ? (total - size) / 2
      : Math.min(Math.max(centre - size / 2, margin), total - size - margin);
  const placedLeft = clampAxis(
    ((opts.x ?? 50) / 100) * viewport.w,
    designW * scale,
    viewport.w,
  );
  // Moments sit on the side of the bar that faces the middle of the frame.
  const barOnTop = placed ? (opts.y ?? 100) < 50 : opts.top;
  const showingMoment = Boolean(currentMoment) && !showingCard && Boolean(shownState) && keyValid !== false;
  // Placement of the bar itself (cards: the whole card). In the lower half
  // the overlay is anchored by its bottom edge, so a moment shown above the
  // bar grows upwards on its own, in the same frame, with no measuring; in
  // the upper half it's anchored by its top edge and grows downwards.
  // The bar's own spot comes from its own height (kept while a card shows);
  // the total height (bar + moment, or the card) only matters if it would
  // run past the far edge of the frame.
  const placedCentre = ((opts.y ?? 100) / 100) * viewport.h;
  const placedBarTop = clampAxis(placedCentre, barOnlyH * scale, viewport.h);
  const anchorBottom = placed && !barOnTop;
  const maxEdge = Math.max(viewport.h - margin - barH * scale, margin);
  const placedTop = Math.min(placedBarTop, maxEdge);
  const placedBottom = Math.min(viewport.h - (placedBarTop + barOnlyH * scale), maxEdge);

  const titleTeams = shownState?.teams ?? [];
  const tvTitle = titleTeams[0] && titleTeams[1] ? `${titleTeams[0]} vs ${titleTeams[1]}` : `Match ${gameId}`;
  const frame = (children: React.ReactNode) => {
    const bar = barFrame(children);
    if (!tv) return bar;
    const stage = (
      <>
        <Helmet>
          <title>{`${tvTitle} · TV view`}</title>
        </Helmet>
        <TvBackdrop
          title={tvTitle}
          subtitle={tournamentName}
          state={!shownState ? "waiting" : shownState.winningTeam ? "result" : "live"}
          rotated={rotated}
          canFullscreen={canFullscreen}
          onClose={closeTv}
          onRotate={() => setRotated((r) => !r)}
          onFullscreen={toggleFullscreen}
          quiet={showingCard}
          compact={viewport.w < 520}
          cardsOpen={tvMenuOpen}
          onCards={() => setTvMenuOpen((o) => !o)}
        />
        {bar}
        <TvMenu
          open={tvMenuOpen}
          pick={tvPick}
          teams={tvTeams}
          lists={tvLists}
          pairs={tvPairs}
          hasBalls={tvHasBalls}
          rotated={rotated}
          onPick={setTvPick}
          onClose={() => setTvMenuOpen(false)}
        />
      </>
    );
    if (!rotated) return stage;
    // A transformed box is the containing block for the fixed-position
    // stage and bar inside it, so they lay out in the swapped size.
    return (
      <div
        data-testid="tv-rotated"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: screenSize.h,
          height: screenSize.w,
          transform: `translateX(${screenSize.w}px) rotate(90deg)`,
          transformOrigin: "top left",
          overflow: "hidden",
        }}
      >
        {stage}
      </div>
    );
  };

  const barFrame = (children: React.ReactNode) => (
    <div
      data-testid="stream-overlay-frame"
      style={
        placed
          ? {
              position: "fixed",
              left: placedLeft,
              ...(anchorBottom ? { bottom: placedBottom } : { top: placedTop }),
              pointerEvents: "none",
            }
          : {
              position: "fixed",
              left: 0,
              right: 0,
              // TV view: a card sits in the middle of the room below the
              // buttons; the bar stays clear of the phone's home indicator.
              [opts.top ? "top" : "bottom"]:
                tv && showingCard
                  ? Math.max((viewport.h - TV_TOP - barH * scale) / 2, Math.max(margin, 14))
                  : tv && !rotated
                    ? `calc(${Math.max(margin, 14)}px + env(safe-area-inset-bottom))`
                    : tv
                      ? Math.max(margin, 14)
                      : margin,
              display: "flex",
              justifyContent: "center",
              pointerEvents: "none",
            }
      }
    >
      <Helmet>
        {!tv && <title>Live score overlay</title>}
        <meta name="robots" content="noindex,nofollow" />
        <style>{"@keyframes cscCardIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}"}</style>
      </Helmet>
      <div
        data-testid="stream-overlay"
        ref={barRef}
        style={{
          width: designW,
          flex: "none",
          transform: `scale(${scale})`,
          transformOrigin: placed
            ? anchorBottom
              ? "bottom left"
              : "top left"
            : opts.top
              ? "top center"
              : "bottom center",
          fontFamily:
            "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          fontVariantNumeric: "tabular-nums",
          color: ink,
        }}
      >
        {children}
      </div>
    </div>
  );

  const cell: React.CSSProperties = {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    minWidth: 0,
  };

  if (keyValid === false) {
    return frame(
      <div
        style={{
          ...cell,
          whiteSpace: "normal",
          padding: "16px 24px",
          background: panel,
          color: ink,
          borderRadius: 14,
          fontSize: 22,
          fontWeight: 700,
          textAlign: "center",
          boxShadow: "0 8px 30px rgba(0,0,0,0.35)",
        }}
      >
        This overlay link isn&apos;t valid.
        <div style={{ marginTop: 6, fontSize: 17, fontWeight: 600, color: sub }}>
          The person scoring the match can copy a working link from Share → &quot;Show score on your live stream&quot;.
        </div>
      </div>,
    );
  }

  if (!shownState) {
    return frame(
      <div
        style={{
          ...cell,
          height: 56,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: panel,
          color: sub,
          borderRadius: 14,
          fontSize: 22,
          fontWeight: 700,
          boxShadow: "0 8px 30px rgba(0,0,0,0.35)",
        }}
      >
        {status === "not_found"
          ? `Waiting for match ${gameId} to start…`
          : `Connecting to match ${gameId}…`}
      </div>,
    );
  }

  const {
    teams = ["", ""],
    score = 0,
    wickets = 0,
    targetScore = 0,
    currentOver = 0,
    currentBallOfOver = 0,
    totalBalls = 0,
    targetOvers = 0,
    matchLengthMode,
    winningTeam = "",
    activePlayers,
    playerScorecardByTeam = {},
    recentEventsByTeams = {},
  } = shownState;
  const ballsPerOver = getBallsPerOver(matchLengthMode);
  const battingTeam = targetScore ? teams[1] : teams[0];
  const bowlingTeam = targetScore ? teams[0] : teams[1];
  const ballsBowled = currentOver * ballsPerOver + currentBallOfOver;
  const inningsBalls = totalBalls || Math.round(targetOvers * ballsPerOver);
  const batting = playerScorecardByTeam[battingTeam]?.batting ?? {};
  const bowling = playerScorecardByTeam[bowlingTeam]?.bowling ?? {};

  // Always two batter rows (blank when unknown) so the bar's height is fixed.
  const batters = [
    activePlayers?.striker ?? "",
    activePlayers?.nonStriker ?? "",
  ].map((name, i) => ({
    name,
    onStrike: i === 0 && Boolean(name),
    runs: name ? (batting[name]?.runs ?? 0) : null,
    balls: name ? (batting[name]?.balls ?? 0) : null,
  }));
  const bowlerName = activePlayers?.bowler ?? "";
  const bowler = bowlerName ? bowling[bowlerName] : undefined;
  const bowlerFigures = bowlerName
    ? `${bowler?.wickets ?? 0}-${bowler?.runsConceded ?? 0} (${formatOvers(bowler?.balls ?? 0, ballsPerOver)})`
    : "";

  const overs = recentEventsByTeams[battingTeam] ?? {};
  // The whole current over, extras included (an over with two wides has 8
  // deliveries). Right after an over ends and before the next ball, keep
  // showing the over that just finished, as the scorer's screen does.
  const overKeys = Object.keys(overs)
    .map(Number)
    .filter((k) => (overs[k] ?? []).length > 0)
    .sort((a, b) => a - b);
  const shownOver =
    (overs[currentOver] ?? []).length > 0
      ? currentOver
      : overKeys[overKeys.length - 1];
  const overBalls: BallEvent[] =
    shownOver === undefined ? [] : (overs[shownOver] ?? []);
  const legalBowled = overBalls.filter(isLegalDelivery).length;
  // Dashed placeholders for the legal balls still to come in this over.
  const ballSlots: (BallEvent | null)[] = [
    ...overBalls,
    ...Array(Math.max(ballsPerOver - legalBowled, 0)).fill(null),
  ];
  // The column has a fixed width: up to 8 circles fit (shrinking a little
  // past 6); a longer over shows "+n" for the earliest deliveries.
  const MAX_SLOTS = 8;
  const hiddenBalls = Math.max(ballSlots.length - MAX_SLOTS, 0);
  const visibleSlots = hiddenBalls
    ? ballSlots.slice(hiddenBalls + 1)
    : ballSlots;
  const overLabel =
    shownOver === undefined ? "This over" : `Over ${shownOver + 1}`;

  let statusLine = "";
  if (winningTeam) {
    try {
      statusLine =
        getWinningSummaryFromSnapshot(shownState, winningTeam).resultText || "";
    } catch {
      statusLine = "";
    }
    if (!statusLine)
      statusLine = winningTeam === "Tied" ? "Match tied" : `${winningTeam} won`;
  } else if (targetScore) {
    const need = Math.max(targetScore - score, 0);
    const left = Math.max(inningsBalls - ballsBowled, 0);
    const rrr = left > 0 ? ((need * ballsPerOver) / left).toFixed(2) : "-";
    statusLine = inningsBalls
      ? `${battingTeam} need ${need} run${need === 1 ? "" : "s"} from ${left} ball${left === 1 ? "" : "s"} · RRR ${rrr}`
      : `Target ${targetScore}`;
  } else if (ballsBowled > 0) {
    statusLine = `CRR ${((score * ballsPerOver) / ballsBowled).toFixed(2)}`;
  } else {
    statusLine = `${teams[0]} vs ${teams[1]}`;
  }
  if (status === "scorer_offline" && !winningTeam)
    statusLine = `${statusLine} · scorer reconnecting`;

  const oversText = `${formatOvers(ballsBowled, ballsPerOver)}${
    inningsBalls
      ? ` / ${formatOvers(inningsBalls, ballsPerOver).replace(/\.0$/, "")}`
      : ""
  } ov`;

  // ---- pieces, all fixed size -------------------------------------------
  const smallCaps: React.CSSProperties = {
    fontSize: 12,
    lineHeight: "14px",
    fontWeight: 900,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    color: goldInk,
  };

  const teamBlock = (width: number | string, height: number) => (
    <div
      style={{
        width,
        height,
        flex: "none",
        background: goldBar,
        color: "#0F2E25",
        padding: "0 34px 0 22px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        // Slanted right edge, like a TV graphic.
        clipPath: "polygon(0 0, 100% 0, calc(100% - 18px) 100%, 0 100%)",
      }}
    >
      <div
        style={{
          ...cell,
          fontSize: 25,
          fontWeight: 900,
          letterSpacing: "0.02em",
          lineHeight: 1.1,
        }}
      >
        {(battingTeam || "").toUpperCase()}
      </div>
      <div style={{ ...cell, fontSize: 14, fontWeight: 800, opacity: 0.75, letterSpacing: "0.04em" }}>
        v {(bowlingTeam || "").toUpperCase()}
      </div>
    </div>
  );

  const scoreBlock = (width: number | string, height: number) => (
    <div
      style={{
        width,
        height,
        flex: "none",
        padding: "0 18px 0 16px",
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        gap: 14,
      }}
    >
      <span
        style={{
          fontSize: 50,
          fontWeight: 900,
          lineHeight: 1,
          flex: "none",
          letterSpacing: "-0.01em",
          fontVariantNumeric: "tabular-nums",
          color: ink,
          textShadow: dark ? "0 2px 0 rgba(0,0,0,0.35)" : "none",
        }}
      >{`${score}/${wickets}`}</span>
      <span
        style={{
          ...cell,
          fontSize: 17,
          fontWeight: 900,
          letterSpacing: "0.04em",
          color: goldInk,
          padding: "5px 10px",
          borderRadius: 8,
          background: band,
          border: `1px solid ${dark ? "rgba(241,214,138,0.35)" : "rgba(138,100,18,0.3)"}`,
          textTransform: "uppercase",
        }}
      >
        {oversText}
      </span>
    </div>
  );

  const battersBlock = (width: number | string) => (
    <div
      style={{
        width,
        flex: "none",
        padding: "0 18px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 6,
      }}
    >
      {batters.map((b, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            height: 28,
            fontSize: 20,
            fontWeight: b.onStrike ? 900 : 700,
            color: b.onStrike ? ink : sub,
          }}
        >
          {/* Striker marker: a gold bar; the non-striker gets an empty slot. */}
          <span
            style={{
              width: 4,
              height: 20,
              flex: "none",
              borderRadius: 2,
              background: b.onStrike ? gold : "transparent",
            }}
          />
          <span style={{ ...cell, flex: 1, textTransform: "uppercase", letterSpacing: "0.01em" }}>
            {b.name}
            {b.onStrike ? " *" : ""}
          </span>
          <span style={{ width: 96, flex: "none", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
            {b.runs === null ? (
              ""
            ) : (
              <>
                <span style={{ fontSize: 23, fontWeight: 900, color: ink }}>{b.runs}</span>{" "}
                <span style={{ fontSize: 15, fontWeight: 700, color: sub }}>({b.balls})</span>
              </>
            )}
          </span>
        </div>
      ))}
    </div>
  );

  const bowlerBlock = (width: number | string) => (
    <div
      style={{
        width,
        flex: "none",
        padding: "0 18px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 3,
      }}
    >
      <span style={smallCaps}>Bowling</span>
      <span style={{ ...cell, height: 26, fontSize: 20, fontWeight: 900, color: ink, textTransform: "uppercase" }}>
        {bowlerName}
      </span>
      <span
        style={{
          ...cell,
          height: 22,
          fontSize: 17,
          fontWeight: 800,
          color: goldInk,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {bowlerFigures}
      </span>
    </div>
  );

  const ballsBlock = (width: number | string) => {
    const count = visibleSlots.length + (hiddenBalls ? 1 : 0);
    // 6 circles at full size; 7–8 shrink so the column never grows.
    const size = count <= 6 ? 36 : count === 7 ? 32 : 28;
    const chip = (
      key: string | number,
      content: React.ReactNode,
      style: React.CSSProperties,
    ) => (
      <span
        key={key}
        style={{
          width: size,
          height: size,
          flex: "none",
          borderRadius: size / 2,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 800,
          boxSizing: "border-box",
          ...style,
        }}
      >
        {content}
      </span>
    );
    return (
      <div
        style={{
          width,
          flex: "none",
          padding: "0 16px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 6,
        }}
      >
        <span style={smallCaps}>{overLabel}</span>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: count <= 6 ? 6 : 4,
          }}
        >
          {hiddenBalls > 0 &&
            chip("more", `+${hiddenBalls + 1}`, {
              fontSize: 12,
              color: sub,
              background: "transparent",
              border: `2px solid ${line}`,
            })}
          {visibleSlots.map((e, i) => {
            const tone = e ? ballTone(e) : null;
            const label = e ? ballLabel(e) : "";
            if (!e) {
              // Balls still to come: a small quiet dot, not a dashed ring.
              return (
                <span key={i} style={{ width: size, height: size, flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ width: 8, height: 8, borderRadius: 4, background: line }} />
                </span>
              );
            }
            return (
              <span
                key={i}
                style={{
                  width: size,
                  height: size,
                  flex: "none",
                  borderRadius: size / 2,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize:
                    label.length > 2
                      ? size < 32
                        ? 11
                        : 13
                      : size < 32
                        ? 14
                        : 16,
                  fontWeight: 900,
                  background: tone?.bg ?? (dark ? "rgba(255,255,255,0.14)" : "rgba(12,42,31,0.08)"),
                  boxShadow: tone ? "inset 0 -2px 0 rgba(0,0,0,0.22)" : "none",
                  boxSizing: "border-box",
                  color: tone?.fg ?? ink,
                }}
              >
                {label}
              </span>
            );
          })}
        </div>
      </div>
    );
  };

  // Rotating extra stats for the strip under the bar.
  const liveInn = inningsFor(shownState, battingTeam, bowlingTeam);
  const extraStats: string[] = [];
  if (!winningTeam && liveInn.legalBalls > 0) {
    const crr = (score * ballsPerOver) / ballsBowled;
    if (targetScore) extraStats.push(`CRR ${crr.toFixed(2)}`);
    else if (inningsBalls > ballsBowled) {
      extraStats.push(`Projected ${Math.round(score + (crr * (inningsBalls - ballsBowled)) / ballsPerOver)}`);
    }
    const stand = liveInn.partnerships[liveInn.partnerships.length - 1];
    if (stand?.unbroken && stand.balls > 0) extraStats.push(`P'ship ${stand.runs} (${stand.balls})`);
    if (liveInn.overs.length >= 2) {
      const recent = liveInn.overs.slice(-5);
      const r = recent.reduce((n, o) => n + o.runs, 0);
      const w = recent.reduce((n, o) => n + o.wickets, 0);
      extraStats.push(`Last ${recent.length} ov ${r}/${w}`);
    }
    const fours = liveInn.batting.reduce((n, b) => n + b.fours, 0);
    const sixes = liveInn.batting.reduce((n, b) => n + b.sixes, 0);
    if (fours + sixes > 0) extraStats.push(`4s ${fours} · 6s ${sixes}`);
    if (liveInn.extras > 0) extraStats.push(`Extras ${liveInn.extras}`);
  }
  const extraStat = extraStats.length ? extraStats[statTick % extraStats.length] : "";

  const statusStrip = (
    <div
      style={{
        height: 36,
        display: "flex",
        alignItems: "center",
        gap: 18,
        padding: "0 22px",
        background: band,
        borderTop: `1px solid ${line}`,
        fontSize: 16,
        fontWeight: 800,
        color: sub,
      }}
    >
      <span style={{ ...cell, flex: 1, color: winningTeam || targetScore ? ink : sub }}>
        {statusLine}
      </span>
      {extraStat && (
        <span
          key={extraStat}
          data-testid="overlay-extra-stat"
          style={{
            ...cell,
            flex: "none",
            maxWidth: stacked ? "48%" : "34%",
            color: "#0F2E25",
            background: goldBar,
            padding: "3px 12px",
            borderRadius: 99,
            fontSize: 15,
            fontWeight: 900,
            animation: "cscCardIn 420ms ease-out",
          }}
        >
          {extraStat}
        </span>
      )}
      {(!stacked || !extraStat) && (
        <span style={{ ...cell, flex: "none", maxWidth: "30%", color: goldInk, fontSize: 14, letterSpacing: "0.03em" }}>
          {tournamentName || "cricket-score-counter.com"}
        </span>
      )}
    </div>
  );

  const divider = (
    <div
      style={{
        width: 1,
        flex: "none",
        alignSelf: "stretch",
        margin: "14px 0",
        background: `linear-gradient(180deg, transparent 0%, ${line} 20%, ${line} 80%, transparent 100%)`,
      }}
    />
  );
  const card: React.CSSProperties = {
    width: "100%",
    borderRadius: 14,
    overflow: "hidden",
    background: panel,
    // Thin gold rule along the top edge.
    boxShadow: `inset 0 3px 0 ${gold}, 0 10px 32px rgba(0,0,0,0.4)`,
  };

  if (showingCard && tvCard && shownState && (tvCard.kind === "squads" || tvCard.kind === "squad" || tvCard.kind === "compare")) {
    const colors = { ink, sub, strip, line, accent };
    const previewOf = (p: TvPlayer) => previews?.[`${p.team.trim().toLowerCase()}|${p.name.trim().toLowerCase()}`];
    const photoOf = (p: TvPlayer) => {
      const path = previewOf(p)?.avatarUrl ?? "";
      return path ? (path.startsWith("http") ? path : `${API_ROOT_URL}${path}`) : undefined;
    };
    const key =
      tvCard.kind === "compare" ? `compare-${tvCard.a.name}-${tvCard.b.name}` : tvCard.kind === "squad" ? `squad-${tvCard.team}` : "squads";
    return frame(
      <div key={key} style={{ ...card, animation: "cscCardIn 420ms ease-out" }}>
        {tvCard.kind === "squads" && (
          <SquadsCard state={shownState} squads={squads} stacked={stacked} tournamentName={tournamentName} colors={colors} />
        )}
        {tvCard.kind === "squad" && <TeamSquadCard state={shownState} squads={squads} team={tvCard.team} stacked={stacked} colors={colors} />}
        {tvCard.kind === "compare" && (
          <CompareCard
            state={shownState}
            a={tvCard.a}
            b={tvCard.b}
            previewOf={previewOf}
            photoOf={photoOf}
            stacked={stacked}
            tournamentName={tournamentName}
            colors={colors}
          />
        )}
      </div>,
    );
  }

  if (showingCard && scene === "player" && manualScene?.player && shownState) {
    const pick = manualScene.player;
    const preview = previews?.[`${pick.team.trim().toLowerCase()}|${pick.name.trim().toLowerCase()}`];
    const photoPath = preview?.avatarUrl ?? "";
    return frame(
      <div key={`${manualScene.id}-player`} style={{ ...card, animation: "cscCardIn 420ms ease-out" }}>
        <PlayerCard
          name={pick.name}
          team={pick.team}
          state={shownState}
          preview={preview}
          photoUrl={photoPath ? (photoPath.startsWith("http") ? photoPath : `${API_ROOT_URL}${photoPath}`) : undefined}
          stacked={stacked}
          tournamentName={tournamentName}
          colors={{ ink, sub, strip, line, accent }}
        />
      </div>,
    );
  }

  if (showingCard) {
    return frame(
      <div
        key={`${manualScene?.id ?? autoKey ?? ""}-${scene}-${tvCard && "team" in tvCard ? tvCard.team : ""}`}
        style={{ ...card, animation: "cscCardIn 420ms ease-out" }}
      >
        <style>{"@keyframes cscCardIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}"}</style>
        {renderCard({
          scene: scene as SceneKind,
          state: shownState,
          next: manualScene?.next,
          stacked,
          tournamentName,
          statusLine,
          upcoming,
          colors: { ink, sub, strip, line, accent },
          // TV view: batting / bowling card of the innings the viewer picked.
          inningsBatting:
            tvCard?.kind === "batting"
              ? tvCard.team
              : tvCard?.kind === "bowling"
                ? (shownState.teams ?? []).find((t) => t !== tvCard.team)
                : undefined,
        })}
      </div>,
    );
  }

  const withMoment = (bar: React.ReactNode) => (
    <div style={{ display: "flex", flexDirection: barOnTop ? "column-reverse" : "column" }}>
      {showingMoment && currentMoment && (
        <MomentView
          key={currentMoment.id}
          moment={currentMoment.moment}
          squads={squads}
          stacked={stacked}
          colors={{ ink, sub, panel, strip, line, accent }}
        />
      )}
      <div ref={barOnlyRef}>{bar}</div>
    </div>
  );

  if (stacked) {
    return frame(withMoment(
      <div style={card}>
        <div style={{ display: "flex", height: 80 }}>
          {teamBlock("50%", 80)}
          {scoreBlock("50%", 80)}
        </div>
        {(opts.players || opts.balls) && (
          <div
            style={{
              display: "flex",
              height: 70,
              borderTop: `1px solid ${line}`,
            }}
          >
            {opts.players ? (
              <>
                {battersBlock(opts.balls ? "56%" : "60%")}
                {divider}
                {opts.balls ? ballsBlock("44%") : bowlerBlock("40%")}
              </>
            ) : (
              ballsBlock("100%")
            )}
          </div>
        )}
        {opts.players && opts.balls && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              height: 40,
              padding: "0 20px",
              borderTop: `1px solid ${line}`,
              fontSize: 18,
            }}
          >
            <span style={smallCaps}>Bowling</span>
            <span style={{ ...cell, fontWeight: 900, textTransform: "uppercase" }}>{bowlerName}</span>
            <span
              style={{ ...cell, flex: "none", color: goldInk, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}
            >
              {bowlerFigures}
            </span>
          </div>
        )}
        {statusStrip}
      </div>,
    ));
  }

  const ROW = 84;
  return frame(withMoment(
    <div style={card}>
      <div style={{ display: "flex", alignItems: "stretch", height: ROW }}>
        {teamBlock(240, ROW)}
        {scoreBlock(350, ROW)}
        {opts.players && (
          <>
            {divider}
            {battersBlock(300)}
            {divider}
            {bowlerBlock(220)}
          </>
        )}
        {opts.balls && (
          <>
            {divider}
            {ballsBlock(280)}
          </>
        )}
      </div>
      {statusStrip}
    </div>,
  ));
};

const percentParam = (value: string | null): number | null => {
  if (value === null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : null;
};

const sampleBall = (type: BallEvent["type"], value: number): BallEvent => ({
  type,
  value,
  striker: "Batter 1",
  bowler: "Bowler",
});
const SAMPLE_STATE: ScoreState = {
  score: 86,
  wickets: 2,
  targetScore: 0,
  currentOver: 9,
  currentBallOfOver: 3,
  targetOvers: 20,
  totalBalls: 120,
  teams: ["Home XI", "Away XI"],
  remainingBalls: 63,
  winningTeam: "",
  recentEvents: {},
  recentEventsByTeams: {
    "Home XI": {
      8: [sampleBall("run", 1), sampleBall("run", 4), sampleBall("run", 0)],
      9: [sampleBall("run", 6), sampleBall("wide", 1), sampleBall("run", 2)],
    },
  },
  activePlayers: {
    striker: "Batter 1",
    nonStriker: "Batter 2",
    bowler: "Bowler",
  },
  playerScorecardByTeam: {
    "Home XI": {
      batting: {
        "Batter 1": { runs: 42, balls: 28, fours: 4, sixes: 2, out: false },
        "Batter 2": { runs: 17, balls: 15, fours: 2, sixes: 0, out: false },
      },
      bowling: {},
    },
    "Away XI": {
      batting: {},
      bowling: { Bowler: { balls: 15, runsConceded: 21, wickets: 1 } },
    },
  },
};

// Design widths in px, before scaling (see `scale` above).
const WIDE_W = 1394;
/** TV view: room the stage's buttons take at the top. */
const TV_TOP = 64;
const CARD_W = 1120;
const STACKED_W = 760;

/** Natural (unscaled) height of an element, kept up to date with a ResizeObserver. */
function useMeasuredHeight(): [(el: HTMLDivElement | null) => void, number] {
  // The element comes in through a callback ref (setElement), and the
  // observer lives in an effect keyed on it, so it's set up again whenever
  // the effect re-runs. (A watcher made in the ref callback and stopped in an
  // effect cleanup died in React StrictMode's mount/unmount/mount check, and
  // the overlay kept a stale height: a FOUR ribbon then pushed the bar out of
  // the frame on the dev server.)
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(112);
  useLayoutEffect(() => {
    if (!element) return undefined;
    const measure = () => {
      if (element.offsetHeight) setHeight(element.offsetHeight);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [setElement, height];
}

/** Size of the browser source; follows resizes (e.g. OBS source size changes). */
function useViewportSize() {
  const read = () => ({
    w: typeof window === "undefined" ? 1920 : window.innerWidth || 1920,
    h: typeof window === "undefined" ? 1080 : window.innerHeight || 1080,
  });
  const [size, setSize] = useState(read);
  useEffect(() => {
    const onResize = () => setSize(read());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
}

export default StreamOverlay;

// ---- Cards ---------------------------------------------------------------

type SceneKind = Exclude<OverlaySceneKind, "hide"> | "pre" | "break" | "result";
/** Cards only the TV view shows. */
type TvSceneKind = "squads" | "squad" | "compare";

/** Automatic card for this moment of the match, if any. */
function autoSceneKey(s: ScoreState): string | null {
  const ballsPerOver = getBallsPerOver(s.matchLengthMode);
  const balls = (s.currentOver ?? 0) * ballsPerOver + (s.currentBallOfOver ?? 0);
  if (s.winningTeam) return `result:${s.winningTeam}`;
  if (s.targetScore > 0 && balls === 0) return `break:${s.targetScore}`;
  const anyBall = Object.values(s.recentEventsByTeams ?? {}).some((overs) =>
    Object.values(overs ?? {}).some((events) => (events ?? []).length > 0),
  );
  if (!s.targetScore && balls === 0 && !anyBall && s.teams?.[0]) return "pre";
  return null;
}

const inningsOf = (s: ScoreState, team: string, other: string): InningsStats =>
  computeInnings(
    (s.recentEventsByTeams?.[team] ?? {}) as unknown as OversMap,
    team,
    other,
    getBallsPerOver(s.matchLengthMode),
  );

type CardColors = { ink: string; sub: string; strip: string; line: string; accent: string };

function renderCard({
  scene,
  state,
  next,
  stacked,
  tournamentName,
  statusLine,
  upcoming,
  colors,
  inningsBatting,
}: {
  /** Batting / bowling card of the innings this team batted in (TV view). */
  inningsBatting?: string;
  scene: SceneKind;
  state: ScoreState;
  next?: OverlayNextMatch;
  stacked: boolean;
  tournamentName: string;
  statusLine: string;
  upcoming: UpcomingMatch[];
  colors: CardColors;
}): React.ReactNode {
  const { ink, sub, strip, line, accent } = colors;
  const [team1 = "", team2 = ""] = state.teams ?? [];
  const bpo = getBallsPerOver(state.matchLengthMode);
  const ballsBowled = (state.currentOver ?? 0) * bpo + (state.currentBallOfOver ?? 0);
  const chasing = state.targetScore > 0;
  const inningsBalls = state.totalBalls || Math.round((state.targetOvers || 0) * bpo);
  const oversLabel = (balls: number) => `${Math.floor(balls / bpo)}.${balls % bpo}`;
  // Cards about "this innings" show the first innings during the break.
  const secondStarted = chasing && ballsBowled > 0;
  const picked = inningsBatting && (inningsBatting === team1 || inningsBatting === team2) ? inningsBatting : "";
  const cardBatting = picked || (chasing && (secondStarted || state.winningTeam) ? team2 : team1);
  const cardBowling = cardBatting === team1 ? team2 : team1;
  const first = inningsOf(state, team1, team2);
  const second = chasing ? inningsOf(state, team2, team1) : null;
  const current = cardBatting === team1 ? first : second ?? (picked ? inningsOf(state, team2, team1) : first);

  const cell: React.CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 };
  const pad = stacked ? 24 : 30;

  const header = (title: string, right?: string) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        height: 58,
        padding: `0 ${pad}px`,
        background: accent,
        color: "#fff",
      }}
    >
      <span style={{ ...cell, flex: 1, fontSize: 24, fontWeight: 900, letterSpacing: "0.06em", textTransform: "uppercase" }}>
        {title}
      </span>
      <span style={{ ...cell, flex: "none", maxWidth: "45%", fontSize: 17, fontWeight: 700, opacity: 0.9 }}>
        {right ?? (tournamentName || "cricket-score-counter.com")}
      </span>
    </div>
  );
  const footer = (text: string, strong = false) =>
    text ? (
      <div
        style={{
          ...cell,
          height: 46,
          lineHeight: "46px",
          padding: `0 ${pad}px`,
          background: strip,
          fontSize: 19,
          fontWeight: 800,
          color: strong ? ink : sub,
        }}
      >
        {text}
      </div>
    ) : null;

  const table = (
    headers: string[],
    widths: number[],
    rows: { cells: React.ReactNode[]; strong?: boolean; dim?: boolean; note?: React.ReactNode }[],
  ) => (
    <div style={{ padding: `8px ${pad}px 12px` }}>
      <div style={{ display: "flex", height: 34, alignItems: "center", fontSize: 15, fontWeight: 800, letterSpacing: "0.06em", color: sub, textTransform: "uppercase" }}>
        {headers.map((h, i) => (
          <span key={h} style={{ ...cell, flex: i === 0 ? 1 : "none", width: i === 0 ? undefined : widths[i], textAlign: i === 0 ? "left" : "right" }}>
            {h}
          </span>
        ))}
      </div>
      {rows.map((r, ri) => (
        <div
          key={ri}
          style={{
            display: "flex",
            alignItems: "center",
            height: r.note ? 58 : 40,
            borderTop: `1px solid ${line}`,
            fontSize: 20,
            fontWeight: r.strong ? 800 : 600,
            color: r.dim ? sub : ink,
          }}
        >
          {r.cells.map((c, i) => (
            <span key={i} style={{ ...cell, flex: i === 0 ? 1 : "none", width: i === 0 ? undefined : widths[i], textAlign: i === 0 ? "left" : "right" }}>
              {i === 0 && r.note ? (
                <>
                  <span style={{ ...cell, display: "block" }}>{c}</span>
                  <span style={{ ...cell, display: "block", marginTop: 2, fontSize: 15, fontWeight: 600, color: sub }}>{r.note}</span>
                </>
              ) : (
                c
              )}
            </span>
          ))}
        </div>
      ))}
    </div>
  );

  const total = (inn: InningsStats) => `${inn.runs}/${inn.wickets}`;

  // --- Upcoming matches (tournament) -------------------------------------------
  if (scene === "fixtures") {
    const max = stacked ? 5 : 6;
    const shown = upcoming.slice(0, max);
    const side = (s: UpcomingMatch["team1"], align: "left" | "right") => {
      const named = "name" in s;
      const logo = named && s.logoUrl ? (
        <img src={s.logoUrl} alt="" style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover", flex: "none", background: "#fff" }} />
      ) : null;
      return (
        <span
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            alignItems: "center",
            gap: 10,
            // Both names sit next to "vs": team 1 right-aligned, team 2 left-aligned.
            justifyContent: align === "right" ? "flex-end" : "flex-start",
          }}
        >
          {logo}
          <span style={{ ...cell, fontSize: 21, fontWeight: named ? 900 : 700, color: named ? ink : sub, textTransform: named ? "uppercase" : "none" }}>
            {named ? s.name : s.seed}
          </span>
        </span>
      );
    };
    return (
      <>
        {header("Upcoming matches")}
        <div style={{ padding: `6px ${pad}px 10px` }}>
          {shown.length === 0 ? (
            <div style={{ padding: "18px 0", fontSize: 21, fontWeight: 700, color: sub, textAlign: "center" }}>
              No more matches scheduled
            </div>
          ) : (
            shown.map((m, i) => (
              <div
                key={m.key}
                style={{ display: "flex", alignItems: "center", gap: 14, height: 52, borderTop: i ? `1px solid ${line}` : "none" }}
              >
                <span
                  style={{
                    flex: "none",
                    width: stacked ? 118 : 150,
                    fontSize: 14,
                    fontWeight: 900,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: i === 0 ? "#2a1f05" : sub,
                    background: i === 0 ? "linear-gradient(180deg,#f1d68a,#d9b45a)" : "transparent",
                    border: i === 0 ? "none" : `1px solid ${line}`,
                    borderRadius: 99,
                    padding: "5px 0",
                    textAlign: "center",
                  }}
                >
                  {i === 0 ? "Up next" : m.label}
                </span>
                {side(m.team1, "right")}
                <span style={{ flex: "none", fontSize: 16, fontWeight: 800, color: sub }}>vs</span>
                {side(m.team2, "left")}
                {!stacked && (
                  <span style={{ ...cell, flex: "none", width: 130, textAlign: "right", fontSize: 15, fontWeight: 700, color: sub }}>
                    {i === 0 ? m.label : ""}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
        {footer(
          upcoming.length > max
            ? `+ ${upcoming.length - max} more match${upcoming.length - max === 1 ? "" : "es"}`
            : upcoming.length
              ? `${upcoming.length} match${upcoming.length === 1 ? "" : "es"} to go`
              : "",
        )}
      </>
    );
  }

  // --- Match starting -----------------------------------------------------
  if (scene === "pre" || scene === "next") {
    const a = scene === "next" ? next?.team1 || "TBC" : team1;
    const b = scene === "next" ? next?.team2 || "TBC" : team2;
    const info =
      scene === "next"
        ? next?.info ?? ""
        : inningsBalls
          ? state.matchLengthMode === "balls"
            ? `${inningsBalls}-ball match`
            : `${Math.round(inningsBalls / bpo)}-over match`
          : "";
    return (
      <>
        {header(scene === "next" ? "Up next" : "Match starting soon")}
        <div
          style={{
            display: "flex",
            flexDirection: stacked ? "column" : "row",
            alignItems: "center",
            justifyContent: "center",
            gap: stacked ? 6 : 28,
            padding: `${stacked ? 22 : 30}px ${pad}px`,
          }}
        >
          <span style={{ ...cell, maxWidth: stacked ? "100%" : "42%", fontSize: 40, fontWeight: 900, textTransform: "uppercase" }}>{a}</span>
          <span style={{ flex: "none", fontSize: 22, fontWeight: 800, color: sub }}>vs</span>
          <span style={{ ...cell, maxWidth: stacked ? "100%" : "42%", fontSize: 40, fontWeight: 900, textTransform: "uppercase" }}>{b}</span>
        </div>
        {footer(info, true)}
      </>
    );
  }

  // --- Summary (also innings break and result) ----------------------------
  if (scene === "summary" || scene === "break" || scene === "result") {
    // One innings: 3 top batters and bowlers; with both innings on the card, 2.
    const both = Boolean(second && (secondStarted || state.winningTeam));
    const topN = both ? 2 : 3;
    const topBatters = (inn: InningsStats) =>
      [...inn.batting].filter((x) => x.balls > 0 || x.runs > 0).sort((x, y) => y.runs - x.runs || x.balls - y.balls).slice(0, topN);
    const topBowlers = (inn: InningsStats) =>
      [...inn.bowling].filter((x) => x.balls > 0).sort((x, y) => y.wickets - x.wickets || x.runs - y.runs).slice(0, topN);
    // The rest of the innings in one line: extras, boundaries, best stand, dots.
    const inningsFacts = (inn: InningsStats) => {
      const fours = inn.batting.reduce((n, b) => n + b.fours, 0);
      const sixes = inn.batting.reduce((n, b) => n + b.sixes, 0);
      const dots = inn.batting.reduce((n, b) => n + b.dots, 0);
      const best = [...inn.partnerships].sort((a, b) => b.runs - a.runs)[0];
      return [
        `Extras ${inn.extras}`,
        `4s ${fours}`,
        `6s ${sixes}`,
        best && best.runs > 0 ? `Best stand ${best.runs} (${best.balls})` : "",
        inn.legalBalls ? `Dots ${Math.round((dots * 100) / inn.legalBalls)}%` : "",
      ]
        .filter(Boolean)
        .join(" · ");
    };
    const fallOfWickets = (inn: InningsStats) =>
      inn.fallOfWickets.length ? `FoW ${inn.fallOfWickets.map((f) => `${f.score}-${f.wicket} (${f.overs})`).join(", ")}` : "";
    const inningsBlock = (inn: InningsStats) => (
      <div key={inn.battingTeam} style={{ padding: `14px ${pad}px 10px`, borderTop: `1px solid ${line}` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
          <span style={{ ...cell, flex: 1, fontSize: 26, fontWeight: 900, textTransform: "uppercase" }}>{inn.battingTeam}</span>
          <span style={{ flex: "none", fontSize: 34, fontWeight: 900 }}>{total(inn)}</span>
          <span style={{ flex: "none", width: 96, textAlign: "right", fontSize: 19, fontWeight: 700, color: sub }}>
            ({oversLabel(inn.legalBalls)})
          </span>
        </div>
        <div style={{ display: "flex", gap: 28, marginTop: 6, fontSize: 18, fontWeight: 600, color: sub }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {topBatters(inn).map((b) => (
              <div key={b.name} style={{ display: "flex", gap: 10 }}>
                <span style={{ ...cell, flex: 1, color: ink }}>{b.name}{b.out ? "" : "*"}</span>
                <span style={{ flex: "none" }}>{`${b.runs} (${b.balls})`}</span>
              </div>
            ))}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            {topBowlers(inn).map((b) => (
              <div key={b.name} style={{ display: "flex", gap: 10 }}>
                <span style={{ ...cell, flex: 1, color: ink }}>{b.name}</span>
                <span style={{ flex: "none" }}>{`${b.wickets}-${b.runs} (${oversLabel(b.balls)})`}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ ...cell, marginTop: 8, fontSize: 16, fontWeight: 700, color: ink, opacity: 0.85 }}>{inningsFacts(inn)}</div>
        {fallOfWickets(inn) && (
          <div style={{ ...cell, marginTop: 2, fontSize: 15, fontWeight: 600, color: sub }}>{fallOfWickets(inn)}</div>
        )}
      </div>
    );
    let foot = statusLine;
    if (scene === "break") {
      foot = `${team2} need ${state.targetScore} run${state.targetScore === 1 ? "" : "s"} to win${
        inningsBalls ? ` from ${inningsBalls} balls` : ""
      }`;
    }
    const title = scene === "break" ? "Innings break" : scene === "result" ? "Result" : "Match summary";
    return (
      <>
        {header(title)}
        {inningsBlock(first)}
        {both && second ? inningsBlock(second) : null}
        {footer(foot, scene !== "summary")}
      </>
    );
  }

  // --- Batting card -------------------------------------------------------
  if (scene === "batting") {
    const rows = [...current.batting]
      .sort((a, b) => a.position - b.position)
      .map((b) => ({
        strong: !b.out,
        note: dismissalText(b),
        cells: [
          <>
            {b.name}
            {!b.out && <span style={{ color: sub, fontWeight: 600 }}>{" *"}</span>}
          </>,
          b.runs,
          b.balls,
          ...(stacked ? [] : [b.fours, b.sixes]),
          b.balls ? ((b.runs * 100) / b.balls).toFixed(1) : "-",
        ],
      }));
    const headers = stacked ? ["Batter", "R", "B", "SR"] : ["Batter", "R", "B", "4s", "6s", "SR"];
    const widths = stacked ? [0, 64, 64, 90] : [0, 70, 70, 60, 60, 100];
    return (
      <>
        {header(`${cardBatting} · Batting`)}
        {table(headers, widths, rows.length ? rows : [{ dim: true, cells: ["No batters yet", "", "", ...(stacked ? [] : ["", ""]), ""] }])}
        {footer(`Extras ${current.extras} · Total ${total(current)} (${oversLabel(current.legalBalls)} ov)`, true)}
      </>
    );
  }

  // --- Bowling card -------------------------------------------------------
  if (scene === "bowling") {
    const rows = current.bowling.map((b) => ({
      cells: [
        b.name,
        oversLabel(b.balls),
        ...(stacked ? [] : [b.maidens]),
        b.runs,
        b.wickets,
        b.balls ? ((b.runs * bpo) / b.balls).toFixed(2) : "-",
      ],
    }));
    const headers = stacked ? ["Bowler", "O", "R", "W", "Econ"] : ["Bowler", "O", "M", "R", "W", "Econ"];
    const widths = stacked ? [0, 70, 60, 50, 90] : [0, 80, 60, 70, 60, 100];
    const wides = current.bowling.reduce((n, b) => n + (b.wides || 0), 0);
    const noBalls = current.bowling.reduce((n, b) => n + (b.noBalls || 0), 0);
    return (
      <>
        {header(`${cardBowling} · Bowling`)}
        {table(headers, widths, rows.length ? rows : [{ dim: true, cells: ["No overs bowled yet", "", "", "", "", ...(stacked ? [] : [""])] }])}
        {footer(`Wides ${wides} · No-balls ${noBalls} · ${cardBatting} ${total(current)} (${oversLabel(current.legalBalls)} ov)`)}
      </>
    );
  }

  // --- Partnership --------------------------------------------------------
  const stand = current.partnerships[current.partnerships.length - 1];
  const fow = current.fallOfWickets.slice(-4);
  const share = (runs: number) => (stand && stand.runs > 0 ? `${(runs / stand.runs) * 100}%` : "0%");
  return (
    <>
      {header(`${cardBatting} · Partnership`)}
      <div style={{ padding: `18px ${pad}px 16px` }}>
        {stand ? (
          <>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "center", gap: 14 }}>
              <span style={{ fontSize: 52, fontWeight: 900 }}>{stand.runs}</span>
              <span style={{ fontSize: 22, fontWeight: 700, color: sub }}>{`(${stand.balls} balls)`}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 20, marginTop: 8, fontSize: 21, fontWeight: 800 }}>
              <span style={cell}>{`${stand.batter1} ${stand.batter1Runs} (${stand.batter1Balls})`}</span>
              <span style={{ ...cell, textAlign: "right" }}>{`${stand.batter2} ${stand.batter2Runs} (${stand.batter2Balls})`}</span>
            </div>
            <div style={{ display: "flex", height: 10, borderRadius: 5, overflow: "hidden", marginTop: 10, background: strip }}>
              <span style={{ width: share(stand.batter1Runs), background: "#43cea2" }} />
              <span style={{ width: share(stand.extras), background: "#f0b429" }} />
              <span style={{ width: share(stand.batter2Runs), background: "#185a9d" }} />
            </div>
            <div style={{ marginTop: 6, fontSize: 16, fontWeight: 700, color: sub, textAlign: "center" }}>{`Extras ${stand.extras}`}</div>
          </>
        ) : (
          <div style={{ fontSize: 22, fontWeight: 700, color: sub, textAlign: "center" }}>No partnership yet</div>
        )}
      </div>
      {footer(
        fow.length
          ? `Fall of wickets: ${fow.map((f) => `${f.wicket}-${f.score} (${f.batter}, ${f.overs})`).join(" · ")}`
          : `${cardBatting} ${total(current)} (${oversLabel(current.legalBalls)} ov)`,
      )}
    </>
  );
}
