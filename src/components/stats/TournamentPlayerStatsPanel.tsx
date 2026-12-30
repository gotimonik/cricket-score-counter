import React from "react";
import { statCardsSx } from "../ui/statCards";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Stack, Tab, Typography } from "@mui/material";
import {
  EmojiEventsRounded,
  SportsCricketRounded,
  SportsBaseballRounded,
  BoltRounded,
  PanToolRounded,
  TableChartRounded,
  WorkspacePremiumRounded,
} from "@mui/icons-material";
import { ListSkeleton, SkeletonBlock, SkeletonGroup } from "../ui/Skeletons";
import PremiumBadge from "./PremiumBadge";
import PremiumNote from "./PremiumNote";
import BoundaryTracker from "./BoundaryTracker";
import { keepPage, peekPage } from "../../utils/pageCache";
import PlayerStatsService, {
  type TournamentPlayerRow,
  type TournamentPlayerStatsResponse,
} from "../../services/PlayerStatsService";
import { formatOvers } from "../../utils/matchStats";
import { isPremiumFeatureUnlocked } from "../../utils/premium";
import ExploreService from "../../services/ExploreService";
import useSwipeTabs from "../../hooks/useSwipeTabs";
import useUrlTab from "../../hooks/useUrlTab";
import { statCardBackground, statTileBackground } from "../../utils/cardSurface";
import { premiumTableSx } from "../ui/premiumTable";
import SlideTabs from "../ui/SlideTabs";
import TeamName from "../tournament/TeamName";

type View = "points" | "mvp" | "batting" | "bowling" | "boundaries" | "records";
const STAT_VIEWS: readonly View[] = ["points", "mvp", "batting", "bowling", "boundaries", "records"];

const MIN_BALLS_FOR_STRIKE_RATE = 20;
const MIN_BALLS_FOR_ECONOMY = 18;

const dash = (v: number | null | undefined, digits = 2) =>
  v === null || v === undefined ? "–" : Number(v).toFixed(digits);

const tableSx = {
  ...premiumTableSx,
  "& th, & td": {
    ...premiumTableSx["& th, & td"],
    px: { xs: 0.9, sm: 1.25 },
    py: { xs: 0.95, sm: 1.1 },
    textAlign: "right",
    fontSize: { xs: 12.5, sm: 13.5 },
    whiteSpace: "nowrap",
  },
  "& th": { ...premiumTableSx["& th"], fontSize: { xs: 10, sm: 11 } },
  "& td:first-of-type, & th:first-of-type": {
    textAlign: "left",
    whiteSpace: "normal",
    // Keep the player name visible while swiping through columns on phones.
    position: "sticky",
    left: 0,
    zIndex: 1,
    minWidth: { xs: 104, sm: 120 },
    maxWidth: { xs: 132, sm: 160 },
    boxShadow: "8px 0 10px -10px rgba(6,24,18,0.45)",
  },
} as const;

interface Leader {
  key: string;
  title: string;
  icon: React.ReactNode;
  row?: TournamentPlayerRow;
  value: string;
  hint: string;
}

const PlayerCell: React.FC<{ row: { name: string; teamName: string } }> = ({ row }) => (
  <>
    <Typography sx={{ fontWeight: 800, color: "#0F2E25", fontSize: { xs: 13, sm: 14 }, lineHeight: 1.25 }}>{row.name}</Typography>
    <Typography sx={{ color: "#6b7a74", fontSize: { xs: 11, sm: 12 }, fontWeight: 600, lineHeight: 1.25 }}><TeamName name={row.teamName} size={16} /></Typography>
  </>
);

/** In-cell magnitude bar: value relative to the column leader. */
const ValueBar: React.FC<{ value: number; max: number }> = ({ value, max }) => (
  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.8 }}>
    <Box sx={{ width: 54, height: 6, borderRadius: 99, background: "#eef2ef", overflow: "hidden", display: { xs: "none", sm: "block" } }}>
      <Box sx={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, height: "100%", borderRadius: 99, background: "var(--app-accent-end, #1b5443)" }} />
    </Box>
    <Box component="b" sx={{ minWidth: "3ch", textAlign: "right" }}>{value}</Box>
  </Box>
);

const TournamentPlayerStatsPanel: React.FC<{
  tournamentId: string;
  refreshKey?: string | number;
  /** "public" reads the login-free endpoint used by the shared tournament page. */
  source?: "organizer" | "public";
  /** The points table: shown as the first tab ("Point Table") and opened by default. */
  pointsTable?: React.ReactNode;
}> = ({ tournamentId, refreshKey, source = "organizer", pointsTable }) => {
  const navigate = useNavigate();
  const cacheKey = `tournament-stats|${source}|${tournamentId}`;
  const [data, setData] = React.useState<TournamentPlayerStatsResponse | null>(() => peekPage<TournamentPlayerStatsResponse>(cacheKey));
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(!data);
  // "stats" in the URL (the page itself uses "tab") so Back keeps Batting/Bowling/Records.
  const hasPoints = pointsTable != null;
  const [urlView, setView] = useUrlTab<View>("stats", STAT_VIEWS, hasPoints ? "points" : "batting");

  React.useEffect(() => {
    let cancelled = false;
    // Seen before: it stays while the latest is fetched.
    const known = peekPage<TournamentPlayerStatsResponse>(cacheKey);
    setData(known);
    setLoading(!known);
    setError("");
    (source === "public"
      ? ExploreService.tournamentPlayerStats(tournamentId)
      : PlayerStatsService.getTournamentPlayerStats(tournamentId)
    )
      .then((res) => {
        keepPage(cacheKey, res);
        if (!cancelled) setData(res);
      })
      .catch((err) => !cancelled && !known && setError(err instanceof Error ? err.message : "Unable to load player stats."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [tournamentId, refreshKey, source, cacheKey]);

  const openPlayer = (playerId?: string) => {
    if (playerId) navigate(`/players/${playerId}`);
  };

  const advanced = isPremiumFeatureUnlocked("tournamentAdvancedStats");
  const recordsUnlocked = isPremiumFeatureUnlocked("tournamentRecords");
  // A shared link with ?stats=records shouldn't open a locked tab.
  const view: View =
    (urlView === "records" && !recordsUnlocked) || (urlView === "points" && !hasPoints) ? "batting" : urlView;
  const viewOrder = React.useMemo<View[]>(
    () => [
      ...(hasPoints ? (["points"] as View[]) : []),
      ...(["mvp", "batting", "bowling", "boundaries"] as View[]),
      ...(recordsUnlocked ? (["records"] as View[]) : []),
    ],
    [hasPoints, recordsUnlocked],
  );
  const swipe = useSwipeTabs(viewOrder, view, setView);

  const played = React.useMemo(() => (data?.players ?? []).filter((p) => p.stats.matches > 0), [data]);
  const batters = React.useMemo(
    () =>
      played
        .filter((p) => p.stats.batting.innings > 0)
        .sort((a, b) => b.stats.batting.runs - a.stats.batting.runs || (b.stats.batting.strikeRate ?? 0) - (a.stats.batting.strikeRate ?? 0)),
    [played],
  );
  const bowlers = React.useMemo(
    () =>
      played
        .filter((p) => p.stats.bowling.balls > 0)
        .sort(
          (a, b) =>
            b.stats.bowling.wickets - a.stats.bowling.wickets ||
            (a.stats.bowling.economy ?? 99) - (b.stats.bowling.economy ?? 99),
        ),
    [played],
  );

  // MVP points (older servers don't send them: the tab and card are hidden).
  const mvpRows = React.useMemo(
    () =>
      played
        .filter((p) => p.mvp && p.mvp.matches > 0)
        .sort((a, b) => (b.mvp?.total ?? 0) - (a.mvp?.total ?? 0) || b.stats.batting.runs - a.stats.batting.runs),
    [played],
  );

  const leaders: Leader[] = React.useMemo(() => {
    const maxBy = (rows: TournamentPlayerRow[], score: (r: TournamentPlayerRow) => number) =>
      rows.reduce<TournamentPlayerRow | undefined>((best, r) => (score(r) > 0 && (!best || score(r) > score(best)) ? r : best), undefined);
    const topRuns = batters[0];
    const topWkts = bowlers[0]?.stats.bowling.wickets ? bowlers[0] : undefined;
    const topSixes = maxBy(batters, (r) => r.stats.batting.sixes);
    const srPool = batters.filter((r) => r.stats.batting.balls >= MIN_BALLS_FOR_STRIKE_RATE);
    const topSr = maxBy(srPool, (r) => r.stats.batting.strikeRate ?? 0);
    const topCatches = maxBy(played, (r) => r.stats.fielding.catches);
    const topMvp = mvpRows[0];
    return [
      ...(topMvp
        ? [{ key: "mvp", title: "MVP", icon: <WorkspacePremiumRounded />, row: topMvp, value: `${Math.round(topMvp.mvp?.total ?? 0)} pts`, hint: `${topMvp.mvp?.matches ?? 0} matches` }]
        : []),
      { key: "runs", title: "Most runs", icon: <SportsCricketRounded />, row: topRuns, value: topRuns ? String(topRuns.stats.batting.runs) : "–", hint: topRuns ? `SR ${dash(topRuns.stats.batting.strikeRate)}` : "" },
      { key: "wkts", title: "Most wickets", icon: <SportsBaseballRounded />, row: topWkts, value: topWkts ? String(topWkts.stats.bowling.wickets) : "–", hint: topWkts ? `Econ ${dash(topWkts.stats.bowling.economy)}` : "" },
      { key: "sixes", title: "Most sixes", icon: <EmojiEventsRounded />, row: topSixes, value: topSixes ? String(topSixes.stats.batting.sixes) : "–", hint: topSixes ? `${topSixes.stats.batting.fours} fours` : "" },
      { key: "sr", title: "Best strike rate", icon: <BoltRounded />, row: topSr, value: topSr ? dash(topSr.stats.batting.strikeRate, 1) : "–", hint: topSr ? `${topSr.stats.batting.balls} balls` : `min ${MIN_BALLS_FOR_STRIKE_RATE} balls` },
      { key: "catches", title: "Most catches", icon: <PanToolRounded />, row: topCatches, value: topCatches ? String(topCatches.stats.fielding.catches) : "–", hint: topCatches ? `${topCatches.stats.fielding.runOuts} run outs` : "" },
    ];
  }, [batters, bowlers, played, mvpRows]);

  // Player stats not ready (loading, failed or no player-scored match yet).
  let fallback: React.ReactNode = null;
  if (loading) {
    fallback = (
      <SkeletonGroup label="Loading player stats">
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(5, minmax(0, 1fr))" }, gap: 1.25, mb: 2 }}>
          {Array.from({ length: 5 }, (_, i) => (
            <Box key={i} sx={{ p: 1.5, borderRadius: 3, border: "1px solid rgba(15,46,37,0.08)", background: "rgba(255,255,255,0.85)" }}>
              <SkeletonBlock width="60%" height={11} />
              <SkeletonBlock width="45%" height={24} radius={6} sx={{ mt: 1 }} />
              <SkeletonBlock width="70%" height={10} sx={{ mt: 1 }} />
            </Box>
          ))}
        </Box>
        <ListSkeleton rows={4} />
      </SkeletonGroup>
    );
  } else if (error || !data) {
    fallback = <Alert severity="error">{error || "Unable to load player stats."}</Alert>;
  } else if (data.matchesCounted > 0 && played.length === 0 && data.boundaries && data.boundaries.fours + data.boundaries.sixes > 0) {
    // Teams-only tournament: no player names, but the boundaries still count.
    fallback = (
      <Box>
        <Alert severity="info" sx={{ mb: 1.5 }}>
          Player leaders and records appear for matches scored with player names.
        </Alert>
        <BoundaryTracker b={data.boundaries} />
      </Box>
    );
  } else if (data.matchesCounted === 0 || played.length === 0) {
    fallback = (
      <Alert severity="info">
        Leaders and records appear after the first completed match scored with player names.
      </Alert>
    );
  }
  if (fallback) {
    // The points table doesn't wait for player stats.
    if (!hasPoints) return <>{fallback}</>;
    return (
      <Box>
        {pointsTable}
        <Box sx={{ mt: 2 }}>{fallback}</Box>
      </Box>
    );
  }
  if (!data) return null;

  const maxRuns = batters[0]?.stats.batting.runs ?? 0;
  const maxWkts = bowlers[0]?.stats.bowling.wickets ?? 0;

  return (
    <Box {...swipe.handlers}>
      {/* Leader cards */}
      {/* Phones: one swipeable strip (Cricbuzz-style); larger screens: grid. */}
      <Box
        sx={{
          display: { xs: "flex", sm: "grid" },
          gridTemplateColumns: { sm: "repeat(3, minmax(0,1fr))", md: `repeat(${leaders.length}, minmax(0,1fr))` },
          gap: 1,
          mb: { xs: 1.5, sm: 2 },
          overflowX: { xs: "auto", sm: "visible" },
          scrollSnapType: { xs: "x mandatory", sm: "none" },
          mx: { xs: -1.5, sm: 0 },
          px: { xs: 1.5, sm: 0 },
          // Snapping aligns cards to the scroll edge, not the padding, unless
          // scroll-padding matches it: keep the 12px gutter on both sides.
          scrollPaddingInline: { xs: "12px", sm: 0 },
          pt: { xs: 0.5, sm: 0 },
          pb: { xs: 1, sm: 0 },
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
          // Browsers drop a scroll container's right padding: a spacer keeps
          // the last card off the edge too.
          "&::after": { content: '""', display: { xs: "block", sm: "none" }, flex: "0 0 4px" },
          "& > *": { flex: { xs: "0 0 44%", sm: "initial" }, minWidth: { xs: 148, sm: 0 }, scrollSnapAlign: "start" },
        }}
      >
        {leaders.map((l) => (
          <Box
            key={l.key}
            onClick={() => openPlayer(l.row?.playerId)}
            sx={{
              p: { xs: 1.1, sm: 1.3 },
              borderRadius: 2.5,
              cursor: l.row?.playerId ? "pointer" : "default",
              border: "1px solid rgba(15,46,37,0.1)",
              background: statTileBackground,
              transition: "transform .15s, box-shadow .15s",
              "&:hover": l.row?.playerId ? { transform: "translateY(-2px)", boxShadow: "0 8px 18px rgba(15,46,37,0.12)" } : {},
            }}
          >
            <Stack direction="row" spacing={0.6} alignItems="center" sx={{ color: "var(--app-accent-text, #1b5443)", "& svg": { fontSize: 18 } }}>
              {l.icon}
              <Typography sx={{ fontSize: { xs: 10.5, sm: 11.5 }, fontWeight: 900, textTransform: "uppercase", letterSpacing: 0.4, minWidth: 0, lineHeight: 1.2 }}>{l.title}</Typography>
            </Stack>
            <Typography sx={{ fontSize: { xs: "calc(22px * var(--app-font-scale, 1))", sm: "calc(26px * var(--app-font-scale, 1))" }, fontWeight: 900, color: "#0F2E25", lineHeight: 1.1, mt: 0.5 }}>{l.value}</Typography>
            <Typography sx={{ fontWeight: 800, fontSize: 13.5, color: "#0F2E25", whiteSpace: "normal", overflowWrap: "break-word" }}>
              {l.row?.name ?? "—"}
            </Typography>
            <Typography sx={{ fontSize: 11.5, color: "#6b7a74", fontWeight: 600, whiteSpace: "normal", overflowWrap: "break-word" }}>
              {l.row ? <><TeamName name={l.row.teamName} size={16} />{l.hint ? ` · ${l.hint}` : ""}</> : l.hint}
            </Typography>
          </Box>
        ))}
      </Box>

      <SlideTabs
        value={view}
        onChange={(_, v: View) => setView(v)}
        size="sm"
        app
        sx={{ mb: 1.5 }}
      >
        {hasPoints && <Tab value="points" label="Table" icon={<TableChartRounded />} />}
        {mvpRows.length > 0 && <Tab value="mvp" label="MVP" icon={<WorkspacePremiumRounded />} />}
        <Tab value="batting" label="Batting" icon={<SportsCricketRounded />} />
        <Tab value="bowling" label="Bowling" icon={<SportsBaseballRounded />} />
        {data.boundaries && <Tab value="boundaries" label="4s & 6s" icon={<BoltRounded />} />}
        {recordsUnlocked && <Tab value="records" icon={<EmojiEventsRounded />} label={<Stack direction="row" spacing={0.6} alignItems="center"><span>Records</span><Box component="span" sx={{ display: { xs: "none", sm: "inline-flex" } }}><PremiumBadge compact /></Box></Stack>} />}
      </SlideTabs>
      {view === "records" && <PremiumNote sx={{ mb: 1.5 }} />}

      {view === "points" && hasPoints && <Box>{pointsTable}</Box>}

      {view === "mvp" && mvpRows.length > 0 && (
        <Box sx={{ overflowX: "auto" }}>
          <Box component="table" sx={[tableSx, statCardsSx(["Matches", "Points", "Batting", "Bowling", "Fielding", "A match"], 3, { ranked: true, hide: [2] })]}>
            <thead>
              <tr>
                <th>Player</th><th>M</th><th>Pts</th><th>Bat</th><th>Bowl</th><th>Field</th><th>Avg</th>
              </tr>
            </thead>
            <tbody>
              {mvpRows.map((r) => {
                const m = r.mvp!;
                return (
                  <Box component="tr" key={r.playerKey} onClick={() => openPlayer(r.playerId)} sx={{ cursor: r.playerId ? "pointer" : "default" }}>
                    <td><PlayerCell row={r} /></td>
                    <td>{m.matches}</td>
                    <td><ValueBar value={Math.round(m.total)} max={Math.round(mvpRows[0].mvp?.total ?? 0)} /></td>
                    <td>{Math.round(m.batting)}</td>
                    <td>{Math.round(m.bowling)}</td>
                    <td>{Math.round(m.fielding)}</td>
                    <td>{m.matches ? Math.round(m.total / m.matches) : "–"}</td>
                  </Box>
                );
              })}
            </tbody>
          </Box>
          <Typography sx={{ mt: 1, fontSize: 12.5, color: "#5b6976", fontWeight: 600 }}>
            MVP points per match: 1 a run (+1 a four, +2 a six), 25 a wicket, 12 a maiden, 1 a dot ball, 8 a catch, 10 a run out or stumping, bonuses for fifties, 3-wicket hauls, strike rate and economy, +5 for a win.
          </Typography>
        </Box>
      )}

      {view === "boundaries" && data.boundaries && (
        <BoundaryTracker b={data.boundaries} onOpenPlayer={openPlayer} />
      )}

      {view === "batting" && (
        <Box sx={{ overflowX: "auto" }}>
          <Box component="table" sx={[tableSx, statCardsSx(["Matches", "Innings", "Runs", "Highest", ...(advanced ? ["Average", "Strike rate"] : []), "Fours", "Sixes", ...(advanced ? ["50s"] : [])], 4, { ranked: true, hide: advanced ? [2, 8, 9, 10] : [2] })]}>
            <thead>
              <tr>
                <th>Batter</th><th>M</th><th>Inn</th><th>Runs</th><th>HS</th>
                {advanced && <><th>Avg</th><th>SR</th></>}
                <th>4s</th><th>6s</th>
                {advanced && <th>50s</th>}
              </tr>
            </thead>
            <tbody>
              {batters.map((r) => {
                const b = r.stats.batting;
                return (
                  <Box component="tr" key={r.playerKey} onClick={() => openPlayer(r.playerId)} sx={{ cursor: r.playerId ? "pointer" : "default" }}>
                    <td><PlayerCell row={r} /></td>
                    <td>{r.stats.matches}</td>
                    <td>{b.innings}</td>
                    <td><ValueBar value={b.runs} max={maxRuns} /></td>
                    <td>{b.highest}{b.highestNotOut ? "*" : ""}</td>
                    {advanced && <><td>{dash(b.average)}</td><td>{dash(b.strikeRate)}</td></>}
                    <td>{b.fours}</td>
                    <td>{b.sixes}</td>
                    {advanced && <td>{b.fifties + b.hundreds}</td>}
                  </Box>
                );
              })}
            </tbody>
          </Box>
        </Box>
      )}

      {view === "bowling" && (
        <Box sx={{ overflowX: "auto" }}>
          <Box component="table" sx={[tableSx, statCardsSx(["Matches", "Overs", "Wickets", "Best", ...(advanced ? ["Economy", "Average", "Dot balls"] : [])], 4, { ranked: true, hide: advanced ? [2, 8] : [] })]}>
            <thead>
              <tr>
                <th>Bowler</th><th>M</th><th>Overs</th><th>Wkts</th><th>Best</th>
                {advanced && <><th>Econ</th><th>Avg</th><th>Dots</th></>}
              </tr>
            </thead>
            <tbody>
              {bowlers.map((r) => {
                const w = r.stats.bowling;
                return (
                  <Box component="tr" key={r.playerKey} onClick={() => openPlayer(r.playerId)} sx={{ cursor: r.playerId ? "pointer" : "default" }}>
                    <td><PlayerCell row={r} /></td>
                    <td>{r.stats.matches}</td>
                    <td>{formatOvers(w.balls)}</td>
                    <td><ValueBar value={w.wickets} max={maxWkts} /></td>
                    <td>{w.bestWickets}/{w.bestRuns}</td>
                    {advanced && (
                      <>
                        <td title={w.balls < MIN_BALLS_FOR_ECONOMY ? "Small sample" : undefined}>{dash(w.economy)}</td>
                        <td>{dash(w.average)}</td>
                        <td>{w.dots}</td>
                      </>
                    )}
                  </Box>
                );
              })}
            </tbody>
          </Box>
        </Box>
      )}

      {view === "records" && recordsUnlocked && (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0,1fr))" }, gap: 2 }}>
          <RecordList
            title="Highest scores"
            rows={data.records.topInnings.map((r) => ({
              key: `${r.matchId}-${r.playerKey}`,
              primary: r.name,
              secondary: `${r.teamName} vs ${r.opponent}`,
              value: `${r.runs}${r.notOut ? "*" : ""}`,
              detail: `${r.balls} balls · ${r.fours}×4 ${r.sixes}×6`,
              onClick: r.playerId ? () => openPlayer(r.playerId) : undefined,
            }))}
          />
          <RecordList
            title="Best bowling"
            rows={data.records.bestBowling.map((r) => ({
              key: `${r.matchId}-${r.playerKey}`,
              primary: r.name,
              secondary: `${r.teamName} vs ${r.opponent}`,
              value: `${r.wickets}/${r.runs}`,
              detail: `${formatOvers(r.balls)} overs`,
              onClick: r.playerId ? () => openPlayer(r.playerId) : undefined,
            }))}
          />
          <RecordList
            title="Highest partnerships"
            rows={data.records.partnerships.map((r, i) => ({
              key: `${r.matchId}-${r.wicket}-${i}`,
              primary: `${r.batter1} & ${r.batter2}`,
              secondary: `${r.teamName} vs ${r.opponent}`,
              value: `${r.runs}${r.unbroken ? "*" : ""}`,
              detail: `${r.balls} balls · ${r.batter1Runs} + ${r.batter2Runs}${r.extras ? ` + ${r.extras} extras` : ""}`,
            }))}
          />
        </Box>
      )}
    </Box>
  );
};

const RecordList: React.FC<{
  title: string;
  rows: Array<{ key: string; primary: string; secondary: string; value: string; detail: string; onClick?: () => void }>;
}> = ({ title, rows }) => (
  <Box sx={{ border: "1px solid rgba(15,46,37,0.1)", borderRadius: 2.5, p: 1.5, background: statCardBackground }}>
    <Typography sx={{ fontWeight: 900, color: "#0F2E25", mb: 1 }}>{title}</Typography>
    {rows.length === 0 ? (
      <Typography sx={{ color: "#6b7a74", fontSize: 13 }}>Nothing yet.</Typography>
    ) : (
      <Stack spacing={1}>
        {rows.slice(0, 5).map((r, i) => (
          <Stack
            key={r.key}
            direction="row"
            spacing={1}
            alignItems="center"
            onClick={r.onClick}
            sx={{ cursor: r.onClick ? "pointer" : "default", borderRadius: 1.5, p: 0.5, "&:hover": r.onClick ? { background: "#f6f8f5" } : {} }}
          >
            <Box sx={{ width: 22, height: 22, borderRadius: "50%", flex: "none", display: "grid", placeItems: "center", fontSize: 12, fontWeight: 900, color: i === 0 ? "#6b4a00" : "#4a5a54", background: i === 0 ? "#ffe39a" : "#eef2ef" }}>
              {i + 1}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 13.5, color: "#0F2E25", whiteSpace: "normal", overflowWrap: "break-word" }}>{r.primary}</Typography>
              <Typography sx={{ fontSize: 11.5, color: "#6b7a74", fontWeight: 600 }}>{r.secondary} · {r.detail}</Typography>
            </Box>
            <Typography sx={{ fontWeight: 900, color: "#0F2E25", fontSize: 17 }}>{r.value}</Typography>
          </Stack>
        ))}
      </Stack>
    )}
  </Box>
);

export default TournamentPlayerStatsPanel;
