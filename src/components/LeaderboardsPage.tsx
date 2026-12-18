import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Chip, MenuItem, Paper, Stack, Tab, TextField, Typography } from "@mui/material";
import { EmojiEventsRounded } from "@mui/icons-material";
import AppBar from "./AppBar";
import MetaHelmet from "./MetaHelmet";
import PageTitleWithBack from "./PageTitleWithBack";
import PlayerAvatar from "./player/PlayerAvatar";
import { ListRowSkeleton, SkeletonGroup } from "./ui/Skeletons";
import { ink, muted, sectionSx } from "./profile/ProfileUi";
import useSwipeTabs from "../hooks/useSwipeTabs";
import ExploreService, { type LeaderboardKind, type LeaderboardsResponse, type TeamBoardKind } from "../services/ExploreService";
import SlideTabs from "./ui/SlideTabs";

const BOARDS: ReadonlyArray<{ kind: LeaderboardKind; label: string; unit: string }> = [
  { kind: "runs", label: "Most runs", unit: "Runs" },
  { kind: "mvp", label: "MVP", unit: "Pts" },
  { kind: "wickets", label: "Most wickets", unit: "Wkts" },
  { kind: "sixes", label: "Most sixes", unit: "6s" },
  { kind: "highestScore", label: "Highest score", unit: "HS" },
  { kind: "bestBowling", label: "Best bowling", unit: "BBI" },
  { kind: "strikeRate", label: "Best strike rate", unit: "SR" },
  { kind: "economy", label: "Best economy", unit: "Econ" },
  { kind: "catches", label: "Most catches", unit: "Ct" },
];
const KINDS = BOARDS.map((b) => b.kind);
/** While the server answers `preparing`: ask again this often, this many times. */
const LEADERBOARD_RETRY_MS = 3000;
const LEADERBOARD_RETRIES = 8;
const TEAM_BOARDS: ReadonlyArray<{ kind: TeamBoardKind; label: string; unit: string }> = [
  { kind: "teamWins", label: "Most wins", unit: "Wins" },
  { kind: "teamWinPct", label: "Best win %", unit: "Won" },
  { kind: "teamHighest", label: "Highest total", unit: "Runs" },
];
const TEAM_KINDS = TEAM_BOARDS.map((b) => b.kind);

const medal = (rank: number) => (rank === 1 ? "#D9B45A" : rank === 2 ? "#b9c3cc" : rank === 3 ? "#c98b5a" : "transparent");

/** Public leaderboards across every public tournament. */
const LeaderboardsPage: React.FC = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const thisYear = new Date().getFullYear();
  const period = params.get("period") || "all";
  const city = params.get("city") || "";
  const forTeams = params.get("view") === "teams";
  const kindParam = params.get("board") as LeaderboardKind | null;
  const kind: LeaderboardKind = kindParam && KINDS.includes(kindParam) ? kindParam : "runs";
  const teamParam = params.get("board") as TeamBoardKind | null;
  const teamKind: TeamBoardKind = teamParam && TEAM_KINDS.includes(teamParam) ? teamParam : "teamWins";
  const [data, setData] = React.useState<LeaderboardsResponse | null>(null);
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [preparing, setPreparing] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const swipePlayers = useSwipeTabs(KINDS, kind, (k: LeaderboardKind) => setParam("board", k === "runs" ? "" : k));
  const swipeTeams = useSwipeTabs(TEAM_KINDS, teamKind, (k: TeamBoardKind) => setParam("board", k === "teamWins" ? "" : k));
  const swipe = forTeams ? swipeTeams : swipePlayers;

  React.useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;
    setLoading(true);
    setPreparing(false);
    setError("");
    // Right after a server deploy a board can take a moment to build: the
    // server then answers `preparing` and we ask again a few times.
    const load = (attempt: number) => {
      ExploreService.leaderboards(period, city)
        .then((res) => {
          if (cancelled) return;
          if (res.preparing && attempt < LEADERBOARD_RETRIES) {
            setPreparing(true);
            retryTimer = window.setTimeout(() => load(attempt + 1), LEADERBOARD_RETRY_MS);
            return;
          }
          if (res.preparing) {
            setError("The leaderboards are still being prepared. Please try again in a minute.");
          } else {
            setData(res);
          }
          setPreparing(false);
          setLoading(false);
        })
        .catch((err) => {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : "Couldn't load the leaderboards.");
          setPreparing(false);
          setLoading(false);
        });
    };
    load(0);
    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [period, city, reloadKey]);

  const board = BOARDS.find((b) => b.kind === kind)!;
  const rows = data?.boards[kind] ?? [];
  const teamBoard = TEAM_BOARDS.find((b) => b.kind === teamKind)!;
  const teamRows = data?.teamBoards?.[teamKind] ?? [];
  const periods: Array<[string, string]> = [
    ["week", "This week"],
    ["month", "This month"],
    ["all", "All time"],
    [String(thisYear), String(thisYear)],
    [String(thisYear - 1), String(thisYear - 1)],
  ];

  return (
    <>
      <MetaHelmet
        pageTitle="Cricket leaderboards – most runs, wickets and sixes"
        description="Top run-scorers, wicket-takers, six-hitters and more from every public tournament on Cricket Score Counter. Filter by year and city."
        canonical="/explore/leaderboards"
      />
      <AppBar showHomeMenuItem />
      <Box sx={{ flex: "1 0 auto", bgcolor: "#eef5f7", pb: 6 }}>
        <Box sx={{ maxWidth: 880, mx: "auto", px: { xs: 1.4, md: 3 }, pt: 2 }}>
          <PageTitleWithBack
            fallbackTo="/explore"
            titleSx={{ fontSize: { xs: "calc(24px * var(--app-font-scale, 1))", sm: "calc(32px * var(--app-font-scale, 1))" }, fontWeight: 900, color: "var(--app-accent-text, #185a9d)" }}
          >
            Leaderboards
          </PageTitleWithBack>
          <Typography sx={{ color: "#526274", fontWeight: 600, mb: 1.5, fontSize: { xs: 14, sm: 16 } }}>
            The best performers across every public tournament, this week, this month or all time. Only public player profiles are listed.
          </Typography>

          <Paper elevation={0} sx={{ ...sectionSx, p: 1.25, mb: 2 }}>
            <Stack direction="row" spacing={0.75} sx={{ mb: 1 }}>
              {([
                ["players", "Players"],
                ["teams", "Teams"],
              ] as const).map(([value, label]) => {
                const active = (value === "teams") === forTeams;
                return (
                  <Chip
                    key={value}
                    label={label}
                    data-ga-click={`leaderboard_view_${value}`}
                    onClick={() => {
                      const next = new URLSearchParams(params);
                      next.delete("board");
                      if (value === "teams") next.set("view", "teams");
                      else next.delete("view");
                      setParams(next, { replace: true });
                    }}
                    sx={{
                      fontWeight: 900,
                      px: 1,
                      bgcolor: active ? "#D9B45A" : "#fff",
                      color: "#0F2E25",
                      border: "1px solid #D9B45A",
                      "&:hover": { bgcolor: active ? "#c79a2a" : "#fff8e6" },
                    }}
                  />
                );
              })}
            </Stack>
            <SlideTabs
              value={forTeams ? teamKind : kind}
              onChange={(_, v: string) =>
                setParam("board", v === "runs" || v === "teamWins" ? "" : v)
              }
              sx={{ mb: 1.5 }}
            >
              {(forTeams ? TEAM_BOARDS : BOARDS).map((b) => (
                <Tab key={b.kind} value={b.kind} label={b.label} data-ga-click={`leaderboard_${b.kind}`} />
              ))}
            </SlideTabs>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ flex: 1 }}>
                {periods.map(([value, label]) => {
                  const active = period === value;
                  return (
                    <Chip
                      key={value}
                      label={label}
                      onClick={() => setParam("period", value === "all" ? "" : value)}
                      sx={{
                        fontWeight: 800,
                        bgcolor: active ? "#0F2E25" : "#f1eee4",
                        color: active ? "#fff" : "#0F2E25",
                        "&:hover": { bgcolor: active ? "#0F2E25" : "#e8e3d4" },
                      }}
                    />
                  );
                })}
              </Stack>
              <TextField
                select
                size="small"
                label="City"
                value={city}
                onChange={(e) => setParam("city", e.target.value)}
                sx={{ minWidth: 180, "& .MuiOutlinedInput-root": { borderRadius: 2, background: "#fff" } }}
              >
                <MenuItem value="">All cities</MenuItem>
                {city && !(data?.cities ?? []).includes(city) && <MenuItem value={city}>{city}</MenuItem>}
                {(data?.cities ?? []).map((c) => (
                  <MenuItem key={c} value={c}>
                    {c}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
          </Paper>

          <Box {...swipe.handlers} key={kind} sx={{ ...swipe.enterSx, minHeight: "50vh" }}>
            {error && (
              <Alert
                severity="error"
                sx={{ mb: 2 }}
                action={
                  <Button color="inherit" size="small" onClick={() => setReloadKey((k) => k + 1)} data-ga-click="leaderboards_retry" sx={{ fontWeight: 800 }}>
                    Try again
                  </Button>
                }
              >
                {error}
              </Alert>
            )}
            {preparing && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Getting the leaderboards ready. This only takes a moment.
              </Alert>
            )}
            {error && !data ? null : loading && !data ? (
              <SkeletonGroup label="Loading leaderboards">
                <Stack spacing={1}>
                  {Array.from({ length: 8 }, (_, i) => (
                    <ListRowSkeleton key={i} />
                  ))}
                </Stack>
              </SkeletonGroup>
            ) : forTeams ? (
              teamRows.length === 0 ? (
                <Paper elevation={0} sx={{ ...sectionSx, textAlign: "center", py: 4 }}>
                  <EmojiEventsRounded sx={{ color: "#c79a2a", fontSize: 36 }} />
                  <Typography sx={{ fontWeight: 900, color: ink, fontSize: 17 }}>No teams on this board yet</Typography>
                  <Typography sx={{ color: muted, fontWeight: 600, mt: 0.5 }}>
                    {teamKind === "teamWinPct"
                      ? `Needs at least ${data?.minTeamMatches ?? 3} matches in public tournaments.`
                      : "Teams appear once they play in a public tournament."}
                  </Typography>
                </Paper>
              ) : (
                <Paper elevation={0} sx={{ ...sectionSx, p: 0, overflow: "hidden" }}>
                  {teamRows.map((r) => (
                    <Box
                      key={r.team}
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "34px 40px minmax(0, 1fr) auto",
                        alignItems: "center",
                        gap: 1.25,
                        px: { xs: 1.25, sm: 2 },
                        py: 1.1,
                        borderBottom: "1px solid #edf1f4",
                        background: r.rank <= 3 ? "linear-gradient(90deg, rgba(217,180,90,0.10), transparent 60%)" : "#fff",
                      }}
                    >
                      <Box sx={{ width: 30, height: 30, borderRadius: "50%", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 14, color: r.rank <= 3 ? "#0F2E25" : "#526274", background: medal(r.rank), border: r.rank <= 3 ? 0 : "1px solid #dfe6ec" }}>
                        {r.rank}
                      </Box>
                      <PlayerAvatar name={r.team} size={40} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 900, color: ink, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.team}</Typography>
                        <Typography sx={{ color: muted, fontWeight: 600, fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.detail}</Typography>
                      </Box>
                      <Box sx={{ textAlign: "right" }}>
                        <Typography sx={{ fontWeight: 900, color: "#0F2E25", fontSize: 20, lineHeight: 1.1 }}>{r.display}</Typography>
                        <Typography sx={{ color: muted, fontWeight: 800, fontSize: 11, textTransform: "uppercase" }}>{teamBoard.unit}</Typography>
                      </Box>
                    </Box>
                  ))}
                </Paper>
              )
            ) : rows.length === 0 ? (
              <Paper elevation={0} sx={{ ...sectionSx, textAlign: "center", py: 4 }}>
                <EmojiEventsRounded sx={{ color: "#c79a2a", fontSize: 36 }} />
                <Typography sx={{ fontWeight: 900, color: ink, fontSize: 17 }}>Nobody on this board yet</Typography>
                <Typography sx={{ color: muted, fontWeight: 600, mt: 0.5 }}>
                  {kind === "strikeRate" || kind === "economy"
                    ? `Needs at least ${data?.minBallsForRates ?? 60} balls in public tournaments.`
                    : "Players appear once they play in a public tournament."}
                </Typography>
              </Paper>
            ) : (
              <Paper elevation={0} sx={{ ...sectionSx, p: 0, overflow: "hidden" }}>
                {rows.map((r) => (
                  <Box
                    key={r.player.id}
                    component="button"
                    type="button"
                    onClick={() => navigate(`/players/${r.player.id}`)}
                    data-ga-click="leaderboard_player"
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "34px 40px minmax(0, 1fr) auto",
                      alignItems: "center",
                      gap: 1.25,
                      width: "100%",
                      px: { xs: 1.25, sm: 2 },
                      py: 1.1,
                      border: 0,
                      borderBottom: "1px solid #edf1f4",
                      background: r.rank <= 3 ? "linear-gradient(90deg, rgba(217,180,90,0.10), transparent 60%)" : "#fff",
                      textAlign: "left",
                      cursor: "pointer",
                      font: "inherit",
                      "&:hover": { background: "#f6f9fb" },
                    }}
                  >
                    <Box
                      sx={{
                        width: 30,
                        height: 30,
                        borderRadius: "50%",
                        display: "grid",
                        placeItems: "center",
                        fontWeight: 900,
                        fontSize: 14,
                        color: r.rank <= 3 ? "#0F2E25" : "#526274",
                        background: medal(r.rank),
                        border: r.rank <= 3 ? 0 : "1px solid #dfe6ec",
                      }}
                    >
                      {r.rank}
                    </Box>
                    <PlayerAvatar name={r.player.name} avatarUrl={r.player.avatarUrl} size={40} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 900, color: ink, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {r.player.name}
                      </Typography>
                      <Typography sx={{ color: muted, fontWeight: 600, fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {[r.player.city, `${r.matches} ${r.matches === 1 ? "match" : "matches"}`, r.detail].filter(Boolean).join(" · ")}
                      </Typography>
                    </Box>
                    <Box sx={{ textAlign: "right" }}>
                      <Typography sx={{ fontWeight: 900, color: "#0F2E25", fontSize: 20, lineHeight: 1.1 }}>{r.display}</Typography>
                      <Typography sx={{ color: muted, fontWeight: 800, fontSize: 11, textTransform: "uppercase" }}>{board.unit}</Typography>
                    </Box>
                  </Box>
                ))}
              </Paper>
            )}
            {data && (
              <Typography sx={{ color: muted, fontWeight: 600, fontSize: 12.5, mt: 1.5, textAlign: "center" }}>
                {forTeams
                  ? `Teams are matched by name across public tournaments (the city filter applies to players only). Win % needs ${data.minTeamMatches ?? 3}+ matches.`
                  : `Updated every few minutes. Strike rate and economy need ${data.minBallsForRates}+ balls.`}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>
    </>
  );
};

export default LeaderboardsPage;
