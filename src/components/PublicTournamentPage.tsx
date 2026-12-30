import { ballsInMatch, formatText, isTestTournament } from "../utils/matchFormats";
import { rateColumn, tableRules } from "../utils/tableOrder";
import { testInningsName } from "../utils/testMatch";
import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Snackbar,
  Stack,
  Tab,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  ChevronRightRounded,
  CloseRounded,
  EmojiEventsRounded,
  GroupsRounded,
  InsightsRounded,
  LockRounded,
  QueryStatsRounded,
  SportsCricketRounded,
  StadiumRounded,
  TableChartRounded,
} from "@mui/icons-material";
import PreviewableImage from "./ui/ImagePreview";
import SponsorStrip from "./tournament/SponsorStrip";
import TournamentHero from "./tournament/TournamentHero";
import { readSponsors } from "../utils/sponsors";
import VenueMapCard from "./tournament/VenueMapCard";
import GroundInsightsCard from "./insights/GroundInsightsCard";
import TeamInsightsDialog from "./insights/TeamInsightsDialog";
import LiveMatchCard from "./live/LiveMatchCard";
import AppBar from "./AppBar";
import { HeroSkeleton, ListSkeleton, SkeletonGroup } from "./ui/Skeletons";
import { keepPage, peekPage } from "../utils/pageCache";
import MetaHelmet from "./MetaHelmet";
import PageTitleWithBack from "./PageTitleWithBack";
import ShareSheet from "./share/ShareSheet";
import { tournamentStoryCard } from "../utils/shareCards";
import useSwipeTabs from "../hooks/useSwipeTabs";
import useUrlTab from "../hooks/useUrlTab";
import { buildTournamentSchedule, matchFixtures } from "../utils/fixtureSchedule";
import { buildPlayoffPlan, describeKnockouts, directPlaces, isPlayoffMatch, knockoutSize, leagueMatchesLeft, oversForSlot, playoffLabel } from "../utils/playoffs";
import { activeGroups, tablesByGroup } from "../utils/tournamentGroups";
import KnockoutBracket from "./tournament/KnockoutBracket";
import PointsPdfButton from "./tournament/PointsPdfButton";
import { shortDate } from "./tournament/CompletedMatchCard";
import QualificationCard from "./tournament/QualificationCard";
import PdfButton from "./share/PdfButton";
import { pdfFileName } from "../utils/pdf";
import { SOFT_SECTION_BACKGROUND } from "./tournament/softCard";
import InningsWagonWheel from "./wagon/InningsWagonWheel";
import ExploreService, { type PublicScorecardResponse, type PublicTournamentResponse } from "../services/ExploreService";
import { APP_URL } from "../utils/constant";
import { formatOvers } from "../utils/matchStats";
import { dismissalText } from "../utils/dismissal";
import { resolveApiMediaUrl } from "../utils/mediaUrl";
import TournamentPlayerStatsPanel from "./stats/TournamentPlayerStatsPanel";
import PlayerAvatar from "./player/PlayerAvatar";
import { goldButtonSx as primaryButtonSx } from "./ui/Pavilion";
import { formatDate, ink, muted, sectionSx } from "./profile/ProfileUi";
import { scoreDetailSx, scoreNameSx, scoreTableSx } from "./scorecard/scoreTableSx";
import SlideTabs from "./ui/SlideTabs";
import TeamDetailsDialog, { type TeamDetails } from "./tournament/TeamDetailsDialog";
import TeamName, { TournamentTeamsProvider } from "./tournament/TeamName";
import { teamMatches } from "./tournament/teamMatches";
import IconPlayerBadge from "./player/IconPlayerBadge";

type TabKey = "table" | "matches" | "stats" | "squads" | "info";
const TABS: readonly TabKey[] = ["table", "matches", "stats", "squads", "info"];

const ScorecardDialog: React.FC<{
  tournamentId: string;
  matchId: string;
  /** "City Cup · Final", for the PDF. */
  event: string;
  manOfTheMatch?: string;
  onClose: () => void;
}> = ({ tournamentId, matchId, event, manOfTheMatch, onClose }) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const [data, setData] = React.useState<PublicScorecardResponse | null>(null);
  const [error, setError] = React.useState("");
  const [inningsTab, setInningsTab] = React.useState<string>("0");
  const inningsKeys = React.useMemo(
    () => (data?.innings ?? []).map((_, i) => String(i)),
    [data],
  );
  const swipe = useSwipeTabs(inningsKeys, inningsTab, setInningsTab, { disabled: inningsKeys.length < 2 });
  React.useEffect(() => {
    ExploreService.scorecard(tournamentId, matchId)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load the scorecard."));
  }, [tournamentId, matchId]);
  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="md"
      fullScreen={fullScreen}
      PaperProps={{ sx: { bgcolor: "#f3f6f8", borderRadius: fullScreen ? 0 : 3 } }}
    >
      <DialogTitle
        sx={{
          position: "relative",
          fontWeight: 900,
          color: "#fff",
          pr: 6,
          py: { xs: 1.25, sm: 1.75 },
          px: { xs: 1.5, sm: 2.5 },
          fontSize: { xs: 17, sm: 20 },
          lineHeight: 1.25,
          background: "linear-gradient(135deg, #1a4638 0%, #0F2E25 60%, #0A1F1A 100%)",
        }}
      >
        {data ? `${data.team1Name} vs ${data.team2Name}` : "Scorecard"}
        {data?.resultText && (
          <Box component="span" sx={{ display: "block", mt: 0.4, fontSize: { xs: 13, sm: 14 }, fontWeight: 800, color: "#9fe0bd" }}>
            {data.resultText}
          </Box>
        )}
        <IconButton
          onClick={onClose}
          sx={{ position: "absolute", right: 6, top: 6, color: "#fff" }}
          aria-label="Close"
        >
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ p: { xs: 0, sm: 2 }, bgcolor: "#f3f6f8" }}>
        {error ? (
          <Alert severity="error" sx={{ m: 1.5 }}>{error}</Alert>
        ) : !data ? (
          <Box sx={{ p: 2 }}>
            <ListSkeleton rows={5} label="Loading scorecard" />
          </Box>
        ) : (
          <>
            {data.innings.length > 1 && (
              <SlideTabs
                value={inningsTab}
                onChange={(_, v: string) => setInningsTab(v)}
                fill
                size="sm"
                sx={{ position: "sticky", top: 0, zIndex: 3, bgcolor: "#fff", p: 0.75, borderBottom: "1px solid #e3e9ee" }}
              >
                {data.innings.map((inn, i) => (
                  <Tab
                    key={inn.battingTeam + i}
                    value={String(i)}
                    label={
                      <Box component="span" sx={{ display: "block", textAlign: "center", minWidth: 0, maxWidth: "100%" }}>
                        <Box component="span" sx={{ display: "block", fontSize: 13.5, whiteSpace: "normal", overflowWrap: "break-word" }}>
                          {testInningsName(inn.battingTeam, inn.teamInnings)}
                        </Box>
                        <Box component="span" sx={{ display: "block", fontSize: 12.5, fontWeight: 700, opacity: 0.85 }}>
                          {inn.runs}-{inn.wickets} ({inn.oversText})
                        </Box>
                      </Box>
                    }
                  />
                ))}
              </SlideTabs>
            )}
            <Box sx={{ px: { xs: 1.5, sm: 0 }, pt: 1.5 }}>
              <PdfButton
                event="scorecard_pdf"
                fileName={pdfFileName(data.team1Name, "vs", data.team2Name, "scorecard")}
                url={`${APP_URL}/t/${tournamentId}`}
                make={async () => {
                  const { scorecardPdf } = await import("../utils/cricketPdfs");
                  return scorecardPdf({
                    teams: [data.team1Name, data.team2Name],
                    resultText: data.resultText,
                    date: shortDate(data.date ?? ""),
                    event,
                    manOfTheMatch,
                    innings: data.innings,
                    url: `${APP_URL}/t/${tournamentId}`,
                  });
                }}
              />
            </Box>
            <Box {...swipe.handlers} key={inningsTab} sx={{ ...swipe.enterSx, pb: 2 }}>
            {data.innings.filter((_, i) => String(i) === inningsTab || data.innings.length < 2).map((inn) => {
              const bpo = inn.ballsPerOver || 6;
              const rr = inn.legalBalls ? ((inn.runs * bpo) / inn.legalBalls).toFixed(2) : "0.00";
              const fow = inn.fallOfWickets ?? [];
              return (
              <Box key={inn.battingTeam} sx={{ mt: { xs: 1, sm: 1.5 } }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="baseline"
                  spacing={1}
                  sx={{ px: { xs: 1.5, sm: 2 }, py: 1, bgcolor: "#dfe8ee", borderRadius: { xs: 0, sm: "12px 12px 0 0" } }}
                >
                  <Typography sx={{ fontWeight: 900, color: ink, fontSize: 15, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>
                    {testInningsName(inn.battingTeam, inn.teamInnings)}
                  </Typography>
                  <Typography sx={{ fontWeight: 900, color: ink, fontSize: 16, whiteSpace: "nowrap" }}>
                    {inn.runs}-{inn.wickets} <Box component="span" sx={{ color: muted, fontWeight: 700, fontSize: 13.5 }}>({inn.oversText} Ov)</Box>
                  </Typography>
                </Stack>
                <Box sx={{ bgcolor: "#fff", borderRadius: { xs: 0, sm: "0 0 12px 12px" }, overflow: "hidden" }}>
                  <Box component="table" sx={scoreTableSx}>
                    <thead>
                      <tr>
                        <th>Batter</th>
                        <th>R</th>
                        <th>B</th>
                        <th>4s</th>
                        <th>6s</th>
                        <th>SR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inn.batting.map((b) => (
                        <tr key={b.name}>
                          <td>
                            <Box component="span" sx={scoreNameSx}>{b.name}</Box>
                            <Box component="span" sx={scoreDetailSx}>{dismissalText(b)}</Box>
                          </td>
                          <td className="strong">{b.runs}</td>
                          <td>{b.balls}</td>
                          <td>{b.fours}</td>
                          <td>{b.sixes}</td>
                          <td>{b.balls ? ((b.runs * 100) / b.balls).toFixed(2) : "–"}</td>
                        </tr>
                      ))}
                      <tr className="subtle">
                        <td><b>Extras</b></td>
                        <td className="strong">{inn.extras}</td>
                        <td colSpan={4} />
                      </tr>
                      <tr className="subtle">
                        <td><b>Total</b></td>
                        <td colSpan={5} className="strong">
                          {inn.runs}-{inn.wickets}{" "}
                          <Box component="span" sx={{ fontWeight: 600, color: muted }}>({inn.oversText} Ov, RR {rr})</Box>
                        </td>
                      </tr>
                    </tbody>
                  </Box>
                  <Box component="table" sx={{ ...scoreTableSx, mt: 1.5 }}>
                    <thead>
                      <tr>
                        <th>Bowler</th>
                        <th>O</th>
                        <th>M</th>
                        <th>R</th>
                        <th>W</th>
                        <th>ER</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inn.bowling.map((w) => (
                        <tr key={w.name}>
                          <td>
                            <Box component="span" sx={scoreNameSx}>{w.name}</Box>
                          </td>
                          <td>{formatOvers(w.balls, bpo)}</td>
                          <td>{w.maidens}</td>
                          <td>{w.runs}</td>
                          <td className="strong">{w.wickets}</td>
                          <td>{w.balls ? ((w.runs * bpo) / w.balls).toFixed(2) : "–"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Box>
                  {fow.length > 0 && (
                    <Box sx={{ borderTop: "6px solid #f3f6f8" }}>
                      <Stack direction="row" justifyContent="space-between" sx={{ px: { xs: 1, sm: 1.5 }, py: 0.7, bgcolor: "#f3f6f8", color: "#5b6976", fontWeight: 800, fontSize: 11.5 }}>
                        <span>Fall of wickets</span>
                        <span>Score (Over)</span>
                      </Stack>
                      {fow.map((f) => (
                        <Stack
                          key={f.wicket}
                          direction="row"
                          justifyContent="space-between"
                          spacing={1}
                          sx={{ px: { xs: 1, sm: 1.5 }, py: 0.8, borderBottom: "1px solid #edf1f4", fontSize: 13 }}
                        >
                          <Box component="span" sx={{ color: "var(--app-accent-text, #185a9d)", fontWeight: 700, minWidth: 0 }}>{f.batter}</Box>
                          <Box component="span" sx={{ whiteSpace: "nowrap", color: "#1f2d3a", fontWeight: 700 }}>
                            {f.score}-{f.wicket} <Box component="span" sx={{ color: muted, fontWeight: 600 }}>({f.overs})</Box>
                          </Box>
                        </Stack>
                      ))}
                    </Box>
                  )}
                </Box>
                <Box sx={{ px: { xs: 1, sm: 0 } }}>
                  <InningsWagonWheel batting={inn.batting} />
                </Box>
              </Box>
              );
            })}
            </Box>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

/**
 * /t/:tournamentId — read-only tournament page anyone can open when the
 * tournament is public or unlisted (private ones: organizer and squad players).
 */
const PublicTournamentPage: React.FC = () => {
  const { tournamentId = "" } = useParams();
  const [insightsTeam, setInsightsTeam] = React.useState<{ id: string; name: string } | null>(null);
  /** The team whose players and matches are open. */
  const [openedTeamId, setOpenedTeamId] = React.useState("");
  const navigate = useNavigate();
  const [data, setData] = React.useState<PublicTournamentResponse | null>(() => peekPage<PublicTournamentResponse>(`tournament|${tournamentId}`));
  const [error, setError] = React.useState("");
  const [tab, setTab] = useUrlTab<TabKey>("tab", TABS, "table");
  const [scorecardId, setScorecardId] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [shareOpen, setShareOpen] = React.useState(false);
  const swipe = useSwipeTabs(TABS, tab, setTab, { disabled: Boolean(scorecardId) });

  React.useEffect(() => {
    let cancelled = false;
    const key = `tournament|${tournamentId}`;
    setData(peekPage<PublicTournamentResponse>(key));
    setError("");
    ExploreService.tournament(tournamentId)
      .then((res) => {
        keepPage(key, res);
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (cancelled) return;
        // Offline with the page still here: leave it. Gone or private now: it closes.
        if ((err as { status?: number })?.status) setData(null);
        setError("This tournament doesn't exist or is private.");
      });
    return () => {
      cancelled = true;
    };
  }, [tournamentId]);

  const t = data?.tournament;
  const namedTeams = React.useMemo(() => (data?.teams ?? []).map((team) => ({ id: team.id, name: team.name, logoUrl: resolveApiMediaUrl(team.logoUrl) || undefined })), [data]);
  const completed = (data?.matches ?? []).filter((m) => m.status === "completed");
  const live = (data?.matches ?? []).filter((m) => m.status === "in_progress");

  // Same fixture order the organiser sees (their saved schedule, or the
  // automatic round-robin), so "Match 3" means the same game for everyone.
  // Fixtures that have started or finished drop out of the upcoming list;
  // each one's number is carried onto its result card.
  const { upcomingFixtures, fixtureNumberByMatchId } = React.useMemo(() => {
    const schedule = buildTournamentSchedule(data?.teams ?? [], data?.tournament);
    const matches = [...(data?.matches ?? [])].filter((m) => !isPlayoffMatch(m)).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );
    const played = matchFixtures(schedule, matches);
    const numberByMatchId = new Map<string, number>();
    const upcoming: Array<(typeof schedule)[number] & { scheduledDate?: string }> = [];
    for (const fixture of schedule) {
      const match = played.get(fixture.key);
      if (match) numberByMatchId.set(match.id, fixture.number);
      if (!match || match.status === "scheduled") {
        upcoming.push({ ...fixture, scheduledDate: match?.date });
      }
    }
    return { upcomingFixtures: upcoming, fixtureNumberByMatchId: numberByMatchId };
  }, [data]);

  // Knockouts (league tournaments): placeholders like "1st vs 4th"
  // until the league is done, then the real teams.
  const playoffPlan = React.useMemo(
    () =>
      data && data.tournament.format === "league"
        ? buildPlayoffPlan(
            data.teams,
            data.pointsTable.map((row) => row.teamId),
            data.matches.map((m) => ({ ...m, stage: m.stage ?? "league", playoffSlot: m.playoffSlot ?? "" })),
            data.tournament,
          )
        : [],
    [data],
  );
  const upcomingPlayoffs = playoffPlan.filter((p) => !p.match || p.match.status === "scheduled");
  const groups = React.useMemo(() => activeGroups(data?.teams ?? [], data?.tournament.groups), [data]);
  const knockoutTeams =
    data?.tournament.format === "league"
      ? knockoutSize(groups.length ? groups.reduce((n, g) => n + g.teamIds.length, 0) : data.teams.length, data.tournament.knockoutTeams)
      : 0;
  const matchesLeft = React.useMemo(() => (data ? leagueMatchesLeft(data.teams, data.matches, data.tournament) : []), [data]);
  const qualificationRows = React.useMemo(() => (data?.pointsTable ?? []).map((row) => ({ ...row, teamName: row.name })), [data]);
  // Marked in green, unless everyone in the table goes through.
  const throughPlaces = directPlaces(knockoutTeams, groups.length);
  const shown = (rows: number, table: number) => (table < Math.max(1, groups.length) && throughPlaces < rows ? throughPlaces : 0);
  const hasMarks = tablesByGroup(data?.pointsTable ?? [], groups).some((t, i) => shown(t.rows.length, i) > 0);
  const finalMatch = playoffPlan.find((p) => p.slot === "F")?.match;
  const champion =
    finalMatch?.status === "completed" && finalMatch.winnerTeamId
      ? data?.teams.find((team) => team.id === finalMatch.winnerTeamId)
      : undefined;
  const manOfTheTournament = data?.tournament.manOfTheTournament;
  const sponsors = React.useMemo(() => readSponsors(data?.tournament.sponsors), [data]);

  const scorecardMatch = data?.matches.find((m) => m.id === scorecardId);
  const share = () => {
    if (t) setShareOpen(true);
  };

  const openedTeam = data?.teams.find((team) => team.id === openedTeamId);
  const openedRow = data?.pointsTable.find((row) => row.teamId === openedTeamId);
  const openedTable = tablesByGroup(data?.pointsTable ?? [], groups).find((table) => table.rows.some((row) => row.teamId === openedTeamId));
  const openedDetails: TeamDetails | null =
    t && data && openedTeam && openedRow
      ? {
          id: openedTeam.id,
          name: openedTeam.name,
          logoUrl: resolveApiMediaUrl(openedTeam.logoUrl) || undefined,
          captainName: openedTeam.captainName,
          stats: [
            [openedTable?.name ? `In ${openedTable.name}` : "Place", openedTable ? openedTable.rows.findIndex((row) => row.teamId === openedTeamId) + 1 : "–"],
            ["Points", openedRow.points],
            [rateColumn(isTestTournament(t)).label, `${openedRow.netRunRate > 0 ? "+" : ""}${Number(openedRow.netRunRate).toFixed(3)}`],
            ["Played", openedRow.played],
            ["Won", openedRow.won],
            ["Lost", openedRow.lost],
            [isTestTournament(t) ? "Drawn / tied" : "Tied / no result", openedRow.tied + openedRow.noResult],
            ["Runs", openedRow.runsFor ?? "–"],
          ],
          players: openedTeam.players.map((p, i) => ({ key: `${p.name}-${i}`, name: p.name, role: p.role, isIcon: p.isIcon, avatarUrl: p.player?.avatarUrl, profileId: p.player?.id })),
          matches: teamMatches(openedTeam.id, data.matches, upcomingFixtures),
        }
      : null;

  return (
    <TournamentTeamsProvider teams={namedTeams}>
      <MetaHelmet
        pageTitle={t ? `${t.name} – Points table, results & stats` : "Tournament"}
        description={t ? `${t.name} in ${t.location}: live points table, match results, scorecards, top run-scorers and wicket-takers.` : "Cricket tournament"}
        canonical={`/t/${tournamentId}`}
        robots={t?.visibility === "public" ? "index,follow" : "noindex,follow"}
      />
      <AppBar showHomeMenuItem />
      <Box sx={{ flex: "1 0 auto", bgcolor: "#eef5f7", pb: 6 }}>
        <Box sx={{ maxWidth: 1080, mx: "auto", px: { xs: 1.4, md: 3 }, pt: 2 }}>
          <PageTitleWithBack
            fallbackTo="/explore/tournaments"
            titleSx={{ fontSize: { xs: "calc(24px * var(--app-font-scale, 1))", sm: "calc(32px * var(--app-font-scale, 1))" }, fontWeight: 900, color: "var(--app-accent-text, #185a9d)" }}
          >
            Tournament
          </PageTitleWithBack>

          {error && !data ? (
            <Paper elevation={0} sx={{ ...sectionSx, textAlign: "center", py: 4 }}>
              <LockRounded sx={{ fontSize: 40, color: "#8a96a3" }} />
              <Typography sx={{ fontWeight: 900, color: ink, fontSize: 18, mt: 1 }}>{error}</Typography>
              <Typography sx={{ color: muted, fontWeight: 600, mt: 0.5, mb: 2 }}>
                If you organize it or play in it, log in to see it.
              </Typography>
              <Button variant="contained" onClick={() => navigate("/explore/tournaments")} sx={primaryButtonSx}>
                Explore tournaments
              </Button>
            </Paper>
          ) : !data || !t ? (
            <SkeletonGroup label="Loading tournament">
              <Stack spacing={{ xs: 1.5, sm: 2 }}>
                <HeroSkeleton withAvatar={false} />
                <ListSkeleton rows={4} />
              </Stack>
            </SkeletonGroup>
          ) : (
            <Stack spacing={{ xs: 1.5, sm: 2 }}>
              <TournamentHero
                t={t}
                teamsCount={data.teams.length}
                playedCount={completed.length}
                liveCount={live.length}
                leaderName={completed.length > 0 && !groups.length ? data.pointsTable[0]?.name : undefined}
                onShare={share}
                onManage={() => navigate(`/tournaments/${t.id}`)}
              />
              {sponsors.length > 0 && <SponsorStrip sponsors={sponsors} />}

              {live.length > 0 && (
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: { xs: 1, sm: 1.5 } }}>
                  {live.map((m) => {
                    const logoOf = (id: string) => data.teams.find((x) => x.id === id)?.logoUrl ?? "";
                    const battingTeam = m.innings[m.innings.length - 1]?.team ?? m.team1Name;
                    const first = m.innings[0]?.team;
                    const team2First = first && first === m.team2Name;
                    return (
                      <LiveMatchCard
                        key={m.id}
                        m={{
                          code: m.liveCode,
                          kind: "tournament",
                          team1Name: team2First ? m.team2Name : m.team1Name,
                          team2Name: team2First ? m.team1Name : m.team2Name,
                          team1LogoUrl: logoOf(team2First ? m.team2Id : m.team1Id),
                          team2LogoUrl: logoOf(team2First ? m.team1Id : m.team2Id),
                          battingTeam,
                          innings: m.innings,
                          target: 0,
                          statusText: isTestTournament(t) ? m.statusText ?? "" : m.innings.length > 1 ? `${battingTeam} chasing ${m.innings[0].runs + 1}` : "",
                          scorerOnline: true,
                          tournament: { id: t.id, name: t.name, location: t.location, logoUrl: t.logoUrl },
                          updatedAt: null,
                        }}
                        onOpen={() => m.liveCode && navigate(`/join-game/${m.liveCode}`, { state: { backLabel: t.name } })}
                      />
                    );
                  })}
                </Box>
              )}

              {(champion || manOfTheTournament) && (
                <Paper
                  elevation={0}
                  sx={{
                    ...sectionSx,
                    mb: { xs: 1.25, sm: 1.5 },
                    p: { xs: 1.5, sm: 2 },
                    background: "linear-gradient(135deg, #fff6dc 0%, #fffdf6 55%, #fff 100%)",
                    border: "1px solid rgba(201,138,0,0.3)",
                  }}
                >
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 1.25, sm: 3 }} divider={<Box sx={{ borderLeft: { sm: "1px solid rgba(201,138,0,0.25)" }, borderTop: { xs: "1px solid rgba(201,138,0,0.25)", sm: "none" } }} />}>
                    {champion && (
                      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box sx={{ width: 44, height: 44, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: "#ffe8a3", flex: "none" }}>
                          <EmojiEventsRounded sx={{ color: "#a87300" }} />
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography sx={{ color: "#7a5300", fontWeight: 800, fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.5 }}>Champions</Typography>
                          <Typography sx={{ color: ink, fontWeight: 900, fontSize: { xs: 17, sm: 19 } }}><TeamName id={champion.id} name={champion.name} size={30} /></Typography>
                        </Box>
                      </Stack>
                    )}
                    {manOfTheTournament && (
                      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, cursor: manOfTheTournament.playerId ? "pointer" : "default" }} onClick={() => manOfTheTournament.playerId && navigate(`/players/${manOfTheTournament.playerId}`)}>
                        <PlayerAvatar name={manOfTheTournament.name} size={44} />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography sx={{ color: "#7a5300", fontWeight: 800, fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.5 }}>Man of the Tournament</Typography>
                          <Typography sx={{ color: ink, fontWeight: 900, fontSize: { xs: 17, sm: 19 } }}>{manOfTheTournament.name}</Typography>
                          <Typography sx={{ color: muted, fontWeight: 650, fontSize: 12.5 }}>
                            {[manOfTheTournament.teamName, manOfTheTournament.summary].filter(Boolean).join(" · ")}
                          </Typography>
                        </Box>
                      </Stack>
                    )}
                  </Stack>
                </Paper>
              )}

              <SlideTabs
                value={tab}
                onChange={(_, v: TabKey) => setTab(v)}
                fill
                app
                sticky
              >
                <Tab value="table" label="Table" icon={<TableChartRounded />} />
                <Tab
                  value="matches"
                  icon={<SportsCricketRounded />}
                  label={
                    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                      Matches
                      <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, px: 0.6, borderRadius: 99, bgcolor: "#eef2f4", color: "#0F2E25", fontSize: 11, fontWeight: 900, lineHeight: "18px" }}>
                        {data.matches.length}
                      </Box>
                    </Box>
                  }
                />
                <Tab value="stats" label="Stats" icon={<QueryStatsRounded />} />
                <Tab value="squads" label="Squads" icon={<GroupsRounded />} />
                <Tab value="info" label="Ground" icon={<StadiumRounded />} />
              </SlideTabs>

              <Box {...swipe.handlers} key={tab} sx={{ ...swipe.enterSx, minHeight: "55vh" }}>
              {tab === "table" && (
                <Stack spacing={{ xs: 1.5, sm: 2 }}>
                  {data.pointsTable.length === 0 && (
                    <Paper elevation={0} sx={sectionSx}>
                      <Typography sx={{ color: muted, fontWeight: 600 }}>No teams yet.</Typography>
                    </Paper>
                  )}
                  {data.pointsTable.length > 0 && tablesByGroup(data.pointsTable, groups).map((table, tableIndex) => (
                  <Paper key={table.name || tableIndex} elevation={0} sx={{ ...sectionSx, p: 0, overflow: "hidden", background: "#fff" }}>
                    {table.name && (
                      <Typography component="h2" sx={{ px: 2, py: 1.25, fontWeight: 800, color: ink, fontSize: 17, overflowWrap: "anywhere" }}>{table.name}</Typography>
                    )}
                    <Box component="table" sx={scoreTableSx}>
                      <thead>
                        <tr>
                          <th>Team</th>
                          <th>P</th>
                          <th>W</th>
                          <th>L</th>
                          {isTestTournament(t) ? <th title="Drawn or tied">D</th> : <th title="Tied / No result">NR</th>}
                          <th className="strong">Pts</th>
                          <th title={rateColumn(isTestTournament(t)).title}>{rateColumn(isTestTournament(t)).label}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map((row, i) => (
                          <tr key={row.teamId}>
                            <td style={{ verticalAlign: "middle", ...(i < shown(table.rows.length, tableIndex) ? { boxShadow: "inset 4px 0 0 #2f8a68" } : {}) }}>
                              <Stack direction="row" spacing={{ xs: 0.75, sm: 1 }} alignItems="center" sx={{ minWidth: 0 }}>
                                <Typography sx={{ fontWeight: 900, color: muted, width: 16, flex: "none", fontSize: 13, textAlign: "center" }}>{i + 1}</Typography>
                                <Box
                                  component="button"
                                  type="button"
                                  data-ga-click="points_table_team"
                                  onClick={() => setOpenedTeamId(row.teamId)}
                                  sx={{ minWidth: 0, minHeight: 36, p: 0, border: 0, background: "none", fontFamily: "inherit", fontWeight: 800, color: ink, fontSize: { xs: 13, sm: 14 }, lineHeight: 1.2, textAlign: "left", cursor: "pointer", borderRadius: 1, textDecoration: "underline", textDecorationColor: "rgba(15,46,37,0.25)", textUnderlineOffset: "4px", "&:hover": { textDecorationColor: ink }, "&:focus-visible": { outline: "3px solid #D9B45A" } }}
                                >
                                  <TeamName id={row.teamId} name={row.name} />
                                </Box>
                              </Stack>
                            </td>
                            <td style={{ verticalAlign: "middle" }}>{row.played}</td>
                            <td style={{ verticalAlign: "middle" }}>{row.won}</td>
                            <td style={{ verticalAlign: "middle" }}>{row.lost}</td>
                            <td style={{ verticalAlign: "middle" }}>{row.tied + row.noResult}</td>
                            <td className="strong" style={{ verticalAlign: "middle" }}>{row.points}</td>
                            <td style={{ verticalAlign: "middle", color: row.netRunRate >= 0 ? "#0d6b3d" : "#b3261e" }}>
                              {row.netRunRate >= 0 ? "+" : ""}{Number(row.netRunRate).toFixed(3)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Box>
                  </Paper>
                  ))}
                  {data.pointsTable.length > 0 && (
                    <Box>
                      <PointsPdfButton
                        tournament={t}
                        test={isTestTournament(t)}
                        tables={tablesByGroup(data.pointsTable, groups).map((table, i) => ({
                          name: table.name,
                          rows: table.rows.map((row) => ({ ...row, tied: row.tied + row.noResult })),
                          through: shown(table.rows.length, i),
                        }))}
                        rules={describeKnockouts(knockoutTeams, groups.length)}
                        plan={playoffPlan}
                      />
                    </Box>
                  )}
                  {isTestTournament(t) && (
                    <Typography sx={{ px: 0.5, color: "#56665f", fontSize: 14, lineHeight: 1.5 }}>
                      {tableRules(true)} R/W is runs per wicket: made for each wicket lost, minus given for each wicket taken.
                    </Typography>
                  )}
                  {!isTestTournament(t) && <QualificationCard rows={qualificationRows} left={matchesLeft} size={knockoutTeams} groups={groups} matchBalls={ballsInMatch(t)} />}
                  {knockoutTeams > 0 && (
                    <Paper elevation={0} sx={{ ...sectionSx, background: SOFT_SECTION_BACKGROUND }}>
                      <Typography component="h2" sx={{ fontWeight: 800, color: ink, fontSize: 17 }}>Knockouts</Typography>
                      <Typography sx={{ mb: 2, color: "#56665f", fontSize: 14 }}>
                        {describeKnockouts(knockoutTeams, groups.length)}
                        {hasMarks ? " Those places have a green line in the table." : ""}
                      </Typography>
                      <KnockoutBracket plan={playoffPlan} />
                    </Paper>
                  )}
                </Stack>
              )}

              {tab === "info" && (
                <Stack spacing={{ xs: 1.5, sm: 2 }}>
                  <VenueMapCard location={t.location} mapUrl={t.mapUrl} />
                  {t.location && <GroundInsightsCard tournamentId={tournamentId} />}
                </Stack>
              )}

              {tab === "matches" && (
                <Stack spacing={{ xs: 1.25, sm: 1.5 }}>
                {(upcomingFixtures.length > 0 || upcomingPlayoffs.length > 0) && (
                  <Paper elevation={0} sx={{ ...sectionSx, p: { xs: 1.25, sm: 1.75 } }}>
                    <Typography sx={{ fontWeight: 900, color: ink, fontSize: { xs: 16, sm: 17 } }}>
                      Upcoming fixtures
                    </Typography>
                    <Typography sx={{ color: muted, fontWeight: 600, fontSize: 12.5, mb: 1 }}>
                      {upcomingFixtures.length > 0
                        ? `In playing order${playoffPlan.length ? ", then the knockouts" : ""}.`
                        : "Only the knockouts are left."}
                    </Typography>
                    <Stack divider={<Box sx={{ borderTop: "1px solid rgba(12,53,88,0.08)" }} />}>
                      {upcomingFixtures.map((f, i) => (
                        <Stack key={f.key} direction="row" alignItems="center" spacing={1.25} sx={{ py: 0.9 }}>
                          <Box
                            sx={{
                              flex: "none",
                              width: 34,
                              height: 34,
                              borderRadius: "50%",
                              display: "grid",
                              placeItems: "center",
                              fontWeight: 900,
                              fontSize: 13,
                              color: i === 0 ? "#fff" : "#185a9d",
                              bgcolor: i === 0 ? "#185a9d" : "rgba(24,90,157,0.08)",
                            }}
                          >
                            {f.number}
                          </Box>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 800, color: ink, fontSize: { xs: 14, sm: 14.5 }, whiteSpace: "normal", overflowWrap: "break-word" }}>
                              <TeamName id={f.team1.id} name={f.team1.name} />{" "}
                              <Box component="span" sx={{ color: muted, fontWeight: 600 }}>vs</Box>{" "}
                              <TeamName id={f.team2.id} name={f.team2.name} />
                            </Typography>
                            <Typography sx={{ color: muted, fontWeight: 700, fontSize: 12 }}>
                              Match {f.number}{f.group ? ` · ${f.group}` : ""}{f.round ? ` · Round ${f.round}` : ""}
                              {f.scheduledDate ? ` · ${formatDate(f.scheduledDate)}` : ""}
                            </Typography>
                          </Box>
                          {i === 0 && (
                            <Chip size="small" label="Up next" sx={{ height: 20, fontSize: 10.5, fontWeight: 900, bgcolor: "#d9f5e9", color: "#0f5e3c", flex: "none" }} />
                          )}
                        </Stack>
                      ))}
                      {upcomingPlayoffs.map((p, i) => {
                        const isFinal = p.slot === "F";
                        const upNext = upcomingFixtures.length === 0 && i === 0 && p.ready;
                        return (
                          <Stack key={p.slot} direction="row" alignItems="center" spacing={1.25} sx={{ py: 0.9 }}>
                            <Box
                              sx={{
                                flex: "none",
                                width: 34,
                                height: 34,
                                borderRadius: "50%",
                                display: "grid",
                                placeItems: "center",
                                fontWeight: 900,
                                fontSize: 11.5,
                                color: isFinal ? "#7a5300" : "#185a9d",
                                bgcolor: isFinal ? "#fff3cd" : "rgba(24,90,157,0.08)",
                              }}
                            >
                              {isFinal ? <EmojiEventsRounded sx={{ fontSize: 19 }} /> : p.slot}
                            </Box>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Typography sx={{ fontWeight: 800, color: ink, fontSize: { xs: 14, sm: 14.5 }, whiteSpace: "normal", overflowWrap: "break-word" }}>
                                {p.team1 ? <TeamName id={p.team1.id} name={p.team1.name} /> : p.seed1}{" "}
                                <Box component="span" sx={{ color: muted, fontWeight: 600 }}>vs</Box>{" "}
                                {p.team2 ? <TeamName id={p.team2.id} name={p.team2.name} /> : p.seed2}
                              </Typography>
                              <Typography sx={{ color: isFinal ? "#7a5300" : muted, fontWeight: 800, fontSize: 12 }}>
                                {p.label}
                                {(() => {
                                  const overs = oversForSlot(t, p.slot);
                                  return overs !== t.oversPerMatch ? ` · ${overs} overs` : "";
                                })()}
                                {!p.ready ? " · teams decided after " + (p.seed2.startsWith("Winner ") ? (p.slot !== "F" ? "the quarter-finals" : p.seed1.startsWith("Winner ") ? "the semi-finals" : "the semi-final") : "the points table is final") : ""}
                              </Typography>
                            </Box>
                            {upNext && (
                              <Chip size="small" label="Up next" sx={{ height: 20, fontSize: 10.5, fontWeight: 900, bgcolor: "#d9f5e9", color: "#0f5e3c", flex: "none" }} />
                            )}
                          </Stack>
                        );
                      })}
                    </Stack>
                  </Paper>
                )}
                {data.matches.length === 0 ? (
                  upcomingFixtures.length === 0 && upcomingPlayoffs.length === 0 && (
                    <Paper elevation={0} sx={sectionSx}>
                      <Typography sx={{ color: muted, fontWeight: 600 }}>No matches yet.</Typography>
                    </Paper>
                  )
                ) : (
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: { xs: 1, sm: 1.25 } }}>
                    {data.matches.filter((m) => m.status !== "scheduled" || !fixtureNumberByMatchId.has(m.id)).map((m, idx) => {
                      const clickable = m.hasScorecard || Boolean(m.liveCode);
                      const isLive = m.status === "in_progress";
                      const winnerName = m.status === "completed" && m.winnerTeamId ? (m.winnerTeamId === m.team1Id ? m.team1Name : m.team2Name) : "";
                      return (
                        <Paper
                          key={m.id}
                          elevation={0}
                          onClick={() => (m.hasScorecard ? setScorecardId(m.id) : m.liveCode ? navigate(`/join-game/${m.liveCode}`, { state: { backLabel: t.name } }) : undefined)}
                          sx={{
                            ...sectionSx,
                            p: { xs: 1.25, sm: 1.5 },
                            cursor: clickable ? "pointer" : "default",
                            transition: "box-shadow 120ms",
                            "&:hover": clickable ? { boxShadow: "0 10px 24px rgba(8,26,56,0.1)" } : undefined,
                          }}
                        >
                          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 0.75 }}>
                            <Typography sx={{ color: muted, fontWeight: 700, fontSize: 12, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>
                              {m.playoffSlot ? (
                                <Box component="span" sx={{ color: m.playoffSlot === "F" ? "#7a5300" : "#185a9d", fontWeight: 900, textTransform: "uppercase", letterSpacing: 0.3 }}>
                                  {playoffLabel(m.playoffSlot)}
                                </Box>
                              ) : (
                                <>Match {fixtureNumberByMatchId.get(m.id) ?? data.matches.length - idx}</>
                              )}{" "}
                              · {formatDate(m.date)}
                            </Typography>
                            {isLive ? (
                              <Chip size="small" label="LIVE" sx={{ height: 20, fontSize: 10.5, fontWeight: 900, bgcolor: "#e53935", color: "#fff", flex: "none" }} />
                            ) : m.hasScorecard ? (
                              <Stack direction="row" alignItems="center" sx={{ color: "#185a9d", flex: "none" }}>
                                <Typography sx={{ fontWeight: 800, fontSize: 12 }}>Scorecard</Typography>
                                <ChevronRightRounded sx={{ fontSize: 18 }} />
                              </Stack>
                            ) : m.status === "scheduled" ? (
                              <Chip size="small" label="Upcoming" sx={{ height: 20, fontSize: 10.5, fontWeight: 900, bgcolor: "#fff0c2", color: "#6b4a00", flex: "none" }} />
                            ) : null}
                          </Stack>
                          {[m.team1Name, m.team2Name].map((name) => {
                            const own = m.innings.filter((i) => i.team === name);
                            const inn = own[own.length - 1];
                            const won = winnerName === name;
                            const lost = Boolean(winnerName) && !won;
                            return (
                              <Stack key={name} direction="row" justifyContent="space-between" alignItems="center" spacing={1.5} sx={{ py: 0.35 }}>
                                <Typography sx={{ fontWeight: won ? 900 : 700, color: lost ? "#7b8794" : ink, fontSize: { xs: 14, sm: 14.5 }, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>
                                  <TeamName name={name} />
                                </Typography>
                                <Typography sx={{ fontWeight: won ? 900 : 700, color: lost ? "#7b8794" : ink, fontSize: { xs: 14, sm: 14.5 }, whiteSpace: "nowrap", flex: "none", fontVariantNumeric: "tabular-nums" }}>
                                  {own.length > 1 || inn?.teamInnings ? (
                                    own.map((i) => `${i.runs}${i.wickets < 10 ? `-${i.wickets}` : ""}${i.declared ? "d" : ""}`).join(" & ")
                                  ) : inn ? (
                                    <>
                                      {inn.runs}-{inn.wickets}{" "}
                                      <Box component="span" sx={{ fontWeight: 600, color: muted, fontSize: "0.88em" }}>({inn.overs})</Box>
                                    </>
                                  ) : m.status === "scheduled" ? "" : "Yet to bat"}
                                </Typography>
                              </Stack>
                            );
                          })}
                          <Typography sx={{ color: m.status === "completed" ? "#185a9d" : isLive ? "#c62828" : muted, fontSize: 12.5, fontWeight: 700, mt: 0.6, lineHeight: 1.3 }}>
                            {m.status === "completed" ? m.resultText || "Completed" : isLive ? "Live now · tap to watch" : "Scheduled"}
                          </Typography>
                          {m.manOfTheMatch && (
                            <Typography sx={{ color: "#7a5300", fontSize: 12.5, fontWeight: 750, mt: 0.35, lineHeight: 1.3, whiteSpace: "normal", overflowWrap: "break-word" }}>
                              🏅 Man of the Match:{" "}
                              <Box component="span" sx={{ fontWeight: 900 }}>{m.manOfTheMatch.name}</Box>
                              {m.manOfTheMatch.summary ? ` · ${m.manOfTheMatch.summary}` : ""}
                            </Typography>
                          )}
                        </Paper>
                      );
                    })}
                  </Box>
                )}
                </Stack>
              )}

              {tab === "stats" && (
                <Paper elevation={0} sx={sectionSx}>
                  <Typography sx={{ color: "#526274", fontWeight: 600, mb: { xs: 1.5, sm: 2 }, fontSize: { xs: 13, sm: 14.5 } }}>
                    Worked out ball by ball from every completed match. Tap a player to open their profile.
                  </Typography>
                  <TournamentPlayerStatsPanel tournamentId={t.id} source="public" refreshKey={completed.length} />
                </Paper>
              )}

              {tab === "squads" && (
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: { xs: 1, sm: 1.5 } }}>
                  {data.teams.map((team) => (
                    <Paper key={team.id} elevation={0} sx={sectionSx}>
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                        <PreviewableImage src={resolveApiMediaUrl(team.logoUrl) || undefined} name={team.name} radius="12px">
                          <Avatar variant="rounded" src={resolveApiMediaUrl(team.logoUrl) || undefined} sx={{ width: 48, height: 48, borderRadius: "12px", fontWeight: 900, ...(team.logoUrl ? { background: "#fff", boxShadow: "0 0 0 1px rgba(15,46,37,0.12)", "& img": { objectFit: "contain", p: "4px", boxSizing: "border-box" } } : {}) }}>
                            {team.name[0]}
                          </Avatar>
                        </PreviewableImage>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 900, color: ink }}>{team.name}</Typography>
                          {team.captainName && <Typography sx={{ color: muted, fontSize: 12.5, fontWeight: 600 }}>Captain: {team.captainName}</Typography>}
                        </Box>
                        <Button
                          size="small"
                          startIcon={<InsightsRounded />}
                          onClick={() => setInsightsTeam({ id: team.id, name: team.name })}
                          data-ga-click="team_insights_open"
                          sx={{ flex: "none", fontWeight: 900, textTransform: "none", borderRadius: 99, color: "#0F2E25", border: "1px solid #D9B45A", background: "#fffaf0", px: 1.25 }}
                        >
                          Insights
                        </Button>
                      </Stack>
                      {team.players.length === 0 ? (
                        <Typography sx={{ color: muted, fontSize: 13, fontWeight: 600 }}>No squad listed.</Typography>
                      ) : (
                        <Stack spacing={0.5}>
                          {team.players.map((p, i) => (
                            <Stack
                              key={`${p.name}-${i}`}
                              direction="row"
                              spacing={1}
                              alignItems="center"
                              onClick={p.player ? () => navigate(`/players/${p.player!.id}`) : undefined}
                              sx={{ py: 0.4, px: 0.5, borderRadius: 1.5, cursor: p.player ? "pointer" : "default", "&:hover": p.player ? { background: "#f6f9fb" } : undefined }}
                            >
                              <PlayerAvatar name={p.name} avatarUrl={p.player?.avatarUrl} size={28} />
                              <Typography sx={{ fontWeight: 800, color: p.player ? "#185a9d" : ink, fontSize: 14, flex: 1, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>{p.name}{p.isIcon && <IconPlayerBadge />}</Typography>
                              {p.role && <Typography sx={{ color: muted, fontSize: 12, fontWeight: 700, flex: "none", textTransform: "capitalize" }}>{p.role}</Typography>}
                            </Stack>
                          ))}
                        </Stack>
                      )}
                    </Paper>
                  ))}
                </Box>
              )}
              </Box>
            </Stack>
          )}
        </Box>
      </Box>
      {scorecardId && (
        <ScorecardDialog
          tournamentId={tournamentId}
          matchId={scorecardId}
          event={[t?.name, playoffLabel(scorecardMatch?.playoffSlot)].filter(Boolean).join(" · ")}
          manOfTheMatch={scorecardMatch?.manOfTheMatch?.name}
          onClose={() => setScorecardId("")}
        />
      )}
      <Snackbar open={Boolean(notice)} autoHideDuration={3000} onClose={() => setNotice("")} message={notice} />
      {t && data && (
        <ShareSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          title="Share tournament"
          url={`${APP_URL}/t/${t.id}`}
          text={`${t.name}: points table, results and live scores`}
          fileName="tournament.png"
          makeImage={() =>
            tournamentStoryCard({
                  name: t.name,
                  subtitle: [t.location, formatText(t)].filter(Boolean).join(" · "),
                  status: t.status === "active" ? "Live" : t.status === "completed" ? "Completed" : "Upcoming",
                  ...(groups.length ? { tableTitle: "GROUP LEADERS" } : {}),
                  rows: groups.length
                    ? tablesByGroup(data.pointsTable, groups)
                        .slice(0, groups.length)
                        .flatMap(({ name, rows: [r] }) => (r ? [{ rank: /^Group (\S)$/i.exec(name)?.[1] ?? "•", name: r.name, played: r.played, won: r.won, points: r.points }] : []))
                    : data.pointsTable.map((r) => ({ rank: r.rank, name: r.name, played: r.played, won: r.won, points: r.points })),
                  url: `${APP_URL}/t/${t.id}`,
                })
          }
        />
      )}
      <TeamInsightsDialog tournamentId={tournamentId} team={insightsTeam} onClose={() => setInsightsTeam(null)} />
      <TeamDetailsDialog
        team={openedDetails}
        onClose={() => setOpenedTeamId("")}
        onPlayer={(id) => navigate(`/players/${id}`)}
        onInsights={() => {
          if (openedTeam) setInsightsTeam({ id: openedTeam.id, name: openedTeam.name });
          setOpenedTeamId("");
        }}
      />
    </TournamentTeamsProvider>
  );
};

export default PublicTournamentPage;
