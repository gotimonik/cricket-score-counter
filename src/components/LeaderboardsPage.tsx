import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import {
  BackHandRounded,
  BoltRounded,
  EmojiEventsRounded,
  LocalFireDepartmentRounded,
  MilitaryTechRounded,
  PercentRounded,
  SavingsRounded,
  SportsBaseballRounded,
  SportsCricketRounded,
  StarRounded,
  TrendingUpRounded,
  TuneRounded,
  WhatshotRounded,
} from "@mui/icons-material";
import { keepPage, peekPage } from "../utils/pageCache";
import AppBar from "./AppBar";
import MetaHelmet from "./MetaHelmet";
import type { Shirt } from "./home/sporty";
import BoardList, { type BoardEntry } from "./leaderboards/BoardList";
import { ListRowSkeleton, SkeletonGroup } from "./ui/Skeletons";
import { SportyHeader, SportyNotice, SportyPage } from "./ui/SportyKit";
import { BarChips, FilterSheet, BarSwitch, SheetPill, FilterBar, barButtonSx, usePhone } from "./ui/FilterBar";
import useSwipeTabs from "../hooks/useSwipeTabs";
import ExploreService, { type LeaderboardKind, type LeaderboardsResponse, type TeamBoardKind } from "../services/ExploreService";

/** `bar`: a bar next to the best one makes sense (not where lower is better). */
type Board<K extends string> = { kind: K; label: string; unit: string; icon: React.ReactNode; shirt: Shirt; bar: boolean };
const BOARDS: ReadonlyArray<Board<LeaderboardKind>> = [
  { kind: "runs", label: "Most runs", unit: "runs", icon: <SportsCricketRounded />, shirt: "blue", bar: true },
  { kind: "wickets", label: "Most wickets", unit: "wickets", icon: <SportsBaseballRounded />, shirt: "red", bar: true },
  { kind: "sixes", label: "Most sixes", unit: "sixes", icon: <WhatshotRounded />, shirt: "purple", bar: true },
  { kind: "mvp", label: "Best player", unit: "points", icon: <StarRounded />, shirt: "amber", bar: true },
  { kind: "highestScore", label: "Highest score", unit: "best score", icon: <TrendingUpRounded />, shirt: "teal", bar: true },
  { kind: "bestBowling", label: "Best bowling", unit: "best figures", icon: <LocalFireDepartmentRounded />, shirt: "pink", bar: false },
  { kind: "strikeRate", label: "Strike rate", unit: "strike rate", icon: <BoltRounded />, shirt: "amber", bar: true },
  { kind: "economy", label: "Economy", unit: "runs an over", icon: <SavingsRounded />, shirt: "green", bar: false },
  { kind: "catches", label: "Most catches", unit: "catches", icon: <BackHandRounded />, shirt: "steel", bar: true },
];
const KINDS = BOARDS.map((b) => b.kind);
/** While the server answers `preparing`: ask again this often, this many times. */
const LEADERBOARD_RETRY_MS = 3000;
const LEADERBOARD_RETRIES = 8;
const TEAM_BOARDS: ReadonlyArray<Board<TeamBoardKind>> = [
  { kind: "teamWins", label: "Most wins", unit: "wins", icon: <EmojiEventsRounded />, shirt: "amber", bar: true },
  { kind: "teamWinPct", label: "Best win %", unit: "won", icon: <PercentRounded />, shirt: "green", bar: true },
  { kind: "teamHighest", label: "Highest total", unit: "runs", icon: <MilitaryTechRounded />, shirt: "blue", bar: true },
];
const TEAM_KINDS = TEAM_BOARDS.map((b) => b.kind);
const choices = <K extends string>(boards: ReadonlyArray<Board<K>>) => boards.map((b) => ({ value: b.kind, text: b.label, icon: b.icon, shirt: b.shirt }));
const playerChoices = choices(BOARDS);
const teamChoices = choices(TEAM_BOARDS);

const selectSx = { "& .MuiOutlinedInput-root": { minHeight: 46, borderRadius: 3, background: "#fff", fontWeight: 700 } } as const;

/** Public leaderboards across every public tournament. */
const LeaderboardsPage: React.FC = () => {
  const navigate = useNavigate();
  const phone = usePhone();
  const [filtering, setFiltering] = React.useState(false);
  const [params, setParams] = useSearchParams();
  const thisYear = new Date().getFullYear();
  const period = params.get("period") || "all";
  const city = params.get("city") || "";
  const forTeams = params.get("view") === "teams";
  const kindParam = params.get("board") as LeaderboardKind | null;
  const kind: LeaderboardKind = kindParam && KINDS.includes(kindParam) ? kindParam : "runs";
  const teamParam = params.get("board") as TeamBoardKind | null;
  const teamKind: TeamBoardKind = teamParam && TEAM_KINDS.includes(teamParam) ? teamParam : "teamWins";
  const cacheKey = `leaderboards|${period}|${city}`;
  const [data, setData] = React.useState<LeaderboardsResponse | null>(() => peekPage<LeaderboardsResponse>(cacheKey));
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(!data);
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
    // Seen before: shown at once, and replaced when the latest is here.
    const known = peekPage<LeaderboardsResponse>(cacheKey);
    if (known) setData(known);
    setLoading(!known);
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
            setData(keepPage(cacheKey, res));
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
  }, [period, city, cacheKey, reloadKey]);

  const board = forTeams ? TEAM_BOARDS.find((b) => b.kind === teamKind)! : BOARDS.find((b) => b.kind === kind)!;
  const matchesText = (n: number) => `${n} ${n === 1 ? "match" : "matches"}`;
  const found: Array<BoardEntry & { value: number }> = forTeams
    ? (data?.teamBoards?.[teamKind] ?? []).map((r) => ({ id: r.team, rank: r.rank, name: r.team, detail: r.detail, display: r.display, value: r.value }))
    : (data?.boards[kind] ?? []).map((r) => ({
        id: r.player.id,
        rank: r.rank,
        name: r.player.name,
        avatarUrl: r.player.avatarUrl,
        detail: [r.player.city, matchesText(r.matches), r.detail].filter(Boolean).join(" · "),
        display: r.display,
        value: r.value,
        onOpen: () => navigate(`/players/${r.player.id}`),
      }));
  const ratingMax = !forTeams && kind === "mvp" ? data?.ratingMax : undefined;
  // A rating is shown against its maximum, everything else against the best one.
  const best = ratingMax ?? Math.max(...found.map((r) => r.value), 0);
  const entries: BoardEntry[] = found.map(({ value, ...entry }) => ({ ...entry, share: board.bar && best > 0 ? value / best : undefined }));
  const setView = (view: "players" | "teams") => {
    const next = new URLSearchParams(params);
    next.delete("board");
    if (view === "teams") next.set("view", "teams");
    else next.delete("view");
    setParams(next, { replace: true });
  };
  const periods: Array<[string, string]> = [
    ["week", "This week"],
    ["month", "This month"],
    ["all", "All time"],
    [String(thisYear), String(thisYear)],
    [String(thisYear - 1), String(thisYear - 1)],
  ];
  // Teams have no city.
  const filterCity = forTeams ? "" : city;
  const filtered = period !== "all" || Boolean(filterCity);
  const filterText = [periods.find(([value]) => value === period)?.[1] ?? period, filterCity].filter(Boolean).join(" · ");
  const clearFilters = () => {
    const next = new URLSearchParams(params);
    next.delete("period");
    next.delete("city");
    setParams(next, { replace: true });
  };
  const cityField = (
    <TextField
      select
      size="small"
      value={city}
      onChange={(e) => setParam("city", e.target.value)}
      SelectProps={{ displayEmpty: true }}
      inputProps={{ "aria-label": "City" }}
      fullWidth={phone}
      sx={{ minWidth: { xs: 180, sm: 150, md: 180 }, ...selectSx }}
    >
      <MenuItem value="">All cities</MenuItem>
      {city && !(data?.cities ?? []).includes(city) && <MenuItem value={city}>{city}</MenuItem>}
      {(data?.cities ?? []).map((c) => (
        <MenuItem key={c} value={c}>
          {c}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <>
      <MetaHelmet
        pageTitle="Cricket leaderboards – most runs, wickets and sixes"
        description="Top run-scorers, wicket-takers, six-hitters and more from every public tournament on Cricket Score Counter. Filter by year and city."
        canonical="/explore/leaderboards"
      />
      <AppBar showHomeMenuItem />
      <SportyPage>
        <SportyHeader
          title="Leaderboards"
          text="The best players and teams from every public tournament. Tap a player to see their profile."
          icon={<EmojiEventsRounded />}
          shirt="purple"
          fallbackTo="/explore"
        />
          <FilterBar watch={[forTeams, board.kind, period, city].join("|")}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <BarSwitch
                label="Players or teams"
                ga="leaderboard_view"
                options={[{ value: "players", text: "Players" }, { value: "teams", text: "Teams" }]}
                value={forTeams ? "teams" : "players"}
                onPick={setView}
              />
              {phone ? (
              <Button
                onClick={() => setFiltering(true)}
                aria-label={`Filter: ${filterText}`}
                aria-haspopup="dialog"
                data-ga-click="leaderboard_filter"
                startIcon={<TuneRounded />}
                sx={{ ...barButtonSx, maxWidth: "52%", ...(filtered ? { color: "#F1D68A", boxShadow: "inset 0 0 0 1.5px #D9B45A" } : {}) }}
              >
                {filterText}
              </Button>
              ) : (
                <>
                  <TextField
                    select
                    size="small"
                    value={period}
                    onChange={(e) => setParam("period", e.target.value === "all" ? "" : e.target.value)}
                    inputProps={{ "aria-label": "When" }}
                    sx={{ minWidth: 140, ...selectSx }}
                  >
                    {!periods.some(([value]) => value === period) && <MenuItem value={period}>{period}</MenuItem>}
                    {periods.map(([value, label]) => (
                      <MenuItem key={value} value={value}>{label}</MenuItem>
                    ))}
                  </TextField>
                  {!forTeams && cityField}
                </>
              )}
            </Box>
            {forTeams ? (
              <BarChips label="Team leaderboards" ga="leaderboard" options={teamChoices} value={teamKind} onPick={(v) => setParam("board", v === "teamWins" ? "" : v)} />
            ) : (
              <BarChips label="Player leaderboards" ga="leaderboard" options={playerChoices} value={kind} onPick={(v) => setParam("board", v === "runs" ? "" : v)} />
            )}
          </FilterBar>
        <FilterSheet open={phone && filtering} onClose={() => setFiltering(false)} onReset={filtered ? clearFilters : undefined}>
          <Typography sx={{ mb: 1, fontWeight: 900 }}>When</Typography>
          <Stack role="group" aria-label="When" direction="row" gap={1} flexWrap="wrap" useFlexGap>
            {periods.map(([value, label]) => (
              <SheetPill key={value} on={period === value} onClick={() => setParam("period", value === "all" ? "" : value)}>{label}</SheetPill>
            ))}
          </Stack>
          {!forTeams && (
            <>
              <Typography sx={{ mt: 2.5, mb: 1, fontWeight: 900 }}>City</Typography>
              {cityField}
            </>
          )}
        </FilterSheet>

          <Box {...swipe.handlers} key={board.kind} sx={{ ...swipe.enterSx, minHeight: "50vh" }}>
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
                    <ListRowSkeleton key={i} tone="dark" />
                  ))}
                </Stack>
              </SkeletonGroup>
            ) : entries.length === 0 ? (
              <SportyNotice
                icon={<EmojiEventsRounded />}
                title={forTeams ? "No teams on this board yet" : "Nobody on this board yet"}
                text={
                  forTeams
                    ? teamKind === "teamWinPct"
                      ? `Needs at least ${data?.minTeamMatches ?? 3} matches in public tournaments.`
                      : "Teams appear once they play in a public tournament."
                    : kind === "strikeRate" || kind === "economy"
                      ? `Needs at least ${data?.minBallsForRates ?? 60} balls in public tournaments.`
                      : "Players appear once they play in a public tournament."
                }
              />
            ) : (
              // Faded while the next filter's list is on its way.
              <Box aria-busy={loading} sx={{ opacity: loading ? 0.45 : 1, transition: "opacity 150ms" }}>
                <BoardList entries={entries} unit={ratingMax ? "rating" : board.unit} />
              </Box>
            )}
            {data && ratingMax && entries.length > 0 && (
              <Box component="section" aria-label="How the rating works" sx={{ mt: 2, p: 2, borderRadius: 3, border: "1px solid rgba(217,180,90,0.45)", background: "rgba(0,0,0,0.25)", "& p, & li": { color: "#fff", fontWeight: 500, fontSize: 14, lineHeight: 1.5 } }}>
                <Typography component="h2" sx={{ mb: 0.75, fontWeight: 900, fontSize: 16, color: "#F1D68A !important" }}>How the rating works</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.25 }}>
                  <li>Each match gives a score out of {ratingMax} for batting, bowling and fielding.</li>
                  <li>The rating is the average. Newer matches count more.</li>
                  <li>
                    A full rating needs {data.fullRatingMatches ?? 10} matches{period === "week" ? " this week" : period === "month" ? " this month" : ""}. Until then only part of it counts.
                  </li>
                </Box>
              </Box>
            )}
            {data && (
              <Typography sx={{ color: "rgba(255,255,255,0.85) !important", fontWeight: 500, fontSize: 13.5, lineHeight: 1.5, mt: 2, textAlign: "center" }}>
                {forTeams
                  ? `Teams are matched by name across public tournaments. Win % needs ${data.minTeamMatches ?? 3}+ matches.`
                  : `Only public player profiles are listed. Updated every few minutes. Strike rate and economy need ${data.minBallsForRates}+ balls.`}
              </Typography>
            )}
          </Box>
      </SportyPage>
    </>
  );
};

export default LeaderboardsPage;
