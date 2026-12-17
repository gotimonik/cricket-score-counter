import React, { useEffect, useMemo, useRef, useState } from "react";
import AdSenseBanner from "./AdSenseBanner";
import { useKeepAutoAdsOut } from "../hooks/useKeepAutoAdsOut";
import PlayerFeaturesSection from "./home/PlayerFeaturesSection";
import HomeLiveMatches from "./home/HomeLiveMatches";
import HomePlayerPromo from "./home/HomePlayerPromo";
import HomeBenefits from "./home/HomeBenefits";
import { SkeletonBlock } from "./ui/Skeletons";
import HomeAwardsShowcase from "./home/HomeAwardsShowcase";
import HomeStreamShowcase from "./home/HomeStreamShowcase";
import HomeGrounds3DPromo from "./home/HomeGrounds3DPromo";
import PromoBannerCard from "./PromoBannerCard";
import { Box, Typography, Chip, Stack, Button } from "@mui/material";
import {
  Android as AndroidIcon,
  Apple as AppleIcon,
  EmojiEventsRounded,
  GroupsRounded,
  HistoryRounded,
  JoinInner,
  SportsCricketRounded,
} from "@mui/icons-material";
import { BOARD } from "../utils/brand";

import AppBar from "./AppBar";
import MetaHelmet from "./MetaHelmet";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ANDROID_APP_URL,
  IOS_APP_URL,
  SocketIOClientEvents,
  SocketIOServerEvents,
} from "../utils/constant";
import useSWR from "swr";
import WebSocketService from "../services/WebSocketService";
import StatsService from "../services/StatsService";
import { IS_IOS_APP } from "../utils/platform";
import { startAs } from "../utils/playerOnboarding";

type LiveUpdatePayloadItem = { gameId?: string; text?: unknown };

const getLiveUpdateText = (item: unknown): string | null => {
  if (typeof item === "string") {
    return item.trim() || null;
  }
  if (item && typeof item === "object") {
    const text = (item as LiveUpdatePayloadItem).text;
    return typeof text === "string" && text.trim() ? text.trim() : null;
  }
  return null;
};

const normalizeLiveUpdates = (payload: unknown): string[] => {
  let parsedPayload = payload;
  if (typeof payload === "string") {
    try {
      parsedPayload = JSON.parse(payload);
    } catch {
      const text = getLiveUpdateText(payload);
      return text ? [text] : [];
    }
  }

  const source = Array.isArray(parsedPayload)
    ? parsedPayload
    : parsedPayload && typeof parsedPayload === "object"
      ? ((parsedPayload as { updates?: unknown; data?: unknown }).updates ??
        (parsedPayload as { updates?: unknown; data?: unknown }).data)
      : null;

  return Array.isArray(source)
    ? source
        .map(getLiveUpdateText)
        .filter((text): text is string => Boolean(text))
    : [];
};

// Parses the live ACTIVE_USERS_COUNT socket broadcast the backend sends on
// every connect/disconnect. If it's ever unreachable, the simulated
// counter below keeps nudging itself instead.
const normalizeActiveUsersCount = (payload: unknown): number | null => {
  let parsed = payload;
  if (typeof payload === "string") {
    try {
      parsed = JSON.parse(payload);
    } catch {
      parsed = null;
    }
  }
  if (typeof parsed === "number" && Number.isFinite(parsed)) {
    return Math.max(0, Math.round(parsed));
  }
  if (parsed && typeof parsed === "object") {
    const count =
      (parsed as { count?: unknown; activeUsers?: unknown }).count ??
      (parsed as { count?: unknown; activeUsers?: unknown }).activeUsers;
    if (typeof count === "number" && Number.isFinite(count)) {
      return Math.max(0, Math.round(count));
    }
  }
  return null;
};

const Home: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [liveIndex, setLiveIndex] = useState(0);
  const [liveUpdatesReady, setLiveUpdatesReady] = useState(false);
  const { t } = useTranslation();
  const shouldSkipLiveFetch =
    typeof navigator !== "undefined" && navigator.userAgent === "ReactSnap";
  // The live-matches strip and player promo are left out of the prerendered
  // HTML. Rendering them on the client's very FIRST render (before mount)
  // made that render differ from the HTML, so hydration failed (#418/#423)
  // and React re-drew the entire page -- a big layout shift on every visit.
  // Only add them once hydration has finished.
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => setHasMounted(true), []);
  const showLiveSections = hasMounted && !shouldSkipLiveFetch;
  const defaultLiveUpdates = useMemo(
    () => [
      "Street Warriors 32/0 (2.4)  •  CRR 12.0",
      "Club Smashers 109/7 (12.0)  •  Final Over",
      "Green Warriors 58/1 (5.1)  •  CRR 11.2",
      "Royal Kings 132/5 (14.0)  •  Last 6 balls",
      "Sunrise Strikers 41/3 (3.5)  •  RRR 12.8",
      "City Challengers 64/2 (6.0)  •  Partnership 40",
      "Lake Riders 99/6 (10.2)  •  Needs 18 in 10",
      "Storm Blasters 87/4 (9.0)  •  Powerplay done",
      "Gully Stars 27/0 (1.5)  •  CRR 14.7",
    ],
    [],
  );
  const [liveUpdates, setLiveUpdates] = useState<string[]>(defaultLiveUpdates);
  // Fixed placeholder for the very first render (including the prerender
  // pass -- see scripts/prerender.js), which must come out identical on
  // the server and the client or hydration fails (React error #418).
  // Randomizing it only after mount (see the effect below) keeps that
  // first render deterministic everywhere, then nudges it every few
  // seconds, until the real counts load from GET /api/v1/stats or a live
  // ACTIVE_USERS_COUNT socket event arrives, either of which switches this
  // over to real data.
  const [activeUsersCount, setActiveUsersCount] = useState(128);
  const [totalUsersCount, setTotalUsersCount] = useState<number | null>(null);
  const activeUsersIsLiveRef = useRef(false);

  useEffect(() => {
    if (shouldSkipLiveFetch || activeUsersIsLiveRef.current) {
      return;
    }
    setActiveUsersCount(70 + Math.floor(Math.random() * 90));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // SWR caches the response across mounts (keyed on "platform-stats") and
  // revalidates it in the background on an interval/refocus, so returning to
  // the Home page doesn't have to show the simulated placeholder again while
  // a fresh network round-trip completes -- the last-known real numbers
  // render immediately from cache.
  const { data: platformStats, error: platformStatsError } = useSWR(
    shouldSkipLiveFetch ? null : "platform-stats",
    () => StatsService.getStats(),
    { revalidateOnFocus: false, dedupingInterval: 30000 },
  );

  useEffect(() => {
    if (!platformStats) {
      // Keep the simulated active-users figure and skip the total-users
      // line -- the socket listener below can still switch it to live
      // data later if the REST call was the only thing that failed.
      return;
    }
    setTotalUsersCount(platformStats.totalUsers);
    activeUsersIsLiveRef.current = true;
    setActiveUsersCount(platformStats.activeUsers);
  }, [platformStats]);

  useEffect(() => {
    if (shouldSkipLiveFetch) {
      return;
    }
    const ws = new WebSocketService();
    // Re-sent after every reconnect: the backend only sends the
    // ACTIVE_USERS_COUNT updates to sockets that announced HOME_PAGE_VIEW,
    // so a reconnected socket must announce itself again.
    ws.sendOnEveryConnect(SocketIOClientEvents.HOME_PAGE_VIEW, {
      path: location.pathname,
      ts: Date.now(),
    });
    ws.startListening(SocketIOServerEvents.LIVE_UPDATES, (payload: unknown) => {
      const updates = normalizeLiveUpdates(payload);
      if (updates.length > 0) {
        setLiveUpdates([...updates, ...defaultLiveUpdates]);
        setLiveIndex(0);
        setLiveUpdatesReady(true);
      }
    });
    ws.startListening(
      SocketIOServerEvents.ACTIVE_USERS_COUNT,
      (payload: unknown) => {
        const count = normalizeActiveUsersCount(payload);
        if (count !== null) {
          activeUsersIsLiveRef.current = true;
          setActiveUsersCount(count);
        }
      },
    );
    const fallbackTimer = window.setTimeout(() => {
      setLiveUpdatesReady(true);
    }, 2500);
    return () => {
      window.clearTimeout(fallbackTimer);
      ws.close();
    };
  }, [defaultLiveUpdates, location.pathname, shouldSkipLiveFetch]);

  useEffect(() => {
    const ticker = window.setInterval(() => {
      setLiveIndex((prev) => (prev + 1) % liveUpdates.length);
    }, 4000);
    return () => window.clearInterval(ticker);
  }, [liveUpdates.length]);

  useEffect(() => {
    if (shouldSkipLiveFetch) {
      return;
    }
    const nudge = window.setInterval(() => {
      // Once a real ACTIVE_USERS_COUNT event has arrived, stop nudging the
      // simulated figure and leave the real one alone.
      if (activeUsersIsLiveRef.current) {
        return;
      }
      setActiveUsersCount((prev) => {
        const delta = Math.floor(Math.random() * 7) - 3;
        return Math.max(40, Math.min(220, prev + delta));
      });
    }, 6000);
    return () => window.clearInterval(nudge);
  }, [shouldSkipLiveFetch]);

  // Only show AdSenseBanner if there is meaningful content (e.g., main heading and description)
  const hasContent = true; // Home page always has content
  // No ads in the Home top section (mobile and desktop): see useKeepAutoAdsOut.
  useKeepAutoAdsOut(".app-home-shell");
  const homeContentCardSx = {
    p: { xs: 2, sm: 3 },
    borderRadius: 4,
    background: "transparent",
    border: "1.5px solid rgba(255,255,255,0.28)",
    boxShadow: "0 8px 20px rgba(0, 0, 0, 0.12)",
  } as const;
  const homeContentTextColor = "#e9fff1";
  const homeContentMuted = "rgba(233, 255, 241, 0.82)";
  const handleCreateGame = () => {
    navigate("/create-game");
  };

  return (
    <>
      <MetaHelmet
        pageTitle="Free Cricket Scoring App for Local Matches"
        canonical={location.pathname}
        description="Free app to score your own cricket matches ball by ball. Track runs, wickets and overs and share a live scorecard with friends - gully, box or club cricket."
        keywords="cricket score counter, cricket scoring app, free cricket scoring app, gully cricket scoring, live cricket score counter, ball by ball cricket score, cricket scoreboard online, local cricket scoring, save cricket match, resume cricket score"
      />
      <AppBar />
      {/* google-anno-skip: no AdSense ad intent chips/links anywhere in the Home top section
          (live score bar, hero, main buttons, store badges, feature cards). */}
      <Box
        className="app-home-shell google-anno-skip"
        sx={{
          width: "100%",
          flex: "1 0 auto",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "radial-gradient(120% 110% at 10% 5%, color-mix(in srgb, var(--app-accent-start, #43cea2) 45%, transparent 55%) 0%, transparent 44%), radial-gradient(90% 90% at 90% 12%, color-mix(in srgb, var(--app-accent-end, #185a9d) 42%, transparent 58%) 0%, transparent 52%), var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%))",
          position: "relative",
          overflow: "hidden",
          py: { xs: 3, sm: 4.5 },
          WebkitOverflowScrolling: "touch",
        }}
      >
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            zIndex: 0,
            pointerEvents: "none",
            willChange: "transform",
            transform: "translateZ(0)",
            display: { xs: "none", md: "block" },
          }}
        >
          <Box
            sx={{
              position: "absolute",
              inset: "-18%",
              background:
                "conic-gradient(from 220deg at 50% 50%, color-mix(in srgb, var(--app-accent-start, #43cea2) 34%, transparent 66%) 0deg, transparent 85deg, color-mix(in srgb, var(--app-accent-end, #185a9d) 34%, transparent 66%) 175deg, transparent 260deg, color-mix(in srgb, #22d3ee 28%, transparent 72%) 360deg)",
              filter: "blur(24px)",
              opacity: 0.35,
              animation: "homeGradientShift 14s linear infinite",
            }}
          />
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              opacity: 0.2,
              backgroundImage:
                "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.65) 1.1px, transparent 0)",
              backgroundSize: "22px 22px",
              animation: "homeDrift 18s linear infinite",
              willChange: "transform",
            }}
          />
          <Box
            sx={{
              position: "absolute",
              top: { xs: -30, sm: -40 },
              right: { xs: -50, sm: -20 },
              width: { xs: 180, sm: 260 },
              height: { xs: 180, sm: 260 },
              borderRadius: "50%",
              background:
                "radial-gradient(circle, color-mix(in srgb, var(--app-accent-start, #43cea2) 60%, #fff 40%) 0%, transparent 70%)",
              opacity: 0.25,
              animation: "homePulse 7s ease-in-out infinite",
            }}
          />
          <Box
            sx={{
              position: "absolute",
              top: { xs: "24%", sm: "26%" },
              left: { xs: "-8%", sm: "6%" },
              width: { xs: 58, sm: 84 },
              height: { xs: 58, sm: 84 },
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.1) 65%, transparent 70%)",
              animation: "homeFloat 8s ease-in-out infinite",
              opacity: 0.5,
            }}
          />
          <Box
            sx={{
              position: "absolute",
              bottom: { xs: "20%", sm: "18%" },
              right: { xs: "2%", sm: "8%" },
              width: { xs: 70, sm: 110 },
              height: { xs: 70, sm: 110 },
              borderRadius: "24px",
              transform: "rotate(18deg)",
              background:
                "linear-gradient(145deg, color-mix(in srgb, var(--app-accent-start, #43cea2) 65%, #fff 35%) 0%, color-mix(in srgb, var(--app-accent-end, #185a9d) 70%, #fff 30%) 100%)",
              opacity: 0.2,
              animation: "homeFloat 10s ease-in-out infinite reverse",
            }}
          />
          <Box
            sx={{
              position: "absolute",
              bottom: { xs: -60, sm: -40 },
              left: { xs: -70, sm: -20 },
              width: { xs: 220, sm: 290 },
              height: { xs: 220, sm: 290 },
              borderRadius: "50%",
              background:
                "radial-gradient(circle, color-mix(in srgb, var(--app-accent-end, #185a9d) 45%, #fff 55%) 0%, transparent 72%)",
              opacity: 0.22,
              animation: "homePulse 9s ease-in-out infinite reverse",
            }}
          />
        </Box>
        <Box
          className="app-home-content"
          sx={{
            px: { xs: 1.2, sm: 2, md: 3 },
            py: { xs: 1, sm: 1.8, md: 2.4 },
            width: {
              xs: "calc(100% - 16px)",
              sm: "min(800px, calc(100% - 24px))",
              md: "min(1000px, calc(100% - 32px))",
            },
            textAlign: "center",
            zIndex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{
              mb: 1.6,
              width: "100%",
              justifyContent: "center",
              flexWrap: "wrap",
              rowGap: 0.7,
            }}
          >
            <Chip
              label={t("LIVE")}
              size="small"
              sx={{
                minHeight: 22,
                fontWeight: 900,
                letterSpacing: 1,
                color: "#ffffff",
                background: "#b71c1c",
                border: "1px solid rgba(255,255,255,0.22)",
                boxShadow: "none",
                animation: "none",
              }}
            />
            <Chip
              label={t("Instant Match Sharing")}
              size="small"
              sx={{
                minHeight: 22,
                display: "flex",
                alignItems: "center",
                color: "#fff",
                fontWeight: 700,
                fontSize: {
                  xs: "calc(12px * var(--app-font-scale, 1))",
                  sm: "calc(14px * var(--app-font-scale, 1))",
                },
                border: "1px solid rgba(255,255,255,0.32)",
              }}
            />
            <Chip
              label={t("Realtime Score Updates")}
              size="small"
              sx={{
                minHeight: 22,
                display: "flex",
                alignItems: "center",
                color: "#fff",
                fontWeight: 700,
                fontSize: {
                  xs: "calc(12px * var(--app-font-scale, 1))",
                  sm: "calc(14px * var(--app-font-scale, 1))",
                },
                border: "1px solid rgba(255,255,255,0.32)",
              }}
            />
            <Chip
              label={t("Login Saves Matches")}
              size="small"
              sx={{
                minHeight: 22,
                display: "flex",
                alignItems: "center",
                color: "#fff",
                fontWeight: 700,
                fontSize: {
                  xs: "calc(12px * var(--app-font-scale, 1))",
                  sm: "calc(14px * var(--app-font-scale, 1))",
                },
                border: "1px solid rgba(255,255,255,0.32)",
              }}
            />
          </Stack>
          {/* iOS: no live ticker. It mixes in sample scores and shows team
              names typed by other users, which App Review can treat as
              unmoderated user-generated content (Guideline 1.2). */}
          {IS_IOS_APP ? null : (
          <Box
            sx={{
              width: "100%",
              maxWidth: 760,
              mb: 1.8,
              px: { xs: 1.2, sm: 1.6 },
              py: 0.9,
              height: 44,
              flexShrink: 0,
              borderRadius: 999,
              background:
                "linear-gradient(90deg, rgba(4, 18, 48, 0.58) 0%, rgba(4, 18, 48, 0.38) 100%)",
              border: "1px solid rgba(255,255,255,0.28)",
              boxShadow: "0 0 0 1px rgba(255,255,255,0.1) inset",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              overflow: "hidden",
              position: "relative",
            }}
          >
            <Box
              sx={{
                width: 10,
                height: 10,
                flexShrink: 0,
                borderRadius: "50%",
                bgcolor: "#ff4d4f",
                boxShadow: "0 0 0 0 rgba(255,77,79,0.9)",
                animation: "homePing 1.4s ease-out infinite",
                zIndex: 1,
              }}
            />
            <Typography
              key={liveIndex}
              sx={{
                height: 22,
                width: "100%",
                minWidth: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
                fontWeight: 700,
                fontSize: {
                  xs: "calc(15px * var(--app-font-scale, 1))",
                  sm: "calc(15px * var(--app-font-scale, 1))",
                },
              }}
            >
              <Box
                component="span"
                sx={{
                  display: "block",
                  width: "100%",
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                  textOverflow: "ellipsis",
                  textAlign: "center",
                }}
              >
                {liveUpdatesReady
                  ? liveUpdates[liveIndex]
                  : t("Fetching live scores…")}
              </Box>
            </Typography>
          </Box>
          )}
          {/* iOS: only show real user counts, never the simulated placeholder. */}
          {IS_IOS_APP && totalUsersCount === null ? (
            // Hold the pill's space while the real counts load so the hero
            // below doesn't jump down when they arrive.
            platformStatsError || shouldSkipLiveFetch ? null : (
              <SkeletonBlock tone="dark" width={240} height={32} radius={999} sx={{ mb: 2, mx: "auto" }} />
            )
          ) : (
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
              gap: 0.7,
              mb: 2,
              px: 1.6,
              py: 0.65,
              maxWidth: "100%",
              borderRadius: 999,
              background: "rgba(67,206,162,0.14)",
              border: "1px solid rgba(67,206,162,0.4)",
            }}
          >
            <Box
              sx={{
                width: 8,
                height: 8,
                flexShrink: 0,
                borderRadius: "50%",
                bgcolor: "#43cea2",
                boxShadow: "0 0 0 0 rgba(67,206,162,0.9)",
                animation: "homePingGreen 1.6s ease-out infinite",
              }}
            />
            <GroupsRounded sx={{ fontSize: 17, color: "#e9fff1" }} />
            <Typography
              sx={{
                color: "#fff",
                fontWeight: 800,
                fontSize: {
                  xs: "calc(13px * var(--app-font-scale, 1))",
                  sm: "calc(14px * var(--app-font-scale, 1))",
                },
              }}
            >
              {totalUsersCount !== null
                ? t(
                    "{{totalLabel}} cricket fans • {{activeLabel}} online now",
                    {
                      totalLabel: totalUsersCount.toLocaleString(),
                      activeLabel: activeUsersCount.toLocaleString(),
                    },
                  )
                : t("{{countLabel}} people online right now", {
                    countLabel: activeUsersCount.toLocaleString(),
                  })}
            </Typography>
          </Box>
          )}
          <Box
            component="section"
            aria-labelledby="home-hero-title"
            sx={{
              position: "relative",
              width: "100%",
              maxWidth: 1080,
              mx: "auto",
              mb: 1.75,
              px: { xs: 2.25, sm: 4, md: 6 },
              pt: { xs: 3, sm: 4.5 },
              pb: { xs: 2.5, sm: 4 },
              borderRadius: { xs: 4, sm: 5 },
              textAlign: "center",
              color: BOARD.chalk,
              background: `radial-gradient(120% 120% at 15% 0%, #1d4a3c 0%, ${BOARD.green} 52%, ${BOARD.greenDeep} 100%)`,
              border: "1px solid rgba(217,180,90,0.35)",
              boxShadow: "0 24px 60px rgba(0,0,0,0.28)",
              overflow: "hidden",
              animation: "homeRise 0.7s ease-out both",
              "&::before": {
                content: '""',
                position: "absolute",
                left: { xs: 20, sm: 40 },
                right: { xs: 20, sm: 40 },
                top: 0,
                height: 3,
                borderRadius: "0 0 3px 3px",
                background: `linear-gradient(90deg, transparent, ${BOARD.gold} 15%, ${BOARD.gold} 85%, transparent)`,
              },
            }}
          >
            <Typography
              id="home-hero-title"
              component="h1"
              variant="h1"
              sx={{
                color: BOARD.chalk,
                fontWeight: 900,
                fontSize: {
                  xs: "calc(30px * var(--app-font-scale, 1))",
                  sm: "calc(42px * var(--app-font-scale, 1))",
                  md: "calc(52px * var(--app-font-scale, 1))",
                },
                lineHeight: 1.06,
                letterSpacing: "-0.01em",
                maxWidth: 860,
                mx: "auto",
                mb: 1.5,
                textWrap: "balance",
              }}
            >
              {t("Cricket Score Counter – Free Online Live Score Tracker")}
            </Typography>
            <Typography
              sx={{
                color: "rgba(237,233,220,0.78)",
                fontWeight: 600,
                fontSize: {
                  xs: "calc(16px * var(--app-font-scale, 1))",
                  sm: "calc(18px * var(--app-font-scale, 1))",
                },
                lineHeight: 1.5,
                maxWidth: 640,
                mx: "auto",
                mb: { xs: 2.5, sm: 3 },
                textWrap: "pretty",
              }}
            >
              {t(
                "Effortlessly count runs, track overs, and share live cricket scores with friends. Perfect for street, club, or school matches – keep your game organized and scores accessible from any device, anywhere.",
              )}
            </Typography>
            <Box
              sx={{ flexWrap: "wrap",
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                justifyContent: "center",
                gap: 1.25,
                maxWidth: 520,
                mx: "auto",
              }}
            >
              <Button
                data-ga-click="create_game"
                onClick={handleCreateGame}
                startIcon={<SportsCricketRounded />}
                sx={{
                  flex: { sm: 1.4 },
                  height: { xs: 48, sm: 56 },
                  px: 3,
                  borderRadius: 999,
                  textTransform: "none",
                  fontWeight: 900,
                  fontSize: "calc(17px * var(--app-font-scale, 1))",
                  color: BOARD.green,
                  background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
                  boxShadow: "0 10px 24px rgba(217,180,90,0.32)",
                  "& svg": { fontSize: "22px !important" },
                  "&:hover": {
                    background: `linear-gradient(180deg, #f6e2a6 0%, #e0bf6a 100%)`,
                    boxShadow: "0 12px 28px rgba(217,180,90,0.42)",
                  },
                  "&:focus-visible": { outline: `3px solid ${BOARD.chalk}`, outlineOffset: 2 },
                }}
              >
                {t("Create Game")}
              </Button>
              <Button
                data-ga-click="join_game"
                onClick={() => navigate("/join-game")}
                startIcon={<JoinInner />}
                sx={{
                  flex: { sm: 1 },
                  height: { xs: 48, sm: 56 },
                  px: 3,
                  borderRadius: 999,
                  textTransform: "none",
                  fontWeight: 800,
                  fontSize: "calc(16px * var(--app-font-scale, 1))",
                  color: BOARD.chalk,
                  border: "1px solid rgba(237,233,220,0.35)",
                  background: "rgba(237,233,220,0.06)",
                  // Theme turns text buttons grey on hover; keep the label light.
                  "&:hover": {
                    color: "#fff",
                    background: "rgba(237,233,220,0.12)",
                    borderColor: "rgba(237,233,220,0.6)",
                  },
                  "&:focus-visible": { outline: `3px solid ${BOARD.chalk}`, outlineOffset: 2 },
                }}
              >
                {t("Join Game")}
              </Button>
              <Button
                data-ga-click="home_create_tournament"
                onClick={() => startAs(navigate, "organizer", "signup", "/tournaments?create=1")}
                startIcon={<EmojiEventsRounded />}
                sx={{
                  // Full-width row only when the buttons sit side by side (sm+).
                  // On phones the column is vertical, where a 100% flex-basis
                  // would set the height and squash it below the other two.
                  flex: { xs: "none", sm: "1 1 100%" },
                  // Same size as Join Game above it.
                  height: { xs: 48, sm: 56 },
                  minHeight: { xs: 48, sm: 56 },
                  px: 3,
                  borderRadius: 999,
                  textTransform: "none",
                  fontWeight: 800,
                  fontSize: "calc(16px * var(--app-font-scale, 1))",
                  color: BOARD.goldLight,
                  border: `1px solid ${BOARD.gold}`,
                  background: "linear-gradient(180deg, rgba(217,180,90,0.16) 0%, rgba(217,180,90,0.06) 100%)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
                  "& svg": { fontSize: "22px !important", color: BOARD.goldLight },
                  // Theme turns text buttons grey on hover; use white instead.
                  "&:hover": {
                    color: "#fff",
                    background: "linear-gradient(180deg, rgba(217,180,90,0.26) 0%, rgba(217,180,90,0.12) 100%)",
                    borderColor: BOARD.goldLight,
                  },
                  "&:focus-visible": { outline: `3px solid ${BOARD.goldLight}`, outlineOffset: 2 },
                }}
              >
                {t("Create Tournament")}
              </Button>
            </Box>
            <HomeBenefits
              onCreateGame={handleCreateGame}
              onCreateProfile={() => startAs(navigate, "player")}
              onCreateTournament={() => startAs(navigate, "organizer", "signup", "/tournaments?create=1")}
            />
          </Box>
          {/* Most recent live matches (up to 4); hidden when none are live. */}
          {showLiveSections ? <HomeLiveMatches /> : null}
          {/* 3D grounds explorer + Rules in 3D, under "Live now". */}
          <HomeGrounds3DPromo />
          {/* Drive player sign-ups: find-my-stats, social proof, invites. */}
          {showLiveSections ? <HomePlayerPromo /> : null}
          <Box
            component="nav"
            aria-label={t("Quick links")}
            sx={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: { xs: 1, sm: 1.5 },
              width: "100%",
              maxWidth: 1080,
              mx: "auto",
              mb: 2,
              animation: "homeRise 0.85s ease-out both",
            }}
          >
            {[
              { to: "/my-teams", ga: "my_teams", icon: <GroupsRounded />, title: t("My Teams"), hint: t("Saved squads, ready to pick") },
              { to: "/match-history", ga: "recent_history", icon: <HistoryRounded />, title: t("History"), hint: t("Matches on this device") },
            ].map((tile) => (
              <Box
                key={tile.to}
                component={RouterLink}
                to={tile.to}
                data-ga-click={tile.ga}
                sx={{
                  display: "flex",
                  alignItems: { xs: "flex-start", sm: "center" },
                  flexDirection: { xs: "column", sm: "row" },
                  gap: { xs: 1, sm: 1.5 },
                  p: { xs: 1.5, sm: 2 },
                  minHeight: { xs: 112, sm: 84 },
                  borderRadius: 4,
                  textDecoration: "none",
                  textAlign: "left",
                  color: BOARD.chalk,
                  background: "rgba(10,31,26,0.55)",
                  border: "1px solid rgba(237,233,220,0.12)",
                  transition: "border-color 0.15s, background 0.15s",
                  "&:hover": {
                    borderColor: "rgba(217,180,90,0.6)",
                    background: "rgba(10,31,26,0.75)",
                  },
                  "&:focus-visible": { outline: `3px solid ${BOARD.gold}`, outlineOffset: 2 },
                }}
              >
                <Box
                  sx={{
                    width: 44,
                    height: 44,
                    flexShrink: 0,
                    borderRadius: 3,
                    display: "grid",
                    placeItems: "center",
                    color: BOARD.goldLight,
                    background: "rgba(217,180,90,0.14)",
                    border: "1px solid rgba(217,180,90,0.3)",
                    "& svg": { fontSize: 24 },
                  }}
                >
                  {tile.icon}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ fontWeight: 900, fontSize: "calc(16px * var(--app-font-scale, 1))", lineHeight: 1.2 }}>
                    {tile.title}
                  </Box>
                  <Box
                    sx={{
                      mt: 0.3,
                      fontWeight: 600,
                      fontSize: "calc(12.5px * var(--app-font-scale, 1))",
                      color: "rgba(237,233,220,0.66)",
                      lineHeight: 1.35,
                    }}
                  >
                    {tile.hint}
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
          {/* Live-stream score overlay: what it is and how to set it up. */}
          <HomeStreamShowcase />
          {/* Medals and certificates players can win. */}
          <HomeAwardsShowcase />
          <Typography
            variant="caption"
            sx={{
              color: "rgba(255,255,255,0.93)",
              fontWeight: 700,
              fontSize: {
                xs: "calc(13px * var(--app-font-scale, 1))",
                sm: "calc(14px * var(--app-font-scale, 1))",
              },
              mb: 1.5,
              wordBreak: "break-word",
              whiteSpace: "normal",
              maxWidth: { xs: "90vw", sm: "95vw", md: 700 },
              textAlign: "center",
              mx: "auto",
              width: "100%",
            }}
          >
            {t(
              "Start instantly, or login to save matches, resume unfinished games, and keep player lists available across browsers.",
            )}
          </Typography>
          {/* Crawlable app store links on the homepage (SEO + downloads).
              Not shown inside the native apps: iOS renders fresh, so it can be
              dropped there; the Android app hydrates the prerendered web HTML,
              so it's hidden with CSS (html[data-native-android], set in
              index.tsx) to keep the markup identical and hydration-safe. */}
          {IS_IOS_APP ? null : (
            <Box
              component="nav"
              aria-label="Download the mobile app"
              sx={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                alignItems: "center",
                gap: 1,
                mb: 2,
                "html[data-native-android] &": { display: "none" },
              }}
            >
              {[
                {
                  href: ANDROID_APP_URL,
                  label: t("Get it on Google Play"),
                  icon: <AndroidIcon sx={{ fontSize: 20 }} />,
                  ga: "home_android_app",
                },
                {
                  href: IOS_APP_URL,
                  label: t("Download on the App Store"),
                  icon: <AppleIcon sx={{ fontSize: 20 }} />,
                  ga: "home_ios_app",
                },
              ]
                .filter((store) => Boolean(store.href))
                .map((store) => (
                  <Box
                    key={store.ga}
                    component="a"
                    href={store.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-ga-click={store.ga}
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.8,
                      minHeight: 40,
                      px: 1.8,
                      borderRadius: 999,
                      color: "#fff",
                      fontWeight: 800,
                      fontSize: "calc(14px * var(--app-font-scale, 1))",
                      textDecoration: "none",
                      background: "rgba(0, 0, 0, 0.55)",
                      border: "1px solid rgba(255,255,255,0.35)",
                      transition: "background 0.2s ease",
                      "&:hover, &:focus-visible": {
                        background: "rgba(0, 0, 0, 0.75)",
                      },
                    }}
                  >
                    {store.icon}
                    {store.label}
                  </Box>
                ))}
            </Box>
          )}
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              justifyContent: "center",
              alignItems: { xs: "stretch", sm: "flex-start" },
              gap: { xs: 1, sm: 4 },
              mb: { xs: 1.5, sm: 2.5 },
              width: "100%",
              maxWidth: { xs: "100%", sm: 900 },
              p: { xs: 1.1, sm: 1.4 },
              borderRadius: 3,
              background:
                "linear-gradient(135deg, rgba(30, 96, 70, 0.55) 0%, rgba(20, 70, 52, 0.55) 100%)",
              backdropFilter: "blur(6px)",
              border: "1.5px solid rgba(255,255,255,0.18)",
              animation: "homeRise 1.05s ease-out both",
            }}
          >
            <Box
              sx={{
                flex: 1,
                minWidth: { xs: 120, sm: 180 },
                textAlign: "center",
                p: { xs: 1.2, sm: 1.4 },
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                height: { xs: 100, sm: 122 },
                borderRadius: 2.4,
                background:
                  "linear-gradient(145deg, rgba(15, 63, 86, 0.88) 0%, rgba(34, 108, 140, 0.82) 100%)",
                border: "1.5px solid rgba(255,255,255,0.28)",
                boxShadow: "0 12px 26px rgba(0,0,0,0.18)",
                transition: "transform 0.25s ease, box-shadow 0.25s ease",
                "&:hover": {
                  transform: "translateY(-2px)",
                  boxShadow: "0 16px 32px rgba(0,0,0,0.2)",
                },
              }}
            >
              <Typography
                component="h2"
                variant="h6"
                sx={{
                  color: "#d6efff",
                  fontWeight: 700,
                  mb: 0.5,
                  wordBreak: "break-word",
                  whiteSpace: "normal",
                  fontSize: {
                    xs: "calc(16px * var(--app-font-scale, 1))",
                    sm: "calc(18px * var(--app-font-scale, 1))",
                  },
                  maxWidth: { xs: "100%", sm: 220 },
                  mx: "auto",
                  textAlign: "center",
                }}
              >
                🏏 {t("Quick Match Setup")}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: "rgba(255,255,255,0.9)",
                  fontWeight: 500,
                  mt: "auto",
                  wordBreak: "break-word",
                  whiteSpace: "normal",
                  fontSize: {
                    xs: "calc(13px * var(--app-font-scale, 1))",
                    sm: "calc(15px * var(--app-font-scale, 1))",
                  },
                  maxWidth: { xs: "100%", sm: 220 },
                  mx: "auto",
                  textAlign: "center",
                }}
              >
                {t("Start a new game in seconds—no sign up needed!")}
              </Typography>
            </Box>
            <Box
              sx={{
                flex: 1,
                minWidth: { xs: 120, sm: 180 },
                textAlign: "center",
                p: { xs: 1.2, sm: 1.4 },
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                height: { xs: 100, sm: 122 },
                borderRadius: 2.4,
                background:
                  "linear-gradient(145deg, rgba(18, 90, 71, 0.88) 0%, rgba(24, 126, 100, 0.84) 100%)",
                border: "1.5px solid rgba(255,255,255,0.28)",
                boxShadow: "0 12px 26px rgba(0,0,0,0.18)",
                transition: "transform 0.25s ease, box-shadow 0.25s ease",
                "&:hover": {
                  transform: "translateY(-2px)",
                  boxShadow: "0 16px 32px rgba(0,0,0,0.2)",
                },
              }}
            >
              <Typography
                component="h2"
                variant="h6"
                sx={{
                  color: "#b7ffe8",
                  fontWeight: 700,
                  mb: 0.5,
                  wordBreak: "break-word",
                  whiteSpace: "normal",
                  fontSize: {
                    xs: "calc(16px * var(--app-font-scale, 1))",
                    sm: "calc(18px * var(--app-font-scale, 1))",
                  },
                  maxWidth: { xs: "100%", sm: 220 },
                  mx: "auto",
                  textAlign: "center",
                }}
              >
                ⚡ {t("Real-Time Scoring")}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: "rgba(255,255,255,0.9)",
                  fontWeight: 500,
                  mt: "auto",
                  wordBreak: "break-word",
                  whiteSpace: "normal",
                  fontSize: {
                    xs: "calc(13px * var(--app-font-scale, 1))",
                    sm: "calc(15px * var(--app-font-scale, 1))",
                  },
                  maxWidth: { xs: "100%", sm: 220 },
                  mx: "auto",
                  textAlign: "center",
                }}
              >
                {t("Update scores ball-by-ball and see instant results.")}
              </Typography>
            </Box>
            <Box
              sx={{
                flex: 1,
                minWidth: { xs: 120, sm: 180 },
                textAlign: "center",
                p: { xs: 1.2, sm: 1.4 },
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                height: { xs: 100, sm: 122 },
                borderRadius: 2.4,
                background:
                  "linear-gradient(145deg, rgba(74, 50, 42, 0.9) 0%, rgba(96, 66, 50, 0.86) 100%)",
                border: "1.5px solid rgba(255,255,255,0.28)",
                boxShadow: "0 12px 26px rgba(0,0,0,0.18)",
                transition: "transform 0.25s ease, box-shadow 0.25s ease",
                "&:hover": {
                  transform: "translateY(-2px)",
                  boxShadow: "0 16px 32px rgba(0,0,0,0.2)",
                },
              }}
            >
              <Typography
                component="h2"
                variant="h6"
                sx={{
                  color: "#ffc878",
                  fontWeight: 700,
                  mb: 0.5,
                  wordBreak: "break-word",
                  whiteSpace: "normal",
                  fontSize: {
                    xs: "calc(16px * var(--app-font-scale, 1))",
                    sm: "calc(18px * var(--app-font-scale, 1))",
                  },
                  maxWidth: { xs: "100%", sm: 220 },
                  mx: "auto",
                  textAlign: "center",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    marginRight: 6,
                    filter: "drop-shadow(0 0 6px rgba(255,255,255,0.35))",
                  }}
                >
                  🔗
                </span>
                {t("Easy Sharing")}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: "rgba(255,255,255,0.9)",
                  fontWeight: 500,
                  mt: "auto",
                  wordBreak: "break-word",
                  whiteSpace: "normal",
                  fontSize: {
                    xs: "calc(13px * var(--app-font-scale, 1))",
                    sm: "calc(15px * var(--app-font-scale, 1))",
                  },
                  maxWidth: { xs: "100%", sm: 220 },
                  mx: "auto",
                  textAlign: "center",
                }}
              >
                {t("Share your match link with friends and family instantly.")}
              </Typography>
            </Box>
          </Box>
        </Box>
      </Box>
      <PlayerFeaturesSection />
      <PromoBannerCard />
      <Box
        component="section"
        sx={{
          width: "100%",
          display: "flex",
          justifyContent: "center",
          px: { xs: 1.5, sm: 3 },
          pt: { xs: 2.5, sm: 3.5 },
          pb: { xs: 1.5, sm: 3 },
          background:
            "var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%))",
        }}
      >
        <Box
          sx={{
            width: "100%",
            maxWidth: 1100,
            borderRadius: { xs: 2.5, sm: 4 },
            overflow: "hidden",
            border: "1.5px solid rgba(255,255,255,0.34)",
            boxShadow:
              "0 18px 44px color-mix(in srgb, var(--app-accent-end, #185a9d) 34%, transparent 66%)",
            background: "rgba(4, 18, 48, 0.24)",
          }}
        >
          <Box
            component="img"
            src="/images/home-app-banner.webp"
            alt={t(
              "Cricket Score Counter app banner showing live scoring, scorecard, and match tracking screens.",
            )}
            width={1488}
            height={720}
            loading="lazy"
            sx={{
              display: "block",
              width: "100%",
              height: "auto",
              aspectRatio: "1488 / 720",
            }}
          />
        </Box>
      </Box>
      {/* In-content ads: same on desktop and mobile, between sections */}
      {hasContent && <AdSenseBanner show={hasContent} tipSlot={0} />}
      <Box
        sx={{
          width: "100%",
          display: "flex",
          justifyContent: "center",
          px: { xs: 1.5, sm: 3 },
          pb: 3,
          pt: 3,
        }}
      >
        <Box sx={{ width: "100%", maxWidth: 1100 }}>
          <Box
            sx={{
              ...homeContentCardSx,
            }}
            className="home-content-card home-stagger-1"
          >
            <Box
              sx={{
                display: "grid",
                gap: 2.2,
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "1.2fr minmax(0, 1fr)" },
              }}
            >
              <Box>
                <Box
                  sx={{
                    fontWeight: 900,
                    color: homeContentTextColor,
                    fontSize: "calc(22px * var(--app-font-scale, 1))",
                    mb: 1,
                  }}
                >
                  {t("Why Cricket Score Counter?")}
                </Box>
                <Box sx={{ color: homeContentMuted, mb: 1.4 }}>
                  {t(
                    "Built for local matches, Cricket Score Counter helps you score every ball, track players, and share live updates without delays. It works smoothly on phones and keeps your match organized.",
                  )}
                </Box>
                <Box sx={{ color: homeContentMuted, mb: 1.4 }}>
                  {t(
                    "Whether you score on the boundary line or from the pavilion, the interface stays fast, readable, and reliable. The goal is simple: fewer taps, fewer mistakes, and a clear scoreboard for everyone.",
                  )}
                </Box>
                <Box
                  component="ul"
                  sx={{ pl: 2.4, m: 0, color: homeContentTextColor }}
                >
                  <li>
                    {t(
                      "Fast ball-by-ball scoring with runs, extras, and wickets.",
                    )}
                  </li>
                  <li>
                    {t(
                      "Automatic stats for batting, bowling, run rate, and partnerships.",
                    )}
                  </li>
                  <li>
                    {t("Share a live link instantly with friends and teams.")}
                  </li>
                  <li>
                    {t(
                      "Login to save games, resume a half-finished match, and reuse player rosters on another browser.",
                    )}
                  </li>
                  <li>{t("Clean, readable UI for scorers and viewers.")}</li>
                </Box>
              </Box>
              <Box>
                <Box
                  sx={{
                    fontWeight: 900,
                    color: homeContentTextColor,
                    fontSize: "calc(18px * var(--app-font-scale, 1))",
                    mb: 1,
                  }}
                >
                  {t("Quick FAQ")}
                </Box>
                <Box sx={{ color: homeContentMuted, mb: 1 }}>
                  <strong>{t("Is it free to use?")}</strong>{" "}
                  {t("Yes, you can score matches for free on web and mobile.")}
                </Box>
                <Box sx={{ color: homeContentMuted, mb: 1 }}>
                  <strong>{t("Can I edit a mistake?")}</strong>{" "}
                  {t(
                    "Yes. Use undo or adjust events to keep the score correct.",
                  )}
                </Box>
                <Box sx={{ color: homeContentMuted, mb: 1 }}>
                  <strong>{t("Can viewers follow live?")}</strong>{" "}
                  {t(
                    "Share the match link and everyone can watch the score update.",
                  )}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  <strong>{t("Do I need an account?")}</strong>{" "}
                  {t(
                    "No account required to start scoring quickly. Login when you want cloud-saved games, resume support, and synced players.",
                  )}
                </Box>
                <Box sx={{ color: homeContentMuted, mt: 1 }}>
                  <strong>{t("Does it work on slow networks?")}</strong>{" "}
                  {t(
                    "Yes. The app is lightweight and keeps scoring responsive even with spotty signals.",
                  )}
                </Box>
              </Box>
            </Box>
            <Box
              sx={{
                mt: 3,
                display: "grid",
                gap: 2,
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)" },
              }}
            >
              <Box
                sx={{ p: 1.4, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("For Scorers")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Quick buttons and clear prompts help you score accurately without missing a ball.",
                  )}
                </Box>
              </Box>
              <Box
                sx={{ p: 1.4, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("For Teams")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Track batting and bowling stats in one place and share results after the match.",
                  )}
                </Box>
              </Box>
              <Box
                sx={{ p: 1.4, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("For Fans")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Live links make it easy to follow the score in real time from anywhere.",
                  )}
                </Box>
              </Box>
              <Box
                sx={{ p: 1.4, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("For Registered Users")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Create an account to save your matches, access scorecards from any device, and continue scoring without losing progress.",
                  )}
                </Box>
              </Box>

              <Box
                sx={{ p: 1.4, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("For Logged-In Users")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Save matches to your account, continue an interrupted game later, and load the same player lists from multiple browsers.",
                  )}
                </Box>
              </Box>
              <Box
                sx={{ p: 1.4, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("For Match Sharing")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Share live match links instantly with players and fans, letting everyone follow scores and match updates in real time.",
                  )}
                </Box>
              </Box>
            </Box>
          </Box>
          <Box
            sx={{
              mt: 3,
              ...homeContentCardSx,
            }}
            className="home-content-card home-stagger-2"
          >
            <Box
              sx={{
                fontWeight: 900,
                color: homeContentTextColor,
                fontSize: "calc(20px * var(--app-font-scale, 1))",
                mb: 1,
              }}
            >
              {t("How Scoring Works")}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1.2 }}>
              {t(
                "Each ball updates the score instantly. Runs, wickets, and extras are tracked separately so your totals remain accurate.",
              )}
            </Box>
            <Box
              sx={{
                display: "grid",
                gap: 1.2,
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" },
              }}
            >
              <Box
                sx={{ p: 1.2, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("Runs and Boundaries")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Add runs with a tap. Fours and sixes update the batter and the team score at the same time.",
                  )}
                </Box>
              </Box>
              <Box
                sx={{ p: 1.2, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("Extras")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Wides and no-balls add extra runs and do not count as legal balls. Byes and leg-byes count as legal deliveries.",
                  )}
                </Box>
              </Box>
              <Box
                sx={{ p: 1.2, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("Wickets")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Choose the wicket type and confirm the fielder when needed. The scorecard updates instantly.",
                  )}
                </Box>
              </Box>
              <Box
                sx={{ p: 1.2, borderRadius: 2 }}
                className="home-content-mini"
              >
                <Box
                  sx={{ fontWeight: 800, color: homeContentTextColor, mb: 0.6 }}
                >
                  {t("Overs and Run Rate")}
                </Box>
                <Box sx={{ color: homeContentMuted }}>
                  {t(
                    "Overs advance automatically with legal balls. CRR and RRR are recalculated every ball.",
                  )}
                </Box>
              </Box>
            </Box>
          </Box>
          {hasContent && (
            <Box sx={{ mt: 3 }}>
              <AdSenseBanner show={hasContent} tipSlot={1} />
            </Box>
          )}
          <Box
            sx={{
              mt: 3,
              ...homeContentCardSx,
            }}
            className="home-content-card home-stagger-3"
          >
            <Box
              sx={{
                fontWeight: 900,
                color: homeContentTextColor,
                fontSize: "calc(20px * var(--app-font-scale, 1))",
                mb: 1,
              }}
            >
              {t("Scoring Glossary")}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1.2 }}>
              {t("A quick reference to common terms used in the app.")}
            </Box>
            <Box
              sx={{
                display: "grid",
                gap: 1,
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" },
              }}
            >
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("Striker")}</strong> —{" "}
                {t("The batter facing the next delivery.")}
              </Box>
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("Non-striker")}</strong> —{" "}
                {t("The batter at the other end of the pitch.")}
              </Box>
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("Extras")}</strong> —{" "}
                {t("Runs from wides, no-balls, byes, and leg-byes.")}
              </Box>
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("CRR")}</strong> —{" "}
                {t("Current run rate, runs scored per over.")}
              </Box>
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("RRR")}</strong> —{" "}
                {t("Required run rate to win the match.")}
              </Box>
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("Over")}</strong> —{" "}
                {t("A set of six legal deliveries by one bowler.")}
              </Box>
            </Box>
          </Box>
          <Box
            sx={{
              mt: 3,
              ...homeContentCardSx,
            }}
            className="home-content-card home-stagger-4"
          >
            <Box
              sx={{
                fontWeight: 900,
                color: homeContentTextColor,
                fontSize: "calc(20px * var(--app-font-scale, 1))",
                mb: 1,
              }}
            >
              {t("More FAQs")}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1 }}>
              <strong>{t("Can I score without adding players?")}</strong>{" "}
              {t("Yes. You can start quickly and add players later.")}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1 }}>
              <strong>{t("What if a player changes teams?")}</strong>{" "}
              {t("You can edit rosters any time in Player Preferences.")}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1 }}>
              <strong>{t("Will it save my match?")}</strong>{" "}
              {t(
                "Yes. Logged-in matches are saved to your account, and unfinished matches can be resumed from history.",
              )}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1 }}>
              <strong>{t("Can I reuse players on another browser?")}</strong>{" "}
              {t(
                "Yes. When you login, saved player lists are linked to your account and can be loaded across browsers.",
              )}
            </Box>
            <Box sx={{ color: homeContentMuted }}>
              <strong>{t("Is the scorecard shareable?")}</strong>{" "}
              {t("Yes. Share the match link to let others follow live.")}
            </Box>
          </Box>
          <Box
            sx={{
              mt: 3,
              ...homeContentCardSx,
            }}
            className="home-content-card home-stagger-5"
          >
            <Box
              sx={{
                fontWeight: 900,
                color: homeContentTextColor,
                fontSize: "calc(20px * var(--app-font-scale, 1))",
                mb: 1,
              }}
            >
              {t("Practical Match-Day Tips")}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1.4 }}>
              {t(
                "Good scoring habits make the scoreboard more trustworthy and easier to follow for both teams and spectators. These tips come from real local-match scoring scenarios where speed and accuracy matter at the same time.",
              )}
            </Box>
            <Box
              component="ul"
              sx={{ pl: 2.4, m: 0, color: homeContentTextColor }}
            >
              <li>
                {t(
                  "Confirm the opening batters, bowler, and total overs before the first ball.",
                )}
              </li>
              <li>
                {t(
                  "Announce wickets and extras clearly before entering the next event.",
                )}
              </li>
              <li>
                {t(
                  "Share the live link after the innings has genuinely started, not before setup is complete.",
                )}
              </li>
              <li>
                {t(
                  "Use the history or recent events area to catch mistakes early instead of waiting until the innings ends.",
                )}
              </li>
            </Box>
          </Box>
          <Box
            sx={{
              mt: 3,
              ...homeContentCardSx,
            }}
            className="home-content-card home-stagger-6"
          >
            <Box
              sx={{
                fontWeight: 900,
                color: homeContentTextColor,
                fontSize: "calc(20px * var(--app-font-scale, 1))",
                mb: 1,
              }}
            >
              {t("Who This Tool Is Best For")}
            </Box>
            <Box
              sx={{
                display: "grid",
                gap: 1.2,
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" },
              }}
            >
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("Street and community matches")}</strong>{" "}
                {t(
                  "Use it when you want a simple shared live score without a complex setup process.",
                )}
              </Box>
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("School and practice games")}</strong>{" "}
                {t(
                  "Track overs, wickets, and partnerships while helping players learn match situations.",
                )}
              </Box>
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("Club organizers")}</strong>{" "}
                {t(
                  "Share a live score link quickly when not everyone can be at the ground.",
                )}
              </Box>
              <Box sx={{ color: homeContentMuted }}>
                <strong>{t("Volunteer scorers")}</strong>{" "}
                {t(
                  "Use large buttons and clear prompts when scoring under time pressure on a phone.",
                )}
              </Box>
            </Box>
          </Box>
          {hasContent && (
            <Box sx={{ mt: 3 }}>
              <AdSenseBanner show={hasContent} tipSlot={2} />
            </Box>
          )}
          <Box
            component="section"
            aria-label={t("Learn cricket")}
            sx={{
              mt: 3,
              ...homeContentCardSx,
            }}
            className="home-content-card"
          >
            <Box
              component="h2"
              sx={{
                fontWeight: 900,
                color: homeContentTextColor,
                fontSize: "calc(20px * var(--app-font-scale, 1))",
                m: 0,
                mb: 1,
              }}
            >
              {t("Learn cricket: popular guides")}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1.5 }}>
              {t(
                "Not sure how to score a wide that runs away for four, who faces after a run out, or how net run rate works? Our free guides answer the questions that come up in real matches, with worked examples.",
              )}
            </Box>
            <Box
              component="ul"
              sx={{
                listStyle: "none",
                p: 0,
                m: 0,
                display: "grid",
                gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
                gap: 1,
              }}
            >
              {[
                { href: "/learn/how-to-score-wides", label: "How to score a wide" },
                { href: "/learn/no-ball-and-free-hit-scoring", label: "No-balls and free hits" },
                { href: "/learn/lbw-rule-explained", label: "The LBW rule explained" },
                { href: "/learn/net-run-rate-explained", label: "Net run rate explained" },
                { href: "/learn/box-cricket-rules", label: "Box cricket rules" },
                { href: "/learn/how-to-organise-a-local-cricket-match", label: "Organise a local match" },
              ].map((item) => (
                <Box component="li" key={item.href}>
                  <a
                    href={item.href}
                    style={{ color: "#fff", textDecoration: "underline", fontWeight: 600 }}
                  >
                    {t(item.label)}
                  </a>
                </Box>
              ))}
            </Box>
            <Box sx={{ color: homeContentTextColor, mt: 1.5 }}>
              <a href="/learn" style={{ color: "#fff", textDecoration: "underline", fontWeight: 800 }}>
                {t("Browse all guides")}
              </a>
              {" · "}
              <a href="/cricket-glossary" style={{ color: "#fff", textDecoration: "underline" }}>
                {t("Cricket glossary")}
              </a>
              {" · "}
              <a href="/cricket-calculators" style={{ color: "#fff", textDecoration: "underline" }}>
                {t("Run rate & NRR calculators")}
              </a>
            </Box>
          </Box>
          <Box
            sx={{
              mt: 3,
              ...homeContentCardSx,
            }}
            className="home-content-card home-stagger-7"
          >
            <Box
              sx={{
                fontWeight: 900,
                color: homeContentTextColor,
                fontSize: "calc(20px * var(--app-font-scale, 1))",
                mb: 1,
              }}
            >
              {t("Support and Trust")}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1.2 }}>
              {t(
                "Cricket Score Counter is designed as a practical scoring utility, but we also want the site itself to be useful. Public pages explain how scoring works, what the app is for, and where to get help if something is unclear.",
              )}
            </Box>
            <Box sx={{ color: homeContentMuted, mb: 1.2 }}>
              {t(
                "If you need help with setup, live links, downloads, or policy questions, visit the support page, email gotimonik1@gmail.com, or call +91 8128313138.",
              )}
            </Box>
            <Box sx={{ color: homeContentTextColor }}>
              <strong>{t("Support page:")}</strong>{" "}
              <a
                href="/support"
                style={{ color: "#fff", textDecoration: "underline" }}
              >
                {t("Open support and help")}
              </a>{" "}
              {t("or")}{" "}
              <a
                href="/contact"
                style={{ color: "#fff", textDecoration: "underline" }}
              >
                {t("contact us directly")}
              </a>
            </Box>
            <Box sx={{ color: homeContentTextColor, mt: 1 }}>
              <strong>{t("More resources:")}</strong>{" "}
              <a
                href="/cricket-scoring-guide"
                style={{ color: "#fff", textDecoration: "underline" }}
              >
                {t("Cricket scoring guide")}
              </a>{" "}
              {t("and")}{" "}
              <a
                href="/scorekeeping-tips"
                style={{ color: "#fff", textDecoration: "underline" }}
              >
                {t("scorekeeping tips")}
              </a>
              {", "}
              <a
                href="/faq"
                style={{ color: "#fff", textDecoration: "underline" }}
              >
                {t("frequently asked questions")}
              </a>
            </Box>
          </Box>
        </Box>
      </Box>
      {/* Render ad after substantial home content, with space above the footer */}
      {hasContent && (
        <Box sx={{ width: "100%", px: { xs: 1.5, sm: 3 }, pb: { xs: 3, sm: 4 }, boxSizing: "border-box" }}>
          <AdSenseBanner show={hasContent} tipSlot={3} />
        </Box>
      )}
    </>
  );
};

export default Home;
