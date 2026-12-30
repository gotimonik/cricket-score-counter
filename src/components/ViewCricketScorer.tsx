"use client";

import type React from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Snackbar, Tab, Typography , useMediaQuery } from "@mui/material";
import {
  CampaignRounded,
  EmojiEventsRounded,
  HomeRounded,
  LiveTvRounded,
  ReplayRounded,
  SensorsRounded,
  WifiOffRounded,
} from "@mui/icons-material";
import { API_ROOT_URL } from "../services/AuthService";
import { LIVE_BOARD } from "../utils/brand";
import { matchThemeVars } from "../utils/matchTheme";
import FollowButton from "./follow/FollowButton";

import LoadingOverlay from "./LoadingOverlay";
import BackToListButton from "./BackToListButton";
import ShareSheet, { type SharePart } from "./share/ShareSheet";
import { matchStoryCard } from "../utils/shareCards";
import { APP_URL } from "../utils/constant";
import PdfButton from "./share/PdfButton";
import { pdfFileName } from "../utils/pdf";
import { pdfInnings } from "../utils/pdfInnings";
import ScoreDisplay from "./ScoreDisplay";
import { getLivePartnership } from "./PartnershipStrip";
import RecentEvents from "./RecentEvents";
import { useDisclosure } from "../hooks/useDisclosure";
import AppBar from "./AppBar";
import HistoryModal from "../modals/HistoryModal";
import WebSocketService from "../services/WebSocketService";
import { SocketIOClientEvents, SocketIOServerEvents } from "../utils/constant";
import { getBallsPerOver, ScoreState } from "../types/cricket";
import {
  decodeScoreStateWire,
  type ScoreStateWirePayload,
} from "../utils/scoreStateWire";
import { createInningsKeeper } from "../utils/keptInnings";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { LAST_JOINED_GAME_ID_KEY, normalizeGameId } from "../utils/gameId";
import MatchWinnerModal from "../modals/MatchWinnerModal";
import TargetScoreModal from "../modals/TargetScoreModal";
import MetaHelmet from "./MetaHelmet";
import PlayerScorecardModal from "../modals/PlayerScorecardModal";
import PlayerScorecardPanel from "./PlayerScorecardPanel";
import { hasShotData } from "../utils/matchCentre";
import ListenBar from "./live/ListenBar";
import CommentaryLangToggle from "./live/CommentaryLangToggle";
import useCommentaryLang from "../hooks/useCommentaryLang";
import useCommentator from "../hooks/useCommentator";
import { liveItems } from "../utils/liveCommentary";
import PreMatchView from "./live/PreMatchView";
import { tossText } from "../utils/preMatch";
import InningsSnapshot from "./live/InningsSnapshot";
import MatchCentre, { CommentaryRow } from "./live/MatchCentre";
import NewPlayerPreview from "./preview/NewPlayerPreview";
import PlayerSheet, { type PlayerSheetTarget } from "./preview/PlayerSheet";
import { useSquadPreviews } from "../hooks/useSquadPreviews";
import { getWinningSummaryFromSnapshot } from "../utils/completedMatches";
import { firstInningsRuns, isRevisedTarget, revisedTargetText } from "../utils/rain";
import { startChase } from "../utils/rainMath";
import { readScreenSettings } from "../utils/screenSettings";
import { readSponsors } from "../utils/sponsors";
import SponsorStrip from "./tournament/SponsorStrip";
import { ForumRounded, PodcastsRounded, ShowChartRounded, StarRounded, TableChartRounded, TrackChangesRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { statCardBackground } from "../utils/cardSurface";
import {
  mergedMatch,
  phaseToScoreState,
  splitSuperOvers,
  superOverLabel,
  type ScoreStateWithContext,
} from "../utils/superOverView";
import SuperOverSummary from "./live/SuperOverSummary";
import SlideTabs from "./ui/SlideTabs";
import TestHalfTabs from "./match/TestHalfTabs";
import { testScoreLine } from "../utils/testMatch";
import { realTarget, testHalves, testHeader } from "../utils/testView";

type ViewerTab = "live" | "commentary" | "scorecard" | "graphs" | "mvp" | "wagon";
/** Six tabs share a phone's width: names that fit there. */
const TabName: React.FC<{ text: string; short: string }> = ({ text, short }) =>
  text === short ? (
    <>{text}</>
  ) : (
    <>
      <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>{text}</Box>
      <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>{short}</Box>
    </>
  );
const VIEWER_TAB_ICONS: Record<ViewerTab, React.ReactElement> = {
  live: <PodcastsRounded />,
  commentary: <ForumRounded />,
  scorecard: <TableChartRounded />,
  graphs: <ShowChartRounded />,
  mvp: <StarRounded />,
  wagon: <TrackChangesRounded />,
};

const ScorecardHeading: React.FC<{ children: React.ReactNode; gold?: boolean }> = ({ children, gold }) => (
  <Typography
    component="h2"
    sx={{
      display: "inline-block",
      mb: 0.75,
      px: 1.25,
      py: 0.3,
      borderRadius: 99,
      fontWeight: 900,
      fontSize: "calc(12.5px * var(--app-font-scale, 1))",
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: gold ? LIVE_BOARD.onGold : "#fff",
      background: gold
        ? `linear-gradient(180deg, ${LIVE_BOARD.goldLight} 0%, ${LIVE_BOARD.gold} 100%)`
        : "rgba(255,255,255,0.14)",
    }}
  >
    {children}
  </Typography>
);

/** GET /api/v1/live/:code — a tournament match the organizer shared. */
type PublicLiveMatch = {
  code: string;
  status: "scheduled" | "in_progress" | "completed";
  tournamentName: string;
  team1: { name: string; logoUrl: string };
  team2: { name: string; logoUrl: string };
  winnerTeamName: string;
  resultText: string;
  /** Missing on older servers. */
  sponsors?: unknown;
  /** Turned off on the tournament's control panel: nothing to listen to. */
  commentaryOff?: boolean;
  screen?: unknown;
  snapshot: unknown;
};

const LOCAL_VIEW_STATE_KEY = "cricket-view-score-state";

/** GAME_STATUS from the live server: is this match still being scored? */
type LiveStatus = "live" | "scorer_offline" | "ended" | "not_found";
type LiveStatusPayload = { gameId?: string; status?: LiveStatus; reason?: string };

/** A state right after the scorer pressed "Reset" / started a new match. */
const isFreshMatchState = (s: Partial<ScoreStateWithContext>) =>
  !s.superOverContext &&
  !s.score &&
  !s.wickets &&
  !s.currentOver &&
  !s.currentBallOfOver &&
  !s.targetScore &&
  !s.winningTeam &&
  !(s.superOvers && s.superOvers.length) &&
  // The third innings of a Test match starts at 0/0 too.
  !s.test?.first &&
  Object.values(s.recentEventsByTeams ?? {}).every((overs) =>
    Object.values(overs ?? {}).every((balls) => !balls || balls.length === 0),
  );

const hasMatchProgress = (s: Partial<ScoreState>) =>
  Boolean(s.score || s.wickets || s.currentOver || s.currentBallOfOver || s.targetScore || s.winningTeam || s.test?.first);
const defaultScoreState: ScoreState = {
  score: 0,
  targetScore: 0,
  wickets: 0,
  currentOver: 0,
  currentBallOfOver: 0,
  targetOvers: 0,
  teams: ["INDIA A", "INDIA B"],
  remainingBalls: 0,
  recentEvents: {},
  recentEventsByTeams: {},
  winningTeam: "",
  playerRosterByTeam: {},
  playerScorecardByTeam: {},
  activePlayers: { striker: "", nonStriker: "", bowler: "" },
};

const ViewCricketScorer: React.FC = () => {
  const { t } = useTranslation();
  // The page is split into tabs so it doesn't grow into one long scroll.
  const [viewTab, setViewTab] = useState<ViewerTab>("live");
  const sectionGap = { xs: 1.5, sm: 2 };
  const location = useLocation();
  // Created per component instance (not at module scope) so the app's
  // idle-time route preloader can warm this module's JS chunk without
  // opening a socket connection just by importing the file. A real
  // connection now only happens once this component actually mounts, and
  // it's closed again on unmount.
  const webSocketService = useMemo(() => new WebSocketService(), []);
  useEffect(() => {
    return () => {
      webSocketService.close();
    };
  }, [webSocketService]);
  const [isLoading, setIsLoading] = useState(webSocketService.isLoading());
  const [rawScoreState, setScoreState] = useState<ScoreStateWithContext>(defaultScoreState);
  // A tied match: what the score bar shows now (the super over once one is
  // under way), the regulation match, and every super over.
  const phaseView = useMemo(() => splitSuperOvers(rawScoreState), [rawScoreState]);
  const scoreState = phaseView.current;
  // The page wears the theme the scorer picked in "Show on stream", like the
  // stream and TV view. Kept while the scorer is offline (the saved score has
  // no theme). On <body>, so dialogs opened from here match too.
  const [matchTheme, setMatchTheme] = useState("");
  const [tournamentInfo, setTournamentInfo] = useState<PublicLiveMatch | null>(null);
  const panelTheme = readScreenSettings(tournamentInfo?.screen)?.theme ?? "";
  useEffect(() => {
    if (rawScoreState.overlayTheme) setMatchTheme(rawScoreState.overlayTheme);
  }, [rawScoreState.overlayTheme]);
  useLayoutEffect(() => {
    // The tournament's control panel first (utils/screenSettings.ts).
    const vars = matchThemeVars(panelTheme || matchTheme);
    if (!vars) return undefined;
    const body = document.body.style;
    Object.entries(vars).forEach(([key, value]) => body.setProperty(key, value));
    return () => Object.keys(vars).forEach((key) => body.removeProperty(key));
  }, [matchTheme, panelTheme]);

  const { gameId: rawGameId } = useParams();
  const navigate = useNavigate();
  // Game IDs are upper case; accept links typed or shared in lower case.
  const gameId = rawGameId ? normalizeGameId(rawGameId) : rawGameId;
  useEffect(() => {
    if (rawGameId && gameId && rawGameId !== gameId) {
      navigate(`/join-game/${encodeURIComponent(gameId)}`, { replace: true });
    }
  }, [rawGameId, gameId, navigate]);
  useEffect(() => {
    if (!gameId) return;
    try {
      localStorage.setItem(LAST_JOINED_GAME_ID_KEY, gameId);
    } catch {
      // ignore
    }
  }, [gameId]);
  const matchCanonicalPath =
    location.pathname || (gameId ? `/join-game/${gameId}` : "/join-game");

  // Cached last-known score, kept per game so opening a different Game ID
  // never flashes another match's score.
  const cacheKey = gameId ? `${LOCAL_VIEW_STATE_KEY}:${gameId}` : "";
  const [connectionKey, setConnectionKey] = useState(0);
  const [hasScoreData, setHasScoreData] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  const [waitingTooLong, setWaitingTooLong] = useState(false);
  const [liveStatus, setLiveStatus] = useState<LiveStatus | null>(null);
  const [liveStatusReason, setLiveStatusReason] = useState("");
  const [resetNotice, setResetNotice] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [sharePart, setSharePart] = useState<SharePart | undefined>();
  const openShare = (part?: SharePart) => {
    setSharePart(part);
    setShareOpen(true);
  };
  const shareOpenRef = useRef(shareOpen);
  shareOpenRef.current = shareOpen;

  // TV view: the stream overlay's broadcast look, full screen, for anyone.
  const openTvView = (fromRotate = false) => {
    if (!gameId) return;
    navigate(`/tv/${encodeURIComponent(gameId)}`, { state: fromRotate ? { fromRotate: true } : { from: "viewer" } });
  };
  const openTvViewRef = useRef(openTvView);
  openTvViewRef.current = openTvView;
  // Turning a phone sideways opens TV view (web and Android; the iPhone app
  // is portrait-only and uses the button). Only on the turn itself, so a
  // page opened in landscape stays as it is.
  useEffect(() => {
    if (!gameId || typeof window.matchMedia !== "function") return undefined;
    const phoneLandscape = window.matchMedia("(orientation: landscape) and (max-height: 500px)");
    const onChange = () => {
      if (phoneLandscape.matches && !shareOpenRef.current) openTvViewRef.current(true);
    };
    phoneLandscape.addEventListener?.("change", onChange);
    return () => phoneLandscape.removeEventListener?.("change", onChange);
  }, [gameId]);
  const lastStateRef = useRef<ScoreState | null>(null);
  const listeningRef = useRef(false);
  useEffect(() => {
    setLiveStatus(null);
    setLiveStatusReason("");
    lastStateRef.current = null;
  }, [gameId]);

  useEffect(() => {
    if (!cacheKey) return;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(cacheKey);
    } catch {
      raw = null;
    }
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as ScoreState;
      if (!parsed || !Array.isArray(parsed.teams)) return;
      setScoreState({
        ...defaultScoreState,
        ...parsed,
      });
    } catch {
      // ignore invalid local state
    }
  }, [cacheKey]);

  useEffect(() => {
    if (!gameId) return;
    setIsLoading(true);
    setConnectionError(false);
    setWaitingTooLong(false);
    // Re-sent automatically after every reconnect (e.g. after the phone
    // briefly loses signal), so viewers keep receiving updates.
    webSocketService.sendOnEveryConnect(SocketIOClientEvents.KEEPS_INNINGS, gameId);
    webSocketService.sendOnEveryConnect(SocketIOClientEvents.GAME_JOIN, gameId);
    const interval = setInterval(() => {
      setIsLoading(webSocketService.isLoading());
      setConnectionError(webSocketService.hasConnectionError());
    }, 200);
    // No score after a while: the ID may be wrong or the scorer hasn't
    // started yet. Stop implying it's still loading and offer a reload.
    const waitTimer = setTimeout(() => setWaitingTooLong(true), 12000);
    return () => {
      clearInterval(interval);
      clearTimeout(waitTimer);
    };
  }, [gameId, webSocketService, connectionKey]);

  // A live view left open in a background tab (or a backgrounded app) would
  // otherwise download the whole match on every ball for hours. After a
  // minute out of sight we disconnect; coming back reconnects, and the
  // server sends the latest score straight away on re-join.
  useEffect(() => {
    if (!gameId || typeof document === "undefined") return;
    const HIDDEN_DISCONNECT_MS = 60_000;
    let hiddenTimer: number | undefined;
    let paused = false;
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        window.clearTimeout(hiddenTimer);
        hiddenTimer = window.setTimeout(() => {
          // Listening while another window is in front.
          if (listeningRef.current) return;
          paused = true;
          webSocketService.close();
        }, HIDDEN_DISCONNECT_MS);
      } else {
        window.clearTimeout(hiddenTimer);
        if (paused) {
          paused = false;
          setConnectionKey((key) => key + 1);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.clearTimeout(hiddenTimer);
    };
  }, [gameId, webSocketService]);

  // Tournament matches shared by the organizer ("T" + 6 characters): besides
  // the live socket, load the match from the public API so the page shows
  // the tournament, and the latest saved score (or the final result) when
  // the scorer isn't connected right now.
  const isTournamentCode = Boolean(gameId && /^T[A-Z0-9]{6}$/.test(gameId));
  const sponsors = useMemo(() => readSponsors(tournamentInfo?.sponsors), [tournamentInfo]);
  const [showingSavedScore, setShowingSavedScore] = useState(false);
  const liveDataReceivedRef = useRef(false);
  useEffect(() => {
    liveDataReceivedRef.current = false;
  }, [gameId]);
  useEffect(() => {
    if (!isTournamentCode || !gameId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`${API_ROOT_URL}/api/v1/live/${encodeURIComponent(gameId)}`);
        if (!res.ok) return;
        const { match } = (await res.json()) as { match?: PublicLiveMatch };
        if (cancelled || !match) return;
        setTournamentInfo(match);
        const snapshot = match.snapshot as Partial<ScoreState> | null;
        if (snapshot && Array.isArray(snapshot.teams) && !liveDataReceivedRef.current) {
          setScoreState({ ...defaultScoreState, ...snapshot } as ScoreState);
          setHasScoreData(true);
          setWaitingTooLong(false);
          setShowingSavedScore(match.status !== "completed");
        }
      } catch {
        // offline: the live socket (or cached score) still applies
      }
    };
    load();
    // While nobody is scoring live, refresh the saved score now and then
    // (it's updated at the end of every over).
    const timer = window.setInterval(() => {
      if (!liveDataReceivedRef.current && document.visibilityState === "visible") load();
    }, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [gameId, isTournamentCode, connectionKey]);

  const reloadGame = () => {
    webSocketService.close();
    setHasScoreData(false);
    setConnectionKey((key) => key + 1);
  };

  const inningsKeeper = useMemo(() => createInningsKeeper(), []);
  useEffect(() => {
    webSocketService.startListening(
      SocketIOServerEvents.GAME_SCORE_UPDATED,
      (data) => {
        // The scorer now sends a trimmed-down wire payload (see
        // utils/scoreStateWire.ts) to cut bandwidth -- decode it back into a
        // full ScoreState before it touches any component state, so nothing
        // downstream (rendering, localStorage cache) needs to know the wire
        // format is any different than before.
        const parsedPayload = inningsKeeper.fill(
          typeof data === "string"
            ? (JSON.parse(data) as ScoreStateWirePayload)
            : (data as ScoreStateWirePayload),
        );
        if (!parsedPayload) {
          // About finished innings we never got: joining again brings everything.
          webSocketService.send(SocketIOClientEvents.GAME_JOIN, gameId);
          return;
        }
        const decoded = decodeScoreStateWire(parsedPayload);
        const nextState = {
          ...defaultScoreState,
          ...decoded,
        };
        // The scorer reset the match (or started a new one) on this code.
        const previous = lastStateRef.current;
        if (previous && hasMatchProgress(previous) && isFreshMatchState(nextState)) {
          setResetNotice(
            previous.winningTeam
              ? t("A new match has started on this code.")
              : t("The scorer reset the match. Showing the new match."),
          );
        }
        lastStateRef.current = nextState;
        liveDataReceivedRef.current = true;
        setLiveStatus("live");
        setLiveStatusReason("");
        setShowingSavedScore(false);
        setScoreState(nextState);
        setHasScoreData(true);
        setWaitingTooLong(false);
        // Before the match there is no score to keep.
        if (cacheKey && !nextState.preMatch) {
          try {
            localStorage.setItem(cacheKey, JSON.stringify(nextState));
          } catch {
            // storage full/blocked: live view still works
          }
        }
      },
    );
  }, [webSocketService, connectionKey, cacheKey, gameId, inningsKeeper, t]);

  useEffect(() => {
    const onStatus = (data: unknown) => {
      let payload: LiveStatusPayload;
      try {
        payload = (typeof data === "string" ? JSON.parse(data) : data) as LiveStatusPayload;
      } catch {
        return;
      }
      if (!payload?.status || (payload.gameId && gameId && payload.gameId !== gameId)) return;
      setLiveStatus(payload.status);
      setLiveStatusReason(payload.reason ?? "");
      if (isTournamentCode && (payload.status === "scorer_offline" || payload.status === "ended")) {
        // Tournament codes are permanent: the page falls back to the saved
        // score and picks up live again when scoring resumes.
        liveDataReceivedRef.current = false;
        setShowingSavedScore(true);
      }
      if (payload.status === "ended" || payload.status === "not_found") {
        // Don't bring back a dead match's score the next time this link opens.
        if (cacheKey && !isTournamentCode) {
          try {
            localStorage.removeItem(cacheKey);
          } catch {
            // ignore
          }
        }
      }
    };
    const onScene = (data: unknown) => {
      try {
        const p = (typeof data === "string" ? JSON.parse(data) : data) as { gameId?: string; kind?: string; off?: boolean; screen?: unknown };
        if (p?.kind === "screen" && (!p.gameId || p.gameId === gameId)) setTournamentInfo((info) => info && { ...info, screen: p.screen });
        if (p?.kind === "commentary" && (!p.gameId || p.gameId === gameId)) setTournamentInfo((info) => info && { ...info, commentaryOff: Boolean(p.off) });
      } catch {
        // ignore
      }
    };
    webSocketService.startListening(SocketIOServerEvents.GAME_STATUS, onStatus);
    webSocketService.startListening(SocketIOServerEvents.OVERLAY_SCENE, onScene);
    return () => {
      webSocketService.stopListening(SocketIOServerEvents.GAME_STATUS, onStatus);
      webSocketService.stopListening(SocketIOServerEvents.OVERLAY_SCENE, onScene);
    };
    // isTournamentCode is derived from gameId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webSocketService, connectionKey, cacheKey, gameId]);

  const {
    isOpen: isOpenHistoryModal,
    onClose: onCloseHistoryModal,
    onOpen: onOpenHistoryModal,
  } = useDisclosure();

  const {
    isOpen: isOpenMatchWinnerModal,
    onClose: onCloseMatchWinnerModal,
    onOpen: onOpenMatchWinnerModal,
  } = useDisclosure();

  const {
    isOpen: isOpenTargetScoreModal,
    onClose: onCloseTargetScoreModal,
    onOpen: onOpenTargetScoreModal,
  } = useDisclosure();
  const {
    isOpen: isOpenPlayerScorecardModal,
    onClose: onClosePlayerScorecardModal,
    onOpen: onOpenPlayerScorecardModal,
  } = useDisclosure();

  const {
    currentBallOfOver,
    currentOver,
    recentEvents,
    score,
    wickets,
    targetOvers,
    matchLengthMode,
    totalBalls = 0,
    targetScore,
    remainingBalls,
    teams,
    winningTeam,
    recentEventsByTeams = {},
    playerRosterByTeam = {},
    playerScorecardByTeam = {},
    activePlayers = { striker: "", nonStriker: "", bowler: "" },
  } = scoreState;
  // "By balls" matches use a shorter 5-ball over instead of the standard 6,
  // so bowler figures and the innings-complete check need that same unit.
  const ballsPerOver = getBallsPerOver(matchLengthMode);
  const ballsBowledThisInnings = currentOver * ballsPerOver + currentBallOfOver;
  const isInningsBallsComplete =
    totalBalls > 0 && ballsBowledThisInnings >= totalBalls;
  const battingTeam = targetScore ? teams[1] : teams[0];
  const bowlingTeam = targetScore ? teams[0] : teams[1];
  const hasPlayerRoster = Object.values(playerRosterByTeam ?? {}).some((list) => (list ?? []).length > 0);
  // The regulation match (the whole match unless it went to a super over).
  // A Test match: the innings picked, 1st or 2nd (the 2nd once it has a ball).
  const halves = useMemo(() => testHalves(scoreState), [scoreState]);
  const [halfPick, setHalfPick] = useState<number | null>(null);
  const secondHasBall = Object.values(scoreState.recentEventsByTeams ?? {}).some((byOver) => Object.values(byOver ?? {}).some((list) => (list ?? []).length > 0));
  const halfShown = halves.length > 1 ? halfPick ?? (secondHasBall ? 1 : 0) : 0;
  const earlierHalf = halves.length > 1 && halfShown === 0;
  const test = testHeader(scoreState);
  const reg = phaseView.regulation ?? halves[halfShown];
  const regBallsPerOver = getBallsPerOver(reg.matchLengthMode);
  const regTotalBalls = test ? 0 : reg.totalBalls || (reg.targetOvers ?? 0) * regBallsPerOver;
  const regRoster = reg.playerRosterByTeam ?? {};
  // Ball-by-ball commentary exists once the first innings has a ball.
  const hasCommentary = Object.values(reg.recentEventsByTeams?.[reg.teams?.[0] ?? ""] ?? {}).some(
    (list) => (list ?? []).length > 0,
  );
  const hasWagonData =
    Object.values(reg.recentEventsByTeams ?? {}).some((overs) => hasShotData(overs)) ||
    phaseView.superOvers.some((phase) =>
      Object.values(phase.recentEventsByTeams ?? {}).some((overs) => hasShotData(overs)),
    );
  const viewerTabs: Array<{ key: ViewerTab; label: string }> = [
    { key: "live", label: winningTeam ? t("Summary") : t("Live") },
    { key: "commentary", label: t("Commentary") },
    ...(hasPlayerRoster ? [{ key: "scorecard" as const, label: t("Scorecard") }] : []),
    { key: "graphs", label: t("Graphs") },
    ...(hasPlayerRoster ? [{ key: "mvp" as const, label: t("MVP") }] : []),
    ...(hasWagonData ? [{ key: "wagon" as const, label: t("Wagon wheel") }] : []),
  ];
  const activeTab: ViewerTab =
    hasCommentary && viewerTabs.some((tab) => tab.key === viewTab) ? viewTab : "live";
  /** Phones: the batters and bowler are on the Live tab; the other tabs keep the score alone on screen. */
  const phone = useMediaQuery("(max-width:599.95px)");
  const scoreOnly = phone && activeTab !== "live";
  // Previews also give the player sheet its profile id and photo, so keep
  // them after the result too.
  const previewOf = useSquadPreviews(teams, { enabled: hasPlayerRoster, code: gameId });
  const [sheetTarget, setSheetTarget] = useState<PlayerSheetTarget | null>(null);
  const currentPartnership = winningTeam
    ? undefined
    : getLivePartnership(
        recentEventsByTeams[battingTeam],
        battingTeam,
        bowlingTeam,
        ballsPerOver,
        activePlayers.striker,
        activePlayers.nonStriker,
      );
  const currentStrikerStats = activePlayers.striker
    ? {
        name: activePlayers.striker,
        runs:
          playerScorecardByTeam[battingTeam]?.batting?.[activePlayers.striker]
            ?.runs ?? 0,
        balls:
          playerScorecardByTeam[battingTeam]?.batting?.[activePlayers.striker]
            ?.balls ?? 0,
        fours:
          playerScorecardByTeam[battingTeam]?.batting?.[activePlayers.striker]
            ?.fours ?? 0,
        sixes:
          playerScorecardByTeam[battingTeam]?.batting?.[activePlayers.striker]
            ?.sixes ?? 0,
      }
    : undefined;
  const nonStrikerStats = activePlayers.nonStriker
    ? playerScorecardByTeam[battingTeam]?.batting?.[activePlayers.nonStriker]
    : undefined;
  const currentNonStrikerStats = activePlayers.nonStriker
    ? {
        name: activePlayers.nonStriker,
        runs: nonStrikerStats?.runs ?? 0,
        balls: nonStrikerStats?.balls ?? 0,
        fours: nonStrikerStats?.fours ?? 0,
        sixes: nonStrikerStats?.sixes ?? 0,
      }
    : undefined;
  const currentBowlerStats = activePlayers.bowler
    ? {
        name: activePlayers.bowler,
        balls:
          playerScorecardByTeam[bowlingTeam]?.bowling?.[activePlayers.bowler]
            ?.balls ?? 0,
        runsConceded:
          playerScorecardByTeam[bowlingTeam]?.bowling?.[activePlayers.bowler]
            ?.runsConceded ?? 0,
        wickets:
          playerScorecardByTeam[bowlingTeam]?.bowling?.[activePlayers.bowler]
            ?.wickets ?? 0,
      }
    : undefined;
  // Casual codes only live while their scorer is connected: once the server
  // says the match ended (or isn't being scored), stop presenting the last
  // ball as live. Tournament codes fall back to the saved score instead.
  const casualNotLive =
    !isTournamentCode && (liveStatus === "ended" || liveStatus === "not_found");
  // The link was shared before the match: teams and toss instead of a score.
  const beforeMatch = Boolean(rawScoreState.preMatch);
  const statusCard = (() => {
    if (!gameId) return null;
    const offline = liveStatus === "scorer_offline";
    if (!casualNotLive && !(offline && !isTournamentCode)) return null;
    const finished = Boolean(scoreState.winningTeam);
    const seenScore = hasMatchProgress(scoreState);
    const title = offline
      ? t("Scorer is offline")
      : finished
        ? t("This match has finished")
        : beforeMatch
          ? t("The match hasn't started yet")
        : liveStatus === "ended"
          ? t("This match has ended")
          : seenScore
            ? t("This match isn't live anymore")
            : t("No live match with code {{id}}", { id: gameId });
    const body = beforeMatch
      ? offline
        ? t("The scorer's connection dropped. This page updates by itself as soon as they're back.")
        : t("The scorer closed the match for now. This page updates by itself when they open it again.")
      : offline
      ? t("The scorer's connection dropped. The score updates again as soon as they're back.")
      : finished
        ? t("Final score below. Thanks for watching!")
        : liveStatus === "ended" && liveStatusReason === "scorer_left"
          ? t("The scorer closed the match without finishing it, so the score below is the last one sent.")
          : liveStatus === "ended" && liveStatusReason === "idle"
            ? t("No ball has been scored for a long time, so this match is no longer shown as live. The score below is the last one sent.")
          : liveStatus === "ended"
            ? t("The scorer left or ended the match. The score below is the last one sent.")
            : seenScore
              ? t("Nobody is scoring it right now. The score below is the last one seen on this device.")
              : t("It may have ended, or the scorer hasn't started yet. This page updates by itself when scoring starts.");
    const tone = offline ? { bg: "#fff8e1", border: "#f0c04f", ink: "#6b4a00" } : { bg: statCardBackground, border: "rgba(12,53,88,0.12)", ink: "#0c3558" };
    return (
      <Box
        role="status"
        data-testid="live-status-card"
        sx={{
          width: "calc(100% - 24px)",
          maxWidth: 620,
          mt: 1.5,
          p: { xs: 1.5, sm: 2 },
          borderRadius: 3,
          background: tone.bg,
          border: `1px solid ${tone.border}`,
          boxShadow: "0 8px 24px rgba(8,26,56,0.18)",
          zIndex: 2,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
          <Box sx={{ color: offline ? "#b07800" : finished ? "#c69214" : "#8a96a3", display: "flex", mt: 0.2 }}>
            {offline ? <WifiOffRounded /> : finished ? <EmojiEventsRounded /> : <SensorsRounded />}
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography sx={{ fontWeight: 900, color: tone.ink, fontSize: "calc(16px * var(--app-font-scale, 1))", lineHeight: 1.25 }}>
              {title}
            </Typography>
            <Typography sx={{ color: tone.ink, opacity: 0.85, fontWeight: 600, fontSize: "calc(13.5px * var(--app-font-scale, 1))", mt: 0.4 }}>
              {body}
            </Typography>
          </Box>
        </Box>
        {!offline && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.5 }}>
            <Button
              data-ga-click="ended_game_live_matches"
              variant="contained"
              startIcon={<SensorsRounded />}
              onClick={() => navigate("/explore/live")}
              sx={{
                flex: { xs: "1 1 100%", sm: "0 0 auto" },
                textTransform: "none",
                fontWeight: 800,
                borderRadius: 999,
                color: "#fff",
                background: "linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)",
              }}
            >
              {t("See live matches")}
            </Button>
            <Button
              data-ga-click="ended_game_join_other"
              variant="outlined"
              onClick={() => navigate("/join-game")}
              sx={{ flex: "1 1 auto", textTransform: "none", fontWeight: 800, borderRadius: 999 }}
            >
              {t("Join another game")}
            </Button>
            <Button
              data-ga-click="ended_game_home"
              variant="outlined"
              startIcon={<HomeRounded />}
              onClick={() => navigate("/")}
              sx={{ flex: "1 1 auto", textTransform: "none", fontWeight: 800, borderRadius: 999 }}
            >
              {t("Home")}
            </Button>
          </Box>
        )}
      </Box>
    );
  })();

  const winningResultText = useMemo(() => {
    if (!winningTeam) return "";
    return getWinningSummaryFromSnapshot(mergedMatch(phaseView), winningTeam).resultText;
  }, [phaseView, winningTeam]);

  // Somebody listens: the voice, and the last lines on the Live tab.
  const [commentaryLang] = useCommentaryLang();
  const commentator = useCommentator(hasScoreData ? scoreState : null, winningResultText, commentaryLang);
  listeningRef.current = commentator.on;
  const commentaryOff = Boolean(tournamentInfo?.commentaryOff);
  const { on: speaking, stop: stopSpeaking } = commentator;
  useEffect(() => {
    if (commentaryOff && speaking) stopSpeaking();
  }, [commentaryOff, speaking, stopSpeaking]);
  const latestLines = useMemo(() => liveItems(scoreState, commentaryLang).slice(-3).reverse(), [scoreState, commentaryLang]);

  // Show the result once per finished match. Once the viewer closes it, it
  // stays closed (it used to reopen immediately, leaving them stuck on it).
  const [winnerDismissedFor, setWinnerDismissedFor] = useState("");
  useEffect(() => {
    if (winningTeam && winnerDismissedFor !== winningTeam) {
      onOpenMatchWinnerModal();
    } else if (isOpenMatchWinnerModal) {
      onCloseMatchWinnerModal();
    }
  }, [
    isOpenMatchWinnerModal,
    onCloseMatchWinnerModal,
    onOpenMatchWinnerModal,
    winningTeam,
    winnerDismissedFor,
  ]);
  // The chase as it would start now (rain may already have changed it).
  const nextChase = startChase({ score, totalBalls, rain: scoreState.rain }, matchLengthMode ?? "overs");
  const dismissWinner = () => setWinnerDismissedFor(winningTeam || "");
  const openScorecardTab = () => {
    setViewTab("scorecard");
    window.setTimeout(() => {
      document.getElementById("viewer-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };
  const viewFullScorecard = () => {
    dismissWinner();
    setViewTab("scorecard");
    window.setTimeout(() => {
      document.getElementById("viewer-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 300);
  };

  /** The first innings is over and the chase has not started. */
  const inningsBreak = Boolean(isInningsBallsComplete && !remainingBalls && !targetScore && !winningTeam);
  const sawPlayRef = useRef(false);
  useEffect(() => {
    if (inningsBreak) {
      // Only for people who were watching when the innings ended. Whoever
      // opens the page during the break sees the target on the page itself.
      if (sawPlayRef.current) onOpenTargetScoreModal();
    } else {
      if (hasScoreData) sawPlayRef.current = true;
      onCloseTargetScoreModal();
    }
  }, [
    inningsBreak,
    hasScoreData,
    onOpenTargetScoreModal,
    onCloseTargetScoreModal,
  ]);

  let eventsToShow: any[] = [];
  let recentEventsStatusMessage: string | undefined;
  let recentEventsLabel: string | undefined;
  if (
    recentEvents &&
    typeof currentOver === "number" &&
    Number.isFinite(currentOver) &&
    currentOver >= 0
  ) {
    const current = Array.isArray(recentEvents[currentOver])
      ? recentEvents[currentOver]
      : [];
    if (current.length > 0) {
      eventsToShow = current;
    } else if (currentOver > 0 && currentBallOfOver === 0) {
      const previous = Array.isArray(recentEvents[currentOver - 1])
        ? recentEvents[currentOver - 1]
        : [];
      if (previous.length > 0) {
        eventsToShow = previous;
        recentEventsLabel = t("Over {{n}} complete · Waiting for next over", {
          n: currentOver,
        });
      } else {
        recentEventsStatusMessage = t("Over complete. Waiting for next over.");
      }
    }
  }

  console.log("playerScorecardByTeam", playerScorecardByTeam);
  console.log("playerRosterByTeam", playerRosterByTeam);
  console.log("activePlayers", activePlayers);

  return (
    <>
      <MetaHelmet
        pageTitle="Live Cricket Scoreboard"
        canonical={matchCanonicalPath}
        description="Follow this live cricket scoreboard with real-time runs, wickets, overs, and batting or bowling updates."
        keywords="live cricket scoreboard, cricket score live, ball by ball cricket updates, cricket match tracker"
      />
      <AppBar
        gameId={gameId}
        onShowHistory={onOpenHistoryModal}
        onShowPlayerScorecard={hasCommentary && hasPlayerRoster ? openScorecardTab : onOpenPlayerScorecardModal}
        onShare={gameId ? () => openShare() : undefined}
        onLiveWithScorecard={gameId ? () => openShare("tv") : undefined}
        onScoreOnStream={gameId && hasPlayerRoster ? () => openShare("overlay") : undefined}
      />
      {gameId && (
        <ShareSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          title="Share live score"
          part={sharePart}
          url={`${APP_URL}/join-game/${gameId}`}
          tvGameId={gameId}
          teams={teams}
          // Live-stream overlay only for matches scored with players.
          streamOverlayGameId={
            hasPlayerRoster ? gameId : undefined
          }
          text="Watch the match live, ball by ball"
          fileName="live-score.png"
          makeImage={() => {
            if (test) {
              return matchStoryCard({
                heading: tournamentInfo?.tournamentName || `${teams[0]} vs ${teams[1]}`,
                live: !winningTeam,
                teams: teams.map((name) => ({ name, score: testScoreLine(scoreState, name) || undefined, batting: !winningTeam && name === battingTeam })),
                status: winningResultText || [test.day, test.situation].filter(Boolean).join(" · "),
                url: `${APP_URL}/join-game/${gameId}`,
              });
            }
            // teams never rotate: teams[0] bats first, teams[1] chases.
            const chasing = targetScore > 0;
            const overs = `${currentOver}.${currentBallOfOver}`;
            const balls = currentOver * ballsPerOver + currentBallOfOver;
            const crr = balls ? ((score * ballsPerOver) / balls).toFixed(2) : "0.00";
            return matchStoryCard({
              heading: tournamentInfo?.tournamentName || `${teams[0]} vs ${teams[1]}`,
              live: !winningTeam,
              teams: [
                chasing
                  ? { name: teams[0], score: String(firstInningsRuns(scoreState)) }
                  : { name: teams[0], score: `${score}/${wickets}`, overs, batting: true },
                chasing
                  ? { name: teams[1], score: `${score}/${wickets}`, overs, batting: true }
                  : { name: teams[1] },
              ],
              status: winningResultText
                ? winningResultText
                : chasing
                  ? `${teams[1]} need ${Math.max(targetScore - score, 0)} runs${isRevisedTarget(scoreState) ? `. ${revisedTargetText(scoreState)}` : ""}`
                  : `Current run rate ${crr}`,
              url: `${APP_URL}/join-game/${gameId}`,
            });
          }}
        />
      )}
      {/* Ads disabled on live scoreboard screens to comply with AdSense content policies */}
      <Box
        sx={{
          // Fill the space left under the app bar rather than adding a
          // second full screen height (which caused a needless scrollbar,
          // most visibly on iOS).
          flex: 1,
          minHeight: 0,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%))",
          position: "relative",
          // "clip" where the browser knows it: with "hidden" the score below could not stay on screen.
          overflowX: "hidden",
          "@supports (overflow: clip)": { overflowX: "clip", overflowY: "visible" },
        }}
      >
        <LoadingOverlay
          isLoading={isLoading && !connectionError && !hasScoreData}
          label={t("Connecting to live match…")}
        />
        <BackToListButton
          sx={{ maxWidth: 940, px: { xs: 1.5, sm: 2 }, mt: { xs: 1.25, sm: 1.75 }, mb: { xs: 1, sm: 1.25 } }}
        />
        {statusCard}
        {gameId && !hasScoreData && (connectionError || (waitingTooLong && !casualNotLive)) ? (
          <Box
            role="alert"
            sx={{
              width: "calc(100% - 24px)",
              maxWidth: 560,
              mt: 2,
              p: 2,
              borderRadius: 3,
              background: "rgba(255,255,255,0.96)",
              boxShadow: "0 8px 24px rgba(8,26,56,0.18)",
              textAlign: "center",
              zIndex: 2,
            }}
          >
            <Typography
              sx={{
                color: "var(--app-accent-text, #185a9d)",
                fontWeight: 800,
                fontSize: "calc(16px * var(--app-font-scale, 1))",
                mb: 0.5,
              }}
            >
              {connectionError
                ? t("Can't connect to the live score server")
                : t("Waiting for live score for game {{id}}", { id: gameId })}
            </Typography>
            <Typography
              sx={{
                color: "var(--app-accent-text, #185a9d)",
                opacity: 0.85,
                fontSize: "calc(14px * var(--app-font-scale, 1))",
                mb: 1.5,
              }}
            >
              {connectionError
                ? t("Check your internet connection and try again.")
                : t("Check the Game ID is correct, or wait for the scorer to start the match.")}
            </Typography>
            <Button
              data-ga-click="reload_live_game"
              variant="contained"
              startIcon={<ReplayRounded />}
              onClick={reloadGame}
              sx={{
                textTransform: "none",
                fontWeight: 800,
                borderRadius: 999,
                px: 3,
                color: "#fff",
                background:
                  "linear-gradient(90deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)",
              }}
            >
              {t("Reload game")}
            </Button>
          </Box>
        ) : null}
        {tournamentInfo && (
          <Box
            sx={{
              width: { xs: "calc(100% - 24px)", sm: "calc(100% - 32px)" },
              maxWidth: 940,
              mt: { xs: 1.5, sm: 2 },
              px: { xs: 1.5, sm: 2 },
              py: 1.25,
              borderRadius: 3,
              background: statCardBackground,
              boxShadow: "0 6px 18px rgba(8,26,56,0.14)",
              display: "flex",
              alignItems: "center",
              gap: 1.25,
            }}
          >
            <EmojiEventsRounded sx={{ color: "#c69214", flex: "none" }} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography sx={{ fontWeight: 900, color: "#0c3558", lineHeight: 1.2, whiteSpace: "normal", overflowWrap: "break-word" }}>
                {tournamentInfo.tournamentName}
              </Typography>
              <Typography sx={{ fontSize: 13, fontWeight: 700, color: "#526274" }}>
                {tournamentInfo.status === "completed" || scoreState.winningTeam
                  ? [t("Final"), tournamentInfo.resultText || (winningResultText || tournamentInfo.winnerTeamName)]
                      .filter(Boolean)
                      .join(" · ")
                  : showingSavedScore
                    ? t("Score saved at the end of the last over · live updates resume when the scorer is back online")
                    : `${tournamentInfo.team1.name} vs ${tournamentInfo.team2.name}`}
              </Typography>
            </Box>
            {tournamentInfo.status === "in_progress" && !showingSavedScore && !scoreState.winningTeam && (
              <Box
                component="span"
                sx={{ flex: "none", fontSize: 12, fontWeight: 900, color: "#fff", background: "#e0463c", borderRadius: 999, px: 1, py: 0.25 }}
              >
                ● {t("LIVE")}
              </Box>
            )}
          </Box>
        )}
        {phaseView.regulation && (
          <Box
            data-testid="super-over-badge"
            sx={{
              mt: { xs: 1.25, sm: 1.75 },
              px: 1.5,
              py: 0.4,
              borderRadius: 99,
              fontWeight: 900,
              fontSize: "calc(12px * var(--app-font-scale, 1))",
              letterSpacing: 0.6,
              textTransform: "uppercase",
              color: LIVE_BOARD.onGold,
              background: `linear-gradient(180deg, ${LIVE_BOARD.goldLight} 0%, ${LIVE_BOARD.gold} 100%)`,
              boxShadow: "0 4px 12px rgba(0,0,0,0.18)",
            }}
          >
            {t(superOverLabel(phaseView.superOvers.length - 1, phaseView.superOvers.length))} · {t("Match tied")}
          </Box>
        )}
        {/* Sticky ScoreDisplay for mobile */}
        <Box
          className="app-view-score-sticky"
          sx={{
            ...(casualNotLive ? { filter: "grayscale(0.7)", opacity: 0.75 } : {}),
            width: "100%",
            maxWidth: 940,
            minHeight: "auto",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            // Stays on screen only while it is just the score: with the players it would cover half a phone.
            position: { xs: (scoreOnly || !currentStrikerStats) && !beforeMatch ? "sticky" : "relative", sm: "relative" },
            // Under the top bar, which stays as well.
            top: { xs: (scoreOnly || !currentStrikerStats) && !beforeMatch ? "calc(var(--app-header-height, 65px) + var(--app-root-offset, 0px))" : "auto", sm: "unset" },
            zIndex: 9,
            boxSizing: "border-box",
            // Same side margin as the back button and status card above.
            px: { xs: 1.5, sm: 2 },
            py: { xs: 1.25, sm: 1.75 },
            mb: sectionGap,
            background: {
              xs: "var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%))",
              sm: "none",
            },
          }}
        >
          {beforeMatch ? <PreMatchView state={rawScoreState} /> : <ScoreDisplay
            score={score}
            wickets={wickets}
            overs={Number(`${currentOver}.${currentBallOfOver}`)}
            targetOvers={targetOvers}
            matchLengthMode={matchLengthMode}
            totalBalls={totalBalls}
            targetScore={targetScore}
            rain={scoreState.rain}
            test={test}
            remainingBalls={remainingBalls}
            teamName={targetScore ? teams[1] : teams[0]}
            currentStriker={scoreOnly ? undefined : currentStrikerStats}
            currentNonStriker={scoreOnly ? undefined : currentNonStrikerStats}
            currentBowler={scoreOnly ? undefined : currentBowlerStats}
            partnership={scoreOnly ? undefined : currentPartnership}
            onPlayerClick={(name, role) => setSheetTarget({ name, team: role === "batter" ? battingTeam : bowlingTeam })}
          />}
        </Box>
        {/* Main content scrollable on mobile */}
        <Box
          className="app-view-main-content"
          sx={{
            width: "100%",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-start",
            overflowY: "visible",
            pt: 0,
            px: { xs: 1.5, sm: 2 },
          }}
        >
          {gameId && (
            <Box sx={{ width: "100%", maxWidth: 940, display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "center", mb: sectionGap }}>
              <Button
                data-ga-click="viewer_tv_view"
                onClick={() => openTvView()}
                startIcon={<LiveTvRounded />}
                sx={{
                  borderRadius: 99,
                  px: 2,
                  py: 0.75,
                  textTransform: "none",
                  fontWeight: 900,
                  fontSize: "calc(14px * var(--app-font-scale, 1))",
                  color: `${LIVE_BOARD.goldLight} !important`,
                  background: `linear-gradient(135deg, ${LIVE_BOARD.top} 0%, ${LIVE_BOARD.green} 100%)`,
                  border: `1px solid ${LIVE_BOARD.gold}`,
                  boxShadow: "0 6px 16px rgba(0,0,0,0.2)",
                  "&:hover": { background: `linear-gradient(135deg, ${LIVE_BOARD.top} 0%, ${LIVE_BOARD.green} 100%)` },
                }}
              >
                {t("Watch in TV view")}
              </Button>
              {commentator.available && !commentaryOff && !commentator.on && !winningResultText && !casualNotLive && (
                <Button
                  data-ga-click="commentary_listen"
                  onClick={commentator.start}
                  startIcon={<CampaignRounded />}
                  sx={{
                    borderRadius: 99,
                    px: 2,
                    py: 0.75,
                    textTransform: "none",
                    fontWeight: 900,
                    fontSize: "calc(14px * var(--app-font-scale, 1))",
                    color: `${LIVE_BOARD.onGold} !important`,
                    background: `linear-gradient(180deg, ${LIVE_BOARD.goldLight} 0%, ${LIVE_BOARD.gold} 100%)`,
                    "&:hover": { background: LIVE_BOARD.gold },
                  }}
                >
                  {t("Listen to commentary")}
                </Button>
              )}
              {commentator.on && <ListenBar onStop={commentator.stop} />}
              {!winningResultText && (
                <FollowButton
                  kind="match"
                  id={gameId}
                  sx={{ background: `linear-gradient(135deg, ${LIVE_BOARD.top} 0%, ${LIVE_BOARD.green} 100%)`, "&:hover": { background: `linear-gradient(135deg, ${LIVE_BOARD.top} 0%, ${LIVE_BOARD.green} 100%)` } }}
                />
              )}
            </Box>
          )}
          {rawScoreState.toss && !beforeMatch && (
            <Typography
              data-testid="toss-result"
              sx={{ width: "100%", maxWidth: 620, mb: sectionGap, px: 2, py: 1, boxSizing: "border-box", borderRadius: 3, textAlign: "center", fontWeight: 800, fontSize: "calc(15px * var(--app-font-scale, 1))", lineHeight: 1.35, overflowWrap: "anywhere", color: "#1d2b26", background: statCardBackground }}
            >
              {t(...tossText(rawScoreState.toss))}
            </Typography>
          )}
          {sponsors.length > 0 && (
            <Box sx={{ width: "100%", maxWidth: 940, mb: sectionGap }}>
              <SponsorStrip sponsors={sponsors} compact />
            </Box>
          )}
          {winningResultText ? (
            <Box
              className="app-view-result-banner-wrap"
              sx={{
                width: "100%",
                maxWidth: 620,
                mx: "auto",
                mb: sectionGap,
                px: 0,
              }}
            >
              <Box
                sx={{
                  borderRadius: 2.5,
                  border: "1.5px solid var(--app-accent-start, #43cea2)",
                  background: "rgba(255,255,255,0.9)",
                  boxShadow:
                    "0 2px 10px 0 color-mix(in srgb, var(--app-accent-end, #185a9d) 13%, transparent 87%)",
                  py: 0.9,
                  px: 1.2,
                  textAlign: "center",
                }}
              >
                <Typography
                  sx={{
                    color: "#0d8a52",
                    fontWeight: 800,
                    fontSize: {
                      xs: "calc(14px * var(--app-font-scale, 1))",
                      sm: "calc(15px * var(--app-font-scale, 1))",
                    },
                  }}
                >
                  {winningResultText}
                </Typography>
              </Box>
            </Box>
          ) : null}
          {inningsBreak && (
            <Box role="status" sx={{ width: "100%", maxWidth: 620, mb: sectionGap, px: 2, py: 1.25, boxSizing: "border-box", borderRadius: 3, textAlign: "center", color: LIVE_BOARD.onGold, background: `linear-gradient(180deg, ${LIVE_BOARD.goldLight} 0%, ${LIVE_BOARD.gold} 100%)` }}>
              <Typography sx={{ fontWeight: 900, fontSize: "calc(16px * var(--app-font-scale, 1))", lineHeight: 1.3, overflowWrap: "anywhere", color: "inherit" }}>
                {t("{{team}} need {{runs}} runs to win", { team: teams[1], runs: nextChase.targetScore })}
              </Typography>
              <Typography sx={{ fontWeight: 600, fontSize: "calc(14px * var(--app-font-scale, 1))", color: "inherit" }}>
                {[t("Innings break"), revisedTargetText(nextChase)].filter(Boolean).join(" · ")}
              </Typography>
            </Box>
          )}
          {/* New batter / bowler card: its own row under the score (not in
              the sticky score bar, and full width on wide screens). */}
          {!winningTeam && (
            <Box sx={{ width: "100%", maxWidth: 940, mb: sectionGap, "&:empty": { display: "none" } }}>
              <NewPlayerPreview
                battingTeam={battingTeam}
                bowlingTeam={bowlingTeam}
                striker={activePlayers.striker}
                nonStriker={activePlayers.nonStriker}
                bowler={activePlayers.bowler}
                inningsEvents={Object.values(recentEventsByTeams[battingTeam] ?? {}).flat()}
                lookup={previewOf}
              />
            </Box>
          )}
          {/* Tabs keep the page short: the live view, commentary, scorecard, graphs and MVP. */}
          {hasCommentary && (
            <Box
              id="viewer-tabs"
              sx={{
                width: "100%",
                maxWidth: 940,
                mb: 1.25,
                scrollMarginTop: 120,
              }}
            >
              <SlideTabs
                value={activeTab}
                onChange={(_e, v: ViewerTab) => setViewTab(v)}
                tone="board"
                fill
                app
                aria-label={t("Match sections")}
              >
                {viewerTabs.map((tab) => (
                  <Tab key={tab.key} value={tab.key} aria-label={tab.label} label={<TabName text={tab.label} short={tab.key === "commentary" ? t("Ball by ball") : tab.key === "scorecard" ? t("Score card") : tab.key === "live" && winningTeam ? t("Result") : tab.label} />} icon={VIEWER_TAB_ICONS[tab.key]} data-ga-click={`viewer_tab_${tab.key}`} />
                ))}
              </SlideTabs>
            </Box>
          )}

          {activeTab === "live" && !beforeMatch && (
            <>
              <Box
                sx={{
                  width: "100%",
                  maxWidth: 940,
                  display: "flex",
                  justifyContent: "center",
                  mb: sectionGap,
                }}
              >
                <RecentEvents
                  events={eventsToShow}
                  statusMessage={recentEventsStatusMessage}
                  label={recentEventsLabel}
                />
              </Box>
              {latestLines.length > 0 && (
                <Box data-testid="latest-commentary" sx={{ width: "100%", maxWidth: 940, boxSizing: "border-box", mb: sectionGap, px: { xs: 1.5, sm: 2 }, pt: 1.25, pb: 0.5, borderRadius: 3, background: statCardBackground, boxShadow: "0 6px 18px rgba(8,26,56,0.14)" }}>
                  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
                    <Typography component="h2" sx={{ fontWeight: 900, fontSize: "calc(16px * var(--app-font-scale, 1))", color: "#1d2b26" }}>{t("Commentary")}</Typography>
                    <CommentaryLangToggle />
                    <Button data-ga-click="viewer_all_commentary" onClick={() => setViewTab("commentary")} sx={{ minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, fontSize: "calc(14px * var(--app-font-scale, 1))", color: "#14543f" }}>
                      {t("See all")}
                    </Button>
                  </Box>
                  {latestLines.map((item) => <CommentaryRow key={item.key} item={item} lang={commentaryLang} />)}
                </Box>
              )}
              <Box sx={{ width: "100%", maxWidth: 940, mb: 1.5, display: "grid", gap: 1.5 }}>
                <MatchCentre
                  view="winbar"
                  teams={teams}
                  recentEventsByTeams={recentEventsByTeams}
                  targetScore={targetScore ?? 0}
                  totalBalls={test ? 0 : totalBalls || (targetOvers ?? 0) * ballsPerOver}
                  ballsPerOver={ballsPerOver}
                  playerRosterByTeam={playerRosterByTeam}
                  allOutAt={scoreState?.allOutAt}
                  winningTeam={winningTeam}
                />
                {phaseView.regulation && (
                  <SuperOverSummary
                    regulation={phaseView.regulation}
                    superOvers={phaseView.superOvers}
                    winningTeam={winningTeam}
                  />
                )}
                <InningsSnapshot
                  overs={recentEventsByTeams[battingTeam] ?? recentEvents}
                  battingTeam={battingTeam}
                  bowlingTeam={bowlingTeam}
                  ballsPerOver={ballsPerOver}
                  totalBalls={test ? 0 : totalBalls || (targetOvers ?? 0) * ballsPerOver}
                  targetScore={realTarget(scoreState)}
                  score={score}
                  ballsBowled={ballsBowledThisInnings}
                />
              </Box>
            </>
          )}

          {(activeTab === "commentary" || activeTab === "graphs" || activeTab === "mvp" || activeTab === "wagon") && (
            <Box sx={{ width: "100%", maxWidth: 940, mb: 1.5, "& > :first-of-type": { mt: 0 } }}>
              {halves.length > 1 && activeTab !== "mvp" && <Box sx={{ mb: 1.25 }}><TestHalfTabs value={halfShown} onChange={setHalfPick} tone="board" /></Box>}
              <MatchCentre
                key={`${activeTab}${halfShown}`}
                view={activeTab}
                wholeMatch={test ? scoreState : undefined}
                teams={reg.teams}
                recentEventsByTeams={reg.recentEventsByTeams}
                targetScore={reg.targetScore ?? 0}
                totalBalls={regTotalBalls}
                firstInningsBalls={reg.rain?.firstBalls}
                ballsPerOver={regBallsPerOver}
                playerRosterByTeam={regRoster}
                allOutAt={reg.allOutAt}
                winningTeam={phaseView.regulation ? "Tied" : winningTeam}
                superOvers={activeTab === "commentary" || activeTab === "wagon" ? phaseView.superOvers : undefined}
              />
            </Box>
          )}

          {activeTab === "scorecard" && (
            <Box id="viewer-full-scorecard" sx={{ width: "100%", maxWidth: 940, pb: 1.2, display: "grid", gap: 1.5 }}>
              {halves.length > 1 && <TestHalfTabs value={halfShown} onChange={setHalfPick} tone="board" />}
              {winningTeam && (
                <Box>
                  <PdfButton
                    event="scorecard_pdf"
                    fileName={pdfFileName(reg.teams[0], "vs", reg.teams[1], "scorecard")}
                    url={`${APP_URL}/join-game/${gameId}`}
                    make={async () => {
                      const { scorecardPdf } = await import("../utils/cricketPdfs");
                      return scorecardPdf({
                        teams: reg.teams,
                        resultText: winningResultText,
                        note: revisedTargetText(reg),
                        innings: pdfInnings(test ? scoreState : reg, phaseView.superOvers),
                        url: `${APP_URL}/join-game/${gameId}`,
                      });
                    }}
                  >
                    {t("Download PDF")}
                  </PdfButton>
                </Box>
              )}
              <Box>
                {phaseView.regulation && <ScorecardHeading>{t("Match")}</ScorecardHeading>}
                <PlayerScorecardPanel
                  key={halfShown}
                  inningNames={test ? reg.teams : undefined}
                  teams={reg.teams}
                  targetScore={reg.targetScore}
                  targetNote={revisedTargetText(reg)}
                  matchLengthMode={reg.matchLengthMode}
                  playerRosterByTeam={regRoster}
                  playerScorecardByTeam={reg.playerScorecardByTeam ?? {}}
                  recentEventsByTeams={reg.recentEventsByTeams}
                  striker={phaseView.regulation || earlierHalf ? undefined : activePlayers.striker}
                  bowler={phaseView.regulation || earlierHalf ? undefined : activePlayers.bowler}
                  editable={false}
                  showHeader
                  onPlayerClick={(team, name) => setSheetTarget({ team, name })}
                />
              </Box>
              {phaseView.superOvers.map((phase, i) => {
                const last = i === phaseView.superOvers.length - 1;
                const ps = last ? scoreState : phaseToScoreState(phase, phase.winningTeam);
                return (
                  <Box key={`so-${i}`}>
                    <ScorecardHeading gold>{t(superOverLabel(i, phaseView.superOvers.length))}</ScorecardHeading>
                    <PlayerScorecardPanel
                      teams={ps.teams}
                      targetScore={ps.targetScore}
                      matchLengthMode={ps.matchLengthMode}
                      playerRosterByTeam={ps.playerRosterByTeam ?? {}}
                      playerScorecardByTeam={ps.playerScorecardByTeam ?? {}}
                      recentEventsByTeams={ps.recentEventsByTeams}
                      striker={last && phaseView.superOverLive ? activePlayers.striker : undefined}
                      bowler={last && phaseView.superOverLive ? activePlayers.bowler : undefined}
                      editable={false}
                      showHeader
                      onPlayerClick={(team, name) => setSheetTarget({ team, name })}
                    />
                  </Box>
                );
              })}
            </Box>
          )}
        </Box>
        <PlayerSheet
          target={sheetTarget}
          onClose={() => setSheetTarget(null)}
          snapshot={test ? scoreState : {
            teams: reg.teams,
            recentEventsByTeams: reg.recentEventsByTeams,
            playerRosterByTeam: regRoster,
            winningTeam,
            matchLengthMode: reg.matchLengthMode,
          }}
          ballsPerOver={ballsPerOver}
          preview={sheetTarget ? previewOf(sheetTarget.team, sheetTarget.name) : undefined}
        />
        {activePlayers?.striker && (
          <PlayerScorecardModal
            open={isOpenPlayerScorecardModal}
            onClose={onClosePlayerScorecardModal}
            teams={teams}
            targetScore={targetScore}
            targetNote={revisedTargetText(scoreState)}
            matchLengthMode={matchLengthMode}
            playerRosterByTeam={playerRosterByTeam}
            playerScorecardByTeam={playerScorecardByTeam}
            recentEventsByTeams={recentEventsByTeams}
            striker={activePlayers.striker}
            bowler={activePlayers.bowler}
            editable={false}
          />
        )}
        <Snackbar
          open={Boolean(resetNotice)}
          autoHideDuration={5000}
          onClose={() => setResetNotice("")}
          message={resetNotice}
        />
        {isOpenMatchWinnerModal && (
          <MatchWinnerModal
            open={isOpenMatchWinnerModal}
            teamName={winningTeam}
            resultText={winningResultText}
            endsHere={Boolean(scoreState.rain?.stopped)}
            test={Boolean(test)}
            onClose={dismissWinner}
            onViewScorecard={hasPlayerRoster ? viewFullScorecard : undefined}
            onShare={
              gameId
                ? () => {
                    dismissWinner();
                    openShare();
                  }
                : undefined
            }
            onHome={() => navigate("/")}
          />
        )}

        {isOpenTargetScoreModal && (
          <TargetScoreModal
            open={isOpenTargetScoreModal}
            teamName={teams[1]}
            targetScore={nextChase.targetScore}
            note={revisedTargetText(nextChase)}
            onClose={onCloseTargetScoreModal}
            onHome={() => navigate("/")}
          />
        )}

        {isOpenHistoryModal && (
          <HistoryModal
            open={isOpenHistoryModal}
            earlier={halves.length > 1 ? halves[0] : undefined}
            handleClose={onCloseHistoryModal}
            teams={teams}
            recentEventsByTeams={recentEventsByTeams}
            resultText={winningResultText}
          />
        )}
      </Box>
    </>
  );
};

export default ViewCricketScorer;
