import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Typography } from "@mui/material";
import { GroupsRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import useSWR from "swr";
import StatsService from "../../services/StatsService";
import WebSocketService from "../../services/WebSocketService";
import { SocketIOClientEvents, SocketIOServerEvents } from "../../utils/constant";
import { IS_IOS_APP } from "../../utils/platform";
import { SkeletonBlock } from "../ui/Skeletons";
import LiveScoreChip from "./LiveScoreChip";
import { pingDotSx } from "./sporty";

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

// SWR caches the response across mounts (keyed on "platform-stats"), so
// returning to the Home page shows the last-known real numbers at once. Home
// and HomePulse both use it: one request.
export const usePlatformStats = (skip: boolean) =>
  useSWR(skip ? null : "platform-stats", () => StatsService.getStats(), {
    revalidateOnFocus: false,
    dedupingInterval: 30000,
  });

/**
 * Home: the rolling live scores and how many people are online. They change
 * every few seconds, so they live apart from the (very large) Home page:
 * inside it, each change drew the whole page again and held up taps.
 */
const HomePulse: React.FC<{ path: string }> = ({ path }) => {
  const [liveIndex, setLiveIndex] = useState(0);
  const [liveUpdatesReady, setLiveUpdatesReady] = useState(false);
  const { t } = useTranslation();
  const shouldSkipLiveFetch =
    typeof navigator !== "undefined" && navigator.userAgent === "ReactSnap";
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

  const { data: platformStats, error: platformStatsError } = usePlatformStats(shouldSkipLiveFetch);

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
      path: path,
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
  }, [defaultLiveUpdates, path, shouldSkipLiveFetch]);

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

  return (
    <>
      {/* iOS: no live ticker. It mixes in sample scores and shows team
          names typed by other users, which App Review can treat as
          unmoderated user-generated content (Guideline 1.2). */}
      {IS_IOS_APP ? null : (
        <LiveScoreChip
          updates={liveUpdatesReady ? liveUpdates : [t("Fetching live scores…")]}
          index={liveUpdatesReady ? liveIndex % liveUpdates.length : 0}
        />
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
            ...pingDotSx("#43cea2", 1.6),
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
    </>
  );
};

export default React.memo(HomePulse);
