import React from "react";
import { statCardsSx } from "./ui/statCards";
import { useNavigate, useParams } from "react-router-dom";
import useSWR from "swr";
import {
  Alert,
  Box,
  Button,
  Paper,
  Snackbar,
  Stack,
  Tab,
  Typography,
  Chip,
} from "@mui/material";
import {
  CompareArrowsRounded,
  EmojiEventsRounded,
  InsightsRounded,
  LockRounded,
  QueryStatsRounded,
  ShowChartRounded,
  SportsCricketRounded,
  TrackChangesRounded,
} from "@mui/icons-material";
import AuthService from "../services/AuthService";
import useSlow from "../hooks/useSlow";
import AppBar from "./AppBar";
import { CardSkeleton, HeroSkeleton, SkeletonGroup } from "./ui/Skeletons";
import MetaHelmet from "./MetaHelmet";
import PageTitleWithBack from "./PageTitleWithBack";
import PlayerStatsService, { type BallKind, type CareerFilters, type LengthKind, type PlayerCareerResponse } from "../services/PlayerStatsService";
import { battingLines, bowlingLines, formatOvers, type CareerStats } from "../utils/matchStats";
import { isPremiumFeatureUnlocked } from "../utils/premium";
import { startAs } from "../utils/playerOnboarding";
import FormBarChart, { type FormBar } from "./stats/FormBarChart";
import PremiumNote from "./stats/PremiumNote";
import { primaryButtonSx } from "./player/buttonStyles";
import ShareSheet from "./share/ShareSheet";
import { playerCardFromCareer } from "../utils/shareCards";
import { resolveApiMediaUrl as resolveShareMedia } from "../utils/mediaUrl";
import { APP_URL as SHARE_APP_URL } from "../utils/constant";
import useSwipeTabs from "../hooks/useSwipeTabs";
import useUrlTab from "../hooks/useUrlTab";
import AchievementsSection from "./profile/AchievementsSection";
import AnalysisSection from "./profile/AnalysisSection";
import CareerWagonSection from "./profile/CareerWagonSection";
import ProInsightsSection from "./profile/ProInsightsSection";
import HeadToHeadSection from "./profile/HeadToHeadSection";
import HighlightsSection from "./profile/HighlightsSection";
import FollowButton from "./follow/FollowButton";
import ProfileHero from "./profile/ProfileHero";
import {
  FigureSkeleton,
  FiguresLoading,
  Section,
  StatTile,
  dash,
  formatDate,
  ink,
  muted,
  resultChip,
  sectionSx,
  shortName,
  tableSx,
  tileGridSx,
} from "./profile/ProfileUi";
import SlideTabs from "./ui/SlideTabs";

type Scope = "overall" | "tournament" | "friendly";
type View = "overview" | "achievements" | "analysis" | "wagon" | "matches";
const VIEWS: readonly View[] = ["overview", "analysis", "wagon", "achievements", "matches"];
const SCOPES: readonly Scope[] = ["overall", "tournament", "friendly"];

const BattingTiles: React.FC<{ s: CareerStats }> = ({ s }) => {
  const b = s.batting;
  return (
    <Box sx={tileGridSx}>
      <StatTile label="Innings" value={b.innings} hint={`${b.notOuts} not out`} />
      <StatTile label="Runs" value={b.runs} highlight />
      <StatTile label="Highest" value={b.innings ? `${b.highest}${b.highestNotOut ? "*" : ""}` : "–"} />
      <StatTile label="Average" value={dash(b.average)} />
      <StatTile label="Strike rate" value={dash(b.strikeRate)} />
      <StatTile label="4s / 6s" value={`${b.fours} / ${b.sixes}`} />
      <StatTile label="30s" value={b.thirties} />
      <StatTile label="50s" value={b.fifties} />
      <StatTile label="100s" value={b.hundreds} />
      <StatTile label="Ducks" value={b.ducks} />
      <StatTile label="Balls" value={b.balls} />
      <StatTile label="Dot %" value={b.balls ? `${Math.round((b.dots / b.balls) * 100)}%` : "–"} />
    </Box>
  );
};

const BowlingTiles: React.FC<{ s: CareerStats }> = ({ s }) => {
  const w = s.bowling;
  return (
    <Box sx={tileGridSx}>
      <StatTile label="Innings" value={w.innings} />
      <StatTile label="Wickets" value={w.wickets} highlight />
      <StatTile label="Best" value={w.innings ? `${w.bestWickets}/${w.bestRuns}` : "–"} />
      <StatTile label="Overs" value={formatOvers(w.balls)} />
      <StatTile label="Economy" value={dash(w.economy)} />
      <StatTile label="Average" value={dash(w.average)} />
      <StatTile label="Strike rate" value={dash(w.strikeRate, 1)} />
      <StatTile label="3W / 5W" value={`${w.threeWickets} / ${w.fiveWickets}`} />
      <StatTile label="Maidens" value={w.maidens} />
      <StatTile label="Dot balls" value={w.dots} />
      <StatTile label="Catches" value={s.fielding.catches} hint={s.fielding.drops ? `${s.fielding.drops} dropped` : undefined} />
      <StatTile label="Stumpings" value={s.fielding.stumpings ?? 0} />
      <StatTile label="Run outs" value={s.fielding.runOuts} />
    </Box>
  );
};

const LockedCard: React.FC<{ title: string }> = ({ title }) => (
  <Paper elevation={0} sx={{ ...sectionSx, textAlign: "center" }}>
    <LockRounded sx={{ color: "#c79a2a" }} />
    <Typography sx={{ fontWeight: 900, color: ink }}>{title} is part of Premium</Typography>
  </Paper>
);

const BALL_LABELS: Record<BallKind, string> = { tennis: "Tennis ball", leather: "Leather ball", other: "Other ball", unknown: "Ball not set" };
const LENGTH_LABELS: Record<LengthKind, string> = { short: "Up to 10 ov", t20: "11–20 ov", long: "21+ ov", unknown: "Length not set" };

/** Ball type and match length chips: only shown when the career has a mix. */
const CareerFilterChips: React.FC<{
  data: PlayerCareerResponse;
  filters: CareerFilters;
  onChange: (f: CareerFilters) => void;
}> = ({ data, filters, onChange }) => {
  const available = data.filters?.available;
  if (!available) return null;
  const group = <K extends string>(
    key: "ball" | "length",
    counts: Record<K, number>,
    labels: Record<K, string>,
    allLabel: string,
  ) => {
    const kinds = (Object.keys(counts) as K[]).filter((k) => counts[k] > 0 && k !== "unknown");
    const selected = filters[key] as K | undefined;
    if (kinds.length < 2 && !selected) return null;
    const chip = (value: K | undefined, label: string) => {
      const active = selected === value;
      return (
        <Chip
          key={label}
          size="small"
          label={label}
          onClick={() => onChange({ ...filters, [key]: value })}
          data-ga-click={`career_filter_${key}_${value ?? "all"}`}
          sx={{ fontWeight: 800, bgcolor: active ? "#0F2E25" : "#f1eee4", color: active ? "#fff" : "#0F2E25", "&:hover": { bgcolor: active ? "#0F2E25" : "#e8e3d4" } }}
        />
      );
    };
    return (
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
        {chip(undefined, allLabel)}
        {kinds.map((k) => chip(k, `${labels[k]} · ${counts[k]}`))}
      </Stack>
    );
  };
  const ball = group("ball", available.ball, BALL_LABELS, "All balls");
  const length = group("length", available.length, LENGTH_LABELS, "Any length");
  if (!ball && !length) return null;
  return (
    <Stack spacing={0.75}>
      {ball}
      {length}
    </Stack>
  );
};

const PlayerProfilePage: React.FC = () => {
  const { playerId = "" } = useParams();
  const navigate = useNavigate();
  // In the URL so Back from a match or tournament returns to the same tab.
  const [scope, setScope] = useUrlTab<Scope>("scope", SCOPES, "overall");
  const [view, setView] = useUrlTab<View>("tab", VIEWS, "overview");
  const [notice, setNotice] = React.useState("");
  const [shareOpen, setShareOpen] = React.useState(false);
  const swipe = useSwipeTabs(VIEWS, view, setView);

  // Tennis-ball / leather-ball and match-length filters (kept apart, like
  // different games).
  const [filters, setFilters] = React.useState<CareerFilters>({});
  const viewerId = (AuthService.getUser() as { id?: string } | null)?.id ?? "";
  // Kept per filter: one used before, or coming back to this page, shows at
  // once while the latest is fetched. With a new filter the page stays as it
  // is and only its figures shimmer until the new ones are here.
  const { data: answer, error: problem, isLoading } = useSWR<PlayerCareerResponse, Error>(
    playerId ? ["player-career", viewerId, playerId, filters.ball ?? "", filters.length ?? ""] : null,
    () => PlayerStatsService.getCareer(playerId, filters),
    { keepPreviousData: true, revalidateOnFocus: false, shouldRetryOnError: false },
  );
  // An old record now linked to a profile: go there.
  const movedTo = answer?.redirectTo && answer.redirectTo !== playerId ? answer.redirectTo : "";
  React.useEffect(() => {
    if (movedTo) navigate(`/players/${movedTo}`, { replace: true });
  }, [movedTo, navigate]);
  // While another player's page loads, never show the last player on it.
  const data = answer && !movedTo && answer.player.id === playerId ? answer : null;
  const refreshing = useSlow(Boolean(data) && isLoading);
  const loading = !data && (isLoading || Boolean(movedTo) || (Boolean(answer) && !problem));
  const error = data ? "" : problem ? problem.message || "Unable to load player stats." : "";
  // A filter that couldn't be loaded: back to the one whose figures are shown.
  React.useEffect(() => {
    if (!problem || !data || isLoading) return;
    const shown = { ball: data.filters?.ball ?? undefined, length: data.filters?.length ?? undefined };
    if (shown.ball === filters.ball && shown.length === filters.length) return;
    setFilters(shown);
    setNotice("Couldn't load those matches. Please try again.");
  }, [problem, data, isLoading, filters]);

  const stats = data ? data[scope] : null;
  const insights = data?.insights?.[scope];
  const scopedMatches = React.useMemo(
    () =>
      (data?.recentMatches ?? []).filter(
        (m) => scope === "overall" || (scope === "tournament" ? m.source === "tournament" : m.source === "friendly"),
      ),
    [data, scope],
  );

  // One bar an innings, newest first: two for a Test match.
  const scopedInnings = React.useMemo(
    () =>
      scopedMatches.flatMap((m) =>
        m.batting2 || m.bowling2 ? [{ ...m, matchId: `${m.matchId}-2`, batting: m.batting2, bowling: m.bowling2 }, m] : [m],
      ),
    [scopedMatches],
  );
  const battingForm: FormBar[] = React.useMemo(
    () =>
      scopedInnings
        .filter((m) => m.batting)
        .slice(0, 10)
        .reverse()
        .map((m) => ({
          key: `${m.source}-${m.matchId}`,
          value: m.batting!.runs,
          label: shortName(m.opponent),
          emphasis: !m.batting!.out,
          tooltip: `${m.batting!.runs}${m.batting!.out ? "" : "*"} (${m.batting!.balls}) vs ${m.opponent}`,
        })),
    [scopedInnings],
  );
  const bowlingForm: FormBar[] = React.useMemo(
    () =>
      scopedInnings
        .filter((m) => m.bowling)
        .slice(0, 10)
        .reverse()
        .map((m) => ({
          key: `${m.source}-${m.matchId}`,
          value: m.bowling!.wickets,
          label: shortName(m.opponent),
          tooltip: `${m.bowling!.wickets}/${m.bowling!.runs} (${formatOvers(m.bowling!.balls)} ov) vs ${m.opponent}`,
        })),
    [scopedInnings],
  );

  const chartsUnlocked = isPremiumFeatureUnlocked("playerCharts");
  const careerUnlocked = isPremiumFeatureUnlocked("playerCareerProfile");
  const wagonUnlocked = isPremiumFeatureUnlocked("playerWagonWheel");
  const proUnlocked = isPremiumFeatureUnlocked("playerProInsights");
  const pro = data?.proInsights?.[scope];
  const winPct = stats && stats.matches > 0 ? Math.round((stats.wins / stats.matches) * 100) : null;
  const player = data?.player;
  const isOwner = Boolean(player?.isOwner);
  const isHiddenError = /private|hidden/i.test(error);

  const share = () => {
    if (player) setShareOpen(true);
  };

  const openTournament = (id?: string) => id && navigate(`/t/${id}`);

  const recentList = (
    <Section title="Recent matches" icon={<SportsCricketRounded />}>
      {scopedMatches.length === 0 ? (
        <Typography sx={{ color: muted, fontWeight: 600 }}>No matches yet.</Typography>
      ) : (
        <Stack divider={<Box sx={{ borderTop: "1px solid #edf1f4" }} />}>
          {scopedMatches.map((m) => (
            <Stack
              key={`${m.source}-${m.matchId}`}
              direction="row"
              spacing={1.5}
              alignItems="center"
              onClick={m.tournamentId ? () => openTournament(m.tournamentId) : undefined}
              sx={{ py: 1.1, cursor: m.tournamentId ? "pointer" : "default", "&:hover": m.tournamentId ? { background: "#f9fbfc" } : undefined }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800, color: ink, fontSize: 14.5 }}>
                  {m.team} vs {m.opponent}
                </Typography>
                <Typography sx={{ color: muted, fontSize: 12.5, fontWeight: 600 }}>
                  {formatDate(m.date)} · {m.source === "tournament" ? m.tournamentName || "Tournament" : "Friendly"}
                </Typography>
              </Box>
              <Box sx={{ textAlign: "right", fontSize: 13.5, color: "#223" }}>
                {m.batting && (
                  <div>
                    {battingLines(m).map((b, i) => (
                      <React.Fragment key={i}>
                        {i ? " & " : ""}
                        <b>
                          {b.runs}
                          {b.out ? "" : "*"}
                        </b>{" "}
                        ({b.balls})
                      </React.Fragment>
                    ))}
                  </div>
                )}
                {m.bowling && (
                  <div>
                    {bowlingLines(m).map((b, i) => (
                      <React.Fragment key={i}>
                        {i ? " & " : ""}
                        <b>
                          {b.wickets}/{b.runs}
                        </b>{" "}
                        ({formatOvers(b.balls)})
                      </React.Fragment>
                    ))}
                  </div>
                )}
                {!m.batting && !m.bowling && <span style={{ color: "#8a96a3" }}>DNB</span>}
              </Box>
              {resultChip(m.result)}
            </Stack>
          ))}
        </Stack>
      )}
    </Section>
  );

  return (
    <>
      <MetaHelmet
        pageTitle={player ? `${player.name} (@${player.username}) – Cricket stats & achievements` : "Player profile"}
        description={
          player && data
            ? `${player.name}: ${data.overall.matches} matches, ${data.overall.batting.runs} runs, ${data.overall.bowling.wickets} wickets, ${data.achievements?.length ?? 0} achievements.`
            : "Career batting, bowling and fielding stats across tournaments and matches."
        }
        canonical={`/players/${playerId}`}
        robots={player?.visibility === "public" ? "index,follow" : "noindex,follow"}
      />
      <AppBar showHomeMenuItem />
      <Box sx={{ flex: "1 0 auto", bgcolor: "#eef5f7", pb: 6 }}>
        <Box sx={{ maxWidth: 1080, mx: "auto", px: { xs: 1.4, md: 3 }, pt: 2 }}>
          <PageTitleWithBack
            fallbackTo="/explore"
            titleSx={{ fontSize: { xs: "calc(24px * var(--app-font-scale, 1))", sm: "calc(32px * var(--app-font-scale, 1))" }, fontWeight: 900, color: "var(--app-accent-text, #185a9d)" }}
          >
            Player profile
          </PageTitleWithBack>

          {loading ? (
            <SkeletonGroup label="Loading player">
              <Stack spacing={2}>
                <HeroSkeleton />
                <CardSkeleton height={180} />
              </Stack>
            </SkeletonGroup>
          ) : error || !data || !stats || !player ? (
            <Paper elevation={0} sx={{ ...sectionSx, textAlign: "center", py: 4 }}>
              {isHiddenError ? <LockRounded sx={{ fontSize: 40, color: "#8a96a3" }} /> : null}
              <Typography sx={{ fontWeight: 900, color: ink, fontSize: 18, mt: 1 }}>
                {isHiddenError ? "This profile is private" : "Player not found"}
              </Typography>
              <Typography sx={{ color: muted, fontWeight: 600, mt: 0.5, mb: 2 }}>
                {isHiddenError ? "The player has chosen to keep their stats to themselves." : error || "This player doesn't exist."}
              </Typography>
              <Button variant="contained" onClick={() => navigate("/explore")} sx={primaryButtonSx}>
                Explore players
              </Button>
            </Paper>
          ) : (
            <Stack spacing={2}>
              <ProfileHero
                player={player}
                isOwner={isOwner}
                achievements={data.achievements?.length ?? 0}
                debut={insights?.highlights.firstMatch?.date ?? null}
                stats={[
                  { label: "Matches", value: stats.matches },
                  { label: "Runs", value: stats.batting.runs },
                  { label: "Wickets", value: stats.bowling.wickets },
                  { label: "Won", value: winPct === null ? "–" : `${winPct}%` },
                ].map((x) => (refreshing ? { ...x, value: <FigureSkeleton tone="dark" center /> } : x))}
                onShare={share}
                onEdit={() => navigate("/me")}
                follow={!isOwner && <FollowButton kind="player" id={player.id} />}
                onAchievements={() => setView("achievements")}
                onCompare={() => navigate(`/players/compare?a=${encodeURIComponent(player.id)}`)}
              />

              <Box sx={{ display: { xs: "none", sm: "flex" }, justifyContent: "flex-end", mt: -1 }}>
                <Button
                  size="small"
                  startIcon={<CompareArrowsRounded />}
                  onClick={() => navigate(`/players/compare?a=${encodeURIComponent(player.id)}`)}
                  data-ga-click="player_compare"
                  sx={{ fontWeight: 900, textTransform: "none", borderRadius: 99, color: "#0F2E25", border: "1px solid #D9B45A", background: "#fffaf0", px: 1.5 }}
                >
                  Compare with another player
                </Button>
              </Box>
              {isOwner && player.visibility === "hidden" && (
                <Alert severity="info">
                  Your profile is hidden, so only you can see this page. Switch to Public or Link only under <b>Edit & privacy</b> to share it.
                </Alert>
              )}
              {isOwner && (data.privacy?.privateMatches ?? 0) > 0 && (
                <Alert
                  severity="info"
                  icon={<LockRounded />}
                  sx={{ borderRadius: 2.5, background: "#e9f0ed", color: "#23453b", "& .MuiAlert-icon": { color: "#0F2E25" } }}
                >
                  {data.privacy!.privateMatches} {data.privacy!.privateMatches === 1 ? "match is" : "matches are"} from private tournaments. You can see them here,
                  but they're left out of what other people see.
                </Alert>
              )}

              <CareerFilterChips data={data} filters={filters} onChange={setFilters} />

              <SlideTabs value={view} onChange={(_, v: View) => setView(v)} size="sm" fill app sticky aria-label="Parts of the profile">
                <Tab value="overview" label="Stats" icon={<QueryStatsRounded />} />
                <Tab value="analysis" label="Analysis" icon={<InsightsRounded />} />
                <Tab value="wagon" label="Wagon" aria-label="Wagon wheel" icon={<TrackChangesRounded />} />
                <Tab value="achievements" label="Awards" icon={<EmojiEventsRounded />} />
                <Tab value="matches" label="Matches" icon={<SportsCricketRounded />} />
              </SlideTabs>

              {/* Achievements count every match, so there is nothing to choose there. */}
              {view !== "achievements" && (
              <SlideTabs
                value={scope}
                onChange={(_, v: Scope) => setScope(v)}
                fill
                plain
                size="sm"
                aria-label="Which matches to count"
              >
                <Tab disableRipple value="overall" label={`All ${data.overall.matches}`} />
                <Tab disableRipple value="tournament" label={`Tournaments ${data.tournament.matches}`} />
                <Tab disableRipple value="friendly" label={`Friendly ${data.friendly.matches}`} />
              </SlideTabs>
              )}

              {refreshing && <Box role="status" sx={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>Loading the figures</Box>}
              <FiguresLoading.Provider value={refreshing}>
              <Stack spacing={2} aria-busy={refreshing} {...swipe.handlers} key={view} sx={{ ...swipe.enterSx, minHeight: "55vh" }}>
              {stats.matches === 0 && view !== "achievements" ? (
                <Alert severity="info">
                  No completed matches here yet. Stats appear once a match this player is in is completed and saved.
                </Alert>
              ) : view === "overview" ? (
                <>
                  <Section title="Batting" tiles>
                    <BattingTiles s={stats} />
                  </Section>
                  <Section title="Bowling & fielding" tiles>
                    <BowlingTiles s={stats} />
                  </Section>
                  {chartsUnlocked && (
                    <Section title="Recent form" icon={<ShowChartRounded />} premium>
                      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: 3 }}>
                        <FormBarChart title="Runs – last 10 innings" bars={battingForm} emptyText="No innings yet." emphasisNote="Not out" />
                        <FormBarChart title="Wickets – last 10 bowling innings" bars={bowlingForm} emptyText="Hasn't bowled yet." />
                      </Box>
                    </Section>
                  )}
                  {scope === "overall" && (
                    <AchievementsSection
                      achievements={data.achievements ?? []}
                      nextMilestones={data.nextMilestones ?? []}
                      limit={6}
                      onSeeAll={() => setView("achievements")}
                      playerName={player?.name}
                      profileUrl={player ? `${SHARE_APP_URL}/u/${player.username}` : undefined}
                    />
                  )}
                  {insights && (careerUnlocked ? <HighlightsSection h={insights.highlights} premium /> : <LockedCard title="Career highlights" />)}
                  {careerUnlocked && scope !== "friendly" && data.tournaments.length > 0 && (
                    <Section title="By tournament" premium>
                      <Box sx={{ overflowX: "auto" }}>
                        <Box component="table" sx={[tableSx, statCardsSx(["Matches", "Runs", "Highest", "Average", "Strike rate", "Wickets", "Best", "Economy"], 3)]}>
                          <thead>
                            <tr>
                              <th>Tournament</th>
                              <th>M</th>
                              <th>Runs</th>
                              <th>HS</th>
                              <th>Avg</th>
                              <th>SR</th>
                              <th>Wkts</th>
                              <th>Best</th>
                              <th>Econ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.tournaments.map((t) => (
                              <Box
                                component="tr"
                                key={t.tournamentId}
                                onClick={() => openTournament(t.tournamentId)}
                                sx={{ cursor: "pointer", "&:hover td": { background: "#f6f9fb" } }}
                              >
                                <td>
                                  <Stack direction="row" spacing={0.5} alignItems="center">
                                    <Typography sx={{ fontWeight: 800, color: ink, fontSize: 14 }}>{t.name}</Typography>
                                    {t.visibility === "private" && <LockRounded titleAccess="Private tournament" sx={{ fontSize: 14, color: "#8a96a3" }} />}
                                  </Stack>
                                  <Typography sx={{ color: muted, fontSize: 12, fontWeight: 600 }}>{t.teamName}</Typography>
                                </td>
                                <td>{t.stats.matches}</td>
                                <td>
                                  <b>{t.stats.batting.runs}</b>
                                </td>
                                <td>{t.stats.batting.innings ? `${t.stats.batting.highest}${t.stats.batting.highestNotOut ? "*" : ""}` : "–"}</td>
                                <td>{dash(t.stats.batting.average)}</td>
                                <td>{dash(t.stats.batting.strikeRate)}</td>
                                <td>
                                  <b>{t.stats.bowling.wickets}</b>
                                </td>
                                <td>{t.stats.bowling.innings ? `${t.stats.bowling.bestWickets}/${t.stats.bowling.bestRuns}` : "–"}</td>
                                <td>{dash(t.stats.bowling.economy)}</td>
                              </Box>
                            ))}
                          </tbody>
                        </Box>
                      </Box>
                    </Section>
                  )}
                </>
              ) : view === "achievements" ? (
                <>
                  <AchievementsSection
                    achievements={data.achievements ?? []}
                    nextMilestones={data.nextMilestones ?? []}
                    playerName={player?.name}
                    profileUrl={player ? `${SHARE_APP_URL}/u/${player.username}` : undefined}
                  />
                </>
              ) : view === "analysis" ? (
                <>
                  {pro && (proUnlocked ? <ProInsightsSection p={pro} premium /> : <LockedCard title="Pro insights" />)}
                  {insights && careerUnlocked ? <AnalysisSection a={insights.analysis} premium /> : <LockedCard title="Analysis" />}
                </>
              ) : view === "wagon" ? (
                wagonUnlocked ? <CareerWagonSection wagon={stats?.wagon} premium /> : <LockedCard title="Wagon wheel" />
              ) : (
                <>
                  {recentList}
                  {insights && careerUnlocked ? (
                    <HeadToHeadSection opponents={insights.headToHead.opponents} teams={insights.headToHead.teams} premium />
                  ) : (
                    <LockedCard title="Head-to-head" />
                  )}
                </>
              )}
              </Stack>
              </FiguresLoading.Provider>

              {careerUnlocked && <PremiumNote sx={{ px: 0.5 }} />}

              {!isOwner && (
                <Paper elevation={0} sx={{ ...sectionSx, textAlign: "center" }}>
                  <Typography sx={{ fontWeight: 900, color: ink, fontSize: 17 }}>Play cricket too?</Typography>
                  <Typography sx={{ color: muted, fontWeight: 600, mb: 1.5 }}>
                    Get your own free profile with career stats, achievements and a link to share.
                  </Typography>
                  <Stack direction="row" spacing={1} justifyContent="center" flexWrap="wrap" useFlexGap>
                    <Button variant="contained" onClick={() => startAs(navigate, "player")} sx={primaryButtonSx}>
                      Create my player profile
                    </Button>
                    <Button onClick={() => navigate("/explore")} sx={{ textTransform: "none", fontWeight: 900 }}>
                      Explore players & tournaments
                    </Button>
                  </Stack>
                </Paper>
              )}
            </Stack>
          )}
        </Box>
      </Box>
      <Snackbar open={Boolean(notice)} autoHideDuration={3000} onClose={() => setNotice("")} message={notice} />
      {player && data && (
        <ShareSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          title="Share profile"
          url={`${SHARE_APP_URL}/u/${player.username}`}
          text={`${player.name}'s cricket stats and achievements`}
          fileName={`${player.username}-cricket-profile.png`}
          makeImage={() =>
            playerCardFromCareer({
              name: player.name,
              username: player.username,
              role: player.role,
              city: player.city,
              avatarUrl: resolveShareMedia(player.avatarUrl),
              stats: data.overall,
              achievements: data.achievements?.length ?? 0,
              url: `${SHARE_APP_URL}/u/${player.username}`,
            })
          }
        />
      )}
    </>
  );
};

export default PlayerProfilePage;
