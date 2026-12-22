import AppSpinner from "./AppSpinner";
import { HeroSkeleton, ListSkeleton, SkeletonGroup } from "./ui/Skeletons";
import React, { useRef } from "react";
import {
  AddRounded,
  ArrowBackRounded,
  CalendarMonthRounded,
  CheckCircleRounded,
  CloseRounded,
  DeleteRounded,
  EditRounded,
  EventBusyRounded,
  MapRounded,
  MoreVertRounded,
  EmojiEventsRounded,
  GroupsRounded,
  HistoryRounded,
  InfoRounded,
  LeaderboardRounded,
  LoginRounded,
  PersonAddRounded,
  PlayArrowRounded,
  SaveRounded,
  ShareRounded,
  SportsCricketRounded,
  SyncRounded,
  TableChartRounded,
  ExpandMoreRounded,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  ListItemIcon,
  Menu,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Tab,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  InputAdornment,
} from "@mui/material";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ShareSheet from "./share/ShareSheet";
import { APP_URL } from "../utils/constant";
import AppBar from "./AppBar";
import MetaHelmet from "./MetaHelmet";
import PageTitleWithBack from "./PageTitleWithBack";
import AuthService from "../services/AuthService";
import TeamLibraryService from "../services/TeamLibraryService";
import TournamentService from "../services/TournamentService";
import {
  getAvailableRoleOptions,
  getPlayerRoleIcon,
} from "../utils/playerRoles";
import { getTeamAvatarGradient } from "../utils/teamAvatar";
import type {
  TournamentAwardsResponse,
  TournamentBallType,
  TournamentFormat,
  TournamentInput,
  TournamentMatch,
  TournamentScorerSetup,
  TournamentRecord,
  TournamentSquadMode,
  TournamentStatus,
  TournamentTeam,
  TournamentTeamInput,
  TournamentVisibility,
} from "../types/tournament";
import {
  getBallsPerOver,
  type BallEvent,
  type ScoreState,
} from "../types/cricket";
import type {
  SavedPlayerTeam,
  SavedPlayerTeamInput,
} from "../types/playerTeam";
import ConfirmDialog from "./ConfirmDialog";
import TournamentPlayerStatsPanel from "./stats/TournamentPlayerStatsPanel";
import PlayerPicker, { type PickedPlayer } from "./player/PlayerPicker";
import QuickAddPlayers from "./player/QuickAddPlayers";
import PlayingTeamPicker from "./tournament/PlayingTeamPicker";
import ScorerService from "../services/ScorerService";
import ScorersCard from "./tournament/ScorersCard";
import { canKeepLineup, initialLineup, MIN_PLAYING, pickedNames, playingNames } from "../utils/playingTeam";
import MyPlayersDialog, { refreshMyPlayers, type RosterPick } from "./player/MyPlayersDialog";
import TournamentProgress from "./tournament/TournamentProgress";
import TournamentShareCard from "./tournament/TournamentShareCard";
import useSwipeTabs from "../hooks/useSwipeTabs";
import useUrlTab, { useInitialUrlHas } from "../hooks/useUrlTab";
import LogoUploadField from "./tournament/LogoUploadField";
import TeamLogoPicker from "./team/TeamLogoPicker";
import { buildTournamentSchedule, matchFixtures } from "../utils/fixtureSchedule";
import {
  buildPlayoffPlan,
  isLeagueComplete,
  isPlayoffMatch,
  playoffLabel,
  type PlayoffSlotId,
} from "../utils/playoffs";
import PlayoffsPanel from "./tournament/PlayoffsPanel";
import PlayerPoolPanel from "./tournament/PlayerPoolPanel";
import FixtureBuilder from "./tournament/FixtureBuilder";
import VenueMapCard from "./tournament/VenueMapCard";
import LocationAutocomplete from "./tournament/LocationAutocomplete";
import { isGoogleMapsUrl, mapsSearchUrl } from "../utils/maps";
import {
  boardButtonSx,
  dangerGhostButtonSx,
  ghostButtonSx,
  ghostIconButtonSx,
  goldButtonSx,
  pavilionMenuPaperSx,
  pavilionPageSx,
  pavilionSectionSx,
  pavilionToggleGroupSx,
} from "./ui/Pavilion";
import TournamentHero, { heroGlassButtonSx, heroGlassIconButtonSx } from "./tournament/TournamentHero";
import AwardPickerDialog, { type AwardChoice } from "./tournament/AwardPickerDialog";
import SlideTabs from "./ui/SlideTabs";

type TeamFormState = TournamentTeamInput;

type PlayableFixture = {
  key: string;
  team1: TournamentTeam;
  team2: TournamentTeam;
  status?: string;
  matchId?: string;
  /** Position in the round-robin schedule ("Match 3"), when it's a scheduled fixture. */
  number?: number;
  round?: number;
  /** Set for semi-finals and the final. */
  playoffSlot?: PlayoffSlotId;
  /** The saved fixture (custom schedule). */
  fixtureId?: string;
};

const today = new Date().toISOString().slice(0, 10);
const TOURNAMENT_SCORER_SETUP_KEY = "cricket-tournament-scorer-setup";
const MIN_SAVED_TEAM_PLAYERS = 8;
const CUSTOM_FIXTURE_KEY = "__custom-fixture__";

/** Today as YYYY-MM-DD in the organizer's own time zone (tournament dates are stored that way). */
const localDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const formatDayLabel = (key: string) => {
  const d = new Date(`${key}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? key
    : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

/**
 * Warning shown before starting a match outside the tournament's dates, or
 * null when today is within them. Days are counted in local calendar days.
 */
const getMatchDateWarning = (tournament: { startDate?: string; endDate?: string }) => {
  const today = localDateKey();
  const start = tournament.startDate?.slice(0, 10) ?? "";
  const end = tournament.endDate?.slice(0, 10) ?? "";
  const daysBetween = (a: string, b: string) =>
    Math.round((new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) / 86400000);
  if (start && today < start) {
    const days = daysBetween(today, start);
    return {
      title: "This tournament hasn't started yet",
      text: `It's scheduled to start on ${formatDayLabel(start)}, ${days === 1 ? "tomorrow" : `${days} days from now`}. Starting a match now will still count it in the points table and stats.`,
    };
  }
  if (end && today > end) {
    const days = daysBetween(end, today);
    return {
      title: "This tournament's dates have passed",
      text: `It was scheduled to end on ${formatDayLabel(end)}, ${days === 1 ? "yesterday" : `${days} days ago`}. Starting a match now will still count it in the points table and stats.`,
    };
  }
  return null;
};


const getNextDate = (date: string) => {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return today;
  parsed.setDate(parsed.getDate() + 1);
  return parsed.toISOString().slice(0, 10);
};

const defaultTournamentForm: TournamentInput = {
  name: "",
  organizerName: "",
  startDate: today,
  endDate: today,
  location: "",
  mapUrl: "",
  logoUrl: "",
  ballType: "tennis",
  customBallType: "",
  oversPerMatch: 10,
  matchLengthMode: "overs",
  ballsPerMatch: 30,
  semiFinalOvers: null,
  finalOvers: null,
  format: "league",
  status: "draft",
  squadMode: "teams_only",
  visibility: "public",
};

const defaultTeamForm: TeamFormState = {
  name: "",
  logoUrl: "",
  captainName: "",
  contactNumber: "",
  players: [
    { name: "", role: "Captain", contactNumber: "" },
    { name: "", role: "Batsman", contactNumber: "" },
    { name: "", role: "Bowler", contactNumber: "" },
  ],
};

const fieldSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: 1.5,
    background: "#fff",
    "& fieldset": {
      borderColor: "rgba(15,46,37,0.22)",
    },
    "&:hover fieldset": {
      borderColor: "rgba(15,46,37,0.42)",
    },
    "&.Mui-focused fieldset": {
      borderColor: "#0b7f61",
      borderWidth: 2,
    },
  },
  "& .MuiInputLabel-root": {
    color: "#55665f",
    fontWeight: 700,
  },
} as const;

// Light textured Pavilion card, the same as the Tournaments list.
const sectionSx = pavilionSectionSx;

// Buttons use the app's "Pavilion" design kit (components/ui/Pavilion.tsx),
// the same as the Tournaments list: gold for the main action, board green
// for secondary/per-row actions, ghost pills for quiet ones.
const primaryButtonSx = goldButtonSx;
const blueButtonSx = boardButtonSx;
const softButtonSx = ghostButtonSx;
const dangerButtonSx = dangerGhostButtonSx;

const gridSx = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
  gap: 1.5,
} as const;

const normalizeTournamentInput = (form: TournamentInput): TournamentInput => ({
  ...form,
  name: form.name.trim(),
  organizerName: form.organizerName.trim(),
  location: form.location.trim(),
  logoUrl: form.logoUrl?.trim(),
  customBallType: form.ballType === "custom" ? form.customBallType?.trim() : "",
  oversPerMatch: Math.max(1, Number(form.oversPerMatch) || 1),
  matchLengthMode: form.matchLengthMode === "balls" ? "balls" : "overs",
  ballsPerMatch: Math.min(
    300,
    Math.max(5, Math.round((Number(form.ballsPerMatch) || 30) / 5) * 5),
  ),
  // Empty = same as the regular overs.
  semiFinalOvers: Math.round(Number(form.semiFinalOvers)) > 0 ? Math.min(100, Math.round(Number(form.semiFinalOvers))) : null,
  finalOvers: Math.round(Number(form.finalOvers)) > 0 ? Math.min(100, Math.round(Number(form.finalOvers))) : null,
});

/** Overs for a fixture: playoffs can be longer than league matches. */
const oversForFixture = (
  tournament: Pick<TournamentRecord, "oversPerMatch" | "semiFinalOvers" | "finalOvers">,
  playoffSlot?: string,
) =>
  playoffSlot === "F"
    ? tournament.finalOvers || tournament.oversPerMatch
    : playoffSlot === "SF1" || playoffSlot === "SF2"
      ? tournament.semiFinalOvers || tournament.oversPerMatch
      : tournament.oversPerMatch;

const normalizeTeamInput = (form: TeamFormState): TournamentTeamInput => ({
  ...form,
  sourceTeamId: form.sourceTeamId,
  name: form.name.trim(),
  logoUrl: form.logoUrl?.trim(),
  captainName: form.captainName.trim(),
  contactNumber: form.contactNumber.trim(),
  players: form.players
    .map((player) => ({
      playerId: player.playerId,
      username: player.username,
      name: player.name.trim(),
      role: player.role?.trim(),
      contactNumber: player.contactNumber?.trim(),
    }))
    .filter((player) => player.name),
});

const formatLabel = (format: TournamentFormat) =>
  format === "league" ? "League" : "Knockout";

const statusLabel = (status: TournamentStatus) => {
  if (status === "active") return "Active";
  if (status === "completed") return "Completed";
  return "Draft";
};


const PLAYER_STAT_HEADER_LABELS: Record<string, string> = {
  M: "Matches played",
  Runs: "Runs scored",
  "4s": "Fours",
  "6s": "Sixes",
  Wkts: "Wickets taken",
};

const POINTS_TABLE_HEADER_LABELS: Record<string, string> = {
  P: "Played",
  W: "Won",
  L: "Lost",
  T: "Tied or no result",
  Pts: "Points",
  RF: "Runs for",
  RA: "Runs against",
  NRR: "Net run rate",
};

const squadModeLabel = (mode?: TournamentSquadMode) =>
  mode === "with_players" ? "Teams with players" : "Teams only";

const ballTypeLabel = (ballType: TournamentBallType, custom?: string) => {
  if (ballType === "custom") return custom || "Custom";
  return ballType === "tennis" ? "Tennis" : "Leather";
};

const getTournamentStatus = (tournament: TournamentRecord) => {
  const now = new Date(today).getTime();
  const start = new Date(tournament.startDate).getTime();
  const end = new Date(tournament.endDate).getTime();

  if (Number.isFinite(start) && now < start) return "Getting ready";
  if (Number.isFinite(end) && now > end) return "Completed";
  return "Live window";
};

const getEventTotalRuns = (event: BallEvent) =>
  event.extra_type === "no-ball-extra" ? event.value + 1 : event.value;

const getScoreSummary = (
  snapshot: ScoreState | null | undefined,
  teamName: string,
) => {
  const overs = snapshot?.recentEventsByTeams?.[teamName] ?? {};
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  Object.values(overs).forEach((events) => {
    events.forEach((event) => {
      runs += getEventTotalRuns(event);
      if (event.type === "wicket") wickets += 1;
      if (
        event.type !== "wide" &&
        event.type !== "no-ball" &&
        event.type !== "no-ball-extra" &&
        event.type !== "penalty" &&
        event.extra_type !== "no-ball-extra" &&
        event.extra_type !== "wide"
      ) {
        legalBalls += 1;
      }
    });
  });

  // "By balls" matches use 5-ball overs instead of the standard 6.
  const ballsPerOver = getBallsPerOver(snapshot?.matchLengthMode);
  const oversText =
    legalBalls > 0
      ? `${Math.floor(legalBalls / ballsPerOver)}.${legalBalls % ballsPerOver}`
      : "0.0";
  return `${runs}/${wickets} (${oversText})`;
};

// team1Name/team2Name can come back blank from the API when a team was
// removed from the tournament roster after the match was recorded. The
// scorer snapshot still knows both team names (and the events keyed by
// them), so fall back to that to recover whichever side is missing.
const getResolvedMatchTeamNames = (
  match: TournamentMatch,
): [string, string] => {
  const snapshotTeams = (match.snapshot?.teams ?? []).filter(
    (name): name is string => Boolean(name),
  );

  let team1Name = match.team1Name || "";
  let team2Name = match.team2Name || "";

  if (!team1Name) {
    team1Name =
      snapshotTeams.find((name) => name !== team2Name) ||
      snapshotTeams[0] ||
      "";
  }
  if (!team2Name) {
    team2Name =
      snapshotTeams.find((name) => name !== team1Name) ||
      snapshotTeams.find((name) => name !== match.team1Name) ||
      "";
  }

  return [team1Name, team2Name];
};

const TournamentDetail: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  // Deterministic false on first render -- see the matching comment in
  // AppBar.tsx. The effect below syncs the real value immediately after
  // mount instead of reading AuthService synchronously here.
  const [isLoggedIn, setIsLoggedIn] = React.useState(false);
  const { tournamentId = "" } = useParams<{ tournamentId: string }>();
  const [tournament, setTournament] = React.useState<TournamentRecord | null>(
    null,
  );
  const [savedPlayerTeams, setSavedPlayerTeams] = React.useState<
    SavedPlayerTeam[]
  >([]);
  const [tournamentForm, setTournamentForm] = React.useState<TournamentInput>(
    defaultTournamentForm,
  );
  const [showTournamentForm, setShowTournamentForm] = React.useState(false);
  const [showTeamForm, setShowTeamForm] = React.useState(false);
  // "saved" = pick from My Teams, "new" = type the squad. null = not chosen
  // yet (defaults to saved when the organizer has saved teams).
  const [teamStartMode, setTeamStartMode] = React.useState<"saved" | "new" | null>(null);
  type TournamentTab = "overview" | "teams" | "matches" | "standings";
  const TOURNAMENT_TAB_ORDER = React.useMemo<TournamentTab[]>(
    () => ["overview", "teams", "matches", "standings"],
    [],
  );
  // Kept in the URL (?tab=) so Back from a match, scorecard or profile
  // returns to the same tab.
  const [activeTournamentTab, setActiveTournamentTab] = useUrlTab<TournamentTab>(
    "tab",
    TOURNAMENT_TAB_ORDER,
    "overview",
  );
  const openedWithTabInUrl = useInitialUrlHas("tab");
  const previousTournamentIdRef = useRef<string | undefined>(undefined);
  // Tracks which tournamentId we've already run the data-driven initial
  // tab/accordion selection for (see the effects below), so it only runs
  // once real tournament data has loaded for THIS tournament -- never off
  // stale data left over from whatever was previously loaded (or the
  // still-null initial state), and never again later just because the
  // team count happens to change while the user is looking at another tab.
  const initialTabSelectedForTournamentIdRef = useRef<string | null>(null);
  const [showPlayerStats, setShowPlayerStats] = React.useState(true);
  const [showPointsTable, setShowPointsTable] = React.useState(true);
  const [showCompletedMatches, setShowCompletedMatches] = React.useState(true);
  const [tournamentMenuAnchor, setTournamentMenuAnchor] = React.useState<HTMLElement | null>(null);
  // Maps link filled in by picking a Google suggestion (vs pasted by hand).
  const pickedMapUrlRef = useRef("");
  const [showRegisteredTeams, setShowRegisteredTeams] = React.useState(true);
  const [teamForm, setTeamForm] =
    React.useState<TeamFormState>(defaultTeamForm);
  const [editingTournamentId, setEditingTournamentId] = React.useState("");
  const [savingTournament, setSavingTournament] = React.useState(false);
  const [savingTeam, setSavingTeam] = React.useState(false);
  const [deletingTarget, setDeletingTarget] = React.useState<
    | { type: "tournament"; id: string; name: string }
    | { type: "team"; id: string; name: string }
    | null
  >(null);
  const [updatingStatus, setUpdatingStatus] = React.useState(false);
  const [syncingStats, setSyncingStats] = React.useState(false);
  const [selectedSavedTeamId, setSelectedSavedTeamId] = React.useState("");
  const [saveTeamForLater, setSaveTeamForLater] = React.useState(true);
  const teamFormRef = React.useRef<HTMLFormElement | null>(null);
  const teamNameInputRef = React.useRef<HTMLInputElement | null>(null);
  const [startingMatchId, setStartingMatchId] = React.useState("");
  const [selectedFixtureKey, setSelectedFixtureKey] = React.useState("");
  const [customTeam1Id, setCustomTeam1Id] = React.useState("");
  const [customTeam2Id, setCustomTeam2Id] = React.useState("");
  const [fixtureToStart, setFixtureToStart] =
    React.useState<PlayableFixture | null>(null);
  // Picking the two teams for a custom fixture now happens in its own
  // dialog (like the toss dialog) instead of inline Team 1 / Team 2 selects
  // wedged between the Fixture picker and the Schedule match button.
  const [showCustomFixtureModal, setShowCustomFixtureModal] =
    React.useState(false);
  const [tossWinnerTeamId, setTossWinnerTeamId] = React.useState("");
  const [tossDecision, setTossDecision] = React.useState<"bat" | "bowl">("bat");
  // Drives the same coin-flip toss experience used for casual matches
  // (heads/tails call, animated coin, then bat/bowl choice) instead of the
  // old manual Toss Winner / Decision dropdowns.
  const [tossChosenSide, setTossChosenSide] = React.useState<
    null | "Heads" | "Tails"
  >(null);
  const [tossCoinResult, setTossCoinResult] = React.useState<
    null | "Heads" | "Tails"
  >(null);
  const [tossCoinFlipped, setTossCoinFlipped] = React.useState(false);
  const [tossCoinAnimating, setTossCoinAnimating] = React.useState(false);
  // Playing teams for the match being started: squad entry ids by team id.
  const [lineups, setLineups] = React.useState<Record<string, string[]>>({});
  const [keepLineup, setKeepLineup] = React.useState<Record<string, boolean>>({});
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");

  // This page is scoped to a single fetched-by-id tournament, so
  // `selectedTournament` is just that record (or undefined while loading /
  // when it couldn't be found) -- kept as its own name since the rest of
  // this component's logic and JSX (shared with the list page it was
  // split from) refers to it throughout.
  const selectedTournament = tournament ?? undefined;

  const selectedTeams = React.useMemo(
    () => selectedTournament?.teams ?? [],
    [selectedTournament],
  );
  const selectedTournamentUsesPlayers =
    selectedTournament?.squadMode === "with_players";
  // "Start with players": teams are picked from the tournament's player list
  // (PlayerPoolPanel) instead of the Register team form.
  const playersFirst = selectedTournament?.teamSetup === "players";
  const [myPlayersOpen, setMyPlayersOpen] = React.useState(false);
  // Players already in this tournament's other teams can't be picked again.
  const playersInOtherTeams = React.useMemo(() => {
    const map = new Map<string, string>();
    selectedTeams.forEach((team) =>
      (team.players ?? []).forEach((p) => {
        const why = `In ${team.name}`;
        if (p.playerId) map.set(`id:${p.playerId}`, why);
        map.set(`name:${p.name.trim().toLowerCase()}`, why);
      }),
    );
    return map;
  }, [selectedTeams]);
  const showPoolMessage = React.useCallback((message: { success?: string; error?: string }) => {
    setError(message.error ?? "");
    setSuccess(message.success ?? "");
  }, []);
  const savedTeamStatusById = React.useMemo(() => {
    const status = new Map<string, boolean>();
    const selectedTeamNameKeys = new Set(
      selectedTeams.map((team) => team.name.trim().toLowerCase()),
    );
    const selectedTeamPlayerIdSets = selectedTeams.map(
      (team) =>
        new Set(
          (team.players ?? []).map((player) => player.playerId).filter(Boolean),
        ),
    );

    savedPlayerTeams.forEach((savedTeam) => {
      const savedPlayerIds = savedTeam.players
        .map((player) => player.playerId)
        .filter(Boolean);
      const alreadyAddedByName = selectedTeamNameKeys.has(
        savedTeam.name.trim().toLowerCase(),
      );
      const alreadyAddedByPlayers =
        savedPlayerIds.length > 0 &&
        selectedTeamPlayerIdSets.some(
          (teamPlayerIds) =>
            teamPlayerIds.size > 0 &&
            savedPlayerIds.every((playerId) => teamPlayerIds.has(playerId)),
        );
      status.set(savedTeam.id, alreadyAddedByName || alreadyAddedByPlayers);
    });

    return status;
  }, [savedPlayerTeams, selectedTeams]);
  const pointsTable = React.useMemo(
    () =>
      selectedTeams
        .map((team) => ({
          teamId: team.id,
          teamName: team.name,
          played: team.statistics?.matchesPlayed ?? team.stats?.played ?? 0,
          won: team.statistics?.wins ?? team.stats?.won ?? 0,
          lost: team.statistics?.losses ?? team.stats?.lost ?? 0,
          tied: (team.statistics?.ties ?? 0) + (team.statistics?.noResults ?? 0),
          points: team.statistics?.points ?? team.stats?.points ?? 0,
          runsFor: team.statistics?.runsFor ?? 0,
          runsAgainst: team.statistics?.runsAgainst ?? 0,
          netRunRate:
            team.statistics?.netRunRate ?? team.stats?.netRunRate ?? 0,
        }))
        .sort(
          (a, b) =>
            b.points - a.points ||
            b.netRunRate - a.netRunRate ||
            b.won - a.won ||
            a.teamName.localeCompare(b.teamName),
        ),
    [selectedTeams],
  );
  const playerLeaderboard = React.useMemo(
    () =>
      selectedTeams
        .flatMap((team) =>
          (team.players ?? []).map((player) => ({
            id: player.playerId || player.id,
            name: player.name,
            username: player.username ?? "",
            teamName: team.name,
            role: player.role ?? "",
            matchesPlayed: player.statistics?.matchesPlayed ?? 0,
            runs: player.statistics?.runs ?? 0,
            ballsFaced: player.statistics?.ballsFaced ?? 0,
            fours: player.statistics?.fours ?? 0,
            sixes: player.statistics?.sixes ?? 0,
            wickets: player.statistics?.wickets ?? 0,
            ballsBowled: player.statistics?.ballsBowled ?? 0,
            runsConceded: player.statistics?.runsConceded ?? 0,
          })),
        )
        .sort(
          (a, b) =>
            b.runs - a.runs ||
            b.wickets - a.wickets ||
            a.name.localeCompare(b.name),
        ),
    [selectedTeams],
  );
  const playerStatsByTeam = React.useMemo(
    () =>
      selectedTeams
        .map((team) => ({
          teamId: team.id,
          teamName: team.name,
          players: playerLeaderboard.filter(
            (player) => player.teamName === team.name,
          ),
        }))
        .filter((team) => team.players.length > 0),
    [playerLeaderboard, selectedTeams],
  );
  const playableFixtures = React.useMemo(() => {
    const fixtures: PlayableFixture[] = [];
    // Semi-finals/final between the same two teams aren't league fixtures.
    const matches = (selectedTournament?.matches ?? []).filter(
      (match) => !isPlayoffMatch(match),
    );

    // The saved schedule, or for older tournaments the round-robin (same
    // order as the public page, so teams alternate instead of the
    // first-registered team playing all its games back to back).
    const schedule = buildTournamentSchedule(selectedTeams, selectedTournament);
    const played = matchFixtures(
      schedule,
      [...matches].sort((a, b) => (a.startedAt || a.createdAt).localeCompare(b.startedAt || b.createdAt)),
    );
    for (const { key, team1, team2, number, round, fixtureId } of schedule) {
      const match = played.get(key);
      if (match?.status === "completed") continue;
      fixtures.push({
        key,
        team1,
        team2,
        status: match?.status,
        matchId: match?.id,
        number,
        round,
        fixtureId,
      });
    }

    return fixtures;
  }, [selectedTeams, selectedTournament]);
  // Invited to score its matches: everything that changes the tournament is hidden.
  const isOrganizer = selectedTournament?.myRole !== "scorer";
  const isCustomFixtureSelected = selectedFixtureKey === CUSTOM_FIXTURE_KEY;
  const selectedFixture = React.useMemo(() => {
    if (isCustomFixtureSelected) return undefined;
    return (
      playableFixtures.find((fixture) => fixture.key === selectedFixtureKey) ??
      playableFixtures[0]
    );
  }, [isCustomFixtureSelected, playableFixtures, selectedFixtureKey]);
  const selectedCustomFixtureTeams = React.useMemo(
    () => ({
      team1: selectedTeams.find((team) => team.id === customTeam1Id),
      team2: selectedTeams.find((team) => team.id === customTeam2Id),
    }),
    [customTeam1Id, customTeam2Id, selectedTeams],
  );
  const shouldShowFixturePicker = selectedTeams.length >= 2;
  const hasOnlyCustomFixtures =
    shouldShowFixturePicker && playableFixtures.length === 0;
  const customTeam2Options = React.useMemo(
    () => selectedTeams.filter((team) => team.id !== customTeam1Id),
    [customTeam1Id, selectedTeams],
  );
  // "Share" on a live or finished match: the public watch link for it.
  const [sharedMatch, setSharedMatch] = React.useState<{ url: string; title: string; code: string } | null>(null);
  const liveCodeByMatchId = React.useMemo(
    () => new Map((selectedTournament?.matches ?? []).map((match) => [match.id, match.liveCode ?? ""])),
    [selectedTournament],
  );
  const shareMatch = (liveCode: string | undefined, team1: string, team2: string) => {
    if (!liveCode) return;
    setSharedMatch({ url: `${APP_URL}/join-game/${liveCode}`, title: `Watch ${team1} vs ${team2}`, code: liveCode });
  };
  const completedMatches = React.useMemo(
    () =>
      (selectedTournament?.matches ?? [])
        .filter((match) => match.status === "completed")
        .sort((a, b) =>
          (b.completedAt ?? b.updatedAt).localeCompare(
            a.completedAt ?? a.updatedAt,
          ),
        ),
    [selectedTournament],
  );
  const leagueComplete = React.useMemo(
    () => isLeagueComplete(selectedTeams, selectedTournament?.matches ?? [], selectedTournament),
    [selectedTeams, selectedTournament],
  );
  const playoffPlan = React.useMemo(
    () =>
      selectedTournament?.format === "league"
        ? buildPlayoffPlan(
            selectedTeams,
            pointsTable.map((row) => row.teamId),
            selectedTournament.matches ?? [],
            selectedTournament,
          )
        : [],
    [pointsTable, selectedTeams, selectedTournament],
  );

  // Man of the Match / Man of the Tournament suggestions, ranked by the
  // backend from the ball-by-ball scorecards of completed matches.
  const [awards, setAwards] = React.useState<TournamentAwardsResponse | null>(null);
  const [awardDialog, setAwardDialog] = React.useState<
    { kind: "match"; matchId: string; justFinished?: boolean } | { kind: "tournament" } | null
  >(null);

  // Coming back from the scorer after finishing a match: show its result and
  // ask for the Man of the Match straight away.
  const justCompletedMatchIdRef = React.useRef<string | undefined>(
    (location.state as { justCompletedMatchId?: string } | null)?.justCompletedMatchId,
  );
  React.useEffect(() => {
    const matchId = justCompletedMatchIdRef.current;
    if (!matchId || loading || !selectedTournament) return;
    justCompletedMatchIdRef.current = undefined;
    const match = (selectedTournament.matches ?? []).find((m) => m.id === matchId);
    const finished = match?.status === "completed";
    // Clear the one-time state; land on the Matches tab when asking for MoM.
    navigate(
      { pathname: location.pathname, search: finished ? "?tab=matches" : location.search },
      { replace: true, state: null },
    );
    if (!finished || !isOrganizer) return;
    setAwardDialog({ kind: "match", matchId, justFinished: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, selectedTournament]);
  const [savingAward, setSavingAward] = React.useState(false);
  const [leaveScoringOpen, setLeaveScoringOpen] = React.useState(false);
  const awardsKey = completedMatches.map((match) => match.id).join(",");
  React.useEffect(() => {
    if (!selectedTournament?.id || !awardsKey || activeTournamentTab !== "matches") return;
    let cancelled = false;
    TournamentService.getAwards(selectedTournament.id)
      .then((data) => {
        if (!cancelled) setAwards(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeTournamentTab, awardsKey, selectedTournament?.id]);

  const handleSaveAward = async (choice: AwardChoice | null) => {
    if (!selectedTournament || !awardDialog) return;
    setSavingAward(true);
    setError("");
    try {
      const saved =
        awardDialog.kind === "match"
          ? await TournamentService.setManOfTheMatch(selectedTournament.id, awardDialog.matchId, choice)
          : await TournamentService.setManOfTheTournament(selectedTournament.id, choice);
      setTournament(saved);
      setAwardDialog(null);
      // A new Man of the Match changes the Man of the Tournament ranking.
      TournamentService.getAwards(selectedTournament.id).then(setAwards).catch(() => undefined);
      setSuccess(
        awardDialog.kind === "match"
          ? choice
            ? `Man of the Match: ${choice.name}.`
            : "Man of the Match reset to the automatic pick."
          : choice
            ? `Man of the Tournament: ${choice.name}.`
            : "Man of the Tournament cleared.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save the award.");
    } finally {
      setSavingAward(false);
    }
  };

  const refreshTournament = React.useCallback(async () => {
    if (!AuthService.isLoggedIn()) {
      setTournament(null);
      setSavedPlayerTeams([]);
      setLoading(false);
      return;
    }
    if (!tournamentId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const [record, libraryTeams] = await Promise.all([
        TournamentService.getTournament(tournamentId),
        TeamLibraryService.getTeams().catch(() => []),
      ]);
      setTournament(record);
      setSavedPlayerTeams(libraryTeams);
    } catch (err) {
      setTournament(null);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load this tournament right now.",
      );
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  React.useEffect(() => {
    setIsLoggedIn(AuthService.isLoggedIn());
    refreshTournament();
    return AuthService.subscribe(() => {
      setIsLoggedIn(AuthService.isLoggedIn());
      void refreshTournament();
    });
  }, [refreshTournament]);

  // Only ever auto-opens the Register team form (never auto-closes it), so a
  // brand-new tournament with no teams yet lands with the form ready to go,
  // but it won't yank the form shut from under someone mid-way through
  // registering a batch of teams. Also does the one-time, data-driven jump
  // to the Teams tab for that same empty-tournament case -- this only runs
  // once real (loaded) data is in for the current tournamentId, so it can't
  // race the fetch the way deciding this from tournamentId alone did (that
  // used to check selectedTeams.length before the fetch had even resolved,
  // which is always 0, so every tournament -- even ones full of registered
  // teams -- opened on the Teams tab with the accordion expanded).
  React.useEffect(() => {
    if (!loading && isLoggedIn && selectedTournament) {
      if (selectedTeams.length === 0) {
        setShowTeamForm(true);
        if (
          initialTabSelectedForTournamentIdRef.current !== tournamentId &&
          !openedWithTabInUrl
        ) {
          setActiveTournamentTab("teams");
        }
      }
      initialTabSelectedForTournamentIdRef.current = tournamentId;
    }
  }, [
    isLoggedIn,
    loading,
    openedWithTabInUrl,
    selectedTournament,
    selectedTeams.length,
    setActiveTournamentTab,
    tournamentId,
  ]);

  React.useEffect(() => {
    setSelectedFixtureKey((current) =>
      current === CUSTOM_FIXTURE_KEY && selectedTeams.length >= 2
        ? current
        : playableFixtures.some((fixture) => fixture.key === current)
          ? current
          : playableFixtures[0]?.key ||
            (selectedTeams.length >= 2 ? CUSTOM_FIXTURE_KEY : ""),
    );
  }, [playableFixtures, selectedTeams.length]);

  React.useEffect(() => {
    setCustomTeam1Id((current) =>
      selectedTeams.some((team) => team.id === current)
        ? current
        : selectedTeams[0]?.id || "",
    );
    setCustomTeam2Id((current) => {
      const currentTeamAvailable = selectedTeams.some(
        (team) => team.id === current && team.id !== customTeam1Id,
      );
      if (currentTeamAvailable) return current;
      return selectedTeams.find((team) => team.id !== customTeam1Id)?.id || "";
    });
  }, [customTeam1Id, selectedTeams]);

  React.useEffect(() => {
    setTeamForm(defaultTeamForm);
    setSelectedSavedTeamId("");
    setSaveTeamForLater(true);
    setCustomTeam1Id("");
    setCustomTeam2Id("");
    // Always start a newly-opened tournament on Overview with the Register
    // team form collapsed. selectedTeams isn't trustworthy here yet -- this
    // effect fires immediately on tournamentId change, before the fetch for
    // the new tournament has resolved, so selectedTeams.length would still
    // be whatever the previous tournament had (or 0 on first mount) rather
    // than this tournament's real team count. The effect above corrects
    // course once the real data has loaded, jumping to Teams (with the form
    // open) only for a genuinely empty tournament.
    setShowTeamForm(false);
    // Only reset the tab when switching to a different tournament; on first
    // open keep whatever tab the URL names (e.g. coming Back to this page).
    if (previousTournamentIdRef.current !== undefined && previousTournamentIdRef.current !== tournamentId) {
      setActiveTournamentTab("overview");
    }
    previousTournamentIdRef.current = tournamentId;
    initialTabSelectedForTournamentIdRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournamentId]);

  React.useEffect(() => {
    if (!fixtureToStart) return;
    setTossWinnerTeamId(fixtureToStart.team1.id);
    setTossDecision("bat");
    setTossChosenSide(null);
    setTossCoinResult(null);
    setTossCoinFlipped(false);
    setTossCoinAnimating(false);
    const teams = [fixtureToStart.team1, fixtureToStart.team2];
    setLineups(Object.fromEntries(teams.map((team) => [team.id, initialLineup(team)])));
    // Offered as the default the first time; later only when asked.
    setKeepLineup(Object.fromEntries(teams.map((team) => [team.id, !team.defaultLineup?.length])));
  }, [fixtureToStart]);
  const lineupsReady =
    !selectedTournamentUsesPlayers ||
    !fixtureToStart ||
    [fixtureToStart.team1, fixtureToStart.team2].every((team) => (lineups[team.id]?.length ?? 0) >= MIN_PLAYING);

  // Mirrors the casual-match coin flip: team1 flips, team2 calls
  // heads/tails, and whoever guessed the random result right wins the toss.
  const handleFixtureCoinFlip = () => {
    if (!fixtureToStart || !tossChosenSide) return;
    setTossCoinAnimating(true);
    setTimeout(() => {
      const result: "Heads" | "Tails" = Math.random() < 0.5 ? "Heads" : "Tails";
      setTossCoinResult(result);
      setTossCoinFlipped(true);
      setTossCoinAnimating(false);
      const winner =
        tossChosenSide === result ? fixtureToStart.team2 : fixtureToStart.team1;
      setTossWinnerTeamId(winner.id);
    }, 900);
  };

  // Swipe left/right on the tournament view to switch Overview / Teams /
  // Matches / Standings on mobile. Wide tables scroll first and hand the
  // swipe over to the tabs once they reach their edge.
  const tournamentSwipe = useSwipeTabs(TOURNAMENT_TAB_ORDER, activeTournamentTab, setActiveTournamentTab, {
    disabled: !selectedTournament || showTournamentForm,
  });

  const updateTournamentField = <K extends keyof TournamentInput>(
    field: K,
    value: TournamentInput[K],
  ) => {
    setTournamentForm((current) => ({ ...current, [field]: value }));
  };

  const updateTeamField = <K extends keyof TeamFormState>(
    field: K,
    value: TeamFormState[K],
  ) => {
    setTeamForm((current) => ({ ...current, [field]: value }));
  };

  const updatePlayerField = (
    index: number,
    field: "name" | "role" | "contactNumber",
    value: string,
  ) => {
    setTeamForm((current) => ({
      ...current,
      players: (current.players ?? []).map((player, playerIndex) =>
        playerIndex === index ? { ...player, [field]: value } : player,
      ),
    }));
  };

  const updatePlayerIdentity = (index: number, picked: PickedPlayer) => {
    setTeamForm((current) => ({
      ...current,
      players: (current.players ?? []).map((player, playerIndex) =>
        playerIndex === index
          ? { ...player, name: picked.name, playerId: picked.playerId, username: picked.username }
          : player,
      ),
    }));
  };

  // Quick add: fill empty rows first, then append; skip names already in the squad.
  const handleQuickAddPlayers = (incoming: Array<PickedPlayer & { role?: string }>) => {
    setTeamForm((current) => {
      const players = [...(current.players ?? [])];
      const taken = new Set(players.map((p) => p.name.trim().toLowerCase()).filter(Boolean));
      incoming.forEach((picked) => {
        const key = picked.name.trim().toLowerCase();
        if (!key || taken.has(key)) return;
        taken.add(key);
        const entry = { name: picked.name, playerId: picked.playerId, username: picked.username };
        const emptyIndex = players.findIndex((p) => !p.name.trim());
        if (emptyIndex >= 0) {
          // Keep the empty row's role (e.g. Captain on Player 1) unless it has none.
          const row = players[emptyIndex];
          players[emptyIndex] = { ...row, ...entry, role: row.role || picked.role || "" };
        } else players.push({ ...entry, role: picked.role ?? "" });
      });
      return { ...current, players };
    });
  };

  const addPlayerRow = () => {
    setTeamForm((current) => ({
      ...current,
      players: [...(current.players ?? []), { name: "", role: "" }],
    }));
  };

  const removePlayerRow = (index: number) => {
    setTeamForm((current) => ({
      ...current,
      players: (current.players ?? []).filter(
        (_, playerIndex) => playerIndex !== index,
      ),
    }));
  };

  const applySavedTeam = (teamId: string) => {
    setSelectedSavedTeamId(teamId);
    const savedTeam = savedPlayerTeams.find((team) => team.id === teamId);
    if (!savedTeam) {
      setTeamForm((current) => ({ ...current, sourceTeamId: undefined }));
      setSaveTeamForLater(true);
      return;
    }

    setSaveTeamForLater(false);
    // Teams saved from My Teams don't carry a team-level phone, so fall back
    // to the captain's (or first player's) number from the roster.
    const captainPlayer =
      savedTeam.players.find((p) => p.role?.trim().toLowerCase() === "captain") ??
      savedTeam.players[0];
    const firstPlayerPhone = savedTeam.players.find((p) => p.contactNumber?.trim())?.contactNumber;
    setTeamForm({
      sourceTeamId: savedTeam.id,
      name: savedTeam.name,
      logoUrl: savedTeam.logoUrl ?? "",
      captainName: savedTeam.captainName || captainPlayer?.name || "",
      contactNumber:
        savedTeam.contactNumber ||
        captainPlayer?.contactNumber ||
        firstPlayerPhone ||
        "",
      players: savedTeam.players.map((player) => ({
        playerId: player.playerId,
        username: player.username,
        name: player.name,
        role: player.role ?? "",
        contactNumber: player.contactNumber ?? "",
      })),
    });
  };

  // Supports the "Use in Tournament" shortcut on My Teams: arrives via
  // navigate("/tournaments", { state: { focusSavedTeamId } }) and, once a
  // players-enabled tournament is selected, preselects that saved team in
  // the Register Team form so the user only has to click Register.
  const pendingFocusTeamIdRef = React.useRef<string | undefined>(
    (location.state as { focusSavedTeamId?: string } | null)?.focusSavedTeamId,
  );

  React.useEffect(() => {
    const teamId = pendingFocusTeamIdRef.current;
    if (!teamId || loading || !isLoggedIn || !selectedTournament) return;

    if (!selectedTournamentUsesPlayers) {
      // Nothing more we can do for a team-only tournament; stop watching.
      pendingFocusTeamIdRef.current = undefined;
      return;
    }

    const alreadyAdded = savedTeamStatusById.get(teamId) ?? false;
    const isAvailable = savedPlayerTeams.some((team) => team.id === teamId);
    const openTeams = isAvailable && !alreadyAdded;
    if (openTeams) {
      setShowTeamForm(true);
      applySavedTeam(teamId);
    }
    pendingFocusTeamIdRef.current = undefined;
    // Clear the one-time state, keeping (or switching to) the tab in the URL.
    navigate(
      { pathname: location.pathname, search: openTeams ? "?tab=teams" : location.search },
      { replace: true, state: null },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loading,
    isLoggedIn,
    selectedTournament,
    selectedTournamentUsesPlayers,
    savedTeamStatusById,
    savedPlayerTeams,
  ]);

  const handleSaveTournament = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload = normalizeTournamentInput(tournamentForm);
    if (!payload.name || !payload.organizerName || !payload.location) {
      setError("Please add tournament name, organizer name, and location.");
      return;
    }
    if (payload.mapUrl && !isGoogleMapsUrl(payload.mapUrl)) {
      setError("The map link should be a Google Maps link. In Google Maps, tap Share → Copy link and paste it here.");
      return;
    }
    if (payload.startDate < today) {
      setError("Start date should be today or a future date.");
      return;
    }
    if (payload.endDate < payload.startDate) {
      setError("End date should be after the start date.");
      return;
    }

    setSavingTournament(true);
    setError("");
    setSuccess("");
    try {
      const saved = await TournamentService.updateTournament(
        tournamentId,
        payload,
      );
      setTournament(saved);
      setEditingTournamentId("");
      setTournamentForm(defaultTournamentForm);
      setShowTournamentForm(false);
      setSuccess(
        editingTournamentId
          ? "Tournament updated successfully."
          : "Tournament created successfully.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save tournament.",
      );
    } finally {
      setSavingTournament(false);
    }
  };

  const handleEditTournament = (tournament: TournamentRecord) => {
    setEditingTournamentId(tournament.id);
    setShowTournamentForm(true);
    setTournamentForm({
      name: tournament.name,
      organizerName: tournament.organizerName,
      startDate: tournament.startDate,
      endDate: tournament.endDate,
      location: tournament.location,
      mapUrl: tournament.mapUrl ?? "",
      logoUrl: tournament.logoUrl ?? "",
      ballType: tournament.ballType,
      customBallType: tournament.customBallType ?? "",
      oversPerMatch: tournament.oversPerMatch,
      matchLengthMode: tournament.matchLengthMode ?? "overs",
      ballsPerMatch: tournament.ballsPerMatch || tournament.oversPerMatch * 6,
      semiFinalOvers: tournament.semiFinalOvers ?? null,
      finalOvers: tournament.finalOvers ?? null,
      format: tournament.format,
      status: tournament.status,
      squadMode: tournament.squadMode,
      visibility: tournament.visibility,
    });
    setSuccess("");
    setError("");
  };

  const handleCloseTournamentForm = () => {
    setEditingTournamentId("");
    setTournamentForm(defaultTournamentForm);
    setShowTournamentForm(false);
  };

  // Team editing is intentionally not available from the Tournament page —
  // team details are edited from My Teams, and any linked tournament
  // registration is kept in sync automatically by the backend.
  const handleCloseTeamForm = () => {
    setTeamForm(defaultTeamForm);
    setTeamStartMode(null);
    setSelectedSavedTeamId("");
    setSaveTeamForLater(true);
    setShowTeamForm(false);
  };

  const buildSavedTeamInput = (
    payload: TournamentTeamInput,
  ): SavedPlayerTeamInput => ({
    name: payload.name,
    logoUrl: payload.logoUrl,
    players: payload.players.map((player, index) => ({
      playerId: player.playerId,
      username: player.username,
      name: player.name,
      role: index === 0 ? "Captain" : player.role,
      contactNumber: player.contactNumber,
    })),
  });

  const handleSaveTeam = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTournament) {
      setError("Create a tournament before adding teams.");
      return;
    }

    // In squad tournaments the captain is the player marked Captain (Player 1),
    // so there's no separate captain field to fill in.
    const squadCaptain =
      teamForm.players.find((p) => p.role?.trim().toLowerCase() === "captain" && p.name.trim())?.name ??
      teamForm.players.find((p) => p.name.trim())?.name ??
      "";
    const payload = normalizeTeamInput(
      selectedTournamentUsesPlayers && !selectedSavedTeamId
        ? { ...teamForm, captainName: squadCaptain }
        : teamForm,
    );
    if (!payload.name) {
      setError("Please add the team name.");
      return;
    }
    if (!payload.captainName) {
      setError(
        selectedTournamentUsesPlayers
          ? "Please add the captain as Player 1."
          : "Please add the captain's name.",
      );
      return;
    }
    // A saved team picked from My Teams has no mobile field on this form, and
    // the backend already falls back to the saved team's details, so only
    // require the number for manually entered teams.
    if (!payload.contactNumber && !selectedSavedTeamId) {
      setError("Please add the captain's mobile number.");
      return;
    }
    if (selectedTournamentUsesPlayers && payload.players.length === 0) {
      setError("Please add at least one player.");
      return;
    }
    if (
      selectedTournamentUsesPlayers &&
      !selectedSavedTeamId &&
      saveTeamForLater &&
      payload.players.length < MIN_SAVED_TEAM_PLAYERS
    ) {
      setError(
        `Add at least ${MIN_SAVED_TEAM_PLAYERS} players to save this team for later, or uncheck that option.`,
      );
      return;
    }

    const teamPayload = selectedTournamentUsesPlayers
      ? payload
      : { ...payload, players: [] };

    setSavingTeam(true);
    setError("");
    setSuccess("");
    try {
      let savedForLater = false;
      let saveForLaterMessage = "";
      await TournamentService.addTeam(selectedTournament.id, teamPayload);
      refreshMyPlayers();
      if (
        selectedTournamentUsesPlayers &&
        !selectedSavedTeamId &&
        saveTeamForLater
      ) {
        try {
          await TeamLibraryService.createTeam(buildSavedTeamInput(teamPayload));
          savedForLater = true;
        } catch (libraryError) {
          saveForLaterMessage =
            libraryError instanceof Error
              ? ` ${libraryError.message}`
              : " Unable to save this team for later.";
        }
      }
      await refreshTournament();
      setTeamForm(defaultTeamForm);
      setTeamStartMode(null);
      setSelectedSavedTeamId("");
      setSaveTeamForLater(true);
      setSuccess(
        `Team registered successfully.${savedForLater ? " Saved for later too." : saveForLaterMessage}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save team.");
    } finally {
      setSavingTeam(false);
    }
  };

  const handleTournamentStatusChange = async (status: TournamentStatus) => {
    if (!selectedTournament || selectedTournament.status === status) return;

    setUpdatingStatus(true);
    setError("");
    setSuccess("");
    try {
      const saved = await TournamentService.updateTournament(
        selectedTournament.id,
        { status },
      );
      setTournament(saved);
      setSuccess(`Tournament marked as ${statusLabel(status)}.`);
      if (status === "completed" && !saved.manOfTheTournament) {
        setActiveTournamentTab("matches");
        setAwardDialog({ kind: "tournament" });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update tournament status.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;

    setError("");
    setSuccess("");
    try {
      if (deletingTarget.type === "tournament") {
        await TournamentService.deleteTournament(deletingTarget.id);
        // The tournament this page was showing no longer exists -- head
        // back to the tournament list instead of trying to stay here.
        navigate("/tournaments", {
          state: { deletedTournamentName: deletingTarget.name },
        });
        return;
      } else if (selectedTournament) {
        await TournamentService.deleteTeam(
          selectedTournament.id,
          deletingTarget.id,
        );
        await refreshTournament();
        setSuccess("Team deleted successfully.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete this item.",
      );
    } finally {
      setDeletingTarget(null);
    }
  };

  const handleLogin = () => {
    navigate("/login", {
      state: { next_redirect: location.pathname },
    });
  };

  const handleSyncStatistics = async () => {
    if (!selectedTournament) return;

    setSyncingStats(true);
    setError("");
    setSuccess("");
    try {
      const syncedTournament = await TournamentService.syncStatistics(
        selectedTournament.id,
      );
      setTournament(syncedTournament);
      setSuccess("Points table synced from completed matches.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sync tournament statistics.",
      );
    } finally {
      setSyncingStats(false);
    }
  };

  const handleStartFixture = async (playoffFixture?: PlayableFixture) => {
    const fixture = playoffFixture ?? selectedFixture;
    if (!selectedTournament) {
      setError("Select a tournament before starting a fixture.");
      return;
    }

    if (!playoffFixture && isCustomFixtureSelected) {
      setShowCustomFixtureModal(true);
      setError("");
      setSuccess("");
      return;
    }

    if (!fixture) {
      setError("Select a tournament fixture to start.");
      return;
    }

    if (fixture.status === "in_progress" && fixture.matchId) {
      setStartingMatchId(fixture.key);
      setError("");
      setSuccess("");
      try {
        const startedMatch = (selectedTournament.matches ?? []).find((match) => match.id === fixture.matchId);
        const setup: TournamentScorerSetup = {
          tournamentId: selectedTournament.id,
          tournamentName: selectedTournament.name,
          tournamentMatchId: fixture.matchId,
          liveCode: liveCodeByMatchId.get(fixture.matchId) || undefined,
          resumeMatch: true,
          oversPerMatch: oversForFixture(selectedTournament, fixture.playoffSlot),
          matchLengthMode: selectedTournament.matchLengthMode,
          ballsPerMatch: selectedTournament.ballsPerMatch,
          battingFirstTeamId: fixture.team1.id,
          battingFirstTeamName: fixture.team1.name,
          team1: {
            id: fixture.team1.id,
            name: fixture.team1.name,
            players: selectedTournamentUsesPlayers
              ? playingNames(fixture.team1, startedMatch?.team1Lineup)
              : [],
          },
          team2: {
            id: fixture.team2.id,
            name: fixture.team2.name,
            players: selectedTournamentUsesPlayers
              ? playingNames(fixture.team2, startedMatch?.team2Lineup)
              : [],
          },
        };
        sessionStorage.setItem(
          TOURNAMENT_SCORER_SETUP_KEY,
          JSON.stringify(setup),
        );
        navigate(
          `/create-game?resume=${encodeURIComponent(
            fixture.matchId,
          )}&tournamentId=${encodeURIComponent(selectedTournament.id)}`,
        );
      } finally {
        setStartingMatchId("");
      }
      return;
    }

    setFixtureToStart(fixture);
    setError("");
    setSuccess("");
  };

  // "Start/Resume match" from the guided header: select that fixture, then
  // run the normal start flow once the selection has applied.
  const [pendingStartKey, setPendingStartKey] = React.useState("");
  React.useEffect(() => {
    if (pendingStartKey && selectedFixture?.key === pendingStartKey) {
      setPendingStartKey("");
      void handleStartFixture();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingStartKey, selectedFixture]);

  const handleConfirmCustomFixtureTeams = () => {
    const { team1, team2 } = selectedCustomFixtureTeams;
    if (!team1 || !team2 || team1.id === team2.id) {
      setError("Select two different teams for the custom fixture.");
      return;
    }

    setShowCustomFixtureModal(false);
    setFixtureToStart({
      key: CUSTOM_FIXTURE_KEY,
      team1,
      team2,
    });
    setError("");
    setSuccess("");
  };

  const handleConfirmStartFixture = async () => {
    if (!selectedTournament || !fixtureToStart || !tossWinnerTeamId) {
      setError("Select toss winner and batting decision.");
      return;
    }

    const tossWinner =
      fixtureToStart.team1.id === tossWinnerTeamId
        ? fixtureToStart.team1
        : fixtureToStart.team2;
    const tossLoser =
      fixtureToStart.team1.id === tossWinnerTeamId
        ? fixtureToStart.team2
        : fixtureToStart.team1;
    const battingFirst = tossDecision === "bat" ? tossWinner : tossLoser;

    setStartingMatchId(fixtureToStart.key);
    setError("");
    setSuccess("");
    try {
      let liveCode = "";
      let tournamentMatchId = "";
      if (fixtureToStart.status === "in_progress" && fixtureToStart.matchId) {
        tournamentMatchId = fixtureToStart.matchId;
        liveCode = liveCodeByMatchId.get(tournamentMatchId) ?? "";
      } else {
        const started = await TournamentService.startMatch(selectedTournament.id, {
          team1Id: fixtureToStart.team1.id,
          team2Id: fixtureToStart.team2.id,
          tossWinnerTeamId,
          tossDecision,
          battingFirstTeamId: battingFirst.id,
          playoffSlot: fixtureToStart.playoffSlot,
          fixtureId: fixtureToStart.fixtureId,
          ...(selectedTournamentUsesPlayers
            ? {
                lineups: {
                  [fixtureToStart.team1.id]: lineups[fixtureToStart.team1.id] ?? [],
                  [fixtureToStart.team2.id]: lineups[fixtureToStart.team2.id] ?? [],
                },
                defaultLineupTeamIds: [fixtureToStart.team1, fixtureToStart.team2]
                  .filter((team) => keepLineup[team.id] && canKeepLineup(team, lineups[team.id] ?? []))
                  .map((team) => team.id),
              }
            : {}),
        });
        tournamentMatchId = started.id;
        liveCode = started.liveCode ?? "";
      }
      const setup: TournamentScorerSetup = {
        tournamentId: selectedTournament.id,
        tournamentName: selectedTournament.name,
        tournamentMatchId,
        liveCode: liveCode || undefined,
        resumeMatch: false,
        oversPerMatch: oversForFixture(selectedTournament, fixtureToStart.playoffSlot),
        matchLengthMode: selectedTournament.matchLengthMode,
        ballsPerMatch: selectedTournament.ballsPerMatch,
        battingFirstTeamId: battingFirst.id,
        battingFirstTeamName: battingFirst.name,
        team1: {
          id: fixtureToStart.team1.id,
          name: fixtureToStart.team1.name,
          players: selectedTournamentUsesPlayers ? pickedNames(fixtureToStart.team1, lineups[fixtureToStart.team1.id] ?? []) : [],
        },
        team2: {
          id: fixtureToStart.team2.id,
          name: fixtureToStart.team2.name,
          players: selectedTournamentUsesPlayers ? pickedNames(fixtureToStart.team2, lineups[fixtureToStart.team2.id] ?? []) : [],
        },
      };
      sessionStorage.setItem(
        TOURNAMENT_SCORER_SETUP_KEY,
        JSON.stringify(setup),
      );
      setFixtureToStart(null);
      navigate(
        `/create-game?tournamentSetup=${encodeURIComponent(tournamentMatchId)}`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to start this match.",
      );
    } finally {
      setStartingMatchId("");
    }
  };

  const totalPlayers = React.useMemo(() => {
    // Dedupe by player identity in case the same player was somehow added
    // to more than one team within this tournament.
    const uniquePlayerIds = new Set<string>();
    selectedTeams.forEach((team) => {
      (team.players ?? []).forEach((player) => {
        uniquePlayerIds.add(player.playerId || player.id);
      });
    });
    return uniquePlayerIds.size;
  }, [selectedTeams]);

  // The points table body: the first tab of the stats panel ("Point Table"),
  // or its own section when the tournament has no player stats.
  const pointsTableContent = (
    <>
      {pointsTable.length === 0 ? (
        <Alert severity="info">
          Register teams to build the points table.
        </Alert>
      ) : (
        <>
          <Stack
            direction="row"
            spacing={0.6}
            alignItems="center"
            sx={{ mb: 1, color: "#8a94a6" }}
          >
            <InfoRounded sx={{ fontSize: 16 }} />
            <Typography sx={{ fontSize: 12.5, fontWeight: 650 }}>
              Hover a column heading for its full name. Sorted by
              points, then net run rate, then wins.
            </Typography>
          </Stack>
          <Stack
            spacing={1}
            sx={{ display: { xs: "flex", sm: "none" } }}
          >
            {pointsTable.map((row, rowIndex) => (
              <Box
                key={row.teamId}
                sx={{
                  p: 1.2,
                  borderRadius: 1.5,
                  border: "1px solid rgba(15,46,37,0.12)",
                  background: "#fff",
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={1}
                >
                  <Stack
                    direction="row"
                    spacing={0.8}
                    alignItems="center"
                    sx={{ minWidth: 0 }}
                  >
                    <Chip
                      size="small"
                      label={rowIndex + 1}
                      sx={{
                        height: 20,
                        minWidth: 20,
                        fontSize: 11,
                        fontWeight: 900,
                        bgcolor: "rgba(27,84,67,0.1)",
                        color: "#1b5443",
                      }}
                    />
                    <Typography
                      sx={{
                        color: "#0F2E25",
                        fontWeight: 900,
                        whiteSpace: "normal",
                        overflowWrap: "break-word",
                      }}
                    >
                      {row.teamName}
                    </Typography>
                  </Stack>
                  <Chip
                    size="small"
                    label={`${row.points} pts`}
                    sx={{
                      flexShrink: 0,
                      fontWeight: 900,
                      bgcolor: "rgba(11,127,97,0.12)",
                      color: "#0b7f61",
                    }}
                  />
                </Stack>
                <Stack
                  direction="row"
                  spacing={1.4}
                  flexWrap="wrap"
                  useFlexGap
                  sx={{ mt: 0.8 }}
                >
                  {[
                    ["P", row.played],
                    ["W", row.won],
                    ["L", row.lost],
                    ["T", row.tied],
                    ["NRR", row.netRunRate.toFixed(3)],
                  ].map(([label, value]) => (
                    <Box key={label} sx={{ minWidth: 34 }}>
                      <Typography
                        sx={{
                          fontSize: 10.5,
                          color: "#8a94a6",
                          fontWeight: 800,
                          lineHeight: 1.3,
                        }}
                      >
                        {label}
                      </Typography>
                      <Typography
                        sx={{
                          color: "#0F2E25",
                          fontWeight: 850,
                          fontSize: 13.5,
                        }}
                      >
                        {value}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </Box>
            ))}
          </Stack>
          <Box
            sx={{
              overflowX: "auto",
              display: { xs: "none", sm: "block" },
            }}
          >
            <Box
              sx={{
                minWidth: 760,
                display: "grid",
                gridTemplateColumns:
                  "minmax(180px, 1.6fr) repeat(8, minmax(72px, 0.7fr))",
                alignItems: "stretch",
                // Premium table look (see components/ui/premiumTable.ts).
                borderRadius: "14px",
                overflow: "hidden",
                border: "1px solid rgba(15,46,37,0.12)",
                boxShadow: "0 1px 2px rgba(6,24,18,0.04), 0 8px 22px rgba(6,24,18,0.06)",
                background: "#fff",
              }}
            >
              {[
                "Team",
                "P",
                "W",
                "L",
                "T",
                "Pts",
                "RF",
                "RA",
                "NRR",
              ].map((label) => (
                <Tooltip
                  key={label}
                  title={POINTS_TABLE_HEADER_LABELS[label] ?? ""}
                >
                  <Typography
                    sx={{
                      p: 1.1,
                      color: "#F1D68A",
                      background: "linear-gradient(160deg, #1d4b3b 0%, #0F2E25 70%, #0A1F1A 100%)",
                      borderBottom: "2px solid #D9B45A",
                      fontSize: 11.5,
                      fontWeight: 800,
                      letterSpacing: 1,
                      textTransform: "uppercase",
                      cursor: POINTS_TABLE_HEADER_LABELS[label]
                        ? "help"
                        : "default",
                    }}
                  >
                    {label}
                  </Typography>
                </Tooltip>
              ))}
              {pointsTable.map((row, rowIndex) => (
                <React.Fragment key={row.teamId}>
                  {[
                    row.teamName,
                    row.played,
                    row.won,
                    row.lost,
                    row.tied,
                    row.points,
                    row.runsFor,
                    row.runsAgainst,
                    row.netRunRate.toFixed(3),
                  ].map((value, index) => (
                    <Typography
                      key={`${row.teamId}-${index}`}
                      sx={{
                        p: 1.1,
                        color: index === 0 ? "#0F2E25" : "#24332d",
                        background: rowIndex % 2 ? "#f6faf8" : "#ffffff",
                        borderBottom: rowIndex === pointsTable.length - 1 ? "none" : "1px solid rgba(15,46,37,0.08)",
                        fontWeight: index === 0 ? 900 : index === 5 ? 900 : 600,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {value}
                    </Typography>
                  ))}
                </React.Fragment>
              ))}
            </Box>
          </Box>
        </>
      )}
    </>
  );
  const pointsTableTab = (
    <Box>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "center" }}
        spacing={1}
        sx={{ mb: 1.5 }}
      >
        <Typography sx={{ color: "#55665f", fontWeight: 600, fontSize: 13.5 }}>
          Synced from backend tournament results after each completed match.
        </Typography>
        {isOrganizer && (
          <Button
            variant="contained"
            size="small"
            startIcon={syncingStats ? <AppSpinner size={16} color="inherit" /> : <SyncRounded />}
            disabled={syncingStats}
            onClick={handleSyncStatistics}
            sx={{ ...softButtonSx, flex: "none" }}
          >
            Sync stats
          </Button>
        )}
      </Stack>
      {pointsTableContent}
    </Box>
  );

  return (
    <>
      <MetaHelmet
        pageTitle={selectedTournament ? selectedTournament.name : "Tournament"}
        canonical={location.pathname}
        description="Manage this tournament's teams, fixtures, standings, and player stats."
        robots="noindex,follow"
      />
      <AppBar showHomeMenuItem />
      <ConfirmDialog
        open={leaveScoringOpen}
        title="Stop scoring this tournament?"
        content="It leaves your list. The organizer can invite you again."
        cancelText="Stay"
        confirmText="Stop scoring"
        onClose={() => setLeaveScoringOpen(false)}
        onConfirm={() => {
          setLeaveScoringOpen(false);
          const me = (AuthService.getUser() as { id?: string } | null)?.id;
          if (!selectedTournament || !me) return;
          ScorerService.remove(selectedTournament.id, me)
            .then(() => navigate("/tournaments", { replace: true }))
            .catch((err) => setError(err instanceof Error ? err.message : "Something went wrong."));
        }}
      />
      <ShareSheet
        open={Boolean(sharedMatch)}
        onClose={() => setSharedMatch(null)}
        url={sharedMatch?.url ?? ""}
        // Live-stream overlay only for tournaments played with players.
        streamOverlayGameId={selectedTournamentUsesPlayers ? sharedMatch?.code : undefined}
        tvGameId={sharedMatch?.code}
        title={sharedMatch?.title || "Share match"}
        text="Watch the live score"
      />
      <Box
        sx={{
          flex: "1 0 auto",
          py: { xs: 2.5, sm: 4 },
          px: { xs: 1.4, sm: 2.5 },
          pb: { xs: 8, sm: 8 },
          background: pavilionPageSx.background,
        }}
      >
        <Box
          sx={{ maxWidth: 1180, mx: "auto" }}
          {...tournamentSwipe.handlers}
        >
          <PageTitleWithBack fallbackTo="/tournaments"
            titleSx={{
              fontSize: {
                xs: "calc(25px * var(--app-font-scale, 1))",
                sm: "calc(34px * var(--app-font-scale, 1))",
              },
              fontWeight: 900,
              color: "var(--app-accent-text, #1b5443)",
            }}
          >
            {selectedTournament ? selectedTournament.name : "Tournament"}
          </PageTitleWithBack>

          {!isLoggedIn && (
            <Alert
              severity="info"
              action={
                <Button
                  startIcon={<LoginRounded />}
                  onClick={handleLogin}
                  size="small"
                  sx={{ ...softButtonSx, minHeight: 34 }}
                >
                  Login
                </Button>
              }
              sx={{ mb: 2, borderRadius: 2 }}
            >
              Tournament features are available for logged in users only.
            </Alert>
          )}

          {!isLoggedIn && (
            <Paper elevation={0} sx={sectionSx}>
              <Typography
                variant="h6"
                sx={{ fontWeight: 900, color: "#0F2E25", mb: 0.5 }}
              >
                Login to manage tournaments
              </Typography>
              <Typography sx={{ color: "#55665f", fontWeight: 600, mb: 2 }}>
                Create tournaments, register teams, and start tournament matches
                from your account.
              </Typography>
              <Button
                variant="contained"
                startIcon={<LoginRounded />}
                onClick={handleLogin}
                sx={primaryButtonSx}
              >
                Login
              </Button>
            </Paper>
          )}

          {/* Feedback for actions/API calls surfaces as a toast instead of an
              inline banner pinned to the top of the page. */}
          <Snackbar
            open={Boolean(error)}
            autoHideDuration={4000}
            onClose={() => setError("")}
            anchorOrigin={{ vertical: "top", horizontal: "center" }}
          >
            <Alert
              severity="error"
              variant="filled"
              onClose={() => setError("")}
              sx={{ fontWeight: 700, borderRadius: 2 }}
            >
              {error}
            </Alert>
          </Snackbar>
          <Snackbar
            open={Boolean(success)}
            autoHideDuration={3000}
            onClose={() => setSuccess("")}
            anchorOrigin={{ vertical: "top", horizontal: "center" }}
          >
            <Alert
              severity="success"
              variant="filled"
              onClose={() => setSuccess("")}
              sx={{ fontWeight: 700, borderRadius: 2 }}
            >
              {success}
            </Alert>
          </Snackbar>

          {isLoggedIn && (
            <Box sx={{ mx: "auto" }}>
              <Stack spacing={2} mb={2}>
                <Dialog
                  open={showTournamentForm}
                  onClose={handleCloseTournamentForm}
                  fullWidth
                  maxWidth="sm"
                  PaperProps={{
                    component: "form",
                    onSubmit: handleSaveTournament,
                    sx: { borderRadius: 3 },
                  }}
                >
                  <DialogTitle sx={{ position: "relative", pr: 6 }}>
                    <Stack direction="row" alignItems="center" spacing={1.2}>
                      <EmojiEventsRounded sx={{ color: "#0b7f61" }} />
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 900, color: "#0F2E25" }}
                      >
                        {editingTournamentId
                          ? "Edit tournament"
                          : "Create tournament"}
                      </Typography>
                    </Stack>
                    <IconButton
                      aria-label="Close"
                      onClick={handleCloseTournamentForm}
                      sx={{
                        position: "absolute",
                        right: 10,
                        top: 10,
                        color: "#0F2E25",
                      }}
                    >
                      <CloseRounded fontSize="small" />
                    </IconButton>
                  </DialogTitle>
                  <DialogContent dividers>
                    <Box sx={{ ...gridSx, pt: 0.5 }}>
                      <TextField
                        label="Tournament Name"
                        value={tournamentForm.name}
                        onChange={(event) =>
                          updateTournamentField("name", event.target.value)
                        }
                        required
                        sx={fieldSx}
                      />
                      <TextField
                        label="Organizer Name"
                        value={tournamentForm.organizerName}
                        onChange={(event) =>
                          updateTournamentField(
                            "organizerName",
                            event.target.value,
                          )
                        }
                        required
                        sx={fieldSx}
                      />
                      <TextField
                        label="Start Date"
                        type="date"
                        value={tournamentForm.startDate}
                        onChange={(event) => {
                          const nextStartDate = event.target.value;
                          setTournamentForm((current) => ({
                            ...current,
                            startDate: nextStartDate,
                            endDate:
                              current.endDate <= nextStartDate
                                ? getNextDate(nextStartDate)
                                : current.endDate,
                          }));
                        }}
                        InputLabelProps={{ shrink: true }}
                        inputProps={{ min: today }}
                        required
                        sx={fieldSx}
                      />
                      <TextField
                        label="End Date"
                        type="date"
                        value={tournamentForm.endDate}
                        onChange={(event) =>
                          updateTournamentField("endDate", event.target.value)
                        }
                        InputLabelProps={{ shrink: true }}
                        inputProps={{
                          min: getNextDate(tournamentForm.startDate || today),
                        }}
                        required
                        sx={fieldSx}
                      />
                      <LocationAutocomplete
                        value={tournamentForm.location}
                        onChange={(text) => {
                          updateTournamentField("location", text);
                          // Typing a different place drops the pin from an
                          // earlier suggestion (a pasted link is kept).
                          if (
                            pickedMapUrlRef.current &&
                            tournamentForm.mapUrl === pickedMapUrlRef.current
                          ) {
                            updateTournamentField("mapUrl", "");
                            pickedMapUrlRef.current = "";
                          }
                        }}
                        onPlaceSelected={({ location, mapUrl }) => {
                          updateTournamentField("location", location);
                          updateTournamentField("mapUrl", mapUrl);
                          pickedMapUrlRef.current = mapUrl;
                        }}
                        required
                        sx={fieldSx}
                      />
                      <TextField
                        label="Google Maps link (optional)"
                        placeholder="https://maps.app.goo.gl/…"
                        value={tournamentForm.mapUrl ?? ""}
                        onChange={(event) =>
                          updateTournamentField("mapUrl", event.target.value)
                        }
                        error={Boolean(tournamentForm.mapUrl?.trim()) && !isGoogleMapsUrl(tournamentForm.mapUrl ?? "")}
                        helperText={
                          tournamentForm.mapUrl?.trim() && !isGoogleMapsUrl(tournamentForm.mapUrl)
                            ? "That isn't a Google Maps link. In Google Maps, tap Share → Copy link."
                            : (
                              <>
                                For exact directions to the ground.{" "}
                                {tournamentForm.location.trim() && (
                                  <Box
                                    component="a"
                                    href={mapsSearchUrl(tournamentForm.location)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    sx={{ fontWeight: 850, color: "#1b5443" }}
                                  >
                                    Find "{tournamentForm.location.trim()}" on Google Maps
                                  </Box>
                                )}
                              </>
                            )
                        }
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <MapRounded sx={{ color: "#D9B45A" }} />
                            </InputAdornment>
                          ),
                        }}
                        sx={fieldSx}
                      />
                      <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
                        <LogoUploadField
                          label="Tournament logo"
                          name={tournamentForm.name}
                          value={{ logoUrl: tournamentForm.logoUrl, logoData: tournamentForm.logoData }}
                          onChange={(logo) =>
                            setTournamentForm((current) => ({
                              ...current,
                              logoUrl: logo.logoUrl ?? "",
                              logoData: logo.logoData,
                            }))
                          }
                        />
                      </Box>
                      <FormControl sx={fieldSx}>
                        <InputLabel>Ball Type</InputLabel>
                        <Select
                          label="Ball Type"
                          value={tournamentForm.ballType}
                          onChange={(event) =>
                            updateTournamentField(
                              "ballType",
                              event.target.value as TournamentBallType,
                            )
                          }
                        >
                          <MenuItem value="tennis">Tennis</MenuItem>
                          <MenuItem value="leather">Leather</MenuItem>
                          <MenuItem value="custom">Custom</MenuItem>
                        </Select>
                      </FormControl>
                      <ToggleButtonGroup
                        value={tournamentForm.matchLengthMode ?? "overs"}
                        exclusive
                        fullWidth
                        size="small"
                        onChange={(_event, value) => {
                          if (value)
                            updateTournamentField("matchLengthMode", value);
                        }}
                        sx={{ ...pavilionToggleGroupSx, gridColumn: { sm: "1 / -1" } }}
                      >
                        <ToggleButton value="overs">By Overs</ToggleButton>
                        <ToggleButton value="balls">By Balls</ToggleButton>
                      </ToggleButtonGroup>
                      {tournamentForm.matchLengthMode === "balls" ? (
                        <TextField
                          label="Balls Per Match"
                          type="number"
                          value={tournamentForm.ballsPerMatch}
                          onChange={(event) =>
                            updateTournamentField(
                              "ballsPerMatch",
                              Number(event.target.value),
                            )
                          }
                          helperText="In steps of 5 (e.g. 5, 10, 15, ...)"
                          inputProps={{ min: 5, max: 300, step: 5 }}
                          sx={fieldSx}
                        />
                      ) : (
                        <TextField
                          label="Overs Per Match"
                          type="number"
                          value={tournamentForm.oversPerMatch}
                          onChange={(event) =>
                            updateTournamentField(
                              "oversPerMatch",
                              Number(event.target.value),
                            )
                          }
                          inputProps={{ min: 1, max: 50 }}
                          sx={fieldSx}
                        />
                      )}
                      {tournamentForm.format === "league" &&
                        tournamentForm.matchLengthMode !== "balls" && (
                          <>
                            {(["semiFinalOvers", "finalOvers"] as const).map((field) => (
                              <TextField
                                key={field}
                                label={field === "semiFinalOvers" ? "Semi-final overs" : "Final overs"}
                                type="number"
                                value={tournamentForm[field] ?? ""}
                                placeholder={String(tournamentForm.oversPerMatch || "")}
                                onChange={(event) =>
                                  updateTournamentField(
                                    field,
                                    event.target.value === "" ? null : Number(event.target.value),
                                  )
                                }
                                helperText={`Optional · leave empty for ${tournamentForm.oversPerMatch || "the same"} overs`}
                                inputProps={{ min: 1, max: 100 }}
                                InputLabelProps={{ shrink: true }}
                                sx={fieldSx}
                              />
                            ))}
                          </>
                        )}
                      {tournamentForm.ballType === "custom" && (
                        <TextField
                          label="Custom Ball Type"
                          value={tournamentForm.customBallType}
                          onChange={(event) =>
                            updateTournamentField(
                              "customBallType",
                              event.target.value,
                            )
                          }
                          sx={fieldSx}
                        />
                      )}
                      <FormControl sx={fieldSx}>
                        <InputLabel>Tournament Format</InputLabel>
                        <Select
                          label="Tournament Format"
                          value={tournamentForm.format}
                          onChange={(event) =>
                            updateTournamentField(
                              "format",
                              event.target.value as TournamentFormat,
                            )
                          }
                        >
                          <MenuItem value="league">League Round Robin</MenuItem>
                          <MenuItem value="knockout">Knockout</MenuItem>
                        </Select>
                      </FormControl>
                      <FormControl sx={fieldSx}>
                        <InputLabel>Team Setup</InputLabel>
                        <Select
                          label="Team Setup"
                          value={tournamentForm.squadMode ?? "teams_only"}
                          onChange={(event) =>
                            updateTournamentField(
                              "squadMode",
                              event.target.value as TournamentSquadMode,
                            )
                          }
                        >
                          <MenuItem value="teams_only">Teams only</MenuItem>
                          <MenuItem value="with_players">
                            Teams with players
                          </MenuItem>
                        </Select>
                      </FormControl>
                      <FormControl sx={fieldSx}>
                        <InputLabel>Who can see it</InputLabel>
                        <Select
                          label="Who can see it"
                          value={tournamentForm.visibility ?? "public"}
                          onChange={(event) =>
                            updateTournamentField(
                              "visibility",
                              event.target.value as TournamentVisibility,
                            )
                          }
                        >
                          <MenuItem value="public">Public: listed on Explore</MenuItem>
                          <MenuItem value="unlisted">Link only: anyone with the link</MenuItem>
                          <MenuItem value="private">Private: you and squad players</MenuItem>
                        </Select>
                      </FormControl>
                      {editingTournamentId && (
                        <FormControl sx={fieldSx}>
                          <InputLabel>Status</InputLabel>
                          <Select
                            label="Status"
                            value={tournamentForm.status ?? "draft"}
                            onChange={(event) =>
                              updateTournamentField(
                                "status",
                                event.target.value as TournamentStatus,
                              )
                            }
                          >
                            <MenuItem value="draft">Draft</MenuItem>
                            <MenuItem value="active">Active</MenuItem>
                            <MenuItem value="completed">Completed</MenuItem>
                          </Select>
                        </FormControl>
                      )}
                    </Box>
                  </DialogContent>
                  <DialogActions sx={{ px: 3, py: 2, display: "block" }}>
                    <Stack
                      direction={{ xs: "column-reverse", sm: "row" }}
                      alignItems="stretch"
                      spacing={1.2} flexWrap="wrap" useFlexGap>
                      {editingTournamentId && (
                        <Button
                          type="button"
                          startIcon={<DeleteRounded />}
                          onClick={() =>
                            setDeletingTarget({
                              type: "tournament",
                              id: editingTournamentId,
                              name: tournamentForm.name || "this tournament",
                            })
                          }
                          sx={{
                            ...dangerButtonSx,
                            width: { xs: "100%", sm: "auto" },
                          }}
                        >
                          Delete
                        </Button>
                      )}
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={1}
                        sx={{ flexWrap: "wrap",
                          width: { xs: "100%", sm: "auto" },
                          ml: { sm: "auto" },
                        }} useFlexGap>
                        <Button
                          type="button"
                          onClick={handleCloseTournamentForm}
                          sx={{
                            ...softButtonSx,
                            width: { xs: "100%", sm: "auto" },
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="contained"
                          startIcon={
                            savingTournament ? (
                              <AppSpinner size={18} color="inherit" />
                            ) : (
                              <SaveRounded />
                            )
                          }
                          disabled={savingTournament}
                          sx={{
                            ...primaryButtonSx,
                            width: { xs: "100%", sm: "auto" },
                          }}
                        >
                          {editingTournamentId
                            ? "Update tournament"
                            : "Save tournament"}
                        </Button>
                      </Stack>
                    </Stack>
                  </DialogActions>
                </Dialog>

                <Stack spacing={2}>
                  {loading ? (
                    <SkeletonGroup label="Loading tournament">
                      <Stack spacing={2}>
                        <HeroSkeleton withAvatar={false} />
                        <ListSkeleton rows={4} />
                      </Stack>
                    </SkeletonGroup>
                  ) : !selectedTournament ? (
                    <Paper elevation={0} sx={sectionSx}>
                      <Stack
                        alignItems="center"
                        spacing={1}
                        sx={{ py: 2, textAlign: "center" }}
                      >
                        <Typography sx={{ color: "#0F2E25", fontWeight: 900 }}>
                          Tournament not found
                        </Typography>
                        <Typography sx={{ color: "#55665f", fontWeight: 600 }}>
                          It may have been deleted, or you may not have access
                          to it.
                        </Typography>
                        <Button
                          variant="contained"
                          startIcon={<ArrowBackRounded />}
                          onClick={() => navigate("/tournaments")}
                          sx={{ ...primaryButtonSx, mt: 1 }}
                        >
                          Back to tournaments
                        </Button>
                      </Stack>
                    </Paper>
                  ) : (
                    <>
                      <TournamentHero
                        t={{
                          id: selectedTournament.id,
                          name: selectedTournament.name,
                          organizerName: selectedTournament.organizerName,
                          location: selectedTournament.location,
                          mapUrl: selectedTournament.mapUrl,
                          startDate: selectedTournament.startDate,
                          endDate: selectedTournament.endDate,
                          logoUrl: selectedTournament.logoUrl ?? "",
                          status: selectedTournament.status,
                          format: selectedTournament.format,
                          ballType: ballTypeLabel(selectedTournament.ballType, selectedTournament.customBallType),
                          oversPerMatch: selectedTournament.oversPerMatch,
                          visibility: selectedTournament.visibility,
                          isOrganizer,
                        }}
                        teamsCount={selectedTeams.length}
                        playedCount={completedMatches.length}
                        liveCount={(selectedTournament.matches ?? []).filter((m) => m.status === "in_progress").length}
                        leaderName={completedMatches.length > 0 ? pointsTable[0]?.teamName : undefined}
                        actions={!isOrganizer ? <></> : (
                          <>
                            <Button
                              startIcon={<EditRounded />}
                              onClick={() => handleEditTournament(selectedTournament)}
                              sx={{ ...heroGlassButtonSx, display: { xs: "none", sm: "inline-flex" } }}
                            >
                              Edit
                            </Button>
                            <IconButton
                              aria-label="Tournament options"
                              onClick={(event) => setTournamentMenuAnchor(event.currentTarget)}
                              sx={heroGlassIconButtonSx}
                            >
                              <MoreVertRounded />
                            </IconButton>
                          </>
                        )}
                      />
                        <Menu
                          anchorEl={tournamentMenuAnchor}
                          open={Boolean(tournamentMenuAnchor)}
                          onClose={() => setTournamentMenuAnchor(null)}
                          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                          transformOrigin={{ vertical: "top", horizontal: "right" }}
                          PaperProps={{ elevation: 0, sx: pavilionMenuPaperSx }}
                        >
                          <MenuItem
                            onClick={() => {
                              setTournamentMenuAnchor(null);
                              handleEditTournament(selectedTournament);
                            }}
                          >
                            <ListItemIcon>
                              <EditRounded fontSize="small" />
                            </ListItemIcon>
                            Edit details
                          </MenuItem>
                          <Divider />
                          <MenuItem
                            className="danger"
                            onClick={() => {
                              setTournamentMenuAnchor(null);
                              setDeletingTarget({
                                type: "tournament",
                                id: selectedTournament.id,
                                name: selectedTournament.name,
                              });
                            }}
                          >
                            <ListItemIcon>
                              <DeleteRounded fontSize="small" />
                            </ListItemIcon>
                            Delete tournament
                          </MenuItem>
                        </Menu>
                    </>
                  )}
                </Stack>

                {selectedTournament && !isOrganizer && (
                  <Alert
                    severity="info"
                    action={
                      <Button size="small" onClick={() => setLeaveScoringOpen(true)} sx={{ textTransform: "none", fontWeight: 800, whiteSpace: "nowrap" }}>
                        Stop scoring
                      </Button>
                    }
                  >
                    You're a scorer here: open Matches to start or resume a match. {selectedTournament.organizerName} runs the tournament.
                  </Alert>
                )}

                {selectedTournament && isOrganizer && (
                  <TournamentShareCard tournament={selectedTournament} onSaved={setTournament} />
                )}

                {selectedTournament && (isOrganizer || selectedTeams.length > 1) && (() => {
                  const liveFixture = playableFixtures.find((f) => f.status === "in_progress");
                  const nextFixture = playableFixtures.find((f) => f.status !== "in_progress");
                  const completedCount = (selectedTournament.matches ?? []).filter((m) => m.status === "completed").length;
                  const toSummary = (f?: typeof liveFixture) =>
                    f ? { key: f.key, team1Name: f.team1.name, team2Name: f.team2.name } : undefined;
                  return (
                    <TournamentProgress
                      isCompleted={selectedTournament.status === "completed"}
                      teamsCount={selectedTeams.length}
                      completedCount={completedCount}
                      totalFixtures={completedCount + playableFixtures.length}
                      liveFixture={toSummary(liveFixture)}
                      nextFixture={toSummary(nextFixture)}
                      leader={pointsTable[0] && pointsTable[0].played > 0 ? { teamName: pointsTable[0].teamName, points: pointsTable[0].points } : undefined}
                      busy={Boolean(startingMatchId)}
                      onTab={(tab) => setActiveTournamentTab(tab)}
                      onAddTeam={() => {
                        setActiveTournamentTab("teams");
                        setShowTeamForm(true);
                        // The form is often already open just below, so
                        // bring it into view; otherwise the click looks dead.
                        window.setTimeout(() => {
                          teamFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                          teamNameInputRef.current?.focus({ preventScroll: true });
                        }, 50);
                      }}
                      onStartFixture={(key) => {
                        setActiveTournamentTab("matches");
                        setSelectedFixtureKey(key);
                        setPendingStartKey(key);
                      }}
                    />
                  );
                })()}

                {selectedTournament && (
                  <Paper
                    elevation={0}
                    sx={{ ...pavilionSectionSx, p: 0, overflow: "hidden", borderRadius: { xs: 3, sm: 4 } }}
                  >
                    <SlideTabs
                      value={activeTournamentTab}
                      onChange={(_event, value: TournamentTab) =>
                        setActiveTournamentTab(value)
                      }
                      fill
                      sx={{ m: { xs: 1, sm: 1.25 } }}
                    >
                      <Tab
                        value="overview"
                        icon={<InfoRounded fontSize="small" />}
                        iconPosition="start"
                        label="Overview"
                      />
                      <Tab
                        value="teams"
                        icon={<GroupsRounded fontSize="small" />}
                        iconPosition="start"
                        label={`Teams${selectedTeams.length ? ` (${selectedTeams.length})` : ""}`}
                      />
                      <Tab
                        value="matches"
                        icon={<PlayArrowRounded fontSize="small" />}
                        iconPosition="start"
                        label="Matches"
                      />
                      <Tab
                        value="standings"
                        icon={<TableChartRounded fontSize="small" />}
                        iconPosition="start"
                        label="Standings"
                      />
                    </SlideTabs>
                  </Paper>
                )}

                {activeTournamentTab === "overview" && selectedTournament && (
                  <Paper elevation={0} sx={sectionSx}>
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      sx={{ mb: 0.5 }}
                    >
                      <InfoRounded sx={{ color: "#D9B45A", fontSize: 20 }} />
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 900, color: "#0F2E25" }}
                      >
                        Tournament details
                      </Typography>
                    </Stack>
                    <Typography sx={{ color: "#55665f", fontWeight: 650 }}>
                      Organized by {selectedTournament.organizerName}
                    </Typography>

                    <Stack spacing={1} sx={{ mt: 2 }}>
                      <Chip
                        icon={<CalendarMonthRounded />}
                        label={`${selectedTournament.startDate} to ${selectedTournament.endDate}`}
                        sx={{
                          justifyContent: "flex-start",
                          fontWeight: 800,
                          height: 36,
                          px: 0.5,
                          borderRadius: 99,
                          color: "#0F2E25",
                          background: "rgba(255,255,255,0.75)",
                          border: "1px solid rgba(15,46,37,0.1)",
                          "& .MuiChip-icon": { color: "#D9B45A" },
                        }}
                      />
                      <Box
                        sx={{
                          p: 1.25,
                          borderRadius: 3,
                          background: "rgba(255,255,255,0.75)",
                          border: "1px solid rgba(15,46,37,0.1)",
                        }}
                      >
                        <VenueMapCard
                          bare
                          location={selectedTournament.location}
                          mapUrl={selectedTournament.mapUrl}
                        />
                        {isOrganizer && !selectedTournament.mapUrl && (
                          <Typography sx={{ mt: 1, fontSize: 12.5, fontWeight: 650, color: "#6b7a74" }}>
                            Tip: add the Google Maps link in{" "}
                            <Box
                              component="button"
                              type="button"
                              onClick={() => handleEditTournament(selectedTournament)}
                              sx={{ p: 0, border: 0, background: "none", cursor: "pointer", font: "inherit", fontWeight: 850, color: "#1b5443", textDecoration: "underline" }}
                            >
                              Edit details
                            </Box>{" "}
                            so players get directions to the exact ground.
                          </Typography>
                        )}
                      </Box>
                      <Chip
                        icon={<SportsCricketRounded />}
                        label={`${
                          selectedTournament.matchLengthMode === "balls"
                            ? `${selectedTournament.ballsPerMatch} balls`
                            : `${selectedTournament.oversPerMatch} overs`
                        }${
                          selectedTournament.semiFinalOvers &&
                          selectedTournament.semiFinalOvers !== selectedTournament.oversPerMatch
                            ? ` (semis ${selectedTournament.semiFinalOvers})`
                            : ""
                        }${
                          selectedTournament.finalOvers &&
                          selectedTournament.finalOvers !== selectedTournament.oversPerMatch
                            ? ` (final ${selectedTournament.finalOvers})`
                            : ""
                        }, ${ballTypeLabel(
                          selectedTournament.ballType,
                          selectedTournament.customBallType,
                        )} ball`}
                        sx={{
                          justifyContent: "flex-start",
                          fontWeight: 800,
                          height: 36,
                          px: 0.5,
                          borderRadius: 99,
                          color: "#0F2E25",
                          background: "rgba(255,255,255,0.75)",
                          border: "1px solid rgba(15,46,37,0.1)",
                          "& .MuiChip-icon": { color: "#D9B45A" },
                        }}
                      />
                    </Stack>

                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                        gap: 1,
                        mt: 2,
                      }}
                    >
                      {[
                        ["Format", formatLabel(selectedTournament.format)],
                        ["Setup", squadModeLabel(selectedTournament.squadMode)],
                        ["Status", statusLabel(selectedTournament.status)],
                        ["Window", getTournamentStatus(selectedTournament)],
                        ["Teams", String(selectedTeams.length)],
                        ["Players", String(totalPlayers)],
                      ].map(([label, value]) => (
                        <Box
                          key={label}
                          sx={{
                            p: 1.3,
                            borderRadius: 3,
                            background: "rgba(255,255,255,0.75)",
                            border: "1px solid rgba(15,46,37,0.08)",
                            boxShadow: "0 1px 2px rgba(6,24,18,0.04)",
                          }}
                        >
                          <Typography
                            sx={{
                              color: "#6b7a74",
                              fontSize: 11,
                              fontWeight: 850,
                              letterSpacing: 0.6,
                              textTransform: "uppercase",
                            }}
                          >
                            {label}
                          </Typography>
                          <Typography
                            sx={{ color: "#0F2E25", fontWeight: 900 }}
                          >
                            {value}
                          </Typography>
                        </Box>
                      ))}
                    </Box>

                    {isOrganizer && (
                    <>
                    <FormControl
                      fullWidth
                      sx={{
                        ...fieldSx,
                        mt: 2,
                      }}
                    >
                      <InputLabel>Tournament Status</InputLabel>
                      <Select
                        label="Tournament Status"
                        value={selectedTournament.status}
                        disabled={updatingStatus}
                        onChange={(event) =>
                          handleTournamentStatusChange(
                            event.target.value as TournamentStatus,
                          )
                        }
                      >
                        <MenuItem value="draft">Draft</MenuItem>
                        <MenuItem value="active">Active</MenuItem>
                        <MenuItem value="completed">Completed</MenuItem>
                      </Select>
                    </FormControl>

                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      spacing={1}
                      sx={{ flexWrap: "wrap", mt: 2 }} useFlexGap>
                      <Button
                        fullWidth
                        startIcon={<EditRounded />}
                        onClick={() => handleEditTournament(selectedTournament)}
                        sx={softButtonSx}
                      >
                        Edit details
                      </Button>
                      <Button
                        fullWidth
                        startIcon={<DeleteRounded />}
                        onClick={() =>
                          setDeletingTarget({
                            type: "tournament",
                            id: selectedTournament.id,
                            name: selectedTournament.name,
                          })
                        }
                        sx={{
                            ...dangerButtonSx,
                        }}
                      >
                        Delete
                      </Button>
                    </Stack>
                    </>
                    )}
                  </Paper>
                )}

                {activeTournamentTab === "overview" && selectedTournament && isOrganizer && (
                  <ScorersCard tournamentId={selectedTournament.id} tournamentName={selectedTournament.name} />
                )}

                {activeTournamentTab === "teams" &&
                  selectedTournament &&
                  isOrganizer &&
                  playersFirst && (
                    <PlayerPoolPanel
                      tournament={selectedTournament}
                      teams={selectedTeams}
                      onTournamentSaved={setTournament}
                      onTeamsChanged={refreshTournament}
                      onMessage={showPoolMessage}
                    />
                  )}

                {activeTournamentTab === "teams" &&
                  selectedTournament &&
                  isOrganizer &&
                  !playersFirst &&
                  !showTeamForm && (
                    <Paper elevation={0} sx={sectionSx}>
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={1.2}
                        alignItems={{ xs: "stretch", sm: "center" }}
                        justifyContent="space-between"
                      >
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={1.2}
                        >
                          <Avatar
                            sx={{
                              width: 40,
                              height: 40,
                              background:
                                "linear-gradient(135deg, #2f7a62 0%, #1b5443 100%)",
                              boxShadow: "0 6px 14px rgba(27,84,67,0.3)",
                            }}
                          >
                            <PersonAddRounded fontSize="small" />
                          </Avatar>
                          <Box>
                            <Typography
                              variant="h6"
                              sx={{ fontWeight: 900, color: "#0F2E25" }}
                            >
                              {selectedTeams.length === 0
                                ? "Register your first team"
                                : "Register another team"}
                            </Typography>
                            <Typography
                              sx={{ color: "#55665f", fontWeight: 650 }}
                            >
                              {selectedTournamentUsesPlayers
                                ? "Pick a saved team or add players manually."
                                : "Add team and captain details only."}
                            </Typography>
                          </Box>
                        </Stack>
                        <Button
                          variant="contained"
                          startIcon={<PersonAddRounded />}
                          onClick={() => setShowTeamForm(true)}
                          sx={blueButtonSx}
                        >
                          Register team
                        </Button>
                      </Stack>
                    </Paper>
                  )}

                {activeTournamentTab === "teams" &&
                  selectedTournament &&
                  isOrganizer &&
                  !playersFirst &&
                  showTeamForm && (
                    <Paper
                      component="form"
                      elevation={0}
                      onSubmit={handleSaveTeam}
                      sx={sectionSx}
                      ref={teamFormRef}
                    >
                      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1} sx={{ mb: 2 }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="h6" sx={{ fontWeight: 900, color: "#0F2E25", lineHeight: 1.15 }}>
                            Register a team
                          </Typography>
                          <Typography sx={{ color: "#55665f", fontWeight: 650, fontSize: 14, mt: 0.25 }}>
                            for {selectedTournament.name} · {squadModeLabel(selectedTournament?.squadMode)}
                          </Typography>
                        </Box>
                        <IconButton aria-label="Close" onClick={handleCloseTeamForm} sx={{ color: "#55665f", mt: -0.5, mr: -0.5 }}>
                          <CloseRounded />
                        </IconButton>
                      </Stack>

                      {selectedTournamentUsesPlayers && (() => {
                        const startMode = teamStartMode ?? (savedPlayerTeams.length > 0 ? "saved" : "new");
                        return (
                          <Box sx={{ mb: 2 }}>
                            <ToggleButtonGroup
                              exclusive
                              fullWidth
                              size="small"
                              value={startMode}
                              onChange={(_event, value: "saved" | "new" | null) => {
                                if (!value) return;
                                setTeamStartMode(value);
                                if (value === "new" && selectedSavedTeamId) applySavedTeam("");
                              }}
                              sx={{ ...pavilionToggleGroupSx, mb: 1.5 }}
                            >
                              <ToggleButton value="saved" disabled={savedPlayerTeams.length === 0}>
                                From My Teams{savedPlayerTeams.length ? ` (${savedPlayerTeams.length})` : ""}
                              </ToggleButton>
                              <ToggleButton value="new">New team</ToggleButton>
                            </ToggleButtonGroup>
                            {startMode === "saved" ? (
                              <FormControl fullWidth sx={fieldSx}>
                                <InputLabel>Choose a saved team</InputLabel>
                                <Select
                                  label="Choose a saved team"
                                  value={selectedSavedTeamId}
                                  onChange={(event) => applySavedTeam(event.target.value)}
                                >
                              {savedPlayerTeams.map((team) => {
                                const alreadyAdded =
                                  savedTeamStatusById.get(team.id) ?? false;
                                return (
                                  <MenuItem
                                    key={team.id}
                                    value={team.id}
                                    disabled={alreadyAdded}
                                  >
                                    <Stack
                                      direction="row"
                                      spacing={1}
                                      alignItems="center"
                                      sx={{ minWidth: 0, width: "100%" }}
                                    >
                                      {alreadyAdded && (
                                        <CheckCircleRounded
                                          fontSize="small"
                                          sx={{ color: "#0b7f61" }}
                                        />
                                      )}
                                      <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Typography
                                          sx={{
                                            fontWeight: 850,
                                            whiteSpace: "normal",
                                            overflowWrap: "break-word",
                                          }}
                                        >
                                          {team.name} ({team.players.length}{" "}
                                          players)
                                        </Typography>
                                        {alreadyAdded && (
                                          <Typography
                                            sx={{
                                              color: "#0b6f55",
                                              fontSize: 12,
                                              fontWeight: 800,
                                            }}
                                          >
                                            Already added to this tournament
                                          </Typography>
                                        )}
                                      </Box>
                                    </Stack>
                                  </MenuItem>
                                );
                              })}
                                </Select>
                              </FormControl>
                            ) : savedPlayerTeams.length === 0 ? (
                              <Typography sx={{ fontSize: 13, color: "#55665f" }}>
                                No saved teams yet. Keep <b>Save to My Teams</b> ticked below and this squad will be ready to reuse next time.
                              </Typography>
                            ) : null}
                          </Box>
                        );
                      })()}

                      {selectedTournamentUsesPlayers && selectedSavedTeamId ? (
                        <Stack
                          direction="row"
                          spacing={1.5}
                          alignItems="center"
                          sx={{ p: 1.5, borderRadius: 2, background: "rgba(11,127,97,0.07)", border: "1px solid rgba(11,127,97,0.2)" }}
                        >
                          <Avatar
                            variant="rounded"
                            src={teamForm.logoUrl || undefined}
                            sx={{ width: 52, height: 52, borderRadius: 2, fontWeight: 900, background: teamForm.logoUrl ? "#fff" : getTeamAvatarGradient(teamForm.name || "team"), "& img": { objectFit: "contain" } }}
                          >
                            {(teamForm.name || "T").slice(0, 1).toUpperCase()}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 900, color: "#0F2E25" }}>{teamForm.name}</Typography>
                            <Typography sx={{ fontSize: 13, color: "#0b6f55", fontWeight: 700 }}>
                              {teamForm.players.filter((player) => player.name).length} players · Captain {teamForm.captainName || "—"} · ready to register
                            </Typography>
                          </Box>
                        </Stack>
                      ) : (
                        (!selectedTournamentUsesPlayers || (teamStartMode ?? (savedPlayerTeams.length > 0 ? "saved" : "new")) === "new") && (
                        <Stack direction="row" spacing={2} alignItems="flex-start">
                          <TeamLogoPicker
                            name={teamForm.name}
                            value={teamForm.logoUrl}
                            onChange={(url) => updateTeamField("logoUrl", url)}
                          />
                          <Box sx={{ flex: 1, minWidth: 0, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: selectedTournamentUsesPlayers ? "minmax(0, 1fr) minmax(0, 1fr)" : "minmax(0, 1fr) minmax(0, 1fr)" } }}>
                            <TextField
                              label="Team name"
                              placeholder="e.g. Pune Panthers"
                              value={teamForm.name}
                              onChange={(event) => updateTeamField("name", event.target.value)}
                              required
                              sx={fieldSx}
                              inputRef={teamNameInputRef}
                            />
                            {!selectedTournamentUsesPlayers && (
                              <TextField
                                label="Captain"
                                value={teamForm.captainName}
                                onChange={(event) => updateTeamField("captainName", event.target.value)}
                                required
                                sx={fieldSx}
                              />
                            )}
                            <TextField
                              label="Mobile number"
                              type="tel"
                              inputProps={{ inputMode: "tel", autoComplete: "tel" }}
                              value={teamForm.contactNumber}
                              onChange={(event) => updateTeamField("contactNumber", event.target.value)}
                              helperText={selectedTournamentUsesPlayers ? "Captain's contact · Player 1 is captain" : "Captain's contact"}
                              required
                              sx={fieldSx}
                            />
                          </Box>
                        </Stack>
                        )
                      )}

                      {selectedTournamentUsesPlayers &&
                        !selectedSavedTeamId &&
                        (teamStartMode ?? (savedPlayerTeams.length > 0 ? "saved" : "new")) === "new" && (
                          <>
                            <Divider sx={{ my: 2 }} />
                            <Stack
                              direction="row"
                              alignItems="center"
                              justifyContent="space-between"
                              sx={{ mb: 1 }}
                            >
                              <Typography
                                sx={{ fontWeight: 900, color: "#0F2E25" }}
                              >
                                Squad
                              </Typography>
                              <Chip
                                size="small"
                                label={`${
                                  (teamForm.players ?? []).filter((player) =>
                                    player.name.trim(),
                                  ).length
                                } players`}
                                sx={{
                                  fontWeight: 850,
                                  bgcolor: "rgba(27,84,67,0.1)",
                                  color: "#1b5443",
                                }}
                              />
                            </Stack>
                            <QuickAddPlayers
                              existing={(teamForm.players ?? []).map((p) => ({ name: p.name, playerId: p.playerId }))}
                              onAdd={handleQuickAddPlayers}
                            />
                            <Button
                              size="small"
                              onClick={() => setMyPlayersOpen(true)}
                              sx={{ ...softButtonSx, alignSelf: "flex-start" }}
                            >
                              Pick from your players
                            </Button>
                            <MyPlayersDialog
                              open={myPlayersOpen}
                              onClose={() => setMyPlayersOpen(false)}
                              existing={(teamForm.players ?? []).filter((p) => p.name.trim()).map((p) => ({ name: p.name, playerId: p.playerId }))}
                              unavailable={playersInOtherTeams}
                              onAdd={(players: RosterPick[]) => {
                                handleQuickAddPlayers(players);
                                setMyPlayersOpen(false);
                              }}
                            />
                            <Stack spacing={1}>
                              {(teamForm.players ?? []).map((player, index) => {
                                const roleOptions = getAvailableRoleOptions(
                                  teamForm.players ?? [],
                                  index,
                                );
                                const normalizedRole = player.role
                                  ?.trim()
                                  .toLowerCase();
                                const isCaptainRow =
                                  normalizedRole === "captain";
                                const isViceCaptainRow =
                                  normalizedRole === "vice captain";

                                return (
                                  <Box
                                    key={index}
                                    sx={{
                                      display: "grid",
                                      gridTemplateColumns: {
                                        xs: "28px 1fr 40px",
                                        sm: "28px minmax(0, 1fr) 160px 40px",
                                      },
                                      gridTemplateAreas: {
                                        xs: `"avatar name action" "avatar role action"`,
                                        sm: `"avatar name role action"`,
                                      },
                                      columnGap: 1,
                                      rowGap: 0.8,
                                      alignItems: "center",
                                      p: 1,
                                      borderRadius: 2,
                                      border: "1px solid",
                                      borderColor: isCaptainRow
                                        ? "rgba(198,146,20,0.3)"
                                        : isViceCaptainRow
                                          ? "rgba(27,84,67,0.3)"
                                          : "rgba(15,46,37,0.1)",
                                      background: isCaptainRow
                                        ? "rgba(198,146,20,0.06)"
                                        : isViceCaptainRow
                                          ? "rgba(27,84,67,0.05)"
                                          : "rgba(15,46,37,0.015)",
                                    }}
                                  >
                                    <Avatar
                                      sx={{
                                        gridArea: "avatar",
                                        alignSelf: {
                                          xs: "start",
                                          sm: "center",
                                        },
                                        mt: { xs: 0.5, sm: 0 },
                                        width: 28,
                                        height: 28,
                                        fontSize: 12,
                                        fontWeight: 900,
                                        bgcolor: isCaptainRow
                                          ? "#c69214"
                                          : isViceCaptainRow
                                            ? "#1b5443"
                                            : "rgba(27,84,67,0.16)",
                                        color:
                                          isCaptainRow || isViceCaptainRow
                                            ? "#fff"
                                            : "#1b5443",
                                      }}
                                    >
                                      {index + 1}
                                    </Avatar>
                                    <PlayerPicker
                                      label={`Player ${index + 1} name`}
                                      value={{ name: player.name, playerId: player.playerId, username: player.username }}
                                      onChange={(picked) => updatePlayerIdentity(index, picked)}
                                      excludeIds={(teamForm.players ?? [])
                                        .map((other) => other.playerId ?? "")
                                        .filter(Boolean)}
                                      sx={{ ...fieldSx, gridArea: "name" }}
                                    />
                                    <FormControl
                                      size="small"
                                      sx={{ ...fieldSx, gridArea: "role" }}
                                    >
                                      <InputLabel>Role</InputLabel>
                                      <Select
                                        label="Role"
                                        value={player.role ?? ""}
                                        onChange={(event) =>
                                          updatePlayerField(
                                            index,
                                            "role",
                                            event.target.value,
                                          )
                                        }
                                      >
                                        <MenuItem value="">
                                          Select role
                                        </MenuItem>
                                        {roleOptions.map((role) => (
                                          <MenuItem key={role} value={role}>
                                            <ListItemIcon sx={{ minWidth: 30 }}>
                                              {getPlayerRoleIcon(role)}
                                            </ListItemIcon>
                                            {role}
                                          </MenuItem>
                                        ))}
                                      </Select>
                                    </FormControl>
                                    <Tooltip
                                      title={`Remove player ${index + 1}`}
                                    >
                                      <IconButton
                                        aria-label={`Remove player ${index + 1}`}
                                        onClick={() => removePlayerRow(index)}
                                        sx={{
                                          ...dangerButtonSx,
                                          gridArea: "action",
                                          alignSelf: {
                                            xs: "start",
                                            sm: "center",
                                          },
                                          mt: { xs: 0.5, sm: 0 },
                                          width: 36,
                                          height: 36,
                                          minHeight: 36,
                                          p: 0,
                                          justifySelf: "center",
                                        }}
                                      >
                                        <DeleteRounded fontSize="small" />
                                      </IconButton>
                                    </Tooltip>
                                  </Box>
                                );
                              })}
                            </Stack>
                          </>
                        )}

                      <Divider sx={{ my: 2 }} />
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        alignItems={{ xs: "stretch", sm: "center" }}
                        justifyContent="space-between"
                        spacing={1.5} flexWrap="wrap" useFlexGap>
                        {selectedTournamentUsesPlayers && !selectedSavedTeamId ? (
                          <FormControlLabel
                            sx={{ m: 0, alignItems: "flex-start" }}
                            control={
                              <Checkbox
                                checked={saveTeamForLater}
                                onChange={(event) => setSaveTeamForLater(event.target.checked)}
                                sx={{ p: 0.5, mr: 0.75, color: "#1b5443", "&.Mui-checked": { color: "#0b7f61" } }}
                              />
                            }
                            label={
                              <Box>
                                <Typography sx={{ fontWeight: 800, color: "#0F2E25", fontSize: 14 }}>Save to My Teams</Typography>
                                <Typography sx={{ fontSize: 12.5, color: "#6b7a74" }}>
                                  Reuse this squad in other tournaments (needs {MIN_SAVED_TEAM_PLAYERS}+ players)
                                </Typography>
                              </Box>
                            }
                          />
                        ) : (
                          <Box />
                        )}
                        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", flex: "none" }} useFlexGap>
                          {selectedTournamentUsesPlayers &&
                            !selectedSavedTeamId &&
                            (teamStartMode ?? (savedPlayerTeams.length > 0 ? "saved" : "new")) === "new" && (
                              <Button
                                type="button"
                                variant="outlined"
                                startIcon={<AddRounded />}
                                onClick={addPlayerRow}
                                sx={{ ...softButtonSx, flex: { xs: 1, sm: "none" }, whiteSpace: "nowrap", minWidth: 0 }}
                              >
                                Add player
                              </Button>
                            )}
                          <Button
                            type="submit"
                            variant="contained"
                            startIcon={savingTeam ? <AppSpinner size={18} color="inherit" /> : <GroupsRounded />}
                            disabled={savingTeam || !selectedTournament}
                            sx={{ ...primaryButtonSx, flex: { xs: 1, sm: "none" }, px: 2.5, whiteSpace: "nowrap", minWidth: 0 }}
                          >
                            Register team
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  )}
              </Stack>
            </Box>
          )}

          {activeTournamentTab === "matches" &&
            isLoggedIn &&
            selectedTournament &&
            isOrganizer && (
              <Box sx={{ mt: 2 }}>
                <FixtureBuilder
                  tournament={selectedTournament}
                  teams={selectedTeams}
                  onSaved={setTournament}
                  onMessage={showPoolMessage}
                />
              </Box>
            )}

          {activeTournamentTab === "matches" &&
            isLoggedIn &&
            selectedTournament && (
              <Paper elevation={0} sx={{ ...sectionSx, mt: 2 }}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  justifyContent="space-between"
                  spacing={1}
                  sx={{ mb: 2 }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <PlayArrowRounded sx={{ color: "#D9B45A" }} />
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 900, color: "#0F2E25" }}
                      >
                        Fixtures
                      </Typography>
                    </Stack>
                    <Typography sx={{ color: "#55665f", fontWeight: 600 }}>
                      Matches are listed in playing order. Tap Start to open the
                      scorer with both teams, players and overs already set.
                      Live matches are shown first.
                    </Typography>
                  </Box>
                </Stack>

                {selectedTeams.length < 2 ? (
                  <Alert severity="info">
                    Register at least two teams before starting a match.
                  </Alert>
                ) : (
                  <Stack spacing={1}>
                    {hasOnlyCustomFixtures && (
                      <Alert severity="info">
                        {selectedTournament.scheduleMode === "custom" &&
                        selectedTournament.fixtures.length === 0
                          ? "No fixtures in the schedule yet. Add them in Schedule above (or tap Auto schedule), or start a one-off match below."
                          : playoffPlan.length > 0 && leagueComplete
                            ? "League stage complete. The playoffs are below."
                            : "All scheduled fixtures are completed. Add more in Schedule above, or start a one-off match below."}
                      </Alert>
                    )}
                    {[...playableFixtures]
                      .sort((x, y) => Number(y.status === "in_progress") - Number(x.status === "in_progress"))
                      .map((fixture, index, all) => {
                        const live = fixture.status === "in_progress";
                        const isUpNext = !live && all.find((f) => f.status !== "in_progress")?.key === fixture.key;
                        const loadingThis = startingMatchId === fixture.key;
                        return (
                          <Stack
                            key={fixture.key}
                            direction="row"
                            spacing={1.25}
                            alignItems="center"
                            sx={{
                              p: 1.25,
                              borderRadius: 2,
                              border: "1px solid",
                              borderColor: live ? "rgba(224,70,60,0.35)" : "rgba(15,46,37,0.12)",
                              background: live ? "rgba(224,70,60,0.05)" : isUpNext ? "rgba(47,122,98,0.07)" : "#fff",
                            }}
                          >
                            <Stack direction="row" alignItems="center" sx={{ flex: "none" }}>
                              {[fixture.team1, fixture.team2].map((team, i) => (
                                <Avatar
                                  key={team.id}
                                  src={team.logoUrl || undefined}
                                  sx={{
                                    width: 34,
                                    height: 34,
                                    ml: i ? -1 : 0,
                                    border: "2px solid #fff",
                                    fontWeight: 900,
                                    fontSize: 14,
                                    background: team.logoUrl ? undefined : getTeamAvatarGradient(team.id || team.name),
                                  }}
                                >
                                  {team.name.slice(0, 1).toUpperCase()}
                                </Avatar>
                              ))}
                            </Stack>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Typography sx={{ fontWeight: 900, color: "#0F2E25", fontSize: 15, whiteSpace: "normal", overflowWrap: "break-word" }}>
                                {fixture.team1.name} <Box component="span" sx={{ color: "#8d9b95", fontWeight: 700 }}>vs</Box> {fixture.team2.name}
                              </Typography>
                              <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: live ? "#c0352c" : "#6b7a74" }}>
                                {fixture.number ? `Match ${fixture.number}${fixture.round ? ` · Round ${fixture.round}` : ""} · ` : ""}
                                {live ? "● Live – in progress" : isUpNext ? "Up next" : "Not played yet"}
                              </Typography>
                            </Box>
                            {live && fixture.matchId && liveCodeByMatchId.get(fixture.matchId) && (
                              <IconButton
                                aria-label={`Share live link for ${fixture.team1.name} vs ${fixture.team2.name}`}
                                onClick={() =>
                                  shareMatch(liveCodeByMatchId.get(fixture.matchId!), fixture.team1.name, fixture.team2.name)
                                }
                                sx={ghostIconButtonSx}
                              >
                                <ShareRounded fontSize="small" />
                              </IconButton>
                            )}
                            <Button
                              variant="contained"
                              disabled={Boolean(startingMatchId)}
                              startIcon={loadingThis ? <AppSpinner color="inherit" size={16} /> : <PlayArrowRounded />}
                              onClick={() => {
                                setSelectedFixtureKey(fixture.key);
                                setPendingStartKey(fixture.key);
                              }}
                              sx={{
                                ...boardButtonSx,
                                flex: "none",
                                minHeight: 38,
                                px: 2,
                              }}
                            >
                              {live ? "Resume" : "Start"}
                            </Button>
                          </Stack>
                        );
                      })}
                    <Button
                      onClick={() => {
                        setSelectedFixtureKey(CUSTOM_FIXTURE_KEY);
                        setShowCustomFixtureModal(true);
                      }}
                      sx={{ ...softButtonSx, alignSelf: "flex-start", minHeight: 36 }}
                    >
                      + Custom match (pick any two teams)
                    </Button>
                  </Stack>
                )}
              </Paper>
            )}

          {activeTournamentTab === "matches" &&
            isLoggedIn &&
            selectedTournament && (
              <PlayoffsPanel
                plan={playoffPlan}
                teams={selectedTeams}
                leagueComplete={leagueComplete}
                oversBySlot={{
                  SF1: oversForFixture(selectedTournament, "SF1"),
                  SF2: oversForFixture(selectedTournament, "SF2"),
                  F: oversForFixture(selectedTournament, "F"),
                }}
                busySlot={startingMatchId.startsWith("playoff-") ? startingMatchId.slice(8) : ""}
                disabled={Boolean(startingMatchId)}
                sectionSx={sectionSx}
                buttonSx={boardButtonSx}
                onStart={(slot, team1, team2, match) =>
                  void handleStartFixture({
                    key: `playoff-${slot}`,
                    team1,
                    team2,
                    status: match?.status,
                    matchId: match?.id,
                    playoffSlot: slot,
                  })
                }
              />
            )}

          {activeTournamentTab === "matches" &&
            isLoggedIn &&
            selectedTournament &&
            completedMatches.length > 0 && (() => {
              const mot = selectedTournament.manOfTheTournament;
              const suggestion = awards?.manOfTheTournament[0];
              return (
                <Paper elevation={0} sx={{ ...sectionSx, mt: 2, background: "linear-gradient(135deg, #fffaf0 0%, #fff 60%)" }}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between">
                    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                      <Box sx={{ width: 46, height: 46, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: "#fff3cd", flex: "none" }}>
                        <EmojiEventsRounded sx={{ color: "#c98a00" }} />
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 900, color: "#0F2E25", fontSize: 16.5 }}>
                          Man of the Tournament
                        </Typography>
                        {mot ? (
                          <Typography sx={{ fontWeight: 800, color: "#7a5300" }}>
                            {mot.name}
                            <Box component="span" sx={{ color: "#55665f", fontWeight: 650 }}>
                              {mot.teamName ? ` · ${mot.teamName}` : ""}
                              {mot.summary ? ` · ${mot.summary}` : ""}
                            </Box>
                          </Typography>
                        ) : (
                          <Typography sx={{ color: "#55665f", fontWeight: 600, fontSize: 13.5 }}>
                            {suggestion
                              ? `Leading so far: ${suggestion.name} (${suggestion.teamName}) · ${suggestion.summary}. Confirm it once the final is done.`
                              : "Pick the standout player of the tournament once the final is done."}
                          </Typography>
                        )}
                      </Box>
                    </Stack>
                    {isOrganizer && (
                      <Button
                        variant="contained"
                        onClick={() => setAwardDialog({ kind: "tournament" })}
                        sx={{ ...primaryButtonSx, minHeight: 40, flex: "none" }}
                      >
                        {mot ? "Change" : "Choose"}
                      </Button>
                    )}
                  </Stack>
                </Paper>
              );
            })()}

          {activeTournamentTab === "standings" &&
            isLoggedIn &&
            selectedTournament &&
            selectedTournamentUsesPlayers && (
              <Paper elevation={0} sx={{ ...sectionSx, mt: 2 }}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                  <EmojiEventsRounded sx={{ color: "#D9B45A" }} />
                  <Typography variant="h6" sx={{ fontWeight: 900, color: "#0F2E25" }}>
                    Points table & stats
                  </Typography>
                </Stack>
                <Typography sx={{ color: "#55665f", fontWeight: 600, mb: 2 }}>
                  Worked out ball by ball from every completed match. Tap a
                  player to open their career profile.
                </Typography>
                <TournamentPlayerStatsPanel
                  tournamentId={selectedTournament.id}
                  pointsTable={pointsTableTab}
                  refreshKey={
                    (selectedTournament.matches ?? []).filter(
                      (match) => match.status === "completed",
                    ).length
                  }
                />
              </Paper>
            )}

          {activeTournamentTab === "standings" &&
            isLoggedIn &&
            selectedTournament &&
            selectedTournamentUsesPlayers && (
              <Paper elevation={0} sx={{ ...sectionSx, mt: 2 }}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  justifyContent="space-between"
                  spacing={1}
                  onClick={() => setShowPlayerStats((prev) => !prev)}
                  sx={{ cursor: "pointer" }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <LeaderboardRounded sx={{ color: "#D9B45A" }} />
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 900, color: "#0F2E25" }}
                      >
                        Player stats
                      </Typography>
                    </Stack>
                    <Typography sx={{ color: "#55665f", fontWeight: 600 }}>
                      Individual stats are calculated on the backend from
                      completed tournament matches.
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip
                      label={`${playerLeaderboard.length} players`}
                      sx={{
                        fontWeight: 900,
                        alignSelf: { xs: "flex-start", sm: "center" },
                      }}
                    />
                    <ExpandMoreRounded
                      sx={{
                        color: "#D9B45A",
                        transform: showPlayerStats
                          ? "rotate(180deg)"
                          : "rotate(0deg)",
                        transition: "transform 0.2s ease",
                      }}
                    />
                  </Stack>
                </Stack>

                <Collapse in={showPlayerStats}>
                  <Box sx={{ pt: 2 }}>
                    {playerLeaderboard.length === 0 ? (
                      <Alert severity="info">
                        Add player teams to show individual tournament stats.
                      </Alert>
                    ) : (
                      <Stack spacing={1}>
                        {playerStatsByTeam.map((team, teamIndex) => (
                          <Accordion
                            key={team.teamId}
                            defaultExpanded={teamIndex === 0}
                            disableGutters
                            elevation={0}
                            sx={{
                              borderRadius: "8px !important",
                              border: "1px solid rgba(15,46,37,0.14)",
                              overflow: "hidden",
                              bgcolor: "rgba(255,255,255,0.82)",
                              "&:before": { display: "none" },
                            }}
                          >
                            <AccordionSummary
                              expandIcon={<ExpandMoreRounded />}
                              sx={{
                                minHeight: 54,
                                px: 1.5,
                                "& .MuiAccordionSummary-content": {
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 1,
                                },
                              }}
                            >
                              <Typography
                                sx={{
                                  color: "#0F2E25",
                                  fontWeight: 950,
                                  overflowWrap: "anywhere",
                                }}
                              >
                                {team.teamName}
                              </Typography>
                              <Chip
                                size="small"
                                label={`${team.players.length} players`}
                                sx={{
                                  flexShrink: 0,
                                  color: "#0b6f55",
                                  bgcolor: "rgba(11,127,97,0.1)",
                                  fontWeight: 900,
                                }}
                              />
                            </AccordionSummary>
                            <AccordionDetails sx={{ p: 1.2, pt: 0 }}>
                              <Stack
                                spacing={0.8}
                                sx={{ display: { xs: "flex", sm: "none" } }}
                              >
                                {team.players.map((row) => (
                                  <Box
                                    key={`${row.id}-${team.teamId}-card`}
                                    sx={{
                                      p: 1.1,
                                      borderRadius: 1.5,
                                      border: "1px solid rgba(15,46,37,0.12)",
                                      background: "rgba(255,255,255,0.82)",
                                    }}
                                  >
                                    <Typography
                                      sx={{
                                        color: "#0F2E25",
                                        fontWeight: 900,
                                        overflowWrap: "anywhere",
                                        fontSize: 13.5,
                                      }}
                                    >
                                      {row.username
                                        ? `${row.name} @${row.username}`
                                        : row.name}
                                    </Typography>
                                    <Stack
                                      direction="row"
                                      spacing={1.4}
                                      flexWrap="wrap"
                                      useFlexGap
                                      sx={{ mt: 0.6 }}
                                    >
                                      {[
                                        ["M", row.matchesPlayed],
                                        ["Runs", row.runs],
                                        ["4s", row.fours],
                                        ["6s", row.sixes],
                                        ["Wkts", row.wickets],
                                      ].map(([label, value]) => (
                                        <Box key={label} sx={{ minWidth: 34 }}>
                                          <Typography
                                            sx={{
                                              fontSize: 10.5,
                                              color: "#8a94a6",
                                              fontWeight: 800,
                                              lineHeight: 1.3,
                                            }}
                                          >
                                            {label}
                                          </Typography>
                                          <Typography
                                            sx={{
                                              color: "#0F2E25",
                                              fontWeight: 850,
                                              fontSize: 13.5,
                                            }}
                                          >
                                            {value}
                                          </Typography>
                                        </Box>
                                      ))}
                                    </Stack>
                                  </Box>
                                ))}
                              </Stack>
                              <Box
                                sx={{
                                  overflowX: "auto",
                                  display: { xs: "none", sm: "block" },
                                }}
                              >
                                <Box
                                  sx={{
                                    minWidth: 620,
                                    display: "grid",
                                    gridTemplateColumns:
                                      "minmax(180px, 1.6fr) repeat(5, minmax(64px, 0.65fr))",
                                    gap: 0.6,
                                  }}
                                >
                                  {[
                                    "Player",
                                    "M",
                                    "Runs",
                                    "4s",
                                    "6s",
                                    "Wkts",
                                  ].map((label) => (
                                    <Tooltip
                                      key={label}
                                      title={
                                        PLAYER_STAT_HEADER_LABELS[label] ?? ""
                                      }
                                    >
                                      <Typography
                                        sx={{
                                          p: 1,
                                          borderRadius: 1.5,
                                          color: "#55665f",
                                          background: "rgba(27,84,67,0.08)",
                                          fontSize: 12,
                                          fontWeight: 900,
                                          cursor: PLAYER_STAT_HEADER_LABELS[
                                            label
                                          ]
                                            ? "help"
                                            : "default",
                                        }}
                                      >
                                        {label}
                                      </Typography>
                                    </Tooltip>
                                  ))}
                                  {team.players.map((row) => (
                                    <React.Fragment
                                      key={`${row.id}-${team.teamId}`}
                                    >
                                      {[
                                        row.username
                                          ? `${row.name} @${row.username}`
                                          : row.name,
                                        row.matchesPlayed,
                                        row.runs,
                                        row.fours,
                                        row.sixes,
                                        row.wickets,
                                      ].map((value, index) => (
                                        <Typography
                                          key={`${row.id}-${index}`}
                                          sx={{
                                            p: 1,
                                            borderRadius: 1.5,
                                            color: "#0F2E25",
                                            background:
                                              "rgba(255,255,255,0.72)",
                                            fontWeight: index === 0 ? 900 : 800,
                                            overflowWrap: "anywhere",
                                          }}
                                        >
                                          {value}
                                        </Typography>
                                      ))}
                                    </React.Fragment>
                                  ))}
                                </Box>
                              </Box>
                            </AccordionDetails>
                          </Accordion>
                        ))}
                      </Stack>
                    )}
                  </Box>
                </Collapse>
              </Paper>
            )}

          {activeTournamentTab === "standings" &&
            isLoggedIn &&
            selectedTournament &&
            // With player stats the points table is their first tab instead.
            !selectedTournamentUsesPlayers && (
              <Paper elevation={0} sx={{ ...sectionSx, mt: 2 }}>
                <Stack
                  direction={{ xs: "column", md: "row" }}
                  justifyContent="space-between"
                  alignItems={{ xs: "stretch", md: "center" }}
                  spacing={1}
                  onClick={() => setShowPointsTable((prev) => !prev)}
                  sx={{ cursor: "pointer" }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <TableChartRounded sx={{ color: "#D9B45A" }} />
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 900, color: "#0F2E25" }}
                      >
                        Points table
                      </Typography>
                    </Stack>
                    <Typography sx={{ color: "#55665f", fontWeight: 600 }}>
                      Synced from backend tournament results after each
                      completed match.
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    {isOrganizer && <Button
                      variant="contained"
                      startIcon={
                        syncingStats ? (
                          <AppSpinner size={18} color="inherit" />
                        ) : (
                          <SyncRounded />
                        )
                      }
                      disabled={syncingStats}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleSyncStatistics();
                      }}
                      sx={{
                        ...softButtonSx,
                        alignSelf: { xs: "stretch", md: "center" },
                      }}
                    >
                      Sync stats
                    </Button>}
                    <ExpandMoreRounded
                      sx={{
                        color: "#D9B45A",
                        flexShrink: 0,
                        transform: showPointsTable
                          ? "rotate(180deg)"
                          : "rotate(0deg)",
                        transition: "transform 0.2s ease",
                      }}
                    />
                  </Stack>
                </Stack>

                <Collapse in={showPointsTable}>
                  <Box sx={{ pt: 2 }}>
                    {pointsTableContent}
                  </Box>
                </Collapse>
              </Paper>
            )}

          {activeTournamentTab === "matches" &&
            isLoggedIn &&
            selectedTournament && (
              <Paper elevation={0} sx={{ ...sectionSx, mt: 2 }}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  justifyContent="space-between"
                  spacing={1}
                  onClick={() => setShowCompletedMatches((prev) => !prev)}
                  sx={{ cursor: "pointer" }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <HistoryRounded sx={{ color: "#D9B45A" }} />
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 900, color: "#0F2E25" }}
                      >
                        Completed matches
                      </Typography>
                    </Stack>
                    <Typography sx={{ color: "#55665f", fontWeight: 600 }}>
                      Finished tournament fixtures with synced result details.
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip
                      label={`${completedMatches.length} completed`}
                      sx={{
                        fontWeight: 900,
                        bgcolor: "rgba(27,84,67,0.12)",
                        color: "#1b5443",
                        alignSelf: { xs: "flex-start", sm: "center" },
                      }}
                    />
                    <ExpandMoreRounded
                      sx={{
                        color: "#D9B45A",
                        flexShrink: 0,
                        transform: showCompletedMatches
                          ? "rotate(180deg)"
                          : "rotate(0deg)",
                        transition: "transform 0.2s ease",
                      }}
                    />
                  </Stack>
                </Stack>

                <Collapse in={showCompletedMatches}>
                  <Box sx={{ pt: 2 }}>
                    {completedMatches.length === 0 ? (
                      <Alert severity="info">
                        Completed tournament matches will appear here after the
                        scorer finish action syncs the result.
                      </Alert>
                    ) : (
                      <Stack spacing={1}>
                        {completedMatches.map((match) => {
                          const [resolvedTeam1Name, resolvedTeam2Name] =
                            getResolvedMatchTeamNames(match);
                          return (
                            <Box
                              key={match.id}
                              sx={{
                                p: 1.4,
                                borderRadius: 1.5,
                                border: "1px solid rgba(15,46,37,0.14)",
                                background: "#f8fbfd",
                              }}
                            >
                              <Stack
                                direction={{ xs: "column", sm: "row" }}
                                spacing={1}
                                justifyContent="space-between"
                                alignItems={{ xs: "stretch", sm: "flex-start" }} flexWrap="wrap" useFlexGap>
                                <Box>
                                  {match.playoffSlot && (
                                    <Chip
                                      size="small"
                                      label={playoffLabel(match.playoffSlot).toUpperCase()}
                                      sx={{
                                        height: 20,
                                        mb: 0.5,
                                        fontWeight: 900,
                                        fontSize: 10.5,
                                        bgcolor: match.stage === "final" ? "#fff3cd" : "rgba(27,84,67,0.1)",
                                        color: match.stage === "final" ? "#7a5300" : "#1b5443",
                                      }}
                                    />
                                  )}
                                  <Typography
                                    sx={{ color: "#0F2E25", fontWeight: 900 }}
                                  >
                                    {resolvedTeam1Name} vs {resolvedTeam2Name}
                                  </Typography>
                                  <Typography
                                    sx={{ color: "#55665f", fontWeight: 750 }}
                                  >
                                    {match.resultText ||
                                      (match.winnerTeamName
                                        ? `${match.winnerTeamName} won`
                                        : "Result synced")}
                                  </Typography>
                                </Box>
                                <Stack
                                  direction={{ xs: "column", sm: "row" }}
                                  spacing={0.8}
                                  alignItems={{ xs: "stretch", sm: "center" }} flexWrap="wrap" useFlexGap>
                                  <Chip
                                    size="small"
                                    label={
                                      match.completedAt?.slice(0, 10) ||
                                      "Completed"
                                    }
                                    sx={{
                                      bgcolor: "rgba(11,127,97,0.1)",
                                      color: "#0b6f55",
                                      fontWeight: 900,
                                    }}
                                  />
                                  {match.liveCode && (
                                    <Button
                                      size="small"
                                      startIcon={<ShareRounded fontSize="small" />}
                                      onClick={() =>
                                        shareMatch(match.liveCode, resolvedTeam1Name, resolvedTeam2Name)
                                      }
                                      sx={{ ...softButtonSx, minHeight: 32, px: 1.2 }}
                                    >
                                      Share
                                    </Button>
                                  )}
                                  {match.scorerMatchId && (
                                    <Button
                                      size="small"
                                      onClick={() =>
                                        navigate(
                                          `/match-history/${encodeURIComponent(
                                            match.scorerMatchId || "",
                                          )}`,
                                        )
                                      }
                                      sx={{
                                        ...softButtonSx,
                                        minHeight: 32,
                                        px: 1.2,
                                      }}
                                    >
                                      View history
                                    </Button>
                                  )}
                                </Stack>
                              </Stack>
                              <Stack
                                direction="row"
                                spacing={1}
                                alignItems="center"
                                sx={{
                                  mt: 1,
                                  px: 1,
                                  py: 0.6,
                                  borderRadius: 1.2,
                                  bgcolor: "#fffaf0",
                                  border: "1px solid rgba(201,138,0,0.25)",
                                }}
                              >
                                <EmojiEventsRounded sx={{ fontSize: 18, color: "#c98a00" }} />
                                <Typography sx={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, color: "#55665f" }}>
                                  Man of the Match:{" "}
                                  {match.manOfTheMatch ? (
                                    <>
                                      <Box component="span" sx={{ color: "#7a5300", fontWeight: 900 }}>
                                        {match.manOfTheMatch.name}
                                      </Box>
                                      {match.manOfTheMatch.teamName ? ` (${match.manOfTheMatch.teamName})` : ""}
                                      {match.manOfTheMatch.summary ? ` · ${match.manOfTheMatch.summary}` : ""}
                                      {match.manOfTheMatch.auto ? " · auto-picked" : ""}
                                    </>
                                  ) : (
                                    "not set"
                                  )}
                                </Typography>
                                {isOrganizer && (
                                  <Button
                                    size="small"
                                    onClick={() => setAwardDialog({ kind: "match", matchId: match.id })}
                                    sx={{ ...softButtonSx, minHeight: 28, px: 1, fontSize: 12.5 }}
                                  >
                                    {match.manOfTheMatch ? "Change" : "Choose"}
                                  </Button>
                                )}
                              </Stack>
                              {match.snapshot && (
                                <Stack
                                  direction={{ xs: "column", sm: "row" }}
                                  spacing={1}
                                  sx={{ mt: 1 }}
                                >
                                  {[resolvedTeam1Name, resolvedTeam2Name].map(
                                    (teamName, teamIndex) => {
                                      const isWinner =
                                        match.winnerTeamName === teamName;
                                      return (
                                        <Box
                                          key={`${match.id}-${teamIndex}-${teamName}`}
                                          sx={{
                                            flex: 1,
                                            p: 1,
                                            borderRadius: 1.2,
                                            bgcolor: isWinner
                                              ? "rgba(11,127,97,0.06)"
                                              : "#fff",
                                            border: isWinner
                                              ? "1px solid rgba(11,127,97,0.35)"
                                              : "1px solid rgba(15,46,37,0.1)",
                                          }}
                                        >
                                          <Stack
                                            direction="row"
                                            spacing={0.4}
                                            alignItems="center"
                                          >
                                            {isWinner && (
                                              <EmojiEventsRounded
                                                sx={{
                                                  fontSize: 14,
                                                  color: "#0b7f61",
                                                }}
                                              />
                                            )}
                                            <Typography
                                              sx={{
                                                color: "#55665f",
                                                fontSize: 12,
                                                fontWeight: 800,
                                              }}
                                            >
                                              {teamName}
                                            </Typography>
                                          </Stack>
                                          <Typography
                                            sx={{
                                              color: "#0F2E25",
                                              fontWeight: 950,
                                            }}
                                          >
                                            {getScoreSummary(
                                              match.snapshot,
                                              teamName,
                                            )}
                                          </Typography>
                                        </Box>
                                      );
                                    },
                                  )}
                                </Stack>
                              )}
                            </Box>
                          );
                        })}
                      </Stack>
                    )}
                  </Box>
                </Collapse>
              </Paper>
            )}

          {activeTournamentTab === "teams" &&
            isLoggedIn &&
            selectedTournament && (
              <Paper elevation={0} sx={{ ...sectionSx, mt: 2 }}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  justifyContent="space-between"
                  spacing={1}
                  onClick={() => setShowRegisteredTeams((prev) => !prev)}
                  sx={{ cursor: "pointer" }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 900, color: "#0F2E25" }}
                      >
                        Registered teams
                      </Typography>
                      {selectedTeams.length > 0 && (
                        <Chip
                          size="small"
                          label={selectedTeams.length}
                          sx={{
                            fontWeight: 900,
                            bgcolor: "rgba(27,84,67,0.12)",
                            color: "#1b5443",
                          }}
                        />
                      )}
                    </Stack>
                    <Typography sx={{ color: "#55665f", fontWeight: 600 }}>
                      Team statistics are calculated by the backend from
                      tournament match results and saved to the database.
                    </Typography>
                  </Box>
                  <ExpandMoreRounded
                    sx={{
                      color: "#D9B45A",
                      flexShrink: 0,
                      alignSelf: { xs: "flex-end", sm: "center" },
                      transform: showRegisteredTeams
                        ? "rotate(180deg)"
                        : "rotate(0deg)",
                      transition: "transform 0.2s ease",
                    }}
                  />
                </Stack>

                <Collapse in={showRegisteredTeams}>
                  <Box sx={{ pt: 2 }}>
                    {selectedTeams.length === 0 ? (
                      <Alert severity="info">
                        No teams registered yet for this tournament.
                      </Alert>
                    ) : (
                      <Box
                        sx={{
                          display: "grid",
                          gridTemplateColumns: {
                            xs: "1fr",
                            md: "repeat(2, minmax(0, 1fr))",
                          },
                          gap: 1.5,
                        }}
                      >
                        {selectedTeams.map((team: TournamentTeam) => {
                          const teamPlayers = team.players ?? [];
                          const teamStats = {
                            played:
                              team.statistics?.matchesPlayed ??
                              team.stats?.played ??
                              0,
                            won: team.statistics?.wins ?? team.stats?.won ?? 0,
                            lost:
                              team.statistics?.losses ?? team.stats?.lost ?? 0,
                            points:
                              team.statistics?.points ??
                              team.stats?.points ??
                              0,
                            netRunRate:
                              team.statistics?.netRunRate ??
                              team.stats?.netRunRate ??
                              0,
                          };

                          const captain = teamPlayers.find(
                            (player) =>
                              player.role?.trim().toLowerCase() === "captain",
                          );
                          const viceCaptain = teamPlayers.find(
                            (player) =>
                              player.role?.trim().toLowerCase() ===
                              "vice captain",
                          );

                          return (
                            <Paper
                              key={team.id}
                              elevation={0}
                              sx={{
                                borderRadius: 3,
                                border: "1.5px solid rgba(27,84,67,0.14)",
                                background: "#fff",
                                overflow: "hidden",
                                transition:
                                  "box-shadow 0.18s ease, border-color 0.18s ease, transform 0.18s ease",
                                "&:hover": {
                                  borderColor: "rgba(27,84,67,0.4)",
                                  boxShadow: "0 12px 28px rgba(6,24,18,0.12)",
                                  transform: "translateY(-2px)",
                                },
                              }}
                            >
                              <Box
                                sx={{
                                  height: 4,
                                  background:
                                    "linear-gradient(90deg, #2f7a62 0%, #1b5443 100%)",
                                }}
                              />
                              <Box sx={{ p: 1.6 }}>
                                <Stack
                                  direction="row"
                                  spacing={1.2}
                                  alignItems="flex-start"
                                  justifyContent="space-between"
                                >
                                  <Stack
                                    direction="row"
                                    spacing={1.2}
                                    alignItems="center"
                                    sx={{ minWidth: 0 }}
                                  >
                                    <Avatar
                                      src={team.logoUrl || undefined}
                                      sx={{
                                        background: team.logoUrl
                                          ? undefined
                                          : getTeamAvatarGradient(
                                              team.id || team.name,
                                            ),
                                        fontWeight: 900,
                                        width: 44,
                                        height: 44,
                                      }}
                                    >
                                      {team.name.slice(0, 1).toUpperCase()}
                                    </Avatar>
                                    <Box sx={{ minWidth: 0 }}>
                                      <Typography
                                        sx={{
                                          color: "#0F2E25",
                                          fontWeight: 900,
                                          whiteSpace: "normal",
                                          overflowWrap: "break-word",
                                        }}
                                        title={team.name}
                                      >
                                        {team.name}
                                      </Typography>
                                      <Typography
                                        sx={{
                                          color: "#55665f",
                                          fontWeight: 700,
                                          fontSize: 13,
                                        }}
                                      >
                                        Captain: {team.captainName}
                                      </Typography>
                                    </Box>
                                  </Stack>
                                  <Stack direction="row" spacing={0.4}>
                                    {isOrganizer && <Tooltip title="Delete team">
                                      <IconButton
                                        size="small"
                                        onClick={() =>
                                          setDeletingTarget({
                                            type: "team",
                                            id: team.id,
                                            name: team.name,
                                          })
                                        }
                                        sx={{
                                          ...ghostIconButtonSx,
                                          width: 34,
                                          height: 34,
                                          color: "#b42318 !important",
                                          borderColor: "rgba(180,35,24,0.28)",
                                        }}
                                      >
                                        <DeleteRounded fontSize="small" />
                                      </IconButton>
                                    </Tooltip>}
                                  </Stack>
                                </Stack>

                                <Box
                                  sx={{
                                    display: "grid",
                                    gridTemplateColumns:
                                      "repeat(5, minmax(0, 1fr))",
                                    gap: 0.8,
                                    my: 1.4,
                                  }}
                                >
                                  {[
                                    ["P", "Played", teamStats.played],
                                    ["W", "Won", teamStats.won],
                                    ["L", "Lost", teamStats.lost],
                                    ["Pts", "Points", teamStats.points],
                                    [
                                      "NRR",
                                      "Net Run Rate",
                                      teamStats.netRunRate.toFixed(2),
                                    ],
                                  ].map(([label, fullLabel, value]) => (
                                    <Tooltip key={label} title={fullLabel}>
                                      <Box
                                        sx={{
                                          p: 0.8,
                                          borderRadius: 1.5,
                                          textAlign: "center",
                                          background: "rgba(11,127,97,0.08)",
                                          cursor: "default",
                                        }}
                                      >
                                        <Typography
                                          sx={{
                                            fontSize: 11,
                                            color: "#55665f",
                                            fontWeight: 800,
                                          }}
                                        >
                                          {label}
                                        </Typography>
                                        <Typography
                                          sx={{
                                            color: "#0F2E25",
                                            fontWeight: 900,
                                          }}
                                        >
                                          {value}
                                        </Typography>
                                      </Box>
                                    </Tooltip>
                                  ))}
                                </Box>

                                {selectedTournamentUsesPlayers ? (
                                  <>
                                    <Typography
                                      sx={{
                                        color: "#55665f",
                                        fontWeight: 800,
                                        mb: 0.8,
                                        fontSize: 13,
                                      }}
                                    >
                                      Players ({teamPlayers.length})
                                    </Typography>
                                    {(captain || viceCaptain) && (
                                      <Stack
                                        direction="row"
                                        spacing={0.6}
                                        flexWrap="wrap"
                                        useFlexGap
                                        sx={{ mb: 0.8 }}
                                      >
                                        {captain && (
                                          <Chip
                                            icon={getPlayerRoleIcon("Captain")}
                                            label={`Captain: ${captain.name}`}
                                            size="small"
                                            sx={{
                                              fontWeight: 850,
                                              bgcolor: "rgba(198,146,20,0.14)",
                                              color: "#8a6200",
                                              border:
                                                "1px solid rgba(198,146,20,0.3)",
                                              "& .MuiChip-icon": {
                                                color: "#8a6200 !important",
                                              },
                                            }}
                                          />
                                        )}
                                        {viceCaptain && (
                                          <Chip
                                            icon={getPlayerRoleIcon(
                                              "Vice Captain",
                                            )}
                                            label={`Vice Captain: ${viceCaptain.name}`}
                                            size="small"
                                            sx={{
                                              fontWeight: 850,
                                              bgcolor: "rgba(27,84,67,0.12)",
                                              color: "#1b5443",
                                              border:
                                                "1px solid rgba(27,84,67,0.3)",
                                              "& .MuiChip-icon": {
                                                color: "#1b5443 !important",
                                              },
                                            }}
                                          />
                                        )}
                                      </Stack>
                                    )}
                                    <Stack
                                      direction="row"
                                      spacing={0.6}
                                      flexWrap="wrap"
                                      useFlexGap
                                    >
                                      {teamPlayers
                                        .filter(
                                          (player) =>
                                            player !== captain &&
                                            player !== viceCaptain,
                                        )
                                        .map((player) => (
                                          <Chip
                                            key={player.id}
                                            icon={getPlayerRoleIcon(
                                              player.role,
                                            )}
                                            label={
                                              player.username
                                                ? `${player.name} @${player.username}`
                                                : player.name
                                            }
                                            size="small"
                                            title={player.role || "Player"}
                                            sx={{
                                              fontWeight: 700,
                                              bgcolor: "rgba(15,46,37,0.05)",
                                            }}
                                          />
                                        ))}
                                    </Stack>
                                  </>
                                ) : (
                                  <Chip
                                    label="Team-only scoring"
                                    size="small"
                                    sx={{ fontWeight: 800 }}
                                  />
                                )}
                              </Box>
                            </Paper>
                          );
                        })}
                      </Box>
                    )}
                  </Box>
                </Collapse>
              </Paper>
            )}
        </Box>
      </Box>
      <Dialog
        open={showCustomFixtureModal}
        onClose={() => setShowCustomFixtureModal(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle
          sx={{
            color: "var(--app-accent-text, #1b5443)",
            fontWeight: 950,
            fontSize: "calc(20px * var(--app-font-scale, 1))",
          }}
        >
          Select custom fixture teams
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Alert
              severity="info"
              sx={{
                borderRadius: 2,
                background:
                  "color-mix(in srgb, var(--app-accent-start, #2f7a62) 10%, #ffffff 90%)",
                color: "var(--app-accent-text, #1b5443)",
                fontWeight: 700,
                border:
                  "1px solid color-mix(in srgb, var(--app-accent-start, #2f7a62) 30%, transparent 70%)",
                "& .MuiAlert-icon": {
                  color: "var(--app-accent-text, #1b5443)",
                },
              }}
            >
              Pick any two registered teams to play a match outside the
              predefined fixture list.
            </Alert>
            <FormControl fullWidth sx={fieldSx}>
              <InputLabel>Team 1</InputLabel>
              <Select
                label="Team 1"
                value={customTeam1Id}
                onChange={(event) => {
                  const nextTeam1Id = event.target.value;
                  setCustomTeam1Id(nextTeam1Id);
                  if (nextTeam1Id === customTeam2Id) {
                    setCustomTeam2Id(
                      selectedTeams.find((team) => team.id !== nextTeam1Id)
                        ?.id || "",
                    );
                  }
                }}
              >
                {selectedTeams.map((team) => (
                  <MenuItem key={team.id} value={team.id}>
                    {team.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth sx={fieldSx}>
              <InputLabel>Team 2</InputLabel>
              <Select
                label="Team 2"
                value={customTeam2Id}
                onChange={(event) => setCustomTeam2Id(event.target.value)}
              >
                {customTeam2Options.map((team) => (
                  <MenuItem key={team.id} value={team.id}>
                    {team.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setShowCustomFixtureModal(false)}
            sx={softButtonSx}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            startIcon={<PlayArrowRounded />}
            disabled={
              !selectedCustomFixtureTeams.team1 ||
              !selectedCustomFixtureTeams.team2 ||
              selectedCustomFixtureTeams.team1.id ===
                selectedCustomFixtureTeams.team2.id
            }
            onClick={handleConfirmCustomFixtureTeams}
            sx={primaryButtonSx}
          >
            Continue
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={Boolean(fixtureToStart)}
        onClose={() => {
          if (!startingMatchId) setFixtureToStart(null);
        }}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle
          sx={{
            color: "var(--app-accent-text, #1b5443)",
            fontWeight: 950,
            fontSize: "calc(20px * var(--app-font-scale, 1))",
          }}
        >
          Toss and batting order
        </DialogTitle>
        <DialogContent>
          {fixtureToStart && (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Alert
                severity="info"
                sx={{
                  borderRadius: 2,
                  background:
                    "color-mix(in srgb, var(--app-accent-start, #2f7a62) 10%, #ffffff 90%)",
                  color: "var(--app-accent-text, #1b5443)",
                  fontWeight: 700,
                  border:
                    "1px solid color-mix(in srgb, var(--app-accent-start, #2f7a62) 30%, transparent 70%)",
                  "& .MuiAlert-icon": {
                    color: "var(--app-accent-text, #1b5443)",
                  },
                }}
              >
                {fixtureToStart.team1.name} vs {fixtureToStart.team2.name}
              </Alert>
              {selectedTournament && (() => {
                const warning = getMatchDateWarning(selectedTournament);
                if (!warning) return null;
                return (
                  <Alert
                    severity="warning"
                    icon={<EventBusyRounded />}
                    action={
                      <Button
                        size="small"
                        disabled={Boolean(startingMatchId)}
                        onClick={() => {
                          setFixtureToStart(null);
                          handleEditTournament(selectedTournament);
                        }}
                        sx={{ ...softButtonSx, minHeight: 32, px: 1.25, fontSize: 12.5, whiteSpace: "nowrap" }}
                      >
                        Change dates
                      </Button>
                    }
                    sx={{
                      borderRadius: 2,
                      alignItems: "center",
                      color: "#5c3d00",
                      background: "linear-gradient(180deg, #fff8e6 0%, #fdf0cc 100%)",
                      border: "1px solid rgba(217,180,90,0.6)",
                      "& .MuiAlert-icon": { color: "#a87300" },
                      "& .MuiAlert-action": { pt: 0 },
                    }}
                  >
                    <Typography sx={{ fontWeight: 900, fontSize: 14.5, color: "#5c3d00" }}>
                      {warning.title}
                    </Typography>
                    <Typography sx={{ fontWeight: 600, fontSize: 13.5, color: "#6b4a00", mt: 0.25 }}>
                      {warning.text}
                    </Typography>
                  </Alert>
                );
              })()}
              {selectedTournamentUsesPlayers && (
                <>
                  {[fixtureToStart.team1, fixtureToStart.team2].map((team) => (
                    <PlayingTeamPicker
                      key={`${fixtureToStart.key}-${team.id}`}
                      team={team}
                      selected={lineups[team.id] ?? []}
                      onChange={(ids) => setLineups((all) => ({ ...all, [team.id]: ids }))}
                      keep={Boolean(keepLineup[team.id])}
                      onKeepChange={isOrganizer ? (keep) => setKeepLineup((all) => ({ ...all, [team.id]: keep })) : undefined}
                    />
                  ))}
                  {lineupsReady &&
                    lineups[fixtureToStart.team1.id]?.length !== lineups[fixtureToStart.team2.id]?.length && (
                      <Alert severity="info" sx={{ borderRadius: 2, fontWeight: 600 }}>
                        The teams have different numbers of players ({lineups[fixtureToStart.team1.id]?.length} v{" "}
                        {lineups[fixtureToStart.team2.id]?.length}). You can still start.
                      </Alert>
                    )}
                </>
              )}
              {/* Same coin-flip toss experience as the casual match flow:
                  team1 flips, team2 calls heads/tails, then the toss winner
                  picks bat or bowl. */}
              {!tossCoinFlipped ? (
                <Box sx={{ textAlign: "center", py: 1 }}>
                  <Box
                    sx={{
                      fontWeight: 700,
                      fontSize: "calc(17px * var(--app-font-scale, 1))",
                      mb: 2,
                    }}
                  >
                    <span style={{ color: "var(--app-accent-start, #2f7a62)" }}>
                      {fixtureToStart.team1.name}
                    </span>{" "}
                    will flip the coin
                    <br />
                    <span style={{ color: "var(--app-accent-text, #1b5443)" }}>
                      {fixtureToStart.team2.name}
                    </span>{" "}
                    will select Heads or Tails
                  </Box>
                  <Box
                    sx={{ flexWrap: "wrap",
                      display: "flex",
                      justifyContent: "center",
                      gap: 2,
                      mb: 2,
                    }}
                  >
                    <Button
                      variant={
                        tossChosenSide === "Heads" ? "contained" : "outlined"
                      }
                      sx={{ ...(tossChosenSide === "Heads" ? boardButtonSx : ghostButtonSx), px: 3 }}
                      onClick={() => setTossChosenSide("Heads")}
                    >
                      Heads
                    </Button>
                    <Button
                      variant={
                        tossChosenSide === "Tails" ? "contained" : "outlined"
                      }
                      sx={{ ...(tossChosenSide === "Tails" ? boardButtonSx : ghostButtonSx), px: 3 }}
                      onClick={() => setTossChosenSide("Tails")}
                    >
                      Tails
                    </Button>
                  </Box>
                  <Box sx={{ display: "flex", justifyContent: "center" }}>
                    <Box
                      onClick={
                        !tossChosenSide || tossCoinAnimating
                          ? undefined
                          : () => handleFixtureCoinFlip()
                      }
                      sx={{
                        borderRadius: "50%",
                        width: 72,
                        height: 72,
                        background: !tossChosenSide
                          ? "radial-gradient(circle, #e0eafc 60%, #bdbdbd 100%)"
                          : "radial-gradient(circle, var(--app-accent-start, #2f7a62) 60%, var(--app-accent-end, #1b5443) 100%)",
                        boxShadow:
                          "0 4px 16px 0 color-mix(in srgb, var(--app-accent-end, #1b5443) 27%, transparent 73%)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 28,
                        color: "#fff",
                        cursor: !tossChosenSide ? "not-allowed" : "pointer",
                        opacity: !tossChosenSide ? 0.5 : 1,
                        userSelect: "none",
                        transition:
                          "background 0.3s, opacity 0.3s, transform 0.9s cubic-bezier(.68,-0.55,.27,1.55)",
                        transform: tossCoinAnimating
                          ? "rotateY(720deg)"
                          : "none",
                      }}
                      title={
                        !tossChosenSide
                          ? "Select Heads or Tails first"
                          : "Click to flip coin"
                      }
                    >
                      🪙
                    </Box>
                  </Box>
                  <Box
                    sx={{
                      fontWeight: 500,
                      fontSize: "calc(14px * var(--app-font-scale, 1))",
                      color: "var(--app-accent-text, #1b5443)",
                      mt: 1,
                    }}
                  >
                    {tossChosenSide
                      ? "Tap the coin to flip"
                      : "Select Heads or Tails to enable coin"}
                  </Box>
                </Box>
              ) : (
                <Box sx={{ textAlign: "center", py: 1 }}>
                  <Box
                    sx={{
                      fontWeight: 700,
                      fontSize: "calc(17px * var(--app-font-scale, 1))",
                      color: "var(--app-accent-text, #1b5443)",
                      mb: 0.5,
                    }}
                  >
                    Coin Flip Result:{" "}
                    <span style={{ color: "var(--app-accent-start, #2f7a62)" }}>
                      {tossCoinResult}
                    </span>
                  </Box>
                  <Box
                    sx={{
                      fontWeight: 600,
                      fontSize: "calc(15px * var(--app-font-scale, 1))",
                      color: "var(--app-accent-text, #1b5443)",
                      mb: 2,
                    }}
                  >
                    {
                      (tossWinnerTeamId === fixtureToStart.team1.id
                        ? fixtureToStart.team1
                        : fixtureToStart.team2
                      ).name
                    }{" "}
                    won the toss!
                  </Box>
                  <Box
                    sx={{ flexWrap: "wrap", display: "flex", justifyContent: "center", gap: 2 }}
                  >
                    <Button
                      variant={
                        tossDecision === "bat" ? "contained" : "outlined"
                      }
                      sx={{ ...(tossDecision === "bat" ? boardButtonSx : ghostButtonSx), px: 3 }}
                      onClick={() => setTossDecision("bat")}
                    >
                      Bat First
                    </Button>
                    <Button
                      variant={
                        tossDecision === "bowl" ? "contained" : "outlined"
                      }
                      sx={{ ...(tossDecision === "bowl" ? boardButtonSx : ghostButtonSx), px: 3 }}
                      onClick={() => setTossDecision("bowl")}
                    >
                      Bowl First
                    </Button>
                  </Box>
                </Box>
              )}
              {tossCoinFlipped && (
                <Box
                  sx={{
                    p: 1.6,
                    borderRadius: 2,
                    background:
                      "linear-gradient(135deg, #ffffff 0%, color-mix(in srgb, var(--app-accent-start, #2f7a62) 12%, #ffffff 88%) 100%)",
                    border: "1.5px solid var(--app-accent-start, #2f7a62)",
                    boxShadow:
                      "0 4px 14px 0 color-mix(in srgb, var(--app-accent-end, #1b5443) 18%, transparent 82%)",
                  }}
                >
                  <Typography
                    sx={{
                      color: "var(--app-accent-text, #1b5443)",
                      opacity: 0.75,
                      fontWeight: 800,
                      fontSize: "calc(13px * var(--app-font-scale, 1))",
                      textTransform: "uppercase",
                      letterSpacing: "0.4px",
                    }}
                  >
                    Batting first
                  </Typography>
                  <Typography
                    sx={{
                      color: "var(--app-accent-text, #1b5443)",
                      fontWeight: 950,
                      fontSize: "calc(17px * var(--app-font-scale, 1))",
                    }}
                  >
                    {(() => {
                      const winner =
                        fixtureToStart.team1.id === tossWinnerTeamId
                          ? fixtureToStart.team1
                          : fixtureToStart.team2;
                      const loser =
                        fixtureToStart.team1.id === tossWinnerTeamId
                          ? fixtureToStart.team2
                          : fixtureToStart.team1;
                      return tossDecision === "bat" ? winner.name : loser.name;
                    })()}
                  </Typography>
                </Box>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setFixtureToStart(null)}
            disabled={Boolean(startingMatchId)}
            sx={softButtonSx}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            startIcon={
              startingMatchId ? (
                <AppSpinner size={18} color="inherit" />
              ) : (
                <PlayArrowRounded />
              )
            }
            disabled={Boolean(startingMatchId) || !tossCoinFlipped || !lineupsReady}
            onClick={handleConfirmStartFixture}
            sx={primaryButtonSx}
          >
            {selectedTournament && getMatchDateWarning(selectedTournament)
              ? "Start anyway"
              : "Start scorer"}
          </Button>
        </DialogActions>
      </Dialog>
      {(() => {
        if (!awardDialog || !selectedTournament) return null;
        const dialogMatch =
          awardDialog.kind === "match"
            ? (selectedTournament.matches ?? []).find((match) => match.id === awardDialog.matchId)
            : undefined;
        const dialogTeams =
          awardDialog.kind === "match"
            ? selectedTeams.filter((team) => team.id === dialogMatch?.team1Id || team.id === dialogMatch?.team2Id)
            : selectedTeams;
        return (
          <AwardPickerDialog
            open
            title={awardDialog.kind === "match" ? "Man of the Match" : "Man of the Tournament"}
            subtitle={
              awardDialog.kind === "match" && dialogMatch && awardDialog.justFinished
                ? `Match finished${dialogMatch.resultText ? `: ${dialogMatch.resultText}` : ""}. Who was the standout player?`
                : awardDialog.kind === "match" && dialogMatch
                ? `${dialogMatch.playoffSlot ? `${playoffLabel(dialogMatch.playoffSlot)} · ` : ""}${dialogMatch.team1Name} vs ${dialogMatch.team2Name}`
                : "Suggested from runs, wickets, catches and Man of the Match awards across the tournament."
            }
            candidates={
              awardDialog.kind === "match"
                ? awards?.matches[awardDialog.matchId] ?? []
                : awards?.manOfTheTournament ?? []
            }
            teams={dialogTeams}
            current={awardDialog.kind === "match" ? dialogMatch?.manOfTheMatch : selectedTournament.manOfTheTournament}
            saving={savingAward}
            resetLabel={awardDialog.kind === "match" ? "Use automatic pick" : "Clear"}
            onSave={(choice) => void handleSaveAward(choice)}
            onClose={() => setAwardDialog(null)}
          />
        );
      })()}
      <ConfirmDialog
        open={Boolean(deletingTarget)}
        title={
          deletingTarget?.type === "tournament"
            ? "Delete tournament?"
            : "Delete team?"
        }
        content={
          deletingTarget
            ? `Delete ${deletingTarget.name}? This action cannot be undone.`
            : "This action cannot be undone."
        }
        cancelText="Cancel"
        confirmText="Delete"
        onClose={() => setDeletingTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
};

export default TournamentDetail;
