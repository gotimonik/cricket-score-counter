import { testSituation } from "../utils/testMatch";
import { testHalves, testHeader } from "../utils/testView";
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
import { createInningsKeeper } from "../utils/keptInnings";
import { getWinningSummaryFromSnapshot } from "../utils/completedMatches";
import { hasWinner, isRevisedTarget, methodSuffix } from "../utils/rain";
import { readScreenSettings, type ScreenSettings, type SponsorPlays } from "../utils/screenSettings";
import { canPlaySponsor, hasSponsorSound, readSponsors, SPONSOR_CUES, sponsorsOf, type Sponsor, type SponsorCue } from "../utils/sponsors";
import { showsSponsorPlays } from "../utils/bigScreenAccess";
import { unlockSponsorSound } from "../utils/sponsorSound";
import BigMoment, { SCENE_KEYFRAMES } from "./streamOverlay/BigMoment";
import BigScreenButtons from "./streamOverlay/BigScreenButtons";
import SponsorBreak, { SponsorSound } from "./streamOverlay/SponsorBreak";
import { SponsorBanner, SponsorFooter, SponsorRow, SponsorsStreamCard, SponsorTile } from "./streamOverlay/Sponsors";
import { upcomingMatches, type LiveFixturesResponse, type UpcomingMatch } from "../utils/tournamentFixtures";
import { isLegalDelivery } from "../utils/scorecard";
import { computeInnings, type InningsStats, type OversMap } from "../utils/matchStats";
import Fit from "./streamOverlay/Fit";
import { CARD_IN, cutLeft, cutRight, LOOK_KEYFRAMES } from "./streamOverlay/look";
import { overlayLook, overlayLookVars, parseOverlayTheme } from "../utils/overlayThemes";
import type { ThumbnailInfo } from "../utils/streamThumbnail";
import { DEFAULT_OVERLAY_BAR, parseOverlayBar } from "../utils/overlayBars";
import { detectMoments, dismissalText, inningsFor, MOMENT_MS, sortMoments, trimQueue, type Moment } from "./streamOverlay/moments";
import useCommentaryLang from "../hooks/useCommentaryLang";
import useCommentator from "../hooks/useCommentator";
import { lineText, liveItems } from "../utils/liveCommentary";
import TossCard, { hasToss } from "./streamOverlay/TossCard";
import CardHeader from "./streamOverlay/CardHeader";
import { OVERLAY_DEMO_MESSAGE, OVERLAY_TRIAL_MESSAGE, type OverlayDemo, type OverlayDemoMessage, type OverlayTrialMessage } from "./streamOverlay/demo";
import MatchCard, { inningsCounts, isMatchCard, needsTournamentStats } from "./streamOverlay/MatchCards";
import MomentView, { type Squad, type SquadPlayer } from "./streamOverlay/MomentView";
import PlayerCard, { type OverlayPlayerPreview } from "./streamOverlay/PlayerCard";
import SponsorLogo from "./tournament/SponsorLogo";
import { sponsorLook, SponsorLookContext } from "../utils/sponsorLooks";
import { TournamentLogo } from "./streamOverlay/tournamentLogo";
import { resolveApiMediaUrl } from "../utils/mediaUrl";
import SponsorBoard from "./streamOverlay/SponsorBoard";
import TvBackdrop, { TV_BASE } from "./streamOverlay/TvBackdrop";
import { CompareCard, SquadsCard, TeamSquadCard } from "./streamOverlay/TvCards";
import { tvVideoLayout } from "./streamOverlay/tvVideoLayout";
import {
  OVERLAY_PREVIEW_MESSAGE,
  OVERLAY_PREVIEW_READY,
  parseOverlayBg,
  type OverlayMessage,
  type OverlayNextMatch,
  type OverlayTournamentStats,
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
 *   ?theme=<id>|<hex>      colours (utils/overlayThemes.ts; default: the scorer's choice)
 *   ?bar=strip|blocks|rounded|centre|rows|angled|wings|slim
 *                          shape of the wide bar (utils/overlayBars.ts; default: the scorer's choice)
 *   ?scale=0.6..2          make the whole bar bigger or smaller (default 1)
 *   ?bg=green|blue|black|pitch|navy|white or a hex colour (?bg=1e3a5f)
 *                          solid background: for apps that can't do
 *                          transparency (use the app's chroma key on it),
 *                          or to show the score on its own without a video
 *   ?layout=wide|stacked   force a layout (default: wide for landscape
 *                          sources, stacked for portrait / square ones)
 *   ?camera=1              the app's camera screen (Go live). In an upright video a
 *                          small bar (score and batters) sits at the bottom middle,
 *                          above the screen's own buttons
 *   ?players=0             hide batters / bowler, show the score only
 *   ?balls=0               hide the last-balls strip
 *   ?key=…                 required: the match's private overlay key, which
 *                          only its scorer or tournament organizer can get
 *                          (share sheet); without a valid key the page says
 *                          the link isn't valid instead of showing the score
 *   ?sponsors=0            no sponsor logos (the scorer's "Sponsors" card still shows)
 *   ?ads=1                 sponsors play their video and sound (on a four, six, wicket or
 *                          drinks break, or started by hand); without it they show as a
 *                          still card, because YouTube doesn't allow sponsors' video ads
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
 * Viewers can't pick cards: TV view shows the ones the scorer pushes, the
 * same as the stream overlay. With ?video=<YouTube id> the live video plays
 * in its own area and nothing is drawn over it (see tvVideoLayout). Adding
 * &graphics=stream means the stream already carries this overlay (OBS,
 * Prism...): the page then shows the video alone, as big as it fits.
 *
 * Cards: besides the score bar the overlay shows bigger cards, like a TV
 * graphic. Automatic ones come from the score itself (before the first
 * ball, at the innings break, at the result). The scorer can also push one
 * from the app's "Show on stream" (OVERLAY_SCENE: summary, batting, bowling,
 * partnership, squads, comparison, player, up next, or hide) for a set time.
 *
 * It listens on the same live socket as the /join-game viewer page. It
 * stays connected while hidden (OBS sources are often "not visible" in the
 * browser sense) and socket.io reconnects by itself after network drops,
 * re-sending GAME_JOIN on every connect.
 */

type PublicLiveMatch = {
  status: "scheduled" | "in_progress" | "completed";
  tournamentName: string;
  tournamentLogoUrl?: string;
  resultText: string;
  /** Missing on older servers. */
  sponsors?: unknown;
  /** Set on the tournament's control panel. */
  commentaryOff?: boolean;
  screen?: unknown;
  snapshot: unknown;
  team1?: { name: string; logoUrl?: string; players?: SquadPlayer[] };
  team2?: { name: string; logoUrl?: string; players?: SquadPlayer[] };
};

type LiveStatus = "live" | "scorer_offline" | "ended" | "not_found";

const isTournamentCode = (id: string) => /^T[A-Z0-9]{6}$/.test(id);

const cacheKeyFor = (gameId: string) => `cricket-overlay-score-state:${gameId}`;

/** Every ball so far, extras too; another number also after one was taken back. */
const ballsIn = (s: ScoreState): number =>
  Object.values(s.recentEventsByTeams ?? {}).reduce((n, overs) => n + Object.values(overs ?? {}).reduce((m, balls) => m + (balls?.length ?? 0), 0), 0);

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

/** What the app's camera screen calls and reads (LiveStreamActivity). */
type CameraHooks = {
  __cscReplay?: (on: boolean, ribbon?: boolean) => void;
  __cscReplayAsked?: string;
  __cscMakeThumbnail?: () => void;
  __cscThumbnail?: string;
};

interface StreamOverlayProps {
  tv?: boolean;
  /** The ground's big screen (BigScreenPage): sound on, no buttons left on the picture. */
  bigScreen?: boolean;
  /** The big screen asks for these every few seconds, so a missed message doesn't matter. */
  commentaryOff?: boolean;
  screen?: ScreenSettings;
  /** Saves a choice made on the big screen itself. */
  onScreenChange?: (change: Partial<ScreenSettings>) => Promise<void>;
  /** The match to show, when it isn't in the address (OverlayChannel). */
  match?: { code: string; key: string };
  /** The catalogue (/stream-graphics) shows the real thing with a made-up match: no server, and it does what the page around it asks. */
  demo?: OverlayDemo;
  /** The preview in "Show on stream": the real match, but score and cards come only from the page around it, never from the live server. */
  trial?: boolean;
  /** Colours of the sponsors in that preview. */
  trialSponsorLook?: string;
}

/** Fills the big screen at the ground; a maiden over or "on a hat-trick" stays a ribbon. */
const isBigMilestone = (title: string) => !/maiden|^on a/i.test(title);

const StreamOverlay: React.FC<StreamOverlayProps> = ({ tv = false, bigScreen = false, commentaryOff: screenCommentaryOff, screen: screenProp, onScreenChange, match, demo, trial = false, trialSponsorLook = "" }) => {
  const params = useParams();
  const rawGameId = demo ? "" : match?.code ?? params.gameId ?? "";
  const gameId = normalizeGameId(rawGameId);
  const { search, state: routeState } = useLocation();
  const youtubeVideoId = tv ? new URLSearchParams(search).get("video") : null;
  const validYoutubeVideoId = youtubeVideoId && /^[a-zA-Z0-9_-]{11}$/.test(youtubeVideoId) ? youtubeVideoId : null;
  // The score and cards are already part of the video: don't show them twice.
  const graphicsInVideo = Boolean(validYoutubeVideoId) && new URLSearchParams(search).get("graphics") === "stream";
  const navigate = useNavigate();
  const urlOpts = useMemo<OverlayOptions>(() => {
    const q = new URLSearchParams(search);
    const scale = Math.min(2, Math.max(0.6, Number(q.get("scale")) || 1));
    return {
      x: percentParam(q.get("x")),
      y: percentParam(q.get("y")),
      preview: q.get("preview") === "1",
      top: q.get("pos") === "top",
      camera: q.get("camera") === "1",
      theme: parseOverlayTheme(q.get("theme")),
      bar: parseOverlayBar(q.get("bar")),
      scale,
      bg: parseOverlayBg(q.get("bg")),
      players: q.get("players") !== "0",
      layout: (["wide", "stacked"].includes(q.get("layout") ?? "")
        ? q.get("layout")
        : "auto") as "wide" | "stacked" | "auto",
      balls: q.get("balls") !== "0",
      cards: q.get("cards") !== "0",
      anim: q.get("anim") !== "0",
      sponsors: q.get("sponsors") !== "0",
      toss: q.get("toss") === "1",
      ads: q.get("ads") === "1",
      // TV view: fixed placement on the branded stage, a little bigger.
      ...(tv
        ? { x: null, y: null, preview: false, top: false, camera: false, theme: "", bar: "" as const, scale: 1.2, bg: TV_BASE, layout: "auto" as const, cards: true, anim: true, sponsors: true, toss: true, ads: true }
        : {}),
      // The preview shows what the scorer picks, not the automatic cards.
      ...(trial ? { cards: false } : {}),
    };
  }, [search, tv, trial]);

  // Editor preview (share sheet → "Adjust position & size"): the editor shows
  // this page in an iframe and sends new settings as the user drags, so the
  // bar moves instantly without reconnecting. Same-origin messages only.
  const [overrides, setOverrides] = useState<Partial<OverlayOptions>>({});
  useEffect(() => {
    if (!urlOpts.preview && !demo && !trial) return undefined;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as {
        type?: string;
        settings?: Partial<OverlayOptions>;
      } | null;
      if (data?.type === OVERLAY_PREVIEW_MESSAGE && data.settings)
        setOverrides(data.settings);
      if (trial && data?.type === OVERLAY_TRIAL_MESSAGE) {
        // Newer than the saved score, which may still be on its way.
        liveReceivedRef.current = true;
        setState(decodeScoreStateWire((data as unknown as OverlayTrialMessage).payload));
        return;
      }
      if ((!demo && !trial) || data?.type !== OVERLAY_DEMO_MESSAGE) return;
      const { scene: card, moment } = data as OverlayDemoMessage;
      // One thing at a time: an animation never waits for a card to go away.
      setManualScene(null);
      setMomentQueue(moment ? [{ id: ++momentIdRef.current, moment }] : []);
      if (card?.kind && card.kind !== "hide" && card.kind !== "replay") {
        setManualScene({ ...card, kind: card.kind, id: String(++momentIdRef.current), until: Date.now() + 3_600_000 });
      }
    };
    window.addEventListener("message", onMessage);
    window.parent?.postMessage(
      { type: OVERLAY_PREVIEW_READY },
      window.location.origin,
    );
    return () => window.removeEventListener("message", onMessage);
  }, [urlOpts.preview, demo, trial]);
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
    if (demo) return demo.state;
    if (trial) return null;
    try {
      const raw = gameId ? localStorage.getItem(cacheKeyFor(gameId)) : null;
      const parsed = raw ? (JSON.parse(raw) as ScoreState) : null;
      return parsed && Array.isArray(parsed.teams) ? parsed : null;
    } catch {
      return null;
    }
  });
  // The tournament's control panel: design and sponsor animations. Not in the
  // preview, which shows what is being tried.
  const [panelScreen, setPanelScreen] = useState<ScreenSettings | undefined>(screenProp);
  useEffect(() => {
    if (screenProp) setPanelScreen(screenProp);
  }, [screenProp]);
  const panelSet = trial ? undefined : panelScreen;
  const panelSetRef = useRef(panelSet);
  panelSetRef.current = panelSet;
  // A theme fixed in the link wins, then the control panel's, then the one the scorer picked.
  const themeId = opts.theme || panelSet?.theme || parseOverlayTheme(state?.overlayTheme);
  const barShape = opts.bar || panelSet?.bar || parseOverlayBar(state?.overlayBar) || DEFAULT_OVERLAY_BAR;
  const look = useMemo(() => overlayLook(themeId), [themeId]);
  const sponsorColours = useMemo(() => sponsorLook(panelSet?.sponsorLook ?? trialSponsorLook, look), [panelSet?.sponsorLook, trialSponsorLook, look]);
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    const vars = overlayLookVars(look);
    Object.entries(vars).forEach(([k, v]) => root.setProperty(k, v));
    return () => Object.keys(vars).forEach((k) => root.removeProperty(k));
  }, [look]);
  const [status, setStatus] = useState<LiveStatus | null>(null);
  const [tournamentName, setTournamentName] = useState(demo?.tournamentName ?? "");
  const [tournamentLogoUrl, setTournamentLogoUrl] = useState("");
  const tournamentShown = useMemo(() => ({ name: tournamentName, logoUrl: tournamentLogoUrl }), [tournamentName, tournamentLogoUrl]);
  const liveReceivedRef = useRef(false);

  // Private link check. Shown optimistically while checking (and if the
  // check can't reach the server); a missing or wrong key hides the score.
  const overlayKey = useMemo(() => match?.key ?? new URLSearchParams(search).get("key") ?? "", [match?.key, search]);
  const [keyValid, setKeyValid] = useState<boolean | null>(tv || demo || trial ? true : overlayKey ? null : false);
  useEffect(() => {
    if (tv || demo || trial) {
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
  }, [gameId, overlayKey, tv, demo, trial]);
  // Asks the server without a key: public and unlisted tournaments answer.
  const keyless = (tv && !overlayKey) || (trial && !overlayKey);

  // Card pushed by the scorer, until it expires.
  const [manualScene, setManualScene] = useState<{
    id: string;
    kind: Exclude<OverlaySceneKind, "hide">;
    next?: OverlayNextMatch;
    player?: OverlayPlayerPick;
    team?: string;
    players?: OverlayPlayerPick[];
    message?: OverlayMessage;
    noPhoto?: boolean;
    until: number;
  } | null>(null);
  // Career previews for the "player" and "compare" cards, loaded the first time one is shown.
  const [previews, setPreviews] = useState<Record<string, OverlayPlayerPreview> | null>(demo?.previews ?? null);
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
  const [squads, setSquads] = useState<Squad[]>(demo?.squads ?? []);
  // Tournament matches: team logos for the bar, by lower-case team name.
  const [logos, setLogos] = useState<Record<string, string>>({});
  // Tournament matches: the organizer's sponsors, main one first.
  const [sponsors, setSponsors] = useState<Sponsor[]>(demo?.sponsors ?? []);
  const [commentaryOff, setCommentaryOff] = useState(Boolean(screenCommentaryOff));
  /** When the control panel changed something: for a minute the saved answer may be older than that. */
  const commentarySwitchedRef = useRef(0);
  useEffect(() => {
    if (screenCommentaryOff !== undefined) setCommentaryOff(screenCommentaryOff);
  }, [screenCommentaryOff]);
  const sponsorsRef = useRef(sponsors);
  sponsorsRef.current = sponsors;
  // The sponsor playing now: on a four, six, wicket or drinks break by itself,
  // or started by the scorer. Several for the same thing take turns.
  const [sponsorPlay, setSponsorPlay] = useState<{ id: number; sponsor?: Sponsor; cue?: SponsorCue; detail?: string; plays: SponsorPlays } | null>(null);
  const [soundWanted, setSponsorSound] = useState(bigScreen || !tv);
  const plays = panelSet?.plays ?? "all";
  // "Only sound" is a choice for sound, whatever the switch for it says.
  const soundMayPlay = plays === "sound" || (plays !== "animation" && !panelSet?.soundOff);
  const sponsorSound = soundWanted && soundMayPlay;
  const sponsorTurnRef = useRef<Partial<Record<SponsorCue, number>>>({});
  const seenBreakRef = useRef("");
  const loadMatchRef = useRef<() => Promise<void>>(async () => undefined);
  const playSponsor = (sponsor: Sponsor | undefined, cue?: SponsorCue, detail?: string) => {
    // At the ground a four, six, wicket or break fills the screen also without a sponsor.
    const now = panelSetRef.current?.plays ?? "all";
    if (sponsor ? canPlaySponsor(sponsor, now) : cue && fillsAloneRef.current && hasScene(now)) setSponsorPlay({ id: ++momentIdRef.current, sponsor, cue, detail, plays: now });
  };
  /** The animation of a four, six, wicket or break belongs to these. */
  const hasScene = (of: SponsorPlays) => of === "all" || of === "animation";
  const fillsAloneRef = useRef(false);
  fillsAloneRef.current = bigScreen && !validYoutubeVideoId;
  const nextSponsorOf = (cue: SponsorCue): Sponsor | undefined => {
    const all = sponsorsOf(sponsorsRef.current, cue).filter((s) => canPlaySponsor(s, panelSetRef.current?.plays));
    const turn = sponsorTurnRef.current[cue] ?? 0;
    if (all.length) sponsorTurnRef.current[cue] = turn + 1;
    return all[turn % Math.max(all.length, 1)];
  };
  /** The big screen's own button: the next one of all sponsors. */
  const anyTurnRef = useRef(0);
  const playable = sponsors.filter((s) => canPlaySponsor(s, plays));
  const playNext = () => playSponsor(playable[anyTurnRef.current++ % Math.max(playable.length, 1)]);
  const [momentQueue, setMomentQueue] = useState<{ id: number; moment: Moment }[]>([]);
  const prevForMomentsRef = useRef<ScoreState | null>(null);
  const momentIdRef = useRef(0);
  const momentsOnRef = useRef(true);
  momentsOnRef.current = urlOpts.anim && !urlOpts.preview;
  const sponsorsPlayRef = useRef(true);
  // On the website only, for now: not in the apps, nor on their camera screen.
  const sponsorsAllowed = showsSponsorPlays() && !urlOpts.camera;
  sponsorsPlayRef.current = sponsorsAllowed && urlOpts.anim && urlOpts.sponsors && !urlOpts.preview && !graphicsInVideo;
  // Replay: the ribbon comes first, then a tag for as long as the phone that
  // films is showing its last seconds again.
  const [replayTag, setReplayTag] = useState(false);
  const showReplayRibbon = () =>
    setMomentQueue((q) => [{ id: ++momentIdRef.current, moment: { kind: "replay" } as Moment }, ...q.filter((x) => x.moment.kind !== "replay")]);
  const currentMoment = momentQueue[0];
  /** Only heard: the picture goes on as if nothing played. */
  const onlyHeard = sponsorPlay?.plays === "sound";
  useEffect(() => {
    // The rest waits until the sponsor is through.
    if (!currentMoment || (sponsorPlay && !onlyHeard)) return undefined;
    const timer = window.setTimeout(
      () => setMomentQueue((q) => q.slice(1)),
      MOMENT_MS[currentMoment.moment.kind],
    );
    return () => window.clearTimeout(timer);
  }, [currentMoment, sponsorPlay, onlyHeard]);

  // The bar's extra stat (projected score, partnership, last 5 overs, ...)
  // changes every few seconds.
  const [statTick, setStatTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStatTick((n) => n + 1), 7000);
    return () => window.clearInterval(timer);
  }, []);

  // Tournament matches: the tournament's upcoming matches, for the
  // "Upcoming matches" card. Fetched with the overlay key (works for private
  // tournaments too) and refreshed every minute and when a match finishes. TV
  // view has no key: it asks only when the scorer puts that card up, and the
  // server answers unless the tournament is private.
  const [fixturesData, setFixturesData] = useState<LiveFixturesResponse | null>(demo?.fixtures ?? null);
  const upcoming = useMemo(() => upcomingMatches(fixturesData), [fixturesData]);
  const wantTvFixtures = keyless && manualScene?.kind === "fixtures";
  const finishedFlag = Boolean(state?.winningTeam);
  useEffect(() => {
    if (!gameId || !isTournamentCode(gameId) || keyValid === false) return undefined;
    if (keyless ? !wantTvFixtures : !overlayKey) return undefined;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `${API_ROOT_URL}/api/v1/live/${encodeURIComponent(gameId)}/fixtures${keyless ? "" : `?key=${encodeURIComponent(overlayKey)}`}`,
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
  }, [gameId, overlayKey, keyValid, finishedFlag, keyless, wantTvFixtures]);

  // Points table, leaders and toss: asked for each time the scorer puts one
  // of those cards up (the last answer shows meanwhile).
  const [tournamentStats, setTournamentStats] = useState<OverlayTournamentStats | null>(demo?.stats ?? null);
  const statsSceneId = needsTournamentStats(manualScene?.kind) ? manualScene?.id : undefined;
  useEffect(() => {
    if (!statsSceneId || !gameId || !isTournamentCode(gameId)) return undefined;
    let cancelled = false;
    fetch(`${API_ROOT_URL}/api/v1/live/${encodeURIComponent(gameId)}/tournament-stats${keyless ? "" : `?key=${encodeURIComponent(overlayKey)}`}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: OverlayTournamentStats | null) => {
        if (!cancelled && Array.isArray(data?.points)) setTournamentStats(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [statsSceneId, gameId, overlayKey, keyless]);

  const socket = useMemo(() => (demo || trial ? null : new WebSocketService()), [demo, trial]);
  useEffect(() => () => socket?.close(), [socket]);

  useEffect(() => {
    if (!gameId || !socket) return undefined;
    const inningsKeeper = createInningsKeeper();
    const onScore = (data: unknown) => {
      try {
        const payload = inningsKeeper.fill(
          (typeof data === "string" ? JSON.parse(data) : data) as ScoreStateWirePayload,
        );
        if (!payload) {
          // About finished innings we never got: joining again brings everything.
          socket.send(SocketIOClientEvents.GAME_JOIN, gameId);
          return;
        }
        const next = decodeScoreStateWire(payload) as ScoreState;
        // The next ball is bowled: whatever still plays stops at once, sound too,
        // and "Drinks break" or another message is over. What this ball brings starts below.
        const before = prevForMomentsRef.current;
        if (before && ballsIn(before) !== ballsIn(next)) {
          setSponsorPlay(null);
          setMomentQueue([]);
          setManualScene((s) => (s?.kind === "message" ? null : s));
        }
        let found = momentsOnRef.current ? sortMoments(detectMoments(prevForMomentsRef.current, next)) : [];
        prevForMomentsRef.current = next;
        if (sponsorsPlayRef.current) {
          const now = panelSetRef.current?.plays ?? "all";
          // Its sponsor plays instead of the ribbon. The last one when several balls arrive together.
          const hit = [...found].reverse().find((m) => (SPONSOR_CUES as readonly string[]).includes(m.kind) && !panelSetRef.current?.autoOff.includes(m.kind as SponsorCue) && ((fillsAloneRef.current && hasScene(now)) || sponsorsOf(sponsorsRef.current, m.kind as SponsorCue).some((s) => canPlaySponsor(s, now))));
          if (hit && (hit.kind === "four" || hit.kind === "six" || hit.kind === "wicket")) {
            const words = hit.kind === "wicket" ? [hit.batter, hit.how] : [hit.batter, hit.batterLine];
            playSponsor(nextSponsorOf(hit.kind), hit.kind, words.filter(Boolean).join(" "));
            if (now !== "sound") found = found.filter((m) => m !== hit);
          }
        }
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
          setSponsorPlay(null);
          setDismissedAuto(autoKeyRef.current);
          return;
        }
        if (p.kind === "commentary") {
          commentarySwitchedRef.current = Date.now();
          setCommentaryOff(Boolean(p.off));
          return;
        }
        if (p.kind === "screen") {
          commentarySwitchedRef.current = Date.now();
          setPanelScreen(readScreenSettings(p.screen));
          return;
        }
        if (!sponsorsAllowed && (p.kind === "sponsor" || p.kind === "crease")) return;
        if (p.kind === "sponsor") {
          if (graphicsInVideo) return;
          if (p.cue && SPONSOR_CUES.includes(p.cue)) {
            playSponsor(nextSponsorOf(p.cue), p.cue);
            return;
          }
          const find = () => sponsorsRef.current.find((s) => s.id === p.sponsor);
          if (find()) playSponsor(find());
          // Added a moment ago: ask for the list first.
          else void loadMatchRef.current().then(() => playSponsor(find()));
          return;
        }
        // The same break again after a reconnect doesn't play its sponsor again.
        if (p.message?.cue === "drinks" && sponsorsPlayRef.current && !panelSetRef.current?.autoOff.includes("drinks") && seenBreakRef.current !== p.id) {
          seenBreakRef.current = p.id ?? "";
          playSponsor(nextSponsorOf("drinks"), "drinks");
        }
        if (p.kind === "replay") {
          if (tv) return;
          // The camera screen looks for this (LiveStreamActivity).
          (window as unknown as { __cscReplayAsked?: string }).__cscReplayAsked = p.id || String(Date.now());
          if (momentsOnRef.current) showReplayRibbon();
          return;
        }
        if (p.kind === "compare" && (p.players?.length ?? 0) < 2) return;
        setManualScene({
          id: p.id || String(Date.now()),
          kind: p.kind,
          next: p.next,
          player: p.player,
          team: p.team,
          players: p.players,
          noPhoto: p.noPhoto === true,
          message: p.message,
          until: Date.now() + Math.max(Number(p.remainingMs) || 0, 0),
        });
      } catch {
        // ignore
      }
    };
    socket.startListening(SocketIOServerEvents.GAME_SCORE_UPDATED, onScore);
    socket.startListening(SocketIOServerEvents.GAME_STATUS, onStatus);
    socket.startListening(SocketIOServerEvents.OVERLAY_SCENE, onScene);
    socket.sendOnEveryConnect(SocketIOClientEvents.KEEPS_INNINGS, gameId);
    socket.sendOnEveryConnect(SocketIOClientEvents.GAME_JOIN, gameId);
    return () => {
      socket.stopListening(SocketIOServerEvents.GAME_SCORE_UPDATED, onScore);
      socket.stopListening(SocketIOServerEvents.GAME_STATUS, onStatus);
      socket.stopListening(SocketIOServerEvents.OVERLAY_SCENE, onScene);
    };
  }, [gameId, socket, tv, graphicsInVideo, sponsorsAllowed]);

  // Tournament codes: also load the saved score / result from the public
  // API, so the bar has something to show while the scorer is offline.
  useEffect(() => {
    if (!gameId || !isTournamentCode(gameId)) return undefined;
    let cancelled = false;
    const load = async (fresh = false) => {
      try {
        const res = await fetch(
          `${API_ROOT_URL}/api/v1/live/${encodeURIComponent(gameId)}`,
          fresh ? { cache: "no-store" } : undefined,
        );
        if (!res.ok) return;
        const { match } = (await res.json()) as { match?: PublicLiveMatch };
        if (cancelled || !match) return;
        setTournamentName(match.tournamentName || "");
        setTournamentLogoUrl(resolveApiMediaUrl(match.tournamentLogoUrl || ""));
        sponsorsRef.current = readSponsors(match.sponsors);
        setSponsors(sponsorsRef.current);
        if (Date.now() - commentarySwitchedRef.current > 60_000) {
          setCommentaryOff(Boolean(match.commentaryOff));
          setPanelScreen(readScreenSettings(match.screen));
        }
        setLogos(
          Object.fromEntries(
            [match.team1, match.team2].filter((t) => t?.name && t.logoUrl).map((t) => [t!.name.trim().toLowerCase(), t!.logoUrl!]),
          ),
        );
        setSquads(
          [match.team1, match.team2]
            .filter((t): t is { name: string; players?: SquadPlayer[] } => Boolean(t?.name))
            .map((t) => ({ name: t.name, players: t.players ?? [] })),
        );
        const snap = match.snapshot as ScoreState | null;
        if (snap && Array.isArray(snap.teams) && !liveReceivedRef.current)
          // The saved score has no theme or bar shape: keep the ones the scorer picked.
          setState((prev) => ({
            ...snap,
            overlayTheme: snap.overlayTheme ?? prev?.overlayTheme,
            overlayBar: snap.overlayBar ?? prev?.overlayBar,
          }));
      } catch {
        // offline: live socket / cached score still apply
      }
    };
    load();
    loadMatchRef.current = () => load(true);
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      // While the score comes in live, only now and then: a sponsor may have been added.
      if (!liveReceivedRef.current || ticks % 6 === 0) load();
    }, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [gameId]);

  // Called by the camera screen: a replay starts (with the ribbon when it was
  // started on that phone) or ends; and a thumbnail for the YouTube live stream.
  const thumbnailRef = useRef<() => ThumbnailInfo>(() => ({ team1: "", team2: "" }));
  thumbnailRef.current = () => ({
    team1: state?.teams?.[0] ?? "",
    team2: state?.teams?.[1] ?? "",
    logo1: logos[(state?.teams?.[0] ?? "").trim().toLowerCase()],
    logo2: logos[(state?.teams?.[1] ?? "").trim().toLowerCase()],
    title: tournamentName,
    theme: themeId,
  });
  useEffect(() => {
    if (tv) return undefined;
    const w = window as unknown as CameraHooks;
    w.__cscReplay = (on, ribbon) => {
      setReplayTag(on);
      if (on && ribbon) showReplayRibbon();
    };
    w.__cscMakeThumbnail = () => {
      w.__cscThumbnail = "";
      import("../utils/streamThumbnail")
        .then((m) => m.drawThumbnail(thumbnailRef.current()))
        .then((canvas) => {
          w.__cscThumbnail = canvas.toDataURL("image/jpeg", 0.88);
        })
        .catch(() => undefined);
    };
    return () => {
      delete w.__cscReplay;
      delete w.__cscMakeThumbnail;
      delete w.__cscThumbnail;
      delete w.__cscReplayAsked;
    };
  }, [tv]);

  // The app's "Go live" camera screen reads this to tell the person filming
  // whether the score is coming through (LiveStreamActivity).
  useEffect(() => {
    if (tv) return undefined;
    const w = window as unknown as { __cscOverlay?: unknown };
    w.__cscOverlay = {
      valid: keyValid !== false,
      status: status ?? "connecting",
      score: state ? `${state.score ?? 0}/${state.wickets ?? 0}` : "",
      overs: state ? `${state.currentOver ?? 0}.${state.currentBallOfOver ?? 0}` : "",
      // Going live with a YouTube account (YouTubeLive.java): the title it
      // suggests, and whether it's offered. Stays off until Google has
      // approved the app for it, and needs no new app version to turn on.
      title: state?.teams?.[0] && state.teams[1] ? [`${state.teams[0]} vs ${state.teams[1]}`, tournamentName].filter(Boolean).join(" · ") : "",
      youtube: process.env.REACT_APP_YOUTUBE_SIGN_IN === "true",
    };
    return () => {
      delete w.__cscOverlay;
    };
  }, [tv, keyValid, status, state, tournamentName]);

  const previewTeams = (state?.teams ?? []).slice(0, 2).join("|");
  const wantPreviews = (manualScene?.kind === "player" || manualScene?.kind === "compare") && previews === null;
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
  const screenSize = useViewportSize(!tv);
  useFixedPageScale(!tv);
  const edges = useSafeInsets(tv);
  const viewport = tv && rotated ? { w: screenSize.h, h: screenSize.w } : screenSize;
  // Turned by a quarter: the phone's top (island) is the stage's left side.
  const insets = tv && rotated ? { top: edges.right, right: edges.bottom, bottom: edges.left, left: edges.top } : edges;
  /** Width between the island and the home bar. */
  const usableW = viewport.w - insets.left - insets.right;
  const tvTop = TV_TOP - TV_EDGE + Math.max(insets.top, TV_EDGE);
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
  const restBarHRef = useRef(barH);
  // The score bar alone (without a moment panel above/below it), so a moment
  // can grow away from the bar instead of shifting it.
  const [barOnlyRef, barOnlyH] = useMeasuredHeight();
  // The card, which sits next to the bar.
  const [tvCardRef, tvCardH] = useMeasuredHeight();
  // Landscape frames (OBS 16:9, 4:3) get one wide bar; portrait and square
  // frames (phone streams, Shorts, 1:1) get a stacked card that fits the width.
  const stacked =
    opts.layout === "stacked" ||
    (opts.layout === "auto" && viewport.w / viewport.h < 1.25);
  // The editor preview shows a sample match until real scoring starts.
  const shownState = state ?? (urlOpts.preview ? SAMPLE_STATE : null);
  const autoKey = shownState && opts.cards && !urlOpts.preview ? autoSceneKey(shownState) : null;
  autoKeyRef.current = autoKey;
  // The ground's big screen without the score: only what is put up by hand, and sponsors.
  const scoreHidden = bigScreen && Boolean(panelSet?.scoreOff) && Boolean(shownState);
  const autoScene: SceneKind | "bar" =
    !scoreHidden && autoKey && autoKey !== dismissedAuto ? (autoKey.split(":")[0] as SceneKind) : "bar";
  // TV view: the last ball in words above the score bar, and the voice.
  const [commentaryLang, setCommentaryLang] = useCommentaryLang();
  // It waits while a sponsor's sound plays, then goes on with the ball.
  const heardStateRef = useRef(state);
  const sponsorHeard = Boolean(sponsorPlay) && sponsorPlay?.plays !== "animation" && sponsorSound && hasSponsorSound(sponsorPlay?.sponsor ? [sponsorPlay.sponsor] : []);
  if (!sponsorHeard) heardStateRef.current = state;
  const commentator = useCommentator(tv ? heardStateRef.current : null, "", commentaryLang);
  const { on: speaking, stop: stopSpeaking } = commentator;
  useEffect(() => {
    if (commentaryOff && speaking) stopSpeaking();
  }, [commentaryOff, speaking, stopSpeaking]);
  const tvItems = tv && !commentaryOff && state && !state.winningTeam ? liveItems(state, commentaryLang) : [];
  const tvLine = tvItems.length ? lineText(tvItems[tvItems.length - 1], commentaryLang) : "";
  const showToss = autoScene === "pre" && opts.toss && Boolean(shownState && hasToss(shownState));
  // Before the first ball and after the result, tournament streams take turns
  // between that card and the upcoming matches (about 20s each).
  const rotateFixtures =
    (autoScene === "pre" || autoScene === "result") && !showToss && upcoming.length > 0 && statTick % 6 >= 3;
  const autoOrBar: SceneKind | "bar" = rotateFixtures ? "fixtures" : autoScene;
  // Tournament cards wait for their figures, and upcoming matches in TV view for the list (never for a private
  // tournament); until then the bar stays on its own.
  const scene: SceneKind | "bar" =
    manualScene && !(manualScene.kind === "sponsors" && !sponsors.length) && !(wantTvFixtures && !fixturesData) && !(statsSceneId && !tournamentStats) ? manualScene.kind : manualScene ? "bar" : autoOrBar;
  // A sponsor fills the big screen and TV view above the score bar. On a stream,
  // and beside a video (nothing may cover it), it is a card like the others.
  const showingSponsor = Boolean(sponsorPlay && !onlyHeard && shownState) && keyValid !== false && !graphicsInVideo;
  const sponsorFills = showingSponsor && tv && !validYoutubeVideoId;
  const showingCard = Boolean(shownState) && (showingSponsor ? !sponsorFills : scene !== "bar");
  // TV view with a video: video, bar and card each get their own area.
  const videoLayout =
    tv && validYoutubeVideoId
      ? tvVideoLayout({
          width: usableW,
          height: viewport.h,
          top: tvTop - TV_EDGE,
          bottom: insets.bottom,
          stacked,
          barWidth: stacked ? STACKED_W : WIDE_W,
          barHeight: graphicsInVideo ? 0 : barOnlyH,
          hasCard: showingCard && !graphicsInVideo,
        })
      : null;
  // A card beside a video is a narrow column, so it uses the upright design.
  const cardStacked = stacked || Boolean(videoLayout);
  // TV view keeps the score bar on screen and opens the card above it, except
  // on short screens (a phone held sideways), where the card needs the room.
  const tvBarHidden = tv && !videoLayout && showingCard && viewport.h < 560;
  const designW = stacked ? STACKED_W : WIDE_W;
  const placed = opts.x !== null || opts.y !== null;
  // On a stream, unless the streamer moved or resized it, the bar is a strip
  // across the bottom (or top) edge of the picture, like a sports channel's.
  const unmoved = !tv && !stacked && !placed && opts.scale === 1;
  // Upright video from the app: a small bar, this far from the bottom.
  const cameraUpright = opts.camera && !tv && stacked && !placed;
  const cameraBottom = cameraUpright ? Math.round(viewport.h * CAMERA_BOTTOM) : 0;
  // The other shapes float a little above the edge, almost as wide.
  const flush = unmoved && barShape === "strip";
  // Everything inside is laid out in fixed design pixels and then scaled as
  // one piece, so the bar never changes size between balls and looks the
  // same at 720p, 1080p, 4K or on a phone-sized source.
  // Wide: the full width, or 80% when moved. Stacked: fills ~92% of a portrait width.
  const fit = (usableW * 0.96) / designW;
  const base = stacked ? (usableW * 0.92) / designW : usableW / 1920;
  const tvRoom = Math.max(viewport.h - tvTop - insets.bottom - 2 * Math.round(Math.min(viewport.w, viewport.h) * 0.025), 100);
  const scale = videoLayout
    ? // A moment (FOUR, WICKET, ...) on a wide screen takes the bar's place, so
      // it's fitted to the bar's height instead of growing over the video.
      stacked
      ? videoLayout.bar.scale
      : Math.min(videoLayout.bar.scale, (barOnlyH * videoLayout.bar.scale) / Math.max(barH, 1))
    : tv
    ? // Never narrower than ~760px where the screen has the room, so the names
      // stay readable on small landscape screens.
      Math.min(Math.max(base * opts.scale, TV_BAR_MIN_W / designW), fit, tvRoom / Math.max(barH, 1))
    : flush
    ? viewport.w / WIDE_W
    : unmoved
    ? fit
    : Math.min(stacked ? base * opts.scale : ((viewport.w * 0.8) / WIDE_W) * opts.scale, fit);

  const dark = !look.light;
  const ink = dark ? "#ffffff" : "#0c2a1f";
  const sub = dark ? "rgba(255,255,255,0.72)" : "rgba(12,42,31,0.68)";
  const panel = look.panel;
  const strip = dark ? "rgba(255,255,255,0.08)" : "rgba(12,42,31,0.06)";
  const line = dark ? "rgba(255,255,255,0.12)" : "rgba(12,42,31,0.12)";
  const { accent, hi: gold, hiInk: goldInk, hiBar: goldBar, onHi } = look;
  const band = dark ? "rgba(0,0,0,0.32)" : "rgba(12,42,31,0.07)";

  const margin = Math.round(Math.min(viewport.w, viewport.h) * 0.025);
  /** What fills the screen stops above the score bar. */
  const fillHeight = scoreHidden ? viewport.h : Math.max(viewport.h - Math.max(margin, 14) - insets.bottom - barOnlyH * scale - 10, 120);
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
  const barOnTop = placed ? (opts.y ?? 100) < 50 : (opts.top && !cameraUpright) || Boolean(videoLayout && stacked);
  const anyMoment = Boolean(currentMoment) && !showingCard && !showingSponsor && Boolean(shownState) && keyValid !== false;
  // At the ground a fifty, hundred or hat-trick fills the screen in place of its ribbon.
  const bigMilestone =
    bigScreen && anyMoment && !validYoutubeVideoId && currentMoment?.moment.kind === "milestone" && isBigMilestone(currentMoment.moment.title) ? { id: currentMoment.id, ...currentMoment.moment } : null;
  const showingMoment = anyMoment && !bigMilestone;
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
  // TV view: the card the scorer (or the match itself) put up, a compact panel
  // just under half the screen wide, centred above the score bar. With a
  // video it goes in its own area next to the video.
  const tvCardPanel = (content: React.ReactNode) => {
    const cardW = cardStacked ? STACKED_W : CARD_W;
    const gap = 12;
    const below = Math.max(margin, 14) + (tvBarHidden || scoreHidden ? 0 : barH * scale + gap);
    const area = videoLayout?.card;
    const room = area ? area.height : Math.max(viewport.h - tvTop - insets.bottom - below - gap, 100);
    // The ground's big screen is read from far away: as big as fits.
    const width = area ? area.width : Math.min(usableW * 0.92, Math.max(usableW * (bigScreen ? 0.8 : 0.46), TV_CARD_MIN_W));
    const cardScale = Math.min(width / cardW, room / Math.max(tvCardH, 1), bigScreen ? 3 : 1.6);
    const w = cardW * cardScale;
    const h = tvCardH * cardScale;
    const lift = Math.max((room - h) / 2, 0);
    return (
      <div
        data-testid="tv-card"
        style={{
          position: "fixed",
          ...(area
            ? { left: insets.left + area.left + (area.width - w) / 2, top: area.top + (stacked ? 0 : lift) }
            : {
                left: insets.left + (usableW - w) / 2,
                bottom: below + lift + insets.bottom,
              }),
          width: w,
          height: h,
          pointerEvents: "none",
        }}
      >
        <div
          ref={tvCardRef}
          style={{
            width: cardW,
            transform: `scale(${cardScale})`,
            transformOrigin: "top left",
            fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            fontVariantNumeric: "tabular-nums",
            color: ink,
          }}
        >
          {content}
        </div>
      </div>
    );
  };
  // The big screen's sponsor banner, once the organizer moved or resized it, or hid the score it sits next to.
  const ownBanner = bigScreen && !validYoutubeVideoId && Boolean(panelSet && (panelSet.bannerOff || panelSet.bannerPlace || panelSet.bannerSize !== 100 || scoreHidden));
  const bannerSponsor = ownBanner && !panelSet?.bannerOff && shownState && !showingCard && !showingSponsor && !bigMilestone ? sponsors[Math.floor(statTick / 2) % Math.max(sponsors.length, 1)] : undefined;
  // In the middle, or without the score when no place was chosen, the sponsor
  // fills everything (above the score, when that is on). In a corner or at an
  // edge it is a small banner.
  const boardSponsor = panelSet?.bannerPlace === "center" || (scoreHidden && !panelSet?.bannerPlace) ? bannerSponsor : undefined;
  // Above the commentary line too; a ribbon that comes and goes doesn't move it.
  if (!showingMoment) restBarHRef.current = barH;
  const bannerFloor = scoreHidden ? viewport.h - margin - insets.bottom : viewport.h - Math.max(margin, 14) - insets.bottom - restBarHRef.current * scale - 10;
  const bannerInMiddle = Boolean(bannerSponsor) && (panelSet?.bannerPlace === "top" || panelSet?.bannerPlace === "center");
  const heard = onlyHeard && sponsorPlay?.sponsor ? (
    <SponsorSound key={sponsorPlay.id} sponsor={sponsorPlay.sponsor} sound={opts.ads && sponsorSound} onDone={() => setSponsorPlay(null)} />
  ) : null;
  const switchScore = () => {
    if (!panelSet || !onScreenChange) return;
    const before = panelSet;
    commentarySwitchedRef.current = Date.now();
    setPanelScreen({ ...before, scoreOff: !before.scoreOff });
    onScreenChange({ scoreOff: !before.scoreOff }).catch(() => setPanelScreen(before));
  };
  const frame = (children: React.ReactNode, tvCardContent?: React.ReactNode) => (
    <TournamentLogo.Provider value={tournamentShown}>
      <SponsorLookContext.Provider value={sponsorColours}>{drawFrame(children, tvCardContent)}</SponsorLookContext.Provider>
    </TournamentLogo.Provider>
  );
  const drawFrame = (children: React.ReactNode, tvCardContent?: React.ReactNode) => {
    if (!tv)
      return (
        <>
          {barFrame(children)}
          {heard}
        </>
      );
    const stage = (
      <>
        <Helmet>
          <title>{`${tvTitle} · TV view`}</title>
          <meta name="robots" content="noindex,nofollow" />
        </Helmet>
        <TvBackdrop
          title={tvTitle}
          subtitle={tournamentName}
          state={!shownState ? "waiting" : shownState.winningTeam ? "result" : "live"}
          rotated={rotated}
          insets={insets}
          canFullscreen={canFullscreen}
          onClose={bigScreen ? undefined : closeTv}
          fadeButtons={bigScreen}
          covered={sponsorFills || Boolean(bigMilestone) || Boolean(boardSponsor)}
          sponsorSound={
            !bigScreen && !graphicsInVideo && soundMayPlay && hasSponsorSound(sponsors)
              ? {
                  on: sponsorSound,
                  toggle: () => {
                    unlockSponsorSound();
                    setSponsorSound((on) => !on);
                  },
                }
              : undefined
          }
          onRotate={() => setRotated((r) => !r)}
          onFullscreen={toggleFullscreen}
          lang={commentaryOff ? undefined : { hindi: commentaryLang === "hi", toggle: () => setCommentaryLang(commentaryLang === "hi" ? "en" : "hi") }}
          listen={commentator.available && !commentaryOff ? { on: commentator.on, toggle: commentator.on ? commentator.stop : commentator.start } : undefined}
          quiet={showingCard || Boolean(videoLayout) || bannerInMiddle}
          compact={viewport.w < 520}
          hasVideo={Boolean(videoLayout)}
        />
        {videoLayout && (
          <iframe
            title="Live match video"
            data-testid="tv-live-video"
            // fs=0: YouTube's own full screen would show the video without
            // the score (unless the score is part of the video); the page's
            // Full screen button keeps both.
            src={`https://www.youtube-nocookie.com/embed/${validYoutubeVideoId}?autoplay=1&mute=1&playsinline=1&rel=0&fs=${graphicsInVideo ? 1 : 0}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            style={{
              position: "fixed",
              ...videoLayout.video,
              left: insets.left + videoLayout.video.left,
              border: 0,
              borderRadius: stacked ? 0 : 10,
              background: "#000",
              transition: "left 350ms ease, top 350ms ease, width 350ms ease, height 350ms ease",
            }}
          />
        )}
        {/* Under the score bar: its ribbons (new batter, maiden over) come up over the board. */}
        {boardSponsor && (
          <SponsorBoard sponsor={boardSponsor} width={viewport.w} height={scoreHidden ? viewport.h : Math.max(bannerFloor, 120)} buttons={tvTop} files={panelSet?.plays !== "animation"} softEdge={!scoreHidden} />
        )}
        {!graphicsInVideo && !scoreHidden && barFrame(children)}
        {heard}
        {bannerSponsor && !boardSponsor && panelSet && (
          <SponsorBanner
            sponsor={bannerSponsor}
            place={panelSet.bannerPlace}
            size={panelSet.bannerSize}
            width={TILE_ON_BIG_SCREEN * Math.min(usableW, viewport.h * 1.78)}
            room={{ left: insets.left + margin, top: tvTop, width: usableW - 2 * margin, height: Math.max(bannerFloor - tvTop, 60) }}
          />
        )}
        {!graphicsInVideo && tvCardContent && tvCardPanel(tvCardContent)}
        {bigMilestone && (
          <div key={`big-${bigMilestone.id}`} style={{ position: "fixed", left: 0, top: 0, width: viewport.w, height: fillHeight, pointerEvents: "none", fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
            <style>{SCENE_KEYFRAMES}</style>
            <BigMoment cue="milestone" word={bigMilestone.title.toUpperCase()} detail={[bigMilestone.name, bigMilestone.detail].filter(Boolean).join(" ")} width={viewport.w} height={fillHeight} />
          </div>
        )}
        {sponsorFills && sponsorPlay && (
          <div style={{ position: "fixed", left: 0, top: 0, pointerEvents: "none", fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
            <SponsorBreak
              key={sponsorPlay.id}
              {...sponsorPlay}
              width={viewport.w}
              height={fillHeight}
              moving
              sound={sponsorSound}
              onDone={() => setSponsorPlay(null)}
            />
          </div>
        )}
        {bigScreen && shownState && (
          <BigScreenButtons
            onPlay={playable.length && sponsorsAllowed ? playNext : undefined}
            playing={Boolean(sponsorPlay)}
            onStop={() => setSponsorPlay(null)}
            scoreOff={scoreHidden}
            onScore={panelSet && onScreenChange ? switchScore : undefined}
            // Narrow screens: under the other buttons.
            top={Math.max(insets.top, TV_EDGE) + (usableW < 700 ? 46 : 0)}
            left={Math.max(insets.left, 14)}
          />
        )}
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
              left: insets.left,
              right: insets.right,
              // TV view: stay clear of the island and the home bar.
              [barOnTop ? "top" : "bottom"]:
                videoLayout
                  ? stacked
                    ? videoLayout.bar.top
                    : 14 + insets.bottom
                  : tv
                    ? Math.max(margin, 14) + insets.bottom
                    : flush
                    ? 0
                    : cameraBottom || margin,
              display: "flex",
              justifyContent: "center",
              pointerEvents: "none",
            }
      }
    >
      <Helmet>
        {!tv && <title>Live score overlay</title>}
        <meta name="robots" content="noindex,nofollow" />
        <style>{LOOK_KEYFRAMES}</style>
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
            : barOnTop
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
      {replayTag && (
        <div
          data-testid="replay-tag"
          style={{
            position: "fixed",
            top: cameraUpright ? "11%" : "4%",
            left: cameraUpright ? "4%" : "3%",
            display: "flex",
            alignItems: "center",
            gap: "0.4em",
            padding: "0.3em 0.9em",
            fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            fontSize: Math.max(viewport.w * 0.022, 14),
            fontWeight: 900,
            letterSpacing: "0.08em",
            background: goldBar,
            color: onHi,
            boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
            animation: CARD_IN,
          }}
        >
          REPLAY
        </div>
      )}
    </div>
  );

  if (keyValid === false) {
    return frame(
      <div
        style={{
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
  const test = testHeader(shownState);
  const inningsBalls = test ? 0 : totalBalls || Math.round(targetOvers * ballsPerOver);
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
  // The wide bar has room for a few words only, with the rates under them.
  let chaseLine = "";
  let chaseRates = "";
  if (winningTeam) {
    try {
      statusLine =
        getWinningSummaryFromSnapshot(shownState, winningTeam).resultText || "";
    } catch {
      statusLine = "";
    }
    if (!statusLine)
      statusLine = winningTeam === "Tied" ? "Match tied" : hasWinner(winningTeam) ? `${winningTeam} won` : winningTeam;
  } else if (test) {
    // Lead, trail or runs needed over all innings; the wide bar has the day under it.
    statusLine = [test.day, test.situation].filter(Boolean).join(" · ");
    // "Lead by 45": the wide bar has room for a few words.
    const where = testSituation(shownState);
    if (where) {
      chaseLine = where.kind === "need" ? `Need ${where.runs} to win` : where.kind === "level" ? "Scores level" : `${where.kind === "lead" ? "Lead" : "Trail"} by ${where.runs}`;
      chaseRates = test.day;
    }
  } else if (targetScore) {
    const need = Math.max(targetScore - score, 0);
    const left = Math.max(inningsBalls - ballsBowled, 0);
    const rrr = left > 0 ? ((need * ballsPerOver) / left).toFixed(2) : "-";
    statusLine = inningsBalls
      ? `${battingTeam} need ${need} run${need === 1 ? "" : "s"} from ${left} ball${left === 1 ? "" : "s"} · RRR ${rrr}`
      : `Target ${targetScore}${methodSuffix(shownState)}`;
    if (inningsBalls) {
      chaseLine = `Need ${need} off ${left}`;
      chaseRates = `RRR ${rrr}${ballsBowled ? ` · CRR ${((score * ballsPerOver) / ballsBowled).toFixed(2)}` : ""}`;
    }
  } else if (ballsBowled > 0) {
    statusLine = `CRR ${((score * ballsPerOver) / ballsBowled).toFixed(2)}`;
  } else {
    statusLine = `${teams[0]} vs ${teams[1]}`;
  }
  // On the wide bar this goes in the line under it: added to the main line it
  // made that text smaller every time the scorer's internet dropped.
  const reconnecting = status === "scorer_offline" && !winningTeam;
  const mainLine = chaseLine || statusLine;
  if (reconnecting) statusLine = `${statusLine} · scorer reconnecting`;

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

  const teamLogo = (name: string, size: number) => {
    const src = logos[(name || "").trim().toLowerCase()];
    return src ? (
      <img
        src={src.startsWith("http") ? src : `${API_ROOT_URL}${src}`}
        alt=""
        style={{ width: size, height: size, flex: "none", borderRadius: "50%", objectFit: "cover", background: "#fff", border: `2px solid ${onHi}`, boxSizing: "border-box" }}
      />
    ) : null;
  };
  const teamBlock = (width: number | string, height: number, shape?: React.CSSProperties) => (
    <div
      style={{
        width,
        height,
        flex: "none",
        background: goldBar,
        color: onHi,
        padding: "0 32px 0 20px",
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        gap: 10,
        // Slanted right edge, like a TV graphic.
        clipPath: cutRight(20),
        ...shape,
      }}
    >
      {teamLogo(battingTeam, 50)}
      <div style={{ minWidth: 0 }}>
        <Fit as="div" style={{ fontSize: 25, fontWeight: 900, letterSpacing: "0.02em", lineHeight: 1.1 }}>
          {(battingTeam || "").toUpperCase()}
        </Fit>
        <Fit as="div" style={{ fontSize: 14, fontWeight: 800, opacity: 0.75, letterSpacing: "0.04em" }}>
          v {(bowlingTeam || "").toUpperCase()}
        </Fit>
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
      <Fit
        style={{
          fontSize: 17,
          fontWeight: 900,
          letterSpacing: "0.04em",
          color: goldInk,
          padding: "5px 10px",
          borderRadius: 8,
          background: band,
          border: `1px solid ${line}`,
          textTransform: "uppercase",
        }}
      >
        {oversText}
      </Fit>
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
          <Fit style={{ flex: 1, textTransform: "uppercase", letterSpacing: "0.01em" }}>
            {barName(b.name)}
            {b.onStrike ? " *" : ""}
          </Fit>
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
      <Fit style={{ height: 26, fontSize: 20, fontWeight: 900, color: ink, textTransform: "uppercase" }}>
        {barName(bowlerName)}
      </Fit>
      <Fit
        style={{
          height: 22,
          fontSize: 17,
          fontWeight: 800,
          color: goldInk,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {bowlerFigures}
      </Fit>
    </div>
  );

  const ballsBlock = (width: number | string, oneLine = false, noLabel = false) => {
    const count = visibleSlots.length + (hiddenBalls ? 1 : 0);
    // 6 circles at full size; 7–8 shrink so the column never grows.
    const size = oneLine ? 28 : count <= 6 ? 36 : count === 7 ? 32 : 28;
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
          ...(oneLine ? { alignItems: "center", gap: 12 } : { flexDirection: "column", justifyContent: "center", gap: 6 }),
        }}
      >
        {!noLabel && <span style={{ ...smallCaps, whiteSpace: "nowrap" }}>{overLabel}</span>}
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
    if (isRevisedTarget(shownState)) extraStats.push(`Target ${targetScore}${methodSuffix(shownState)}`);
    // Wide chases show both rates already.
    if (test) {
      if (testSituation(shownState)) extraStats.push(test.scores);
      extraStats.push(`CRR ${crr.toFixed(2)}`);
    } else if (targetScore) {
      if (stacked || !inningsBalls) extraStats.push(`CRR ${crr.toFixed(2)}`);
    } else if (inningsBalls > ballsBowled) {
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
  const underMainLine = reconnecting ? "Scorer reconnecting" : extraStat;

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
      <Fit style={{ flex: 1, color: winningTeam || targetScore ? ink : sub }}>
        {statusLine}
      </Fit>
      {extraStat && (
        <Fit
          key={extraStat}
          data-testid="overlay-extra-stat"
          style={{
            flex: "none",
            maxWidth: stacked ? "48%" : "34%",
            color: onHi,
            background: goldBar,
            padding: "3px 12px",
            borderRadius: 99,
            fontSize: 15,
            fontWeight: 900,
            animation: CARD_IN,
          }}
        >
          {extraStat}
        </Fit>
      )}
      {(!stacked || !extraStat) && (
        <Fit style={{ flex: "none", maxWidth: "30%", color: goldInk, fontSize: 14, letterSpacing: "0.03em" }}>
          {tournamentName || "cricket-score-counter.com"}
        </Fit>
      )}
    </div>
  );

  // Wide bar: the match situation in the middle of the strip, with a stat
  // under it that changes every few seconds.
  const infoBlock = (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        padding: "0 16px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 3,
        textAlign: "center",
      }}
    >
      <Fit
        lines={2}
        style={{
          fontSize: mainLine.length > 26 ? 15 : 19,
          lineHeight: 1.15,
          fontWeight: 900,
          color: ink,
        }}
      >
        {mainLine}
      </Fit>
      {chaseRates && <Fit style={{ fontSize: 15, lineHeight: "18px", fontWeight: 800, color: sub }}>{chaseRates}</Fit>}
      {underMainLine && (
        <Fit
          key={underMainLine}
          data-testid="overlay-extra-stat"
          style={{ fontSize: 15, lineHeight: "18px", fontWeight: 800, color: goldInk, animation: CARD_IN }}
        >
          {underMainLine}
        </Fit>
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
    borderRadius: 6,
    overflow: "hidden",
    background: panel,
    // Thin gold rule along the top edge.
    boxShadow: `inset 0 3px 0 ${gold}, 0 10px 32px rgba(0,0,0,0.4)`,
  };

  // Sponsors take turns next to the bar, about 14 seconds each. Upright, and
  // beside a video (nothing may cover it), they get a row of the bar instead.
  const showSponsors = opts.sponsors && sponsors.length > 0;
  const sponsorNow = sponsors[Math.floor(statTick / 2) % Math.max(sponsors.length, 1)];
  const endsWithSponsors = scene === "pre" || scene === "break" || scene === "result";
  const sponsorInBar = stacked || Boolean(videoLayout);
  const sponsorRow = showSponsors && sponsorInBar && !ownBanner ? <SponsorRow sponsor={sponsorNow} line={line} background={band} /> : null;
  const sponsorTile =
    showSponsors && !ownBanner && !showingSponsor && !bigMilestone && !sponsorInBar && scene !== "sponsors" && !(showingCard && (tv || endsWithSponsors)) ? (
      // Out of the flow, so the bar and the cards stay where they are.
      <div style={{ position: "absolute", left: 16, ...(barOnTop ? { top: "calc(100% + 10px)" } : { bottom: "calc(100% - 15px)" }) }}>
        <SponsorTile sponsor={sponsorNow} />
      </div>
    ) : null;

  let cardNode: React.ReactNode = null;
  if (showingCard && showingSponsor && sponsorPlay) {
    const w = cardStacked ? STACKED_W : CARD_W;
    cardNode = (
      <div key={`sponsor-${sponsorPlay.id}`} style={{ ...card, animation: CARD_IN }}>
        <SponsorBreak {...sponsorPlay} width={w} height={Math.round(w * 0.58)} moving={opts.ads} sound={sponsorSound} onDone={() => setSponsorPlay(null)} />
      </div>
    );
  } else if (showingCard && manualScene && (scene === "squads" || scene === "squad" || scene === "compare")) {
    const colors = { ink, sub, strip, line, accent };
    const previewOf = (p: OverlayPlayerPick) => previews?.[`${p.team.trim().toLowerCase()}|${p.name.trim().toLowerCase()}`];
    const photoOf = (p: OverlayPlayerPick) => {
      const path = previewOf(p)?.avatarUrl ?? "";
      return path ? (path.startsWith("http") ? path : `${API_ROOT_URL}${path}`) : undefined;
    };
    const [a, z] = manualScene.players ?? [];
    const squadTeam = scene === "squad" ? manualScene.team : "";
    cardNode = (
      <div key={manualScene.id} style={{ ...card, animation: CARD_IN }}>
        {scene !== "compare" && !squadTeam && (
          <SquadsCard state={shownState} squads={squads} stacked={cardStacked} tournamentName={tournamentName} colors={colors} />
        )}
        {squadTeam && <TeamSquadCard state={shownState} squads={squads} team={squadTeam} stacked={cardStacked} colors={colors} />}
        {scene === "compare" && a && z && (
          <CompareCard
            state={shownState}
            a={a}
            b={z}
            previewOf={previewOf}
            photoOf={photoOf}
            hidePhoto={manualScene.noPhoto}
            stacked={cardStacked}
            tournamentName={tournamentName}
            colors={colors}
          />
        )}
      </div>
    );
  } else if (showingCard && scene === "player" && manualScene?.player && shownState) {
    const pick = manualScene.player;
    const preview = previews?.[`${pick.team.trim().toLowerCase()}|${pick.name.trim().toLowerCase()}`];
    const photoPath = preview?.avatarUrl ?? "";
    cardNode = (
      <div key={`${manualScene.id}-player`} style={{ ...card, animation: CARD_IN }}>
        <PlayerCard
          name={pick.name}
          team={pick.team}
          state={shownState}
          preview={preview}
          photoUrl={photoPath ? (photoPath.startsWith("http") ? photoPath : `${API_ROOT_URL}${photoPath}`) : undefined}
          hidePhoto={manualScene.noPhoto}
          stacked={cardStacked}
          tournamentName={tournamentName}
          colors={{ ink, sub, strip, line, accent }}
        />
      </div>
    );
  } else if (showingCard && manualScene && scene === "sponsors") {
    cardNode = (
      <div key={manualScene.id} style={{ ...card, animation: CARD_IN }}>
        <SponsorsStreamCard sponsors={sponsors} stacked={cardStacked} tournamentName={tournamentName} ink={ink} accent={accent} />
      </div>
    );
  } else if (showingCard && manualScene && isMatchCard(scene)) {
    cardNode = (
      <div key={manualScene.id} style={{ ...card, animation: CARD_IN }}>
        <MatchCard
          kind={scene}
          state={shownState}
          team={manualScene.team}
          player={manualScene.player}
          message={manualScene.message}
          tournament={tournamentStats}
          tournamentName={tournamentName}
          stacked={cardStacked}
          colors={{ ink, sub, strip, line, accent }}
        />
        {showSponsors && manualScene.message?.cue === "drinks" && sponsorsOf(sponsors, "drinks").length > 0 && (
          <SponsorFooter sponsors={sponsorsOf(sponsors, "drinks")} stacked={cardStacked} line={line} />
        )}
      </div>
    );
  } else if (showingCard) {
    cardNode = (
      <div
        key={`${manualScene?.id ?? autoKey ?? ""}-${scene}`}
        style={{ ...card, animation: CARD_IN }}
      >
        <style>{LOOK_KEYFRAMES}</style>
        {showToss && scene === "pre" ? (
          <TossCard state={shownState} stacked={cardStacked} tournamentName={tournamentName} colors={{ ink, sub, strip, accent }} />
        ) : renderCard({
          scene: scene as SceneKind,
          state: shownState,
          next: manualScene?.next,
          stacked: cardStacked,
          compact: true,
          tournamentName,
          statusLine,
          upcoming,
          colors: { ink, sub, strip, line, accent },
          // Batting / bowling card of the innings the scorer picked, if any.
          inningsBatting:
            scene === "batting"
              ? manualScene?.team
              : scene === "bowling" && manualScene?.team
                ? (shownState.teams ?? []).find((t) => t !== manualScene.team)
                : undefined,
        })}
        {showSponsors && endsWithSponsors && <SponsorFooter sponsors={sponsors} stacked={cardStacked} line={line} />}
      </div>
    );
  }
  // Stream overlay: like a TV broadcast, a compact card opens on the inner side
  // of the score bar, which stays on. TV view: see tvCardPanel.
  const overlayCard = () => {
    const cardW = stacked ? STACKED_W : CARD_W;
    const free = cameraUpright ? viewport.h * (1 - CAMERA_TOP) - cameraBottom : viewport.h - 2 * margin;
    const room = free / scale - barOnlyH - CARD_GAP;
    const cardScale = Math.min(stacked ? 1 : opts.camera ? CAMERA_CARD_SCALE : OVERLAY_CARD_SCALE, Math.max(room, 100) / Math.max(tvCardH, 1));
    return (
      <div
        data-testid="overlay-card"
        style={{
          width: cardW * cardScale,
          height: tvCardH * cardScale,
          margin: barOnTop ? `${CARD_GAP}px auto 0` : `0 auto ${CARD_GAP}px`,
        }}
      >
        <div ref={tvCardRef} style={{ width: cardW, transform: `scale(${cardScale})`, transformOrigin: "top left" }}>
          {cardNode}
        </div>
      </div>
    );
  };
  // Before the first ball there's no score to show: the card is on its own.
  if (cardNode && !tv && scene === "pre" && !showingSponsor) return frame(overlayCard());
  if (tvBarHidden) return frame(null, cardNode);

  const withMoment = (bar: React.ReactNode) => videoLayout && !stacked && showingMoment && currentMoment ? (
    <MomentView
      key={currentMoment.id}
      moment={currentMoment.moment}
      squads={squads}
      stacked={false}
      colors={{ ink, sub, panel, strip, line, accent }}
    />
  ) : (
    <div style={{ display: "flex", flexDirection: barOnTop ? "column-reverse" : "column" }}>
      {cardNode && !tv && overlayCard()}
      {showingMoment && currentMoment && (
        <div style={{ width: stacked ? "100%" : "72%", alignSelf: "center" }}>
          <MomentView
            key={currentMoment.id}
            moment={currentMoment.moment}
            squads={squads}
            stacked={stacked}
            colors={{ ink, sub, panel, strip, line, accent }}
          />
        </div>
      )}
      {tvLine && !showingMoment && !videoLayout && (
        <div
          key={tvLine}
          data-testid="tv-commentary"
          style={{ alignSelf: "center", boxSizing: "border-box", maxWidth: stacked ? "100%" : "82%", marginBottom: 12, padding: stacked ? "10px 18px" : "10px 26px", borderRadius: 8, background: "rgba(4,16,11,0.78)", color: "#fff", fontSize: stacked ? 26 : 25, lineHeight: 1.35, fontWeight: 700, textAlign: "center", overflowWrap: "anywhere", animation: CARD_IN }}
        >
          {tvLine}
        </div>
      )}
      <div ref={barOnlyRef} style={{ position: "relative" }}>
        {bar}
        {sponsorTile}
      </div>
    </div>
  );

  if (cameraUpright) {
    // As little as possible over the picture: the score, who is batting, and a
    // third line only when there is something to say.
    const note = reconnecting ? "Scorer reconnecting" : winningTeam || test ? mainLine : targetScore ? [chaseLine || statusLine, chaseLine && chaseRates.split(" · ")[0]].filter(Boolean).join(" · ") : "";
    const sponsorNote = showSponsors && !winningTeam ? sponsorNow : null;
    return frame(withMoment(
      <div data-testid="camera-bar" style={{ ...card, width: CAMERA_BAR_W, margin: "0 auto", borderRadius: 14 }}>
        <div style={{ display: "flex", height: 68 }}>
          {teamBlock("48%", 68)}
          {scoreBlock("52%", 68)}
        </div>
        {opts.players && !winningTeam && (batters[0].name || batters[1].name) && (
          <div style={{ display: "flex", alignItems: "center", gap: 14, height: 44, padding: "0 20px", borderTop: `1px solid ${line}`, fontSize: 21 }}>
            {batters.map((b, i) => (
              <div key={i} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8, fontWeight: b.onStrike ? 900 : 700, color: b.onStrike ? ink : sub }}>
                <Fit style={{ flex: "0 1 auto", textTransform: "uppercase" }}>
                  {barName(b.name)}
                  {b.onStrike ? " *" : ""}
                </Fit>
                {b.runs !== null && (
                  <span style={{ flex: "none", whiteSpace: "nowrap", color: ink, fontWeight: 900 }}>
                    {b.runs} <span style={{ fontSize: 16, fontWeight: 700, color: sub }}>({b.balls})</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        {(note || sponsorNote) && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: note ? "space-between" : "center", gap: 16, height: sponsorNote ? 44 : 38, padding: "0 20px", background: band, borderTop: `1px solid ${line}`, fontSize: 18, fontWeight: 800 }}>
            {note && <Fit style={{ flex: "0 1 auto", color: ink }}>{note}</Fit>}
            {sponsorNote && (
              <div key={sponsorNote.id} data-testid="overlay-sponsor" style={{ flex: "none", animation: CARD_IN }}>
                <SponsorLogo sponsor={sponsorNote} height={36} width={214} pad={3} frame={2} nameSize={17} wait={1} />
              </div>
            )}
          </div>
        )}
      </div>,
    ), cardNode);
  }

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
            <Fit style={{ fontWeight: 900, textTransform: "uppercase" }}>{bowlerName}</Fit>
            <Fit
              style={{ flex: "none", color: goldInk, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}
            >
              {bowlerFigures}
            </Fit>
          </div>
        )}
        {statusStrip}
        {sponsorRow}
      </div>,
    ), cardNode);
  }

  const ROW = 76;
  /** Tournament name on a small tab above the bar. */
  const nameTab = (shape: React.CSSProperties = {}) => (
    <Fit
      style={{
        maxWidth: "40%",
        boxSizing: "border-box",
        height: TAB_H,
        lineHeight: `${TAB_H}px`,
        padding: "0 20px 0 30px",
        fontSize: 14,
        fontWeight: 900,
        letterSpacing: "0.05em",
        background: panel,
        color: goldInk,
        ...shape,
      }}
    >
      {tournamentName || "cricket-score-counter.com"}
    </Fit>
  );
  /** The other shapes have the sponsors' row (beside a video) on a panel of its own. */
  const sponsorPanel = sponsorRow && <div style={{ ...card, marginTop: 8 }}>{sponsorRow}</div>;

  if (barShape === "blocks") {
    const block: React.CSSProperties = { ...card, width: "auto", flex: "none", height: ROW, borderRadius: 12, display: "flex", alignItems: "stretch" };
    return frame(withMoment(
      <>
        <div style={{ display: "flex", justifyContent: "flex-end", paddingBottom: 6, height: TAB_H, boxSizing: "content-box" }}>
          {nameTab({ borderRadius: 8, padding: "0 16px" })}
        </div>
        <div data-testid="bar-blocks" style={{ display: "flex", gap: 10 }}>
          <div style={block}>
            {teamBlock(240, ROW, { clipPath: "none", padding: "0 18px" })}
            {scoreBlock(300, ROW)}
          </div>
          {opts.players && <div style={block}>{battersBlock(320)}</div>}
          <div style={{ ...block, flex: 1, minWidth: 0 }}>{infoBlock}</div>
          {(opts.players || opts.balls) && (
            <div style={block}>
              {opts.players && bowlerBlock(205)}
              {opts.players && opts.balls && divider}
              {opts.balls && ballsBlock(280)}
            </div>
          )}
        </div>
        {sponsorPanel}
      </>,
    ), cardNode);
  }

  if (barShape === "rounded") {
    return frame(withMoment(
      <>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {nameTab({ borderRadius: "12px 12px 0 0", padding: "0 24px" })}
        </div>
        <div data-testid="bar-rounded" style={{ ...card, borderRadius: ROW / 2, boxShadow: `inset 0 0 0 2px ${gold}, 0 10px 32px rgba(0,0,0,0.4)` }}>
          <div style={{ display: "flex", alignItems: "stretch", height: ROW }}>
            {teamBlock(262, ROW, { clipPath: "none", borderRadius: ROW / 2, padding: logos[battingTeam.trim().toLowerCase()] ? "0 26px 0 13px" : "0 26px 0 30px" })}
            {scoreBlock(312, ROW)}
            {opts.players && (
              <>
                {divider}
                {battersBlock(320)}
              </>
            )}
            {divider}
            {infoBlock}
            {opts.players && (
              <>
                {divider}
                {bowlerBlock(205)}
              </>
            )}
            {opts.balls && (
              <>
                {divider}
                {ballsBlock(278)}
              </>
            )}
            {/* Clear of the round end. */}
            <div style={{ width: 16, flex: "none" }} />
          </div>
        </div>
        {sponsorPanel}
      </>,
    ), cardNode);
  }

  if (barShape === "centre") {
    const side: React.CSSProperties = { ...card, width: "auto", flex: 1, minWidth: 0, height: ROW, display: "flex", alignItems: "stretch" };
    const hasRight = opts.players || opts.balls;
    return frame(withMoment(
      <>
        <div style={{ display: "flex", justifyContent: "flex-end", paddingRight: 24 }}>{nameTab({ borderRadius: "8px 8px 0 0", padding: "0 16px" })}</div>
        <div data-testid="bar-centre" style={{ display: "flex", alignItems: "flex-end" }}>
          <div style={{ ...side, borderRadius: "12px 0 0 12px" }}>
            {opts.players && (
              <>
                {battersBlock(330)}
                {divider}
              </>
            )}
            {infoBlock}
          </div>
          {/* Team and score, taller than the sides. */}
          <div
            style={{
              width: 400,
              flex: "none",
              height: ROW + TAB_H,
              marginTop: -TAB_H,
              boxSizing: "border-box",
              padding: "8px 18px",
              borderRadius: hasRight ? "14px 14px 0 0" : "14px 14px 12px 0",
              background: goldBar,
              color: onHi,
              boxShadow: "0 10px 32px rgba(0,0,0,0.4)",
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            {teamLogo(battingTeam, 62)}
            <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
              <Fit as="div" style={{ fontSize: 21, fontWeight: 900, letterSpacing: "0.03em", lineHeight: 1.15 }}>
                {(battingTeam || "").toUpperCase()}
              </Fit>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "center", gap: 12 }}>
                <span style={{ fontSize: 46, fontWeight: 900, lineHeight: 1, flex: "none" }}>{`${score}/${wickets}`}</span>
                <Fit style={{ fontSize: 17, fontWeight: 900, textTransform: "uppercase" }}>{oversText}</Fit>
              </div>
              <Fit as="div" style={{ fontSize: 13, fontWeight: 800, opacity: 0.8, letterSpacing: "0.04em" }}>
                v {(bowlingTeam || "").toUpperCase()}
              </Fit>
            </div>
          </div>
          {hasRight && (
            <div style={{ ...side, borderRadius: "0 12px 12px 0" }}>
              {opts.players && bowlerBlock(opts.balls ? 290 : "100%")}
              {opts.players && opts.balls && divider}
              {opts.balls && ballsBlock(opts.players ? 300 : "100%")}
            </div>
          )}
        </div>
        {sponsorPanel}
      </>,
    ), cardNode);
  }

  if (barShape === "rows") {
    const ROW_1 = 62;
    const ROW_2 = 44;
    return frame(withMoment(
      <>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>{nameTab({ clipPath: cutLeft(16) })}</div>
        <div data-testid="bar-rows" style={card}>
          <div style={{ display: "flex", alignItems: "stretch", height: ROW_1 }}>
            {teamBlock(330, ROW_1)}
            {scoreBlock(330, ROW_1)}
            {opts.players
              ? batters.map((b, i) => (
                  <div key={i} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center" }}>
                    {divider}
                    <span style={{ width: 5, height: 28, flex: "none", marginLeft: 16, borderRadius: 3, background: b.onStrike ? gold : "transparent" }} />
                    <Fit style={{ flex: 1, margin: "0 12px", fontSize: 24, fontWeight: b.onStrike ? 900 : 700, color: b.onStrike ? ink : sub, textTransform: "uppercase" }}>
                      {barName(b.name)}
                      {b.onStrike ? " *" : ""}
                    </Fit>
                    {b.runs !== null && (
                      <span style={{ flex: "none", marginRight: 18 }}>
                        <span style={{ fontSize: 28, fontWeight: 900, color: ink }}>{b.runs}</span>{" "}
                        <span style={{ fontSize: 17, fontWeight: 700, color: sub }}>({b.balls})</span>
                      </span>
                    )}
                  </div>
                ))
              : infoBlock}
          </div>
          {(opts.players || opts.balls) && (
            <div style={{ display: "flex", alignItems: "center", height: ROW_2, background: band, borderTop: `1px solid ${line}` }}>
              {opts.players && (
                <div style={{ width: 430, flex: "none", boxSizing: "border-box", padding: "0 20px", display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={smallCaps}>Bowling</span>
                  <Fit style={{ fontSize: 19, fontWeight: 900, textTransform: "uppercase" }}>{barName(bowlerName)}</Fit>
                  <span style={{ flex: "none", fontSize: 18, fontWeight: 800, color: goldInk }}>{bowlerFigures}</span>
                </div>
              )}
              {opts.balls && ballsBlock(400, true)}
              {opts.players && (
                <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 16, padding: "0 20px" }}>
                  <Fit style={{ flex: "0 1 auto", fontSize: 19, fontWeight: 900, color: ink }}>{[mainLine, chaseRates].filter(Boolean).join(" · ")}</Fit>
                  {underMainLine && (
                    <Fit
                      key={underMainLine}
                      data-testid="overlay-extra-stat"
                      style={{ flex: "none", maxWidth: "45%", color: onHi, background: goldBar, padding: "3px 12px", borderRadius: 99, fontSize: 15, fontWeight: 900, animation: CARD_IN }}
                    >
                      {underMainLine}
                    </Fit>
                  )}
                </div>
              )}
            </div>
          )}
          {sponsorRow}
        </div>
      </>,
    ), cardNode);
  }

  if (barShape === "angled") {
    const CUT = 20;
    // Parts lean into each other with a thin gap of video between them.
    const part = (key: string, background: string, content: React.ReactNode, grow = false, first = false) => (
      <div
        key={key}
        style={{
          ...(grow ? { flex: 1, minWidth: 0 } : { flex: "none" }),
          marginLeft: first ? 0 : 6 - CUT,
          height: ROW,
          boxSizing: "border-box",
          padding: `0 ${CUT - 6}px`,
          display: "flex",
          alignItems: "stretch",
          background,
          clipPath: `polygon(${CUT}px 0, 100% 0, calc(100% - ${CUT}px) 100%, 0 100%)`,
        }}
      >
        {content}
      </div>
    );
    return frame(withMoment(
      <>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>{nameTab({ clipPath: `polygon(${CUT / 3}px 0, 100% 0, calc(100% - ${CUT / 3}px) 100%, 0 100%)`, padding: "0 20px", marginRight: 6 })}</div>
        <div data-testid="bar-angled" style={{ display: "flex", paddingTop: 4 }}>
          {part("team", goldBar, teamBlock(240, ROW, { background: "none", clipPath: "none", padding: "0 12px" }), false, true)}
          {part("score", panel, scoreBlock(284, ROW))}
          {opts.players && part("batters", panel, battersBlock(300))}
          {part("info", panel, <div style={{ flex: 1, minWidth: 0, margin: "0 -8px", display: "flex" }}>{infoBlock}</div>, true)}
          {opts.players && part("bowler", panel, bowlerBlock(184))}
          {opts.balls && part("balls", panel, ballsBlock(270))}
        </div>
        {sponsorPanel}
      </>,
    ), cardNode);
  }

  if (barShape === "wings") {
    // The other side's score, once it has batted (a Test's totals are in the middle).
    const first = targetScore && !test ? inningsFor(shownState, bowlingTeam, battingTeam) : null;
    return frame(withMoment(
      <>
        <div style={{ display: "flex", justifyContent: "center" }}>{nameTab({ borderRadius: "8px 8px 0 0", padding: "0 24px" })}</div>
        <div data-testid="bar-wings" style={{ ...card, borderRadius: 14 }}>
          <div style={{ display: "flex", alignItems: "stretch", height: ROW }}>
            <div style={{ width: 372, flex: "none", boxSizing: "border-box", padding: "0 18px", display: "flex", alignItems: "center", gap: 12, background: goldBar, color: onHi }}>
              {teamLogo(battingTeam, 48)}
              <div style={{ flex: 1, minWidth: 0 }}>
                <Fit as="div" lines={2} style={{ fontSize: 21, fontWeight: 900, lineHeight: 1.1 }}>{(battingTeam || "").toUpperCase()}</Fit>
                <Fit as="div" style={{ fontSize: 15, fontWeight: 900, opacity: 0.85, textTransform: "uppercase" }}>{oversText}</Fit>
              </div>
              <span style={{ flex: "none", fontSize: 46, fontWeight: 900, lineHeight: 1 }}>{`${score}/${wickets}`}</span>
            </div>
            {opts.players && battersBlock(300)}
            {opts.players && divider}
            {infoBlock}
            {opts.players && divider}
            {opts.players && bowlerBlock(190)}
            {opts.balls && divider}
            {opts.balls && ballsBlock(280)}
            <div style={{ width: 210, flex: "none", boxSizing: "border-box", padding: "0 14px", display: "flex", alignItems: "center", gap: 10, background: accent, color: "#fff" }}>
              {teamLogo(bowlingTeam, 40)}
              <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
                <Fit as="div" lines={2} style={{ fontSize: 17, fontWeight: 900, lineHeight: 1.1 }}>{(bowlingTeam || "").toUpperCase()}</Fit>
                <Fit as="div" style={{ fontSize: first ? 21 : 13, fontWeight: 900, opacity: first ? 1 : 0.85 }}>
                  {first ? `${first.runs}/${first.wickets}` : test ? "" : "Yet to bat"}
                </Fit>
              </div>
            </div>
          </div>
        </div>
        {sponsorPanel}
      </>,
    ), cardNode);
  }

  if (barShape === "slim") {
    const SLIM = 48;
    return frame(withMoment(
      <>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>{nameTab({ clipPath: cutLeft(16) })}</div>
        <div data-testid="bar-slim" style={{ ...card, borderRadius: 6 }}>
          <div style={{ display: "flex", alignItems: "center", height: SLIM }}>
            <div style={{ width: 350, height: SLIM, flex: "none", boxSizing: "border-box", padding: "0 26px 0 16px", display: "flex", alignItems: "center", gap: 10, background: goldBar, color: onHi, clipPath: cutRight(14) }}>
              {teamLogo(battingTeam, 34)}
              <Fit style={{ flex: 1, fontSize: 20, fontWeight: 900 }}>{(battingTeam || "").toUpperCase()}</Fit>
              <span style={{ flex: "none", fontSize: 32, fontWeight: 900, lineHeight: 1 }}>{`${score}/${wickets}`}</span>
            </div>
            <Fit style={{ width: 104, flex: "none", textAlign: "center", fontSize: 17, fontWeight: 900, color: goldInk, textTransform: "uppercase" }}>{oversText}</Fit>
            {opts.players &&
              batters.map((b, i) => (
                <div key={i} style={{ width: 212, flex: "none", boxSizing: "border-box", padding: "0 10px", display: "flex", alignItems: "center", gap: 8, borderLeft: `1px solid ${line}` }}>
                  <Fit style={{ flex: 1, fontSize: 18, fontWeight: b.onStrike ? 900 : 700, color: b.onStrike ? ink : sub, textTransform: "uppercase" }}>
                    {barName(b.name)}
                    {b.onStrike ? " *" : ""}
                  </Fit>
                  {b.runs !== null && (
                    <span style={{ flex: "none" }}>
                      <span style={{ fontSize: 20, fontWeight: 900, color: ink }}>{b.runs}</span>{" "}
                      <span style={{ fontSize: 14, fontWeight: 700, color: sub }}>({b.balls})</span>
                    </span>
                  )}
                </div>
              ))}
            <Fit style={{ flex: 1, padding: "0 10px", textAlign: "center", fontSize: 18, fontWeight: 900, color: ink, borderLeft: `1px solid ${line}` }}>
              {reconnecting ? "Scorer reconnecting" : mainLine}
            </Fit>
            {opts.players && (
              <div style={{ width: 224, flex: "none", boxSizing: "border-box", padding: "0 10px", display: "flex", alignItems: "center", gap: 8, borderLeft: `1px solid ${line}` }}>
                <Fit style={{ flex: 1, fontSize: 18, fontWeight: 900, textTransform: "uppercase" }}>{barName(bowlerName)}</Fit>
                <span style={{ flex: "none", fontSize: 16, fontWeight: 800, color: goldInk }}>{bowlerFigures}</span>
              </div>
            )}
            {opts.balls && <div style={{ width: 284, flex: "none", borderLeft: `1px solid ${line}` }}>{ballsBlock("100%", true, true)}</div>}
          </div>
        </div>
        {sponsorPanel}
      </>,
    ), cardNode);
  }

  return frame(withMoment(
    <>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>{nameTab({ clipPath: cutLeft(16) })}</div>
    <div style={{ ...card, borderRadius: flush ? 0 : 6 }}>
      <div style={{ display: "flex", alignItems: "stretch", height: ROW }}>
        {teamBlock(240, ROW)}
        {scoreBlock(322, ROW)}
        {opts.players && (
          <>
            {divider}
            {battersBlock(330)}
          </>
        )}
        {divider}
        {infoBlock}
        {opts.players && (
          <>
            {divider}
            {bowlerBlock(215)}
          </>
        )}
        {opts.balls && (
          <>
            {divider}
            {ballsBlock(280)}
          </>
        )}
      </div>
      {sponsorRow}
    </div>
    </>,
  ), cardNode);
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

/** Long names on the bar, as TV shows them: "Rajanikant Kanani" → "R. Kanani". */
const barName = (name: string): string => {
  const words = name.trim().split(/\s+/);
  return name.length > 13 && words.length > 1 ? `${words[0][0]}. ${words.slice(1).join(" ")}` : name;
};

// Design widths in px, before scaling (see `scale` above).
const WIDE_W = 1600;
/** The tournament name's tab above the wide bar. */
const TAB_H = 25;
/** TV view: room the stage's buttons take at the top. */
const TV_TOP = 64;
/** The sponsor banner at 100 %, as part of the big screen's width. */
const TILE_ON_BIG_SCREEN = 0.11;
/** The buttons' distance from an edge without an island. */
const TV_EDGE = 12;
/** TV view: smallest widths (screen px) of the bar and a card, room permitting. */
const TV_BAR_MIN_W = 760;
const TV_CARD_MIN_W = 620;
const CARD_W = 1120;
/** Stream overlay: cards are about half the frame wide, a little above the bar. */
const OVERLAY_CARD_SCALE = 0.72;
/** From the app's camera screen: bigger. That video is 720p, where the small text would be 8 pixels high. */
const CAMERA_CARD_SCALE = 1.05;
const CARD_GAP = 14;
const STACKED_W = 760;
/** The small bar in an upright video from the app. */
const CAMERA_BAR_W = 640;
/** Upright video from the app: the parts of its height kept free above a card (YouTube's title) and below the bar (the camera screen's buttons: up to 22% on a small iPhone). */
const CAMERA_TOP = 0.11;
const CAMERA_BOTTOM = 0.25;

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

/**
 * Size of the browser source; follows resizes (e.g. OBS source size changes).
 *
 * `fixed` (streams): the size of the page itself. In a phone's web view
 * innerWidth / innerHeight are the part of the page that's in view, and change
 * by themselves (zoom, the keyboard, something wider than the page), which
 * made the score bar on a live stream smaller and bigger. TV view fills the
 * screen, so it does follow the part in view.
 */
function useViewportSize(fixed: boolean) {
  const [size, setSize] = useState(() => readViewport(fixed));
  useEffect(() => {
    const onResize = () =>
      setSize((prev) => {
        const next = readViewport(fixed);
        return next.w === prev.w && next.h === prev.h ? prev : next;
      });
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [fixed]);
  return size;
}

function readViewport(fixed: boolean) {
  if (typeof window === "undefined") return { w: 1920, h: 1080 };
  const page = document.documentElement;
  return {
    w: (fixed && page.clientWidth) || window.innerWidth || 1920,
    h: (fixed && page.clientHeight) || window.innerHeight || 1080,
  };
}

/** A stream graphic is never zoomed: not by touch, and not by the browser to make something wide fit. */
function useFixedPageScale(enabled: boolean) {
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const before = meta?.content ?? "";
    if (meta) meta.content = "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no";
    const root = document.documentElement.style;
    const overflow = root.overflow;
    root.overflow = "hidden";
    // Phones may enlarge text in wide blocks by themselves.
    root.setProperty("-webkit-text-size-adjust", "100%");
    root.setProperty("text-size-adjust", "100%");
    return () => {
      if (meta) meta.content = before;
      root.overflow = overflow;
      root.removeProperty("-webkit-text-size-adjust");
      root.removeProperty("text-size-adjust");
    };
  }, [enabled]);
}

/**
 * Island and home bar in px (TV view lays things out in numbers). From the
 * app's own values: env(safe-area-inset-...) is 0 in the iPhone app.
 */
function useSafeInsets(enabled: boolean) {
  const [insets, setInsets] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;visibility:hidden;pointer-events:none;padding:var(--app-top-inset,0px) env(safe-area-inset-right,0px) var(--app-bottom-inset,0px) env(safe-area-inset-left,0px)";
    document.body.appendChild(probe);
    const read = () => {
      const css = window.getComputedStyle(probe);
      setInsets({
        top: parseFloat(css.paddingTop) || 0,
        right: parseFloat(css.paddingRight) || 0,
        bottom: parseFloat(css.paddingBottom) || 0,
        left: parseFloat(css.paddingLeft) || 0,
      });
    };
    read();
    window.addEventListener("resize", read);
    return () => {
      window.removeEventListener("resize", read);
      probe.remove();
    };
  }, [enabled]);
  return insets;
}

export default StreamOverlay;

// ---- Cards ---------------------------------------------------------------

type SceneKind = Exclude<OverlaySceneKind, "hide"> | "pre" | "break" | "result";

/** Automatic card for this moment of the match, if any. */
function autoSceneKey(s: ScoreState): string | null {
  const ballsPerOver = getBallsPerOver(s.matchLengthMode);
  const balls = (s.currentOver ?? 0) * ballsPerOver + (s.currentBallOfOver ?? 0);
  if (s.winningTeam) return `result:${s.winningTeam}`;
  // A wide or no-ball first up starts the chase too, though no ball counts yet.
  const chaseStarted = Object.values(s.recentEventsByTeams?.[s.teams?.[1] ?? ""] ?? {}).some((events) => (events ?? []).length > 0);
  if (s.targetScore > 0 && balls === 0 && !chaseStarted) return `break:${s.test?.first ? 4 : ""}${s.targetScore}`;
  const anyBall = Object.values(s.recentEventsByTeams ?? {}).some((overs) =>
    Object.values(overs ?? {}).some((events) => (events ?? []).length > 0),
  );
  if (!s.targetScore && balls === 0 && !anyBall && s.teams?.[0]) return s.test?.first ? "break:3" : "pre";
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
  state: match,
  next,
  stacked,
  tournamentName,
  statusLine,
  upcoming,
  colors,
  inningsBatting,
  compact = false,
}: {
  /** Shorter rows, dismissals beside the name instead of under it. */
  compact?: boolean;
  /** Batting / bowling card of the innings this team batted in. */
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
  // The third innings of a Test match is about to start: the card is about the first two.
  const test = testHeader(match);
  const thirdNext = Boolean(match.test?.first) && !match.targetScore && !(match.currentOver || match.currentBallOfOver || match.score);
  const state = thirdNext ? testHalves(match)[0] : match;
  const [team1 = "", team2 = ""] = state.teams ?? [];
  const bpo = getBallsPerOver(state.matchLengthMode);
  const ballsBowled = (state.currentOver ?? 0) * bpo + (state.currentBallOfOver ?? 0);
  const chasing = state.targetScore > 0;
  const inningsBalls = test ? 0 : state.totalBalls || Math.round((state.targetOvers || 0) * bpo);
  const oversLabel = (balls: number) => `${Math.floor(balls / bpo)}.${balls % bpo}`;
  // Cards about "this innings" show the first innings during the break.
  const secondStarted = chasing && ballsBowled > 0;
  const picked = inningsBatting && (inningsBatting === team1 || inningsBatting === team2) ? inningsBatting : "";
  const cardBatting = picked || (chasing && (secondStarted || state.winningTeam) ? team2 : team1);
  const cardBowling = cardBatting === team1 ? team2 : team1;
  const first = inningsOf(state, team1, team2);
  const second = chasing ? inningsOf(state, team2, team1) : null;
  const current = cardBatting === team1 ? first : second ?? (picked ? inningsOf(state, team2, team1) : first);

  const pad = stacked ? 24 : 30;
  const inlineNotes = compact && !stacked;

  const header = (title: string, right?: string) => (
    <CardHeader
      title={title}
      right={right ?? (tournamentName || "cricket-score-counter.com")}
      background={accent}
      pad={pad}
      height={compact ? 48 : 58}
    />
  );
  const footer = (text: string, strong = false) =>
    text ? (
      <Fit as="div"
        style={{
          height: compact ? 38 : 46,
          lineHeight: compact ? "38px" : "46px",
          padding: `0 ${pad}px`,
          background: strip,
          fontSize: 19,
          fontWeight: 800,
          color: strong ? ink : sub,
        }}
      >
        {text}
      </Fit>
    ) : null;

  const table = (
    headers: string[],
    widths: number[],
    rows: { cells: React.ReactNode[]; strong?: boolean; dim?: boolean; note?: React.ReactNode }[],
  ) => (
    <div style={{ padding: compact ? `4px ${pad}px 6px` : `8px ${pad}px 12px` }}>
      <div style={{ display: "flex", height: compact ? 30 : 34, alignItems: "center", fontSize: 15, fontWeight: 800, letterSpacing: "0.06em", color: sub, textTransform: "uppercase" }}>
        {headers.map((h, i) => (
          <Fit key={h} style={{ flex: i === 0 ? 1 : "none", width: i === 0 ? undefined : widths[i], textAlign: i === 0 ? "left" : "right" }}>
            {h}
          </Fit>
        ))}
      </div>
      {rows.map((r, ri) => (
        <div
          key={ri}
          style={{
            display: "flex",
            alignItems: "center",
            height: r.note && !inlineNotes ? 58 : compact ? 36 : 40,
            borderTop: `1px solid ${line}`,
            fontSize: 20,
            fontWeight: r.strong ? 800 : 600,
            color: r.dim ? sub : ink,
          }}
        >
          {r.cells.map((c, i) => (
            <span key={i} style={{ minWidth: 0, flex: i === 0 ? 1 : "none", width: i === 0 ? undefined : widths[i], textAlign: i === 0 ? "left" : "right" }}>
              {i === 0 && r.note && inlineNotes ? (
                <span style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
                  <Fit style={{ flex: "none", maxWidth: "50%" }}>{c}</Fit>
                  <Fit style={{ flex: 1, fontSize: 16, fontWeight: 600, color: sub }}>{r.note}</Fit>
                </span>
              ) : i === 0 && r.note ? (
                <>
                  <Fit style={{ display: "block" }}>{c}</Fit>
                  <Fit style={{ display: "block", marginTop: 2, fontSize: 15, fontWeight: 600, color: sub }}>{r.note}</Fit>
                </>
              ) : (
                <Fit>{c}</Fit>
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
          <Fit style={{ fontSize: 21, fontWeight: named ? 900 : 700, color: named ? ink : sub, textTransform: named ? "uppercase" : "none" }}>
            {named ? s.name : s.seed}
          </Fit>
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
                    color: i === 0 ? "var(--csc-on-hi)" : sub,
                    background: i === 0 ? "var(--csc-hi-bar)" : "transparent",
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
                  <Fit style={{ flex: "none", width: 130, textAlign: "right", fontSize: 15, fontWeight: 700, color: sub }}>
                    {i === 0 ? m.label : ""}
                  </Fit>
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
          : match.test
            ? `Test match · ${match.test.days} ${match.test.days === 1 ? "day" : "days"}`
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
          <Fit style={{ maxWidth: stacked ? "100%" : "42%", fontSize: 40, fontWeight: 900, textTransform: "uppercase" }}>{a}</Fit>
          <span style={{ flex: "none", fontSize: 22, fontWeight: 800, color: sub }}>vs</span>
          <Fit style={{ maxWidth: stacked ? "100%" : "42%", fontSize: 40, fontWeight: 900, textTransform: "uppercase" }}>{b}</Fit>
        </div>
        {footer([scene === "pre" && state.toss ? `${state.toss.winner} won the toss and chose to ${state.toss.decision}` : "", info].filter(Boolean).join(" · "), true)}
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
      const { fours, sixes, dots } = inningsCounts(inn, state.recentEventsByTeams?.[inn.battingTeam]);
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
          <Fit style={{ flex: 1, fontSize: 26, fontWeight: 900, textTransform: "uppercase" }}>{inn.battingTeam}</Fit>
          <span style={{ flex: "none", fontSize: 34, fontWeight: 900 }}>{total(inn)}</span>
          <span style={{ flex: "none", width: 96, textAlign: "right", fontSize: 19, fontWeight: 700, color: sub }}>
            ({oversLabel(inn.legalBalls)})
          </span>
        </div>
        <div style={{ display: "flex", gap: 28, marginTop: 6, fontSize: 18, fontWeight: 600, color: sub }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {topBatters(inn).map((b) => (
              <div key={b.name} style={{ display: "flex", gap: 10 }}>
                <Fit style={{ flex: 1, color: ink }}>{b.name}{b.out ? "" : "*"}</Fit>
                <span style={{ flex: "none" }}>{`${b.runs} (${b.balls})`}</span>
              </div>
            ))}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            {topBowlers(inn).map((b) => (
              <div key={b.name} style={{ display: "flex", gap: 10 }}>
                <Fit style={{ flex: 1, color: ink }}>{b.name}</Fit>
                <span style={{ flex: "none" }}>{`${b.wickets}-${b.runs} (${oversLabel(b.balls)})`}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ marginTop: 8, fontSize: 16, fontWeight: 700, color: ink, opacity: 0.85 }}>{inningsFacts(inn)}</div>
        {fallOfWickets(inn) && (
          <div style={{ marginTop: 2, fontSize: 15, fontWeight: 600, color: sub }}>{fallOfWickets(inn)}</div>
        )}
      </div>
    );
    let foot = statusLine;
    if (scene === "break") {
      foot = `${team2} need ${state.targetScore} run${state.targetScore === 1 ? "" : "s"} to win${
        inningsBalls ? ` from ${inningsBalls} balls` : ""
      }${methodSuffix(state)}`;
    }
    if (test && scene === "result") {
      foot = `${statusLine} · ${test.scores}`;
    } else if (test) {
      // Whoever bats now: lead, trail, or what they need.
      const { team } = testSituation(match) ?? { team: "" };
      foot = [test.situation, scene === "break" && team && match.targetScore && !match.test?.first ? `${team} to bat` : "", test.scores].filter(Boolean).join(" · ");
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

  // Everything else is in MatchCards.
  return null;
}
