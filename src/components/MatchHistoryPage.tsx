import { isTestMatch, testScoreLine } from "../utils/testMatch";
import React, { useEffect, useMemo, useRef, useState } from "react";
import useSWRInfinite from "swr/infinite";
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  ArrowForwardIosRounded,
  EmojiEventsRounded,
  PlayArrowRounded,
  ScheduleRounded,
} from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AppBar from "./AppBar";
import MetaHelmet from "./MetaHelmet";
import AdSenseBanner from "./AdSenseBanner";
import { revisedTargetText } from "../utils/rain";
import { formatInningsOvers, getCompletedMatches } from "../utils/completedMatches";
import PageTitleWithBack from "./PageTitleWithBack";
import KeepMatches from "./KeepMatches";
import AuthService from "../services/AuthService";
import PlayerMatchService, {
  type PaginationMeta,
  type SavedMatchRecord,
} from "../services/PlayerMatchService";
import { getBallsPerOver, type BallEvent, type ScoreState } from "../types/cricket";
import { useAdMob } from "../hooks/useAdMob";

const getEventTotalRuns = (event: BallEvent) =>
  event.extra_type === "no-ball-extra" ? event.value + 1 : event.value;

const isLegalDelivery = (event: BallEvent) =>
  event.type !== "wide" &&
  event.type !== "no-ball" &&
  event.type !== "no-ball-extra" &&
  event.type !== "penalty" &&
  event.extra_type !== "no-ball-extra" &&
  event.extra_type !== "wide";

const toOvers = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

const summarizeInning = (battingTeam: string, snapshot: ScoreState) => {
  const overs = snapshot.recentEventsByTeams?.[battingTeam] ?? {};
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  Object.values(overs).forEach((events) => {
    events.forEach((event) => {
      runs += getEventTotalRuns(event);
      if (event.type === "wicket") wickets += 1;
      if (isLegalDelivery(event)) legalBalls += 1;
    });
  });

  return {
    battingTeam,
    runs,
    wickets,
    overs: toOvers(legalBalls),
    balls: legalBalls,
  };
};

// Live/in-progress tournament matches only send a single aggregate score
// (snapshot.score/wickets/currentOver) plus a flat, per-over recentEvents
// map with no team attribution -- there is no recentEventsByTeams to group
// by team name yet. Build the innings display straight from those
// top-level fields instead of trying to derive it from ball-by-ball events.
const summarizeLiveInnings = (teams: string[], snapshot: ScoreState) => {
  const battingIndex = snapshot.targetScore ? 1 : 0;
  // "By balls" matches use 5-ball overs instead of the standard 6.
  const ballsPerOver = getBallsPerOver(snapshot.matchLengthMode);
  const battingBalls =
    (snapshot.currentOver ?? 0) * ballsPerOver + (snapshot.currentBallOfOver ?? 0);
  const innings = [
    { battingTeam: teams[0] ?? "", runs: 0, wickets: 0, overs: "0.0", balls: 0 },
    { battingTeam: teams[1] ?? "", runs: 0, wickets: 0, overs: "0.0", balls: 0 },
  ];
  innings[battingIndex] = {
    battingTeam: teams[battingIndex] ?? "",
    runs: snapshot.score ?? 0,
    wickets: snapshot.wickets ?? 0,
    overs: toOvers(battingBalls),
    balls: battingBalls,
  };
  return innings;
};

/** "Lions: 145/6 (20.0)", or both innings of a Test match: "Lions: 312 & 88/3". */
const inningsLabel = (snapshot: ScoreState | undefined, inn: { battingTeam: string; runs: number; wickets: number; balls: number } | undefined) =>
  !inn
    ? ""
    : snapshot && isTestMatch(snapshot)
      ? `${inn.battingTeam}: ${testScoreLine(snapshot, inn.battingTeam) || "–"}`
      : `${inn.battingTeam}: ${inn.runs}/${inn.wickets} (${formatInningsOvers(inn.balls, snapshot?.matchLengthMode)})`;

const hasPerTeamEventData = (snapshot: ScoreState) =>
  Boolean(
    snapshot.recentEventsByTeams &&
    Object.values(snapshot.recentEventsByTeams).some(
      (overs) => Object.keys(overs ?? {}).length > 0,
    ),
  );

const toRemoteHistoryItem = (match: SavedMatchRecord) => {
  const snapshotTeams = match.snapshot.teams ?? match.teams;
  const [team1 = "", team2 = ""] = snapshotTeams;
  const teams: string[] = [team1, team2].some(Boolean)
    ? [team1, team2]
    : match.teams;
  const innings = hasPerTeamEventData(match.snapshot)
    ? [
        summarizeInning(teams[0] ?? "", match.snapshot),
        summarizeInning(teams[1] ?? "", match.snapshot),
      ]
    : summarizeLiveInnings(teams, match.snapshot);
  return {
    ...match,
    id: match.id,
    teams,
    winningTeam: match.snapshot.winningTeam ?? "",
    innings,
    isRemote: true,
  };
};

const MatchHistoryPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { showInterstitial } = useAdMob();
  const { t } = useTranslation();
  // Deterministic false on first render -- see the matching comment in
  // AppBar.tsx. The effect below syncs the real value immediately after
  // mount instead of reading AuthService synchronously here.
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const interstitialShown = useRef(false);

  useEffect(() => {
    if (interstitialShown.current) return;

    interstitialShown.current = true;
    showInterstitial();
  }, [showInterstitial]);

  useEffect(() => {
    setIsLoggedIn(AuthService.isLoggedIn());
    return AuthService.subscribe(() => {
      setIsLoggedIn(AuthService.isLoggedIn());
    });
  }, []);

  type MatchesPage = {
    matches: SavedMatchRecord[];
    pagination?: PaginationMeta;
  };

  // Keyed, page-cached match history -- SWR keeps each loaded page around
  // (keyed on ["match-history", page]) so coming back to this screen (e.g.
  // after opening a scorecard) renders the previously loaded pages
  // instantly from cache while it quietly revalidates in the background.
  const getMatchesPageKey = React.useCallback(
    (pageIndex: number, previousPageData: MatchesPage | null) => {
      if (!isLoggedIn) return null;
      if (previousPageData && !previousPageData.pagination?.hasMore) {
        return null;
      }
      return ["match-history", pageIndex + 1] as const;
    },
    [isLoggedIn],
  );

  const {
    data: matchPages,
    isLoading: isRemoteLoading,
    isValidating: isValidatingMatches,
    size: matchesPageCount,
    setSize: setMatchesPageCount,
    mutate: reloadMatches,
  } = useSWRInfinite<MatchesPage>(
    getMatchesPageKey,
    ([, page]: readonly [string, number]) =>
      PlayerMatchService.getMatches({ page }),
  );

  const remoteMatches = useMemo(
    () => (matchPages ?? []).flatMap((page) => page.matches),
    [matchPages],
  );
  const hasMoreRemoteMatches = Boolean(
    matchPages && matchPages[matchPages.length - 1]?.pagination?.hasMore,
  );
  const isLoadingMoreMatches = isValidatingMatches && matchesPageCount > 1;

  const loadMoreMatches = () => {
    if (isLoadingMoreMatches || !hasMoreRemoteMatches) return;
    void setMatchesPageCount((size) => size + 1);
  };

  const matches = useMemo(() => {
    if (isLoggedIn) {
      return remoteMatches.map(toRemoteHistoryItem);
    }

    const localMatches = getCompletedMatches().map((match) => ({
      ...match,
      status: "completed" as const,
      isRemote: false,
    }));
    return localMatches;
  }, [isLoggedIn, remoteMatches]);

  const formatSavedAt = (iso: string) => {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return "";
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(parsed);
  };

  return (
    <>
      <MetaHelmet
        pageTitle={t("Match History")}
        canonical={location.pathname}
        description={t(
          "Browse saved matches, review innings, and open detailed scorecards for Cricket Score Counter.",
        )}
        keywords="match history, cricket score history, saved matches, scorecard"
      />
      <AppBar showHomeMenuItem />
      <Box
        sx={{
          flex: "1 0 auto",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          background:
            "var(--app-page-gradient, linear-gradient(135deg, #43cea2 0%, #185a9d 100%))",
          pb: 4,
        }}
      >
        <Box
          sx={{
            width: "100%",
            maxWidth: 1000,
            px: { xs: 1.5, sm: 2.5 },
            mt: 2,
          }}
        >
          <Paper
            elevation={0}
            sx={{
              borderRadius: 4,
              background: "linear-gradient(135deg, #f8fffc 0%, #e0eafc 100%)",
              border: "2px solid var(--app-accent-start, #43cea2)",
              boxShadow: "0 10px 30px rgba(8, 26, 56, 0.14)",
              p: { xs: 2, sm: 3 },
            }}
          >
            <PageTitleWithBack
              titleSx={{
                color: "var(--app-accent-text, #185a9d)",
                fontWeight: 900,
                fontSize: {
                  xs: "calc(24px * var(--app-font-scale, 1))",
                  sm: "calc(32px * var(--app-font-scale, 1))",
                },
              }}
            >
              {t("Match History")}
            </PageTitleWithBack>
            <Typography
              sx={{
                color: "var(--app-accent-text, #185a9d)",
                fontWeight: 600,
                fontSize: {
                  xs: "calc(13px * var(--app-font-scale, 1))",
                  sm: "calc(15px * var(--app-font-scale, 1))",
                },
                mb: 2,
              }}
            >
              {t(
                "Open any saved match to review full scorecards, innings events, and results.",
              )}
            </Typography>

            <KeepMatches signedIn={isLoggedIn} onKept={() => void reloadMatches()} />

            {matches.length === 0 ? (
              <Box
                sx={{
                  borderRadius: 2.5,
                  border: "1px dashed var(--app-accent-start, #43cea2)",
                  background: "rgba(255,255,255,0.75)",
                  p: 2,
                  textAlign: "center",
                }}
              >
                <Typography
                  sx={{
                    color: "var(--app-accent-text, #185a9d)",
                    fontWeight: 700,
                  }}
                >
                  {isRemoteLoading
                    ? ` ${t("Loading...")}`
                    : t("No recent matches found.")}
                </Typography>
              </Box>
            ) : (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.4 }}>
                {matches.map((match) => {
                  const first = match.innings[0];
                  const second = match.innings[1];
                  const isTournamentMatch =
                    "isTournamentMatch" in match &&
                    (match.isTournamentMatch === true ||
                      match.source === "tournament");
                  const openMatch = () => {
                    if (match.isRemote && match.status === "in_progress") {
                      const resumeMatchId =
                        match.tournamentMatchId ||
                        match.clientMatchId ||
                        match.id;
                      const tournamentQuery = match.tournamentId
                        ? `&tournamentId=${encodeURIComponent(match.tournamentId)}`
                        : "";
                      navigate(
                        `/create-game?resume=${encodeURIComponent(
                          resumeMatchId,
                        )}${tournamentQuery}`,
                      );
                      return;
                    }
                    // if (match.isRemote) {
                    //   return;
                    // }
                    navigate(`/match-history/${match.id}`);
                  };
                  return (
                    <Box
                      key={`${match.isRemote ? "remote" : "local"}-${match.id}`}
                      data-ga-click="open_recent_match_scorecard"
                      sx={{
                        border: "1px solid var(--app-accent-start, #43cea2)",
                        borderRadius: 2.8,
                        p: { xs: 1.25, sm: 1.5 },
                        background:
                          "linear-gradient(135deg, rgba(255,255,255,0.98) 0%, rgba(239,250,255,0.94) 100%)",
                        cursor:
                          !match.isRemote || match.status === "in_progress"
                            ? "pointer"
                            : "default",
                        transition:
                          "transform 0.15s ease, box-shadow 0.2s ease",
                        boxShadow:
                          "0 3px 14px color-mix(in srgb, var(--app-accent-end, #185a9d) 8%, transparent 92%)",
                        "&:hover": {
                          transform: "translateY(-2px)",
                          boxShadow:
                            "0 8px 22px color-mix(in srgb, var(--app-accent-end, #185a9d) 17%, transparent 83%)",
                        },
                      }}
                      onClick={openMatch}
                    >
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        justifyContent="space-between"
                        alignItems={{ xs: "flex-start", sm: "center" }}
                        spacing={0.6}
                      >
                        <Typography
                          sx={{
                            color: "var(--app-accent-text, #185a9d)",
                            fontWeight: 900,
                            fontSize: "calc(18px * var(--app-font-scale, 1))",
                          }}
                        >
                          {match.teams[0]}{" "}
                          <span style={{ opacity: 0.7 }}>{t("vs")}</span>{" "}
                          {match.teams[1]}
                        </Typography>
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.6}
                          flexWrap="wrap"
                          useFlexGap
                          sx={{
                            width: { xs: "100%", sm: "auto" },
                            rowGap: 0.6,
                          }}
                        >
                          {match.status === "in_progress" && (
                            <Chip
                              size="small"
                              label={t("In progress")}
                              sx={{
                                background: "rgba(13,138,82,0.13)",
                                color: "#0d6b43",
                                fontWeight: 900,
                                flexShrink: 0,
                              }}
                            />
                          )}
                          {isTournamentMatch && (
                            <Chip
                              size="small"
                              icon={
                                "tournamentLogoUrl" in match &&
                                match.tournamentLogoUrl ? undefined : (
                                  <EmojiEventsRounded />
                                )
                              }
                              avatar={
                                "tournamentLogoUrl" in match &&
                                match.tournamentLogoUrl ? (
                                  <Avatar src={match.tournamentLogoUrl}>
                                    <EmojiEventsRounded />
                                  </Avatar>
                                ) : undefined
                              }
                              label={
                                "tournamentName" in match &&
                                match.tournamentName
                                  ? match.tournamentName
                                  : t("Tournament")
                              }
                              sx={{
                                background: "rgba(255,193,7,0.18)",
                                color: "#8a5a00",
                                fontWeight: 900,
                                flexShrink: 1,
                                minWidth: 0,
                                maxWidth: { xs: 190, sm: 220 },
                                "& .MuiChip-icon": {
                                  color: "#8a5a00",
                                },
                                "& .MuiChip-label": {
                                  whiteSpace: "normal",
                                  overflowWrap: "break-word",
                                },
                              }}
                            />
                          )}
                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={0.5}
                            sx={{ flexShrink: 0 }}
                          >
                            <ScheduleRounded
                              sx={{
                                fontSize:
                                  "calc(16px * var(--app-font-scale, 1))",
                                color: "var(--app-accent-text, #185a9d)",
                              }}
                            />
                            <Typography
                              sx={{
                                color: "var(--app-accent-text, #185a9d)",
                                fontWeight: 700,
                                fontSize:
                                  "calc(12.5px * var(--app-font-scale, 1))",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {formatSavedAt(match.savedAt)}
                            </Typography>
                          </Stack>
                        </Stack>
                      </Stack>
                      <Divider
                        sx={{ my: 1, borderColor: "rgba(24,90,157,0.14)" }}
                      />

                      <Box
                        sx={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 1,
                          rowGap: 0.8,
                        }}
                      >
                        <Chip
                          size="small"
                          label={inningsLabel(match.snapshot, first)}
                          sx={{
                            maxWidth: "100%",
                            background: "rgba(24,90,157,0.1)",
                            color: "var(--app-accent-text, #185a9d)",
                            fontWeight: 700,
                            border: "1px solid rgba(24,90,157,0.16)",
                            "& .MuiChip-label": {
                              whiteSpace: "normal",
                              display: "block",
                              lineHeight: 1.2,
                              py: 0.5,
                            },
                          }}
                        />
                        <Chip
                          size="small"
                          label={inningsLabel(match.snapshot, second)}
                          sx={{
                            maxWidth: "100%",
                            background: "rgba(67,206,162,0.15)",
                            color: "var(--app-accent-text, #185a9d)",
                            fontWeight: 700,
                            border: "1px solid rgba(67,206,162,0.28)",
                            "& .MuiChip-label": {
                              whiteSpace: "normal",
                              display: "block",
                              lineHeight: 1.2,
                              py: 0.5,
                            },
                          }}
                        />
                      </Box>
                      {match.snapshot && revisedTargetText(match.snapshot) && (
                        <Typography sx={{ mt: 0.8, color: "var(--app-accent-text, #185a9d)", fontWeight: 700, fontSize: "calc(13px * var(--app-font-scale, 1))" }}>
                          {revisedTargetText(match.snapshot)}
                        </Typography>
                      )}

                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        justifyContent="space-between"
                        alignItems={{ xs: "flex-start", sm: "center" }}
                        spacing={{ xs: 0.7, sm: 0 }}
                        sx={{ mt: 1.1 }}
                      >
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.7}
                        >
                          <EmojiEventsRounded
                            sx={{
                              color: "#0d8a52",
                              fontSize: "calc(19px * var(--app-font-scale, 1))",
                            }}
                          />
                          <Typography
                            sx={{
                              color: "#0d8a52",
                              fontWeight: 800,
                              fontSize: "calc(15px * var(--app-font-scale, 1))",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {match.resultText ||
                              (match.winningTeam
                                ? `${t("Winner")}: ${match.winningTeam}`
                                : t("Saved match"))}
                          </Typography>
                        </Stack>
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.5}
                        >
                          {match.isRemote && match.status === "in_progress" ? (
                            <Button
                              size="small"
                              startIcon={<PlayArrowRounded />}
                              onClick={(event) => {
                                event.stopPropagation();
                                openMatch();
                              }}
                              sx={{
                                borderRadius: 99,
                                textTransform: "none",
                                fontWeight: 900,
                                color: "#fff",
                                background:
                                  "linear-gradient(135deg, var(--app-accent-start, #43cea2), var(--app-accent-end, #185a9d))",
                                px: 1.2,
                                "&:hover": {
                                  background:
                                    "linear-gradient(135deg, var(--app-accent-start, #43cea2), var(--app-accent-end, #185a9d))",
                                },
                              }}
                            >
                              {t("Resume")}
                            </Button>
                          ) : (
                            <Typography
                              sx={{
                                color: "var(--app-accent-text, #185a9d)",
                                fontWeight: 700,
                                fontSize:
                                  "calc(13px * var(--app-font-scale, 1))",
                              }}
                            >
                              {match.isRemote
                                ? t("Saved")
                                : t("View Scorecard")}
                            </Typography>
                          )}
                          <ArrowForwardIosRounded
                            sx={{
                              color: "var(--app-accent-text, #185a9d)",
                              fontSize: "calc(14px * var(--app-font-scale, 1))",
                            }}
                          />
                        </Stack>
                      </Stack>
                    </Box>
                  );
                })}
              </Box>
            )}
            {isLoggedIn && hasMoreRemoteMatches && (
              <Box sx={{ display: "flex", justifyContent: "center", mt: 1.5 }}>
                <Button
                  type="button"
                  onClick={loadMoreMatches}
                  disabled={isLoadingMoreMatches}
                  sx={{ fontWeight: 800 }}
                >
                  {isLoadingMoreMatches ? t("Loading...") : t("Load more")}
                </Button>
              </Box>
            )}
          </Paper>
        </Box>
        {matches.length > 0 && (
          <AdSenseBanner show={true} minContentLength={900} />
        )}
      </Box>
    </>
  );
};

export default MatchHistoryPage;
