import AppSpinner from "../components/AppSpinner";
import React, { useEffect, useRef, useState } from "react";
import { Box as MuiBox } from "@mui/material";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  ButtonBase,
  IconButton,
  Chip,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Menu,
  MenuItem,
  ListItemText,
  Typography,
} from "@mui/material";
import {
  Add,
  ArrowBackRounded,
  CheckRounded,
  ChevronRightRounded,
  CloseSharp,
  DeleteOutline,
  GroupsRounded,
  Remove,
  SportsBaseball,
  SportsCricket,
  SwapVertRounded,
  TrackChangesRounded,
} from "@mui/icons-material";
import MatchFormatPicker from "../components/match/MatchFormatPicker";
import { BALLS_STEP, MAX_BALLS, MAX_OVERS, MIN_BALLS } from "../utils/matchFormats";
import TossDialog from "./TossDialog";
import EarlyLinkBar from "./EarlyLinkBar";
import type { PreMatchDraft } from "../utils/preMatch";
import type { MatchToss, PreMatchToss } from "../types/cricket";
import TeamSizePicker from "./TeamSizePicker";
import { MAX_TEAM_SIZE, MIN_TEAM_SIZE, isTeamSize, lastTeamSizes, rememberTeamSizes, wicketsForSize } from "../utils/teamSize";
import { BOARD } from "../utils/brand";
import { parsePlayerNames } from "../utils/playerNames";
import { useNavigate } from "react-router-dom";
import {
  getStoredAppPreferences,
  setStoredAppPreferences,
} from "../utils/appPreferences";
import AuthService from "../services/AuthService";
import PlayerMatchService from "../services/PlayerMatchService";
import TeamLibraryService from "../services/TeamLibraryService";
import type { SavedPlayerTeam } from "../types/playerTeam";

// Match-setup palette: pavilion green and chalk, matching the app header.
const SETUP = {
  surface: "#F7F5EE",
  field: "#F1EEE4",
  ink: "#1d2b26",
  muted: "#5f6b66",
  line: "rgba(15,46,37,0.12)",
  lineStrong: "rgba(15,46,37,0.28)",
  tint: "rgba(15,46,37,0.06)",
  tintStrong: "rgba(15,46,37,0.12)",
} as const;

// The last match's length: most people play the same one every time.
const LAST_LENGTH_KEY = "csc-last-match-length";
const lastLength = (): { mode?: "overs" | "balls"; overs?: number; balls?: number } => {
  try {
    return JSON.parse(localStorage.getItem(LAST_LENGTH_KEY) || "{}") ?? {};
  } catch {
    return {};
  }
};

type BallType = "tennis" | "leather" | "other";
const BALL_TYPE_KEY = "csc-ball-type";

interface TeamNameModalProps {
  open: boolean;
  requirePlayerRoster?: boolean;
  // Preselects the Overs/Balls toggle when the modal opens (e.g. a user
  // arriving from the "start a match by balls" announcement). Only read
  // once, on mount/open — after that the toggle is fully user-controlled.
  defaultMatchLengthMode?: "overs" | "balls";
  onSubmit: (
    team1: string,
    team2: string,
    overs: number,
    team1Players: string[],
    team2Players: string[],
    playerRosterEnabled: boolean,
    matchLengthMode: "overs" | "balls",
    totalBalls: number,
    /** Record where each scoring shot goes (wagon wheel). */
    shotTracking?: boolean,
    /** Tennis-ball or leather-ball cricket (career stats keep them apart). */
    ballType?: BallType,
    /** Without player names: the wickets that end each team's innings. */
    allOutAt?: Record<string, number>,
    /** Only when the toss was done here. */
    toss?: MatchToss
  ) => void;
  /** The match's link, before the match: missing = not offered. */
  early?: {
    /** The link is out: `onDraft` gets what viewers should see. */
    shared: boolean;
    onShare: (teams: [string, string]) => void;
    onStop: () => void;
    onDraft: (draft: PreMatchDraft) => void;
  };
}

const TeamNameModal: React.FC<TeamNameModalProps> = ({
  open,
  requirePlayerRoster = false,
  defaultMatchLengthMode,
  onSubmit,
  early,
}) => {
  const PREDEFINED_PLAYERS = [
    "Miral",
    "Monik",
    "Rajnikant",
    "Rajani H.",
    "Rajnish",
    "Milan C.",
    "Ashish C.",
    "Bapu",
    "Hardik B.",
    "Jay",
    "Rasik",
    "Sunil",
    "Tushar",
    "Venish",
    "Krishnam",
    "Aata",
    "Rutvik",
    "Anil",
  ];
  const { t } = useTranslation();
  const LOCAL_PLAYERS_KEY = "cricket-team-players";
  const LOCAL_LAST_TEAMS_KEY = "cricket-last-teams";
  const LOCAL_MATCH_STATE_KEY = "cricket-match-state";
  const LOCAL_PLAYER_TOGGLE_KEY = "cricket-players-enabled";
  const MIN_PLAYERS_PER_TEAM = 5;
  const normalizePlayers = (players: string[]) =>
    Array.from(
      new Set(
        players
          .map((p) => p.trim())
          .filter(Boolean)
      )
    );
  const getSavedPlayersMap = (): Record<string, string[]> => {
    try {
      const saved = localStorage.getItem(LOCAL_PLAYERS_KEY);
      return saved ? (JSON.parse(saved) as Record<string, string[]>) : {};
    } catch {
      return {};
    }
  };
  const getSavedTeamNames = (): [string, string] | null => {
    try {
      const savedTeams = localStorage.getItem(LOCAL_LAST_TEAMS_KEY);
      if (savedTeams) {
        const parsed = JSON.parse(savedTeams) as string[];
        if (Array.isArray(parsed) && parsed.length >= 2) {
          const first = parsed[0]?.trim();
          const second = parsed[1]?.trim();
          if (first && second) return [first, second];
        }
      }
    } catch {
      // ignore invalid local data
    }

    try {
      const savedState = localStorage.getItem(LOCAL_MATCH_STATE_KEY);
      if (savedState) {
        const parsed = JSON.parse(savedState) as { teams?: string[] };
        if (Array.isArray(parsed.teams) && parsed.teams.length >= 2) {
          const first = parsed.teams[0]?.trim();
          const second = parsed.teams[1]?.trim();
          if (first && second) return [first, second];
        }
      }
    } catch {
      // ignore invalid local data
    }

    const savedPlayers = getSavedPlayersMap();
    const savedTeamNames = Object.keys(savedPlayers).filter((name) => name.trim());
    if (savedTeamNames.length >= 2) {
      return [savedTeamNames[0], savedTeamNames[1]];
    }
    return null;
  };
  const [team1, setTeam1] = useState("INDIA A");
  const [team2, setTeam2] = useState("INDIA B");
  const [team1Players, setTeam1Players] = useState<string[]>([]);
  const [team2Players, setTeam2Players] = useState<string[]>([]);
  const [playerRosterEnabled, setPlayerRosterEnabled] = useState(false);
  const [playerModalTeam, setPlayerModalTeam] = useState<"team1" | "team2" | null>(
    null
  );
  const [newPlayerName, setNewPlayerName] = useState("");
  const [playerModalError, setPlayerModalError] = useState("");
  const [overs, setOvers] = useState<number>(() => Number(lastLength().overs) || 8);
  const [matchLengthMode, setMatchLengthMode] = useState<"overs" | "balls">(
    () => defaultMatchLengthMode ?? (lastLength().mode === "balls" ? "balls" : "overs")
  );
  const [balls, setBalls] = useState<number>(() => Number(lastLength().balls) || 30);
  const [shotTracking, setShotTracking] = useState(false);
  // Without player names: how many play in each team (all out).
  const [teamSizes, setTeamSizes] = useState<[number, number]>(lastTeamSizes);
  const [separateSizes, setSeparateSizes] = useState(() => teamSizes[0] !== teamSizes[1]);
  // Remembered between matches: most people always play the same ball.
  const [ballType, setBallType] = useState<BallType>(() => {
    try {
      const saved = localStorage.getItem(BALL_TYPE_KEY);
      return saved === "leather" || saved === "other" ? saved : "tennis";
    } catch {
      return "tennis";
    }
  });
  const chooseBallType = (value: BallType) => {
    setBallType(value);
    try {
      localStorage.setItem(BALL_TYPE_KEY, value);
    } catch {
      // ignore storage failures
    }
  };
  const [error, setError] = useState("");
  const [tossOpen, setTossOpen] = useState(false);
  const [tossStage, setTossStage] = useState<PreMatchToss | undefined>(undefined);
  // 1 = teams, 2 = players, 3 = length and start; 0 = "How it works" (only when asked for)
  const [step, setStep] = useState(1);
  const addPlayerInputRef = useRef<HTMLInputElement | null>(null);
  const showPredefinedPlayers = getStoredAppPreferences().predefinedPlayersEnabled;
  // Single player mode (moved here from App Preferences): lets the last
  // batter keep batting alone with a dummy partner. Saved as an app-wide
  // preference, so the scorer picks it up for this and later matches.
  const [singlePlayerMode, setSinglePlayerMode] = useState(
    () => getStoredAppPreferences().singlePlayerModeEnabled,
  );
  const handleSinglePlayerModeToggle = (enabled: boolean) => {
    setSinglePlayerMode(enabled);
    setStoredAppPreferences({
      ...getStoredAppPreferences(),
      singlePlayerModeEnabled: enabled,
    });
  };

  // Logged-in users can pick one of their saved "My Teams" rosters straight
  // from the roster card instead of typing/adding players one by one.
  const [savedTeams, setSavedTeams] = useState<SavedPlayerTeam[]>([]);
  const [savedTeamsStatus, setSavedTeamsStatus] = useState<
    "idle" | "loading" | "loaded" | "error"
  >("idle");
  const [teamPicker, setTeamPicker] = useState<{
    team: "team1" | "team2";
    anchorEl: HTMLElement;
  } | null>(null);
  // "My Teams" can be opened with "Add players" off, so load the list then too.
  const needSavedTeams = playerRosterEnabled || Boolean(teamPicker);
  // Set right after applying a saved team so the name-keyed auto-load effect
  // below doesn't immediately overwrite the roster we just picked.
  const skipNextAutoLoadRef = useRef(false);

  useEffect(() => {
    if (!open || !needSavedTeams || !AuthService.isLoggedIn()) return;
    let cancelled = false;
    setSavedTeamsStatus("loading");
    TeamLibraryService.getTeams()
      .then((teams) => {
        if (cancelled) return;
        setSavedTeams(teams);
        setSavedTeamsStatus("loaded");
      })
      .catch(() => {
        if (cancelled) return;
        setSavedTeamsStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [open, needSavedTeams]);

  useEffect(() => {
    if (!playerModalTeam) return;
    const timer = window.setTimeout(() => {
      addPlayerInputRef.current?.focus();
    }, 140);
    return () => window.clearTimeout(timer);
  }, [playerModalTeam]);

  useEffect(() => {
    if (open) {
      setStep(1);
      const savedToggle = localStorage.getItem(LOCAL_PLAYER_TOGGLE_KEY);
      const savedTeamNames = getSavedTeamNames();
      if (savedTeamNames) {
        setTeam1(savedTeamNames[0]);
        setTeam2(savedTeamNames[1]);
      }
      if (savedToggle !== null) {
        setPlayerRosterEnabled(savedToggle === "true");
      } else {
        setPlayerRosterEnabled(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const savedPlayers = getSavedPlayersMap();
    setTeam1Players(normalizePlayers(savedPlayers[team1] ?? []));
    setTeam2Players(normalizePlayers(savedPlayers[team2] ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, team1, team2]);

  useEffect(() => {
    if (!open || !playerRosterEnabled || !AuthService.isLoggedIn()) return;
    if (skipNextAutoLoadRef.current) {
      // A saved team was just explicitly applied for one of the sides --
      // don't let this name-keyed auto-load race in and overwrite it.
      skipNextAutoLoadRef.current = false;
      return;
    }
    const teamsToLoad = [team1.trim(), team2.trim()].filter(Boolean);
    if (!teamsToLoad.length) return;

    let cancelled = false;
    const debounceTimer = window.setTimeout(() => {
      PlayerMatchService.getPlayers(teamsToLoad)
        .then((playersByTeam) => {
          if (cancelled) return;
          const nextTeam1Players = normalizePlayers(playersByTeam[team1] ?? []);
          const nextTeam2Players = normalizePlayers(playersByTeam[team2] ?? []);
          if (nextTeam1Players.length) setTeam1Players(nextTeam1Players);
          if (nextTeam2Players.length) setTeam2Players(nextTeam2Players);
        })
        .catch(() => {
          // Keep setup usable if the saved player API is unavailable.
        });
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(debounceTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, playerRosterEnabled, team1, team2]);

  const handleNextFromTip = () => {
    setStep(1);
  };

  const navigate = useNavigate();
  /** What is still wrong on one step, or "" when it is fine. */
  const stepProblem = (which: number): string => {
    if (which === 1) {
      if (!team1.trim() || !team2.trim()) return t("Please enter both team names.");
      // Players and scores are kept by team name.
      if (team1.trim().toLowerCase() === team2.trim().toLowerCase()) {
        return t("Give the two teams different names.");
      }
    }
    if (which === 2 && playerRosterEnabled) {
      if (
        normalizePlayers(team1Players).length < MIN_PLAYERS_PER_TEAM ||
        normalizePlayers(team2Players).length < MIN_PLAYERS_PER_TEAM
      ) {
        return t("Please add at least {{count}} players for each team.", { count: MIN_PLAYERS_PER_TEAM });
      }
    }
    if (which === 2 && !playerRosterEnabled && !teamSizes.every(isTeamSize)) {
      return t("Each team needs {{min}} to {{max}} players.", { min: MIN_TEAM_SIZE, max: MAX_TEAM_SIZE });
    }
    if (which === 3) {
      if (matchLengthMode === "balls") {
        if (!balls || balls < MIN_BALLS || balls > MAX_BALLS || balls % BALLS_STEP !== 0) {
          return t("Please enter a valid number of balls ({{min}}-{{max}}, in steps of {{step}}).", {
            min: MIN_BALLS,
            max: MAX_BALLS,
            step: BALLS_STEP,
          });
        }
      } else if (!overs || overs < 1 || overs > MAX_OVERS) {
        return t("Please enter a valid number of overs (1-100).");
      }
    }
    return "";
  };

  /** Checks steps 1 to `last`; stops on the first one with a problem and shows it. */
  const stepsAreFine = (last: number) => {
    for (let which = 1; which <= last; which += 1) {
      const problem = stepProblem(which);
      if (problem) {
        setStep(which);
        setError(problem);
        return false;
      }
    }
    setError("");
    return true;
  };

  /** Going back is always allowed; going forward only past finished steps. */
  const goToStep = (target: number) => {
    if (target <= step) {
      setError("");
      setStep(target);
    } else if (stepsAreFine(target - 1)) {
      setStep(target);
    }
  };

  // A message goes away as soon as something is changed.
  useEffect(() => {
    setError("");
  }, [team1, team2, team1Players, team2Players, playerRosterEnabled, teamSizes, matchLengthMode, overs, balls]);

  // The link is out: viewers see what is filled in here, and the toss as it
  // happens. Kept on this phone too, for when the page is opened again.
  const earlyShared = Boolean(early?.shared);
  const onDraftRef = useRef(early?.onDraft);
  onDraftRef.current = early?.onDraft;
  useEffect(() => {
    if (!open || !earlyShared) return undefined;
    const names: [string, string] = [team1.trim(), team2.trim()];
    if (!names[0] || !names[1] || names[0].toLowerCase() === names[1].toLowerCase()) return undefined;
    const players = playerRosterEnabled
      ? { [names[0]]: normalizePlayers(team1Players), [names[1]]: normalizePlayers(team2Players) }
      : undefined;
    // Typing goes out when it pauses, the toss at once.
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(LOCAL_LAST_TEAMS_KEY, JSON.stringify(names));
        const filled = Object.entries(players ?? {}).filter(([, list]) => list.length);
        if (filled.length) {
          localStorage.setItem(LOCAL_PLAYERS_KEY, JSON.stringify({ ...getSavedPlayersMap(), ...Object.fromEntries(filled) }));
        }
      } catch {
        // ignore storage failures
      }
      onDraftRef.current?.({
        teams: names,
        overs: matchLengthMode === "balls" ? Math.ceil((balls || 0) / 5) : overs || 0,
        matchLengthMode,
        totalBalls: matchLengthMode === "balls" ? balls || 0 : (overs || 0) * 6,
        ballType,
        players,
        toss: tossStage,
      });
    }, tossStage ? 0 : 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, earlyShared, team1, team2, team1Players, team2Players, playerRosterEnabled, matchLengthMode, overs, balls, ballType, tossStage]);

  const validateSetup = () => {
    if (!stepsAreFine(3)) return null;
    const nextTeam1Players = normalizePlayers(team1Players);
    const nextTeam2Players = normalizePlayers(team2Players);
    const totalBalls = matchLengthMode === "balls" ? balls : overs * 6;
    return {
      team1Name: team1.trim(),
      team2Name: team2.trim(),
      oversCount: matchLengthMode === "balls" ? Math.ceil(balls / 5) : overs,
      matchLengthMode,
      totalBalls,
      nextTeam1Players,
      nextTeam2Players,
      allOutAt: playerRosterEnabled
        ? undefined
        : {
            [team1.trim()]: wicketsForSize(teamSizes[0], singlePlayerMode),
            [team2.trim()]: wicketsForSize(teamSizes[1], singlePlayerMode),
          },
    };
  };

  const saveSetup = (
    team1Name: string,
    team2Name: string,
    nextTeam1Players: string[],
    nextTeam2Players: string[]
  ) => {
    if (playerRosterEnabled) {
      const map = getSavedPlayersMap();
      map[team1Name] = nextTeam1Players;
      map[team2Name] = nextTeam2Players;
      localStorage.setItem(LOCAL_PLAYERS_KEY, JSON.stringify(map));
    }
    localStorage.setItem(
      LOCAL_LAST_TEAMS_KEY,
      JSON.stringify([team1Name, team2Name])
    );
    if (!playerRosterEnabled) rememberTeamSizes(teamSizes);
    localStorage.setItem(LAST_LENGTH_KEY, JSON.stringify({ mode: matchLengthMode, overs, balls }));
    if (playerRosterEnabled && AuthService.isLoggedIn()) {
      PlayerMatchService.savePlayers({
        [team1Name]: nextTeam1Players,
        [team2Name]: nextTeam2Players,
      }).catch(() => {
        // Local setup is already saved; backend sync can retry next edit.
      });
    }
  };

  const handleSubmit = () => {
    const setup = validateSetup();
    if (!setup) return;
    saveSetup(
      setup.team1Name,
      setup.team2Name,
      setup.nextTeam1Players,
      setup.nextTeam2Players
    );
    onSubmit(
      setup.team1Name,
      setup.team2Name,
      setup.oversCount,
      playerRosterEnabled ? setup.nextTeam1Players : [],
      playerRosterEnabled ? setup.nextTeam2Players : [],
      playerRosterEnabled,
      setup.matchLengthMode,
      setup.totalBalls,
      playerRosterEnabled && shotTracking,
      ballType,
      setup.allOutAt
    );
  };

  const handleTossDone = (tossTeam: string, choice: "bat" | "ball") => {
    const setup = validateSetup();
    if (!setup) {
      setTossOpen(false);
      return;
    }
    saveSetup(
      setup.team1Name,
      setup.team2Name,
      setup.nextTeam1Players,
      setup.nextTeam2Players
    );
    const toss = { winner: tossTeam, decision: choice === "bat" ? "bat" : "bowl" } as const;
    // If tossTeam chooses to bat, they are team1, else swap order
    if (choice === "bat") {
      onSubmit(
        tossTeam,
        tossTeam === setup.team1Name ? setup.team2Name : setup.team1Name,
        setup.oversCount,
        tossTeam === setup.team1Name
          ? setup.nextTeam1Players
          : setup.nextTeam2Players,
        tossTeam === setup.team1Name
          ? setup.nextTeam2Players
          : setup.nextTeam1Players,
        playerRosterEnabled,
        setup.matchLengthMode,
        setup.totalBalls,
        playerRosterEnabled && shotTracking,
        ballType,
        setup.allOutAt,
        toss
      );
    } else {
      // tossTeam bowls, other team bats first
      onSubmit(
        tossTeam === setup.team1Name ? setup.team2Name : setup.team1Name,
        tossTeam,
        setup.oversCount,
        tossTeam === setup.team1Name
          ? setup.nextTeam2Players
          : setup.nextTeam1Players,
        tossTeam === setup.team1Name
          ? setup.nextTeam1Players
          : setup.nextTeam2Players,
        playerRosterEnabled,
        setup.matchLengthMode,
        setup.totalBalls,
        playerRosterEnabled && shotTracking,
        ballType,
        setup.allOutAt,
        toss
      );
    }
  };

  const currentModalPlayers = playerModalTeam === "team1" ? team1Players : team2Players;
  const setCurrentModalPlayers =
    playerModalTeam === "team1" ? setTeam1Players : setTeam2Players;
  const otherTeamPlayers = playerModalTeam === "team1" ? team2Players : team1Players;

  /** One name, or many at once (commas, or a list pasted from a chat). */
  const addNames = (text: string) => {
    const names = parsePlayerNames(text);
    if (!names.length) {
      setPlayerModalError(t("Player name is required."));
      return;
    }
    const taken = new Set([...currentModalPlayers, ...otherTeamPlayers].map((p) => p.toLowerCase()));
    const fresh = names.filter((name) => !taken.has(name.toLowerCase()));
    const skipped = names.filter((name) => taken.has(name.toLowerCase()));
    if (fresh.length) setCurrentModalPlayers((prev: string[]) => normalizePlayers([...prev, ...fresh]));
    setNewPlayerName("");
    setPlayerModalError(skipped.length ? t("Already in a team: {{names}}", { names: skipped.join(", ") }) : "");
    window.setTimeout(() => {
      addPlayerInputRef.current?.focus();
    }, 0);
  };
  const handleAddPlayerFromModal = () => addNames(newPlayerName);

  /** Team 1 bats first, so swapping the teams swaps who bats. */
  const swapTeams = () => {
    const map = getSavedPlayersMap();
    // The lists below are looked up by team name: keep what is on screen now.
    if (team1Players.length) map[team1] = team1Players;
    if (team2Players.length) map[team2] = team2Players;
    localStorage.setItem(LOCAL_PLAYERS_KEY, JSON.stringify(map));
    skipNextAutoLoadRef.current = true;
    setTeam1(team2);
    setTeam2(team1);
    setTeamSizes(([first, second]) => [second, first]);
  };

  const handleRemovePlayerFromModal = (player: string) => {
    setCurrentModalPlayers((prev: string[]) => prev.filter((p) => p !== player));
  };

  const handleTogglePredefinedPlayer = (player: string) => {
    const alreadyInCurrent = currentModalPlayers.some(
      (p) => p.toLowerCase() === player.toLowerCase()
    );
    if (alreadyInCurrent) {
      setCurrentModalPlayers((prev: string[]) =>
        prev.filter((p) => p.toLowerCase() !== player.toLowerCase())
      );
      setPlayerModalError("");
      return;
    }
    const existsInOtherTeam = otherTeamPlayers.some(
      (p) => p.toLowerCase() === player.toLowerCase()
    );
    if (existsInOtherTeam) {
      setPlayerModalError(
        t("Player already selected in the other team.")
      );
      return;
    }
    setCurrentModalPlayers((prev: string[]) => normalizePlayers([...prev, player]));
    setPlayerModalError("");
  };

  const handlePlayerRosterToggle = (enabled: boolean) => {
    setPlayerRosterEnabled(enabled);
    setError("");
    localStorage.setItem(LOCAL_PLAYER_TOGGLE_KEY, String(enabled));
    if (!enabled) {
      setPlayerModalTeam(null);
      setPlayerModalError("");
    }
  };

  const openPlayersModal = (team: "team1" | "team2") => {
    setPlayerModalTeam(team);
    setNewPlayerName("");
    setPlayerModalError("");
  };

  const openTeamPicker = (
    team: "team1" | "team2",
    anchorEl: HTMLElement,
  ) => {
    setTeamPicker({ team, anchorEl });
  };

  const closeTeamPicker = () => setTeamPicker(null);

  const applySavedTeam = (team: "team1" | "team2", savedTeam: SavedPlayerTeam) => {
    const players = normalizePlayers(
      savedTeam.players.map((player) => player.name),
    );
    // Persist under the saved team's name first so the name-keyed local
    // roster lookup (which fires as soon as team1/team2 changes below)
    // reads back exactly this roster instead of an empty one.
    const map = getSavedPlayersMap();
    map[savedTeam.name] = players;
    localStorage.setItem(LOCAL_PLAYERS_KEY, JSON.stringify(map));
    skipNextAutoLoadRef.current = true;

    if (team === "team1") {
      setTeam1(savedTeam.name);
      setTeam1Players(players);
    } else {
      setTeam2(savedTeam.name);
      setTeam2Players(players);
    }
    if (players.length && !playerRosterEnabled) handlePlayerRosterToggle(true);
    closeTeamPicker();
  };

  /** The whole line opens the player list; every name is shown. */
  const renderTeamPlayersRow = (teamKey: "team1" | "team2", players: string[]) => {
    const missing = players.length < MIN_PLAYERS_PER_TEAM;
    return (
      <ButtonBase
        data-ga-click={`open_${teamKey}_players_modal`}
        onClick={() => openPlayersModal(teamKey)}
        sx={{
          mt: 1,
          width: "100%",
          minHeight: 48,
          px: 1.5,
          py: 1,
          gap: 1,
          justifyContent: "flex-start",
          textAlign: "left",
          fontFamily: "inherit",
          borderRadius: 2,
          color: SETUP.ink,
          border: `1px ${missing ? "dashed" : "solid"} ${missing ? SETUP.lineStrong : SETUP.line}`,
          "&:hover": { background: SETUP.tint },
          "&:focus-visible": { outline: `2px solid ${BOARD.green}`, outlineOffset: 2 },
        }}
      >
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          <Box component="span" sx={{ display: "block", fontWeight: 800, fontSize: "calc(13.5px * var(--app-font-scale, 1))" }}>
            {missing
              ? t("{{count}} of {{min}} players needed", { count: players.length, min: MIN_PLAYERS_PER_TEAM })
              : t("{{count}} players", { count: players.length })}
          </Box>
          {players.length > 0 && (
            <Box
              component="span"
              sx={{
                display: "block",
                mt: 0.25,
                fontWeight: 500,
                fontSize: "calc(13px * var(--app-font-scale, 1))",
                lineHeight: 1.45,
                color: SETUP.muted,
                overflowWrap: "anywhere",
              }}
            >
              {players.join(", ")}
            </Box>
          )}
        </Box>
        <Box
          component="span"
          sx={{ flex: "none", display: "flex", alignItems: "center", fontWeight: 800, fontSize: "calc(13px * var(--app-font-scale, 1))", color: BOARD.green }}
        >
          {players.length ? t("Edit") : t("Add")}
          <ChevronRightRounded sx={{ fontSize: 20 }} />
        </Box>
      </ButtonBase>
    );
  };

  const renderTeam = (
    teamKey: "team1" | "team2",
    value: string,
    setValue: (value: string) => void,
    players: string[],
  ) => {
    const isFirst = teamKey === "team1";
    const inputId = isFirst ? "team1-name" : "team2-name";
    const RoleIcon = isFirst ? SportsCricket : SportsBaseball;
    return (
      <Box sx={{ minWidth: 0, px: { xs: 1.5, sm: 2 }, pt: 1.5, pb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.75, minHeight: 40 }}>
          <Box
            component="label"
            htmlFor={inputId}
            sx={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              alignItems: "center",
              gap: 1,
              fontSize: "calc(14px * var(--app-font-scale, 1))",
              fontWeight: 800,
              color: SETUP.ink,
            }}
          >
            <Box
              component="span"
              aria-hidden
              sx={{
                width: 28,
                height: 28,
                flex: "none",
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                color: isFirst ? BOARD.green : SETUP.muted,
                background: isFirst ? BOARD.goldLight : SETUP.field,
              }}
            >
              <RoleIcon sx={{ fontSize: 17 }} />
            </Box>
            {isFirst ? t("Batting first") : t("Bowling first")}
          </Box>
          {requirePlayerRoster && AuthService.isLoggedIn() && (
            <Button
              data-ga-click={`open_${teamKey}_saved_teams`}
              onClick={(event) => openTeamPicker(teamKey, event.currentTarget)}
              aria-label={t("Use a saved team")}
              startIcon={<GroupsRounded />}
              sx={{
                flex: "none",
                minWidth: 0,
                minHeight: { xs: 36, sm: 40 },
                px: 1.25,
                mr: -1,
                borderRadius: 999,
                textTransform: "none",
                whiteSpace: "nowrap",
                fontWeight: 800,
                fontSize: "calc(13px * var(--app-font-scale, 1))",
                color: BOARD.green,
                "& .MuiButton-startIcon": { mr: 0.6, ml: 0 },
                "&:hover": { background: SETUP.tint },
              }}
            >
              {t("My Teams")}
            </Button>
          )}
        </Box>
        <TextField
          id={inputId}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          fullWidth
          size="small"
          placeholder={isFirst ? t("INDIA A") : t("INDIA B")}
          inputProps={{
            maxLength: 24,
            style: {
              fontWeight: 800,
              fontSize: "calc(17px * var(--app-font-scale, 1))",
            },
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              borderRadius: 2,
              background: SETUP.field,
              "& fieldset": { borderColor: "transparent" },
              "&:hover fieldset": { borderColor: SETUP.line },
              "&.Mui-focused fieldset": { borderColor: BOARD.green, borderWidth: 1.5 },
            },
            "& input": { py: 1.35 },
          }}
        />
      </Box>
    );
  };

  const lengthValue = matchLengthMode === "balls" ? balls : overs;
  const lengthMin = matchLengthMode === "balls" ? MIN_BALLS : 1;
  const lengthMax = matchLengthMode === "balls" ? MAX_BALLS : MAX_OVERS;
  const lengthStep = matchLengthMode === "balls" ? BALLS_STEP : 1;
  const setLengthValue = (value: number) => {
    if (matchLengthMode === "balls") setBalls(value);
    else setOvers(value);
  };
  const stepLength = (direction: 1 | -1) => {
    const current = Number(lengthValue) || 0;
    const next = Math.min(
      lengthMax,
      Math.max(lengthMin, current + direction * lengthStep),
    );
    setLengthValue(next);
  };
  const sectionLabelSx = {
    fontSize: "calc(13px * var(--app-font-scale, 1))",
    fontWeight: 800,
    color: SETUP.ink,
  } as const;
  const stepButtonSx = {
    width: { xs: 38, sm: 44 },
    height: { xs: 38, sm: 44 },
    borderRadius: 2,
    background: "#fff",
    border: `1px solid ${SETUP.line}`,
    color: BOARD.green,
    "&:hover": { background: SETUP.tint },
    "&.Mui-disabled": { opacity: 0.4 },
  } as const;

  // Hide any saved team that's already assigned to either side, so the same
  // team can't be picked twice (and a slot's own dropdown doesn't list the
  // team it's already set to).
  const usedSavedTeamNames = new Set(
    [team1, team2].map((name) => name.trim().toLowerCase()).filter(Boolean),
  );
  const selectableSavedTeams = savedTeams.filter(
    (savedTeam) => !usedSavedTeamNames.has(savedTeam.name.trim().toLowerCase()),
  );

  return (
    <Dialog
      open={open}
      disableScrollLock
      disableEscapeKeyDown
      PaperProps={{ className: "match-setup-paper" }}
      sx={{
        "& .MuiDialog-paper": {
          borderRadius: 4,
          overflow: "hidden",
          background: SETUP.surface,
          boxShadow: "0 24px 60px rgba(10,31,26,0.28)",
          width: { xs: "calc(100vw - 16px)", sm: 560 },
          maxWidth: "calc(100vw - 16px)",
          maxHeight: "calc(100% - 16px)", // inside the safe-area padding of .MuiDialog-container
          boxSizing: "border-box",
          margin: "8px",
          overflowX: "hidden",
        },
      }}
    >
      <DialogTitle
        sx={{
          position: "relative",
          px: 2.25,
          pt: 2,
          pb: 1.75,
          pr: 7,
          color: BOARD.chalk,
          background: `radial-gradient(120% 140% at 0% 0%, #1a4638 0%, ${BOARD.green} 55%, ${BOARD.greenDeep} 100%)`,
          borderBottom: `3px solid ${BOARD.gold}`,
        }}
      >
        <Box
          component="span"
          sx={{
            display: "block",
            fontWeight: 900,
            fontSize: "calc(20px * var(--app-font-scale, 1))",
            lineHeight: 1.2,
          }}
        >
          {t("New match")}
        </Box>
        <Box
          component="span"
          className="modal-subtitle"
          sx={{
            display: "block",
            mt: 0.4,
            fontWeight: 600,
            fontSize: "calc(13px * var(--app-font-scale, 1))",
            color: "rgba(237,233,220,0.72)",
          }}
        >
          {step === 0
            ? t("How it works")
            : step === 1
              ? t("Who is playing, and who bats first?")
              : step === 2
                ? t("Who is in each team?")
                : t("Pick the length and start scoring.")}
        </Box>
        <IconButton
          data-ga-click="team_modal_close_to_home"
          aria-label="close"
          onClick={() => navigate("/")}
          sx={{
            position: "absolute",
            top: 12,
            right: 12,
            width: 36,
            height: 36,
            color: BOARD.chalk,
            background: "rgba(237,233,220,0.1)",
            border: "1px solid rgba(237,233,220,0.22)",
            "&:hover": { background: "rgba(237,233,220,0.2)" },
          }}
        >
          <CloseSharp fontSize="small" />
        </IconButton>
      </DialogTitle>
      {step > 0 && (
        <Box
          component="nav"
          aria-label={t("Steps")}
          sx={{
            flex: "none",
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            background: "#fff",
            borderBottom: `1px solid ${SETUP.line}`,
          }}
        >
          {[t("Teams"), t("Players"), t("Match")].map((label, index) => {
            const number = index + 1;
            const current = number === step;
            const done = number < step;
            return (
              <ButtonBase
                key={number}
                data-ga-click={`match_setup_step_${number}`}
                aria-current={current ? "step" : undefined}
                onClick={() => goToStep(number)}
                sx={{
                  minHeight: 52,
                  px: 0.5,
                  gap: 0.75,
                  fontFamily: "inherit",
                  fontWeight: 800,
                  fontSize: "calc(14px * var(--app-font-scale, 1))",
                  color: current || done ? BOARD.green : SETUP.muted,
                  boxShadow: current ? `inset 0 -3px 0 ${BOARD.green}` : "none",
                  "&:hover": { background: SETUP.tint },
                  "&:focus-visible": { outline: `2px solid ${BOARD.green}`, outlineOffset: -3 },
                }}
              >
                <Box
                  component="span"
                  aria-hidden
                  sx={{
                    width: 24,
                    height: 24,
                    flex: "none",
                    borderRadius: "50%",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 13,
                    color: current ? "#fff" : done ? BOARD.green : SETUP.muted,
                    background: current ? BOARD.green : done ? BOARD.goldLight : SETUP.field,
                  }}
                >
                  {done ? <CheckRounded sx={{ fontSize: 17 }} /> : number}
                </Box>
                {label}
              </ButtonBase>
            );
          })}
        </Box>
      )}
      <DialogContent
        // A new step starts at its top.
        key={step}
        sx={{
          // Keeps the window about the same height from step to step.
          minHeight: "min(430px, 50dvh)",
          px: { xs: 1.5, sm: 2.25 },
          pt: "16px !important",
          pb: 1.5,
          overflowY: "auto",
          // Never scroll sideways: when the vertical scrollbar appears it
          // eats ~15px of width, which was enough to push the cards a few
          // pixels past the edge and add a horizontal scrollbar too.
          overflowX: "hidden",
          // Keep the vertical scrollbar slim (desktop browsers) so it
          // doesn't crowd the cards; touch devices use overlay bars anyway.
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(15,46,37,0.25) transparent",
          "&::-webkit-scrollbar": { width: 6, height: 0 },
          "&::-webkit-scrollbar-thumb": { background: "rgba(15,46,37,0.25)", borderRadius: 3 },
          "&::-webkit-scrollbar-track": { background: "transparent" },
          "& > *": { minWidth: 0, maxWidth: "100%" },
        }}
      >
        {/* Stepper: Step 0 = Tip, Step 1 = Form */}
        {step === 0 ? (
          <MuiBox
            sx={{
              p: { xs: 1.5, sm: 1.75 },
              background: "#fff",
              borderRadius: 3,
              border: `1px solid ${SETUP.line}`,
              color: SETUP.ink,
              position: "relative",
            }}
          >
            <Box sx={{ mb: 1 }}>
              <strong>{t("How to Set Up Your Cricket Match:")}</strong>
              <ul style={{ margin: "8px 0 0 16px", padding: 0, fontSize: "calc(15px * var(--app-font-scale, 1) * var(--app-text-fit, 1))" }}>
                <li>{t("Enter unique team names for both sides.")}</li>
                <li>{t("Choose the match length — by overs (1-100) or by a fixed number of balls.")}</li>
                <li>{t("Optionally, use the toss feature to decide who bats or bowls first.")}</li>
                <li>{t('Click "Start Match" to begin scoring live.')}</li>
              </ul>
            </Box>
            <Box sx={{ mb: 1 }}>
              <strong>{t("Cricket Match FAQ:")}</strong>
              <ul style={{ margin: "8px 0 0 16px", padding: 0, fontSize: "calc(15px * var(--app-font-scale, 1) * var(--app-text-fit, 1))" }}>
                <li><b>{t("What is an over?")}</b> {t("An over consists of 6 legal balls bowled by one bowler.")}</li>
                <li><b>{t("How do I score runs?")}</b> {t("Use the scoring keypad to add runs, wickets, and extras ball-by-ball.")}</li>
                <li><b>{t("Can I share my match?")}</b> {t("Yes! Share the link before the match: everyone sees the teams, the toss and then every ball.")}</li>
                <li><b>{t("Is my data private?")}</b> {t("Your scores are only visible to those with your match link.")}</li>
              </ul>
            </Box>
            <Box sx={{ color: SETUP.muted, fontWeight: 500, fontSize: "calc(15px * var(--app-font-scale, 1))", mb: 2 }}>
              {t("Need help?")} {t("Contact")} <a href="mailto:gotimonik1@gmail.com">gotimonik1@gmail.com</a> {t("or")} <a href="tel:+918128313138">+91 8128313138</a>.
            </Box>
            <Button
              data-ga-click="team_setup_next"
              className="match-setup-next"
              variant="contained"
              color="primary"
              onClick={handleNextFromTip}
              disableElevation
              sx={{ width: "100%", height: { xs: 42, sm: 48 }, fontWeight: 900, textTransform: "none", borderRadius: 2.5, fontSize: "calc(15px * var(--app-font-scale, 1))", background: BOARD.green, color: BOARD.chalk, mt: 1, "&:hover": { background: BOARD.greenDeep } }}
            >
              {t("Back to the match")}
            </Button>
          </MuiBox>
        ) : step === 1 ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.25 }}>
            <Box>
              <Box
                sx={{
                  borderRadius: 3,
                  background: "#fff",
                  border: `1px solid ${SETUP.line}`,
                  boxShadow: "0 1px 2px rgba(15,46,37,0.06)",
                }}
              >
                {renderTeam("team1", team1, setTeam1, team1Players)}
                {/* Swap sits on the line between the two teams. */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    my: -1,
                    "&::before, &::after": { content: '""', flex: 1, borderTop: `1px solid ${SETUP.line}` },
                  }}
                >
                  <Button
                    data-ga-click="swap_batting_first"
                    onClick={swapTeams}
                    aria-label={t("Swap who bats first")}
                    startIcon={<SwapVertRounded />}
                    sx={{
                      minWidth: 0,
                      minHeight: { xs: 36, sm: 40 },
                      px: 2,
                      borderRadius: 999,
                      textTransform: "none",
                      fontWeight: 800,
                      fontSize: "calc(13.5px * var(--app-font-scale, 1))",
                      color: BOARD.green,
                      background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
                      "& .MuiButton-startIcon": { mr: 0.5, ml: 0 },
                      "&:hover": { background: BOARD.gold },
                    }}
                  >
                    {t("Swap")}
                  </Button>
                </Box>
                {renderTeam("team2", team2, setTeam2, team2Players)}
              </Box>
            </Box>

            <Button
              data-ga-click="match_setup_how_it_works"
              onClick={() => setStep(0)}
              sx={{ alignSelf: "center", minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: BOARD.green, textDecoration: "underline" }}
            >
              {t("New here? See how it works")}
            </Button>
          </Box>
        ) : step === 2 ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.25 }}>
            {requirePlayerRoster && (
              <Box
                component="label"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  p: 1.25,
                  pl: 1.5,
                  borderRadius: 3,
                  cursor: "pointer",
                  background: playerRosterEnabled ? SETUP.tint : "#fff",
                  border: `1px solid ${playerRosterEnabled ? SETUP.tintStrong : SETUP.line}`,
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ ...sectionLabelSx }}>{t("Add players")}</Box>
                  <Box
                    sx={{
                      mt: 0.25,
                      fontSize: "calc(12px * var(--app-font-scale, 1))",
                      fontWeight: 600,
                      color: SETUP.muted,
                      lineHeight: 1.35,
                    }}
                  >
                    {playerRosterEnabled
                      ? t("Minimum {{count}} players per team.", {
                          count: MIN_PLAYERS_PER_TEAM,
                        })
                      : t("Optional. Track each player's runs and wickets.")}
                  </Box>
                </Box>
                <Switch
                  checked={playerRosterEnabled}
                  onChange={(event) => {
                    handlePlayerRosterToggle(event.target.checked);
                  }}
                  inputProps={{ "aria-label": t("Add players") }}
                  sx={{
                    "& .MuiSwitch-switchBase.Mui-checked": { color: BOARD.green },
                    "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                      backgroundColor: BOARD.green,
                      opacity: 0.55,
                    },
                  }}
                />
              </Box>
            )}
            {requirePlayerRoster && playerRosterEnabled && (
              <Box
                sx={{
                  px: { xs: 1.5, sm: 2 },
                  borderRadius: 3,
                  background: "#fff",
                  border: `1px solid ${SETUP.line}`,
                  boxShadow: "0 1px 2px rgba(15,46,37,0.06)",
                }}
              >
                {([
                  ["team1", team1, team1Players],
                  ["team2", team2, team2Players],
                ] as const).map(([teamKey, name, players]) => (
                  <Box
                    key={teamKey}
                    sx={{ py: 2, "& + &": { borderTop: `1px solid ${SETUP.line}` } }}
                  >
                    <Box
                      sx={{
                        fontWeight: 800,
                        fontSize: "calc(16px * var(--app-font-scale, 1))",
                        color: SETUP.ink,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {name}
                    </Box>
                    {renderTeamPlayersRow(teamKey, players)}
                  </Box>
                ))}
              </Box>
            )}
            {!playerRosterEnabled && (
              <TeamSizePicker
                names={[team1, team2]}
                sizes={teamSizes}
                onChange={setTeamSizes}
                separate={separateSizes}
                onSeparateChange={setSeparateSizes}
                lastBatsAlone={singlePlayerMode}
              />
            )}
            {requirePlayerRoster && (
              <Box
                component="label"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  p: 1.25,
                  pl: 1.5,
                  borderRadius: 3,
                  cursor: "pointer",
                  background: "#fff",
                  border: `1px solid ${SETUP.line}`,
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={sectionLabelSx}>{t("Last batter can bat alone")}</Box>
                  <Box
                    sx={{
                      mt: 0.25,
                      fontSize: "calc(12px * var(--app-font-scale, 1))",
                      fontWeight: 600,
                      color: SETUP.muted,
                      lineHeight: 1.35,
                    }}
                  >
                    {playerRosterEnabled
                      ? t("Single player mode: when one batter is left, they keep batting with a dummy partner.")
                      : t("When one batter is left, they keep batting until they are out too.")}
                  </Box>
                </Box>
                <Switch
                  data-ga-click="toggle_single_player_mode_setup"
                  checked={singlePlayerMode}
                  onChange={(event) => handleSinglePlayerModeToggle(event.target.checked)}
                  inputProps={{ "aria-label": t("Last batter can bat alone") }}
                  sx={{
                    "& .MuiSwitch-switchBase.Mui-checked": { color: BOARD.green },
                    "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                      backgroundColor: BOARD.green,
                      opacity: 0.55,
                    },
                  }}
                />
              </Box>
            )}
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.25 }}>
            <Box
              sx={{
                fontWeight: 700,
                fontSize: "calc(14px * var(--app-font-scale, 1))",
                lineHeight: 1.45,
                color: SETUP.ink,
                overflowWrap: "anywhere",
              }}
            >
              {t("{{team}} bat first against {{other}}", { team: team1.trim(), other: team2.trim() })}
              {!playerRosterEnabled && (
                <Box sx={{ mt: 0.25, fontWeight: 600, fontSize: "calc(13px * var(--app-font-scale, 1))", color: SETUP.muted }}>
                  {teamSizes[0] === teamSizes[1]
                    ? t("{{count}} players in each team", { count: teamSizes[0] })
                    : t("{{first}} players against {{second}}", { first: teamSizes[0], second: teamSizes[1] })}
                </Box>
              )}
            </Box>
            <Box>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  mb: 1,
                }}
              >
                <Box sx={sectionLabelSx}>{t("Match length")}</Box>
                <ToggleButtonGroup
                  value={matchLengthMode}
                  exclusive
                  size="small"
                  onChange={(_e, value) => {
                    if (value) setMatchLengthMode(value);
                  }}
                  sx={{
                    p: 0.4,
                    gap: 0.4,
                    borderRadius: 999,
                    background: SETUP.field,
                    "& .MuiToggleButton-root": {
                      border: 0,
                      borderRadius: "999px !important",
                      px: 1.5,
                      py: 0.4,
                      fontWeight: 800,
                      textTransform: "none",
                      fontSize: "calc(12.5px * var(--app-font-scale, 1))",
                      color: SETUP.muted,
                    },
                    "& .Mui-selected, & .Mui-selected:hover": {
                      background: `${BOARD.green} !important`,
                      color: `${BOARD.chalk} !important`,
                    },
                  }}
                >
                  <ToggleButton value="overs" data-ga-click="match_length_mode_overs">
                    {t("Overs")}
                  </ToggleButton>
                  <ToggleButton value="balls" data-ga-click="match_length_mode_balls">
                    {t("Balls")}
                  </ToggleButton>
                </ToggleButtonGroup>
              </Box>
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 3,
                  background: "#fff",
                  border: `1px solid ${SETUP.line}`,
                  boxShadow: "0 1px 2px rgba(15,46,37,0.06)",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <IconButton
                    data-ga-click="match_length_decrease"
                    aria-label={t("Decrease")}
                    onClick={() => stepLength(-1)}
                    disabled={Number(lengthValue) <= lengthMin}
                    sx={stepButtonSx}
                  >
                    <Remove />
                  </IconButton>
                  <Box sx={{ flex: 1, textAlign: "center", minWidth: 0 }}>
                    <TextField
                      id={matchLengthMode === "balls" ? "balls-input" : "overs-input"}
                      aria-label={
                        matchLengthMode === "balls"
                          ? t("Number of Balls")
                          : t("Number of Overs")
                      }
                      type="number"
                      value={lengthValue}
                      onChange={(e) => setLengthValue(Number(e.target.value))}
                      variant="standard"
                      required
                      InputProps={{ disableUnderline: true }}
                      inputProps={{
                        min: lengthMin,
                        max: lengthMax,
                        step: lengthStep,
                        inputMode: "numeric",
                        style: {
                          textAlign: "center",
                          fontWeight: 900,
                          fontSize: "calc(30px * var(--app-font-scale, 1))",
                          color: BOARD.green,
                          padding: 0,
                          MozAppearance: "textfield",
                        },
                      }}
                      sx={{
                        width: "100%",
                        "& input::-webkit-outer-spin-button, & input::-webkit-inner-spin-button": {
                          WebkitAppearance: "none",
                          margin: 0,
                        },
                      }}
                    />
                    <Box sx={{ fontSize: "calc(12px * var(--app-font-scale, 1))", fontWeight: 700, color: SETUP.muted }}>
                      {matchLengthMode === "balls"
                        ? t("balls per innings")
                        : t("overs per innings")}
                    </Box>
                  </Box>
                  <IconButton
                    data-ga-click="match_length_increase"
                    aria-label={t("Increase")}
                    onClick={() => stepLength(1)}
                    disabled={Number(lengthValue) >= lengthMax}
                    sx={stepButtonSx}
                  >
                    <Add />
                  </IconButton>
                </Box>
                <Box sx={{ mt: 1.25 }}>
                  <MatchFormatPicker
                    hideOwn
                    value={{ mode: matchLengthMode, overs, balls }}
                    onChange={(next) => {
                      setMatchLengthMode(next.mode);
                      setOvers(next.overs);
                      setBalls(next.balls);
                    }}
                  />
                </Box>
                {matchLengthMode === "balls" && (
                  <Box
                    sx={{
                      mt: 1,
                      textAlign: "center",
                      fontSize: "calc(11.5px * var(--app-font-scale, 1))",
                      color: SETUP.muted,
                    }}
                  >
                    {t("In steps of {{step}} (e.g. 5, 10, 15, ...)", {
                      step: BALLS_STEP,
                    })}
                  </Box>
                )}
              </Box>
            </Box>

            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
              <Box sx={sectionLabelSx}>{t("Ball")}</Box>
              <ToggleButtonGroup
                value={ballType}
                exclusive
                size="small"
                onChange={(_e, value) => {
                  if (value) chooseBallType(value);
                }}
                aria-label={t("Ball type")}
                sx={{
                  p: 0.4,
                  gap: 0.4,
                  borderRadius: 999,
                  background: SETUP.field,
                  "& .MuiToggleButton-root": {
                    border: 0,
                    borderRadius: "999px !important",
                    px: 1.5,
                    py: 0.4,
                    fontWeight: 800,
                    textTransform: "none",
                    fontSize: "calc(12.5px * var(--app-font-scale, 1))",
                    color: SETUP.muted,
                  },
                  "& .Mui-selected, & .Mui-selected:hover": {
                    background: `${BOARD.green} !important`,
                    color: `${BOARD.chalk} !important`,
                  },
                }}
              >
                <ToggleButton value="tennis" data-ga-click="ball_type_tennis">{t("Tennis")}</ToggleButton>
                <ToggleButton value="leather" data-ga-click="ball_type_leather">{t("Leather")}</ToggleButton>
                <ToggleButton value="other" data-ga-click="ball_type_other">{t("Other")}</ToggleButton>
              </ToggleButtonGroup>
            </Box>

            {playerRosterEnabled && (
              <Box
                component="label"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  p: 1.25,
                  pl: 1.5,
                  borderRadius: 3,
                  cursor: "pointer",
                  background: "#fff",
                  border: `1px solid ${SETUP.line}`,
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ ...sectionLabelSx, display: "flex", alignItems: "center", gap: 0.75 }}>
                    <TrackChangesRounded sx={{ fontSize: 18, color: BOARD.green }} />
                    {t("Track shot directions")}
                    <Box component="span" sx={{ px: 0.75, borderRadius: 99, fontSize: 11, fontWeight: 900, background: BOARD.gold, color: BOARD.green }}>{t("New")}</Box>
                  </Box>
                  <Box
                    sx={{
                      mt: 0.25,
                      fontSize: "calc(12px * var(--app-font-scale, 1))",
                      fontWeight: 600,
                      color: SETUP.muted,
                      lineHeight: 1.35,
                    }}
                  >
                    {t("Wagon wheel: tap where each scoring shot went. You can also turn it on while scoring.")}
                  </Box>
                </Box>
                <Switch
                  data-ga-click="toggle_shot_tracking_setup"
                  checked={shotTracking}
                  onChange={(event) => setShotTracking(event.target.checked)}
                  inputProps={{ "aria-label": t("Track shot directions") }}
                  sx={{
                    "& .MuiSwitch-switchBase.Mui-checked": { color: BOARD.green },
                    "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                      backgroundColor: BOARD.green,
                      opacity: 0.55,
                    },
                  }}
                />
              </Box>
            )}
          </Box>
        )}
        {early && step > 0 && (
          <EarlyLinkBar
            shared={early.shared}
            onShare={() => {
              if (stepsAreFine(1)) early.onShare([team1.trim(), team2.trim()]);
            }}
            onStop={early.onStop}
          />
        )}
      </DialogContent>
      <TossDialog
        open={tossOpen}
        team1={team1.trim()}
        team2={team2.trim()}
        onClose={() => setTossOpen(false)}
        onDone={handleTossDone}
        onStage={early ? setTossStage : undefined}
      />
      <Dialog
        open={Boolean(playerModalTeam)}
        onClose={() => setPlayerModalTeam(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            width: { xs: "calc(100vw - 16px)", sm: 480 },
            maxWidth: "calc(100vw - 16px)",
            m: "8px",
          },
        }}
      >
        <DialogTitle>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box
                component="span"
                sx={{ display: "block", whiteSpace: "normal", overflowWrap: "break-word" }}
              >
                {t("{{team}} players", {
                  team: (playerModalTeam === "team1" ? team1 : team2) || t("Team"),
                })}
              </Box>
              <Box component="span" className="modal-subtitle">
                {currentModalPlayers.length >= MIN_PLAYERS_PER_TEAM
                  ? t("{{count}} players added", { count: currentModalPlayers.length })
                  : t("{{count}} of {{min}} players needed", {
                      count: currentModalPlayers.length,
                      min: MIN_PLAYERS_PER_TEAM,
                    })}
              </Box>
            </Box>
            <Box
              className="modal-keep-color"
              aria-hidden
              sx={{
                minWidth: 40,
                height: 40,
                px: 1,
                borderRadius: 999,
                display: "grid",
                placeItems: "center",
                fontWeight: 900,
                fontSize: "calc(17px * var(--app-font-scale, 1))",
                color: BOARD.green,
                background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
              }}
            >
              {currentModalPlayers.length}
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ px: { xs: 1.75, sm: 2.25 }, pb: 1.5 }}>
          <Box sx={{ display: "flex", gap: 1 }}>
            <TextField
              fullWidth
              size="small"
              autoFocus
              inputRef={addPlayerInputRef}
              value={newPlayerName}
              onChange={(e) => {
                setNewPlayerName(e.target.value);
                if (playerModalError) setPlayerModalError("");
              }}
              placeholder={t("Player name")}
              // Long enough for several names with commas; each is cut to 30.
              inputProps={{ "aria-label": t("Player name"), maxLength: 400 }}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text");
                // A one-line field would glue the lines of a pasted list together.
                if (!/[\n\r]/.test(text.trim())) return;
                e.preventDefault();
                addNames(text);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddPlayerFromModal();
                }
              }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  height: { xs: 38, sm: 44 },
                  borderRadius: 2.5,
                  fontWeight: 700,
                },
              }}
            />
            <Button
              data-ga-click="add_player_from_modal"
              variant="contained"
              onClick={handleAddPlayerFromModal}
              startIcon={<Add />}
              sx={{
                flexShrink: 0,
                height: { xs: 38, sm: 44 },
                px: 2,
                borderRadius: 2.5,
                fontWeight: 900,
              }}
            >
              {t("Add")}
            </Button>
          </Box>
          <Box sx={{ mt: 0.75, color: SETUP.muted, fontWeight: 600, fontSize: "calc(12.5px * var(--app-font-scale, 1))" }}>
            {t("Many at once: put commas between names, or paste a list.")}
          </Box>
          {playerModalError && (
            <Box
              role="alert"
              sx={{
                mt: 1,
                color: "#9b2c22",
                fontWeight: 700,
                fontSize: "calc(13px * var(--app-font-scale, 1))",
              }}
            >
              {playerModalError}
            </Box>
          )}
          {showPredefinedPlayers && (
            <Box sx={{ mt: 1.75 }}>
              <Box sx={{ fontWeight: 800, fontSize: "calc(12.5px * var(--app-font-scale, 1))", color: SETUP.muted, mb: 0.75 }}>
                {t("Predefined Players")}
              </Box>
              <Box
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 0.6,
                  maxHeight: 150,
                  overflowY: "auto",
                }}
              >
                {PREDEFINED_PLAYERS.filter((player) => {
                  const selectedInCurrent = currentModalPlayers.some(
                    (p) => p.toLowerCase() === player.toLowerCase()
                  );
                  const selectedInOther = otherTeamPlayers.some(
                    (p) => p.toLowerCase() === player.toLowerCase()
                  );
                  return !selectedInCurrent && !selectedInOther;
                }).map((player) => (
                  <Chip
                    key={player}
                    label={player}
                    data-ga-click="toggle_predefined_player"
                    icon={<Add />}
                    clickable
                    onClick={() => handleTogglePredefinedPlayer(player)}
                    sx={{
                      fontWeight: 700,
                      background: "#fff",
                      color: BOARD.green,
                      border: `1px dashed ${SETUP.lineStrong}`,
                      "& .MuiChip-icon": { color: BOARD.green, fontSize: 16 },
                      "&:hover": { background: SETUP.tint },
                    }}
                  />
                ))}
              </Box>
            </Box>
          )}
          <Box sx={{ mt: 1.75 }}>
            {currentModalPlayers.length === 0 ? (
              <Box
                sx={{
                  py: 4,
                  px: 2,
                  textAlign: "center",
                  borderRadius: 3,
                  border: `1px dashed ${SETUP.lineStrong}`,
                  color: SETUP.muted,
                }}
              >
                <Box sx={{ fontWeight: 800, color: SETUP.ink, fontSize: "calc(14px * var(--app-font-scale, 1))" }}>
                  {t("No players yet")}
                </Box>
                <Box sx={{ mt: 0.5, fontSize: "calc(12.5px * var(--app-font-scale, 1))" }}>
                  {t("Type a name above and press Add. You need at least {{min}}.", {
                    min: MIN_PLAYERS_PER_TEAM,
                  })}
                </Box>
              </Box>
            ) : (
              <Box
                component="ol"
                className="app-scrollable"
                sx={{
                  m: 0,
                  p: 0,
                  listStyle: "none",
                  maxHeight: { xs: "42dvh", sm: 320 },
                  overflowY: "auto",
                  borderRadius: 3,
                  background: "#fff",
                  border: `1px solid ${SETUP.line}`,
                }}
              >
                {currentModalPlayers.map((player, index) => (
                  <Box
                    component="li"
                    key={player}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.25,
                      pl: 1.5,
                      pr: 0.5,
                      minHeight: 46,
                      borderTop: index ? `1px solid ${SETUP.line}` : "none",
                    }}
                  >
                    <Box
                      sx={{
                        width: 26,
                        height: 26,
                        flexShrink: 0,
                        borderRadius: "50%",
                        display: "grid",
                        placeItems: "center",
                        fontWeight: 800,
                        fontSize: "calc(12px * var(--app-font-scale, 1))",
                        color: BOARD.green,
                        background: SETUP.field,
                      }}
                    >
                      {index + 1}
                    </Box>
                    <Box
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        fontWeight: 700,
                        fontSize: "calc(14.5px * var(--app-font-scale, 1))",
                        color: SETUP.ink,
                        whiteSpace: "normal",
                        overflowWrap: "break-word",
                      }}
                    >
                      {player}
                    </Box>
                    <IconButton
                      data-ga-click="remove_player_from_modal"
                      aria-label={t("Remove {{name}}", { name: player })}
                      onClick={() => handleRemovePlayerFromModal(player)}
                      sx={{
                        color: SETUP.muted,
                        "&:hover": { color: "#9b2c22", background: "#fbecea" },
                      }}
                    >
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button
            data-ga-click="close_player_modal"
            onClick={() => setPlayerModalTeam(null)}
            variant="contained"
            fullWidth
            sx={{ height: { xs: 40, sm: 46 }, borderRadius: 2.5, fontWeight: 900, fontSize: "calc(15px * var(--app-font-scale, 1))" }}
          >
            {t("Done")}
          </Button>
        </DialogActions>
      </Dialog>
      <Menu
        open={Boolean(teamPicker)}
        anchorEl={teamPicker?.anchorEl ?? null}
        onClose={closeTeamPicker}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        PaperProps={{
          sx: {
            mt: 0.5,
            minWidth: 260,
            maxWidth: 340,
            maxHeight: 360,
            borderRadius: 2.5,
            border: "1.5px solid color-mix(in srgb, var(--app-accent-start, #43cea2) 40%, transparent 60%)",
            boxShadow: "0 10px 28px 0 color-mix(in srgb, var(--app-accent-end, #185a9d) 24%, transparent 76%)",
          },
        }}
      >
        <Typography
          sx={{
            px: 2,
            pt: 1,
            pb: 0.5,
            fontWeight: 800,
            fontSize: "calc(12px * var(--app-font-scale, 1))",
            color: "var(--app-accent-text, #185a9d)",
            opacity: 0.85,
          }}
        >
          {t("Select a saved team")}
        </Typography>
        {savedTeamsStatus === "loading" && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 2.5 }}>
            <AppSpinner size={22} />
          </Box>
        )}
        {savedTeamsStatus === "error" && (
          <Box sx={{ px: 2, py: 1.5 }}>
            <Typography sx={{ fontSize: "calc(12.5px * var(--app-font-scale, 1))", color: "#e53935", fontWeight: 600 }}>
              {t("Couldn't load your teams. Please try again.")}
            </Typography>
          </Box>
        )}
        {savedTeamsStatus === "loaded" && savedTeams.length === 0 && (
          <Box sx={{ px: 2, py: 1.5, maxWidth: 300 }}>
            <Typography sx={{ fontSize: "calc(12.5px * var(--app-font-scale, 1))", color: "var(--app-accent-text, #185a9d)", fontWeight: 600, mb: 1 }}>
              {t("You don't have any saved teams yet.")}
            </Typography>
            <Button
              data-ga-click="team_picker_manage_teams"
              size="small"
              variant="outlined"
              onClick={() => {
                closeTeamPicker();
                navigate("/my-teams");
              }}
              sx={{ textTransform: "none", fontWeight: 700, borderRadius: 999 }}
            >
              {t("Manage My Teams")}
            </Button>
          </Box>
        )}
        {savedTeamsStatus === "loaded" &&
          savedTeams.length > 0 &&
          selectableSavedTeams.length === 0 && (
            <Box sx={{ px: 2, py: 1.5, maxWidth: 300 }}>
              <Typography sx={{ fontSize: "calc(12.5px * var(--app-font-scale, 1))", color: "var(--app-accent-text, #185a9d)", fontWeight: 600 }}>
                {t("All your saved teams are already selected for this match.")}
              </Typography>
            </Box>
          )}
        {savedTeamsStatus === "loaded" &&
          selectableSavedTeams.map((savedTeam) => (
            <MenuItem
              key={savedTeam.id}
              onClick={() => {
                if (teamPicker) applySavedTeam(teamPicker.team, savedTeam);
              }}
            >
              <ListItemText
                primary={savedTeam.name}
                secondary={t("{{count}} players", {
                  count: savedTeam.players.length,
                })}
                primaryTypographyProps={{ fontWeight: 700 }}
              />
            </MenuItem>
          ))}
      </Menu>
      <DialogActions
        sx={{
          px: { xs: 1.5, sm: 2.25 },
          pt: 1.25,
          pb: 1.75,
          gap: 1,
          flexDirection: "column",
          alignItems: "stretch",
          borderTop: `1px solid ${SETUP.line}`,
          background: "#fff",
          "& > :not(style) ~ :not(style)": { ml: 0 },
        }}
      >
            {error && (
              <Box
                role="alert"
                sx={{
                  px: 1.5,
                  py: 1,
                  borderRadius: 2,
                  color: "#9b2c22",
                  background: "#fbecea",
                  border: "1px solid #f1c7c1",
                  fontWeight: 700,
                  fontSize: "calc(13px * var(--app-font-scale, 1))",
                }}
              >
                {error}
              </Box>
            )}
        {step > 0 && (
          <Box
            sx={{
              width: "100%",
              display: "grid",
              gridTemplateColumns:
                step === 1
                  ? "minmax(0, 1fr)"
                  : step === 2
                    ? "auto minmax(0, 1fr)"
                    : "auto minmax(0, 1fr) minmax(0, 1.4fr)",
              gap: 1,
            }}
          >
            {step > 1 && (
              <IconButton
                data-ga-click="match_setup_back"
                aria-label={t("Back")}
                onClick={() => goToStep(step - 1)}
                sx={{
                  width: { xs: 44, sm: 48 },
                  height: { xs: 44, sm: 48 },
                  borderRadius: 2.5,
                  color: BOARD.green,
                  border: `1px solid ${SETUP.lineStrong}`,
                  "&:hover": { background: SETUP.tint },
                }}
              >
                <ArrowBackRounded />
              </IconButton>
            )}
            {step < 3 && (
              <Button
                data-ga-click="match_setup_continue"
                className="match-setup-next"
                onClick={() => goToStep(step + 1)}
                variant="contained"
                disableElevation
                sx={{
                  height: { xs: 44, sm: 48 },
                  borderRadius: 2.5,
                  textTransform: "none",
                  fontWeight: 900,
                  fontSize: "calc(15px * var(--app-font-scale, 1))",
                  color: "#fff",
                  background: BOARD.green,
                  "&:hover": { background: BOARD.greenDeep },
                }}
              >
                {t("Next")}
              </Button>
            )}
            {step === 3 && (
              <Button
                data-ga-click="go_with_toss"
                onClick={() => {
                  if (validateSetup()) setTossOpen(true);
                }}
                variant="outlined"
                sx={{
                  height: { xs: 44, sm: 48 },
                  px: 1,
                  borderRadius: 2.5,
                  textTransform: "none",
                  fontWeight: 800,
                  fontSize: "calc(15px * var(--app-font-scale, 1))",
                  whiteSpace: "nowrap",
                  color: BOARD.green,
                  borderColor: SETUP.lineStrong,
                  background: "#fff",
                  "&:hover": { borderColor: BOARD.green, background: SETUP.tint },
                }}
              >
                {t("Toss first")}
              </Button>
            )}
            {step === 3 && (
              <Button
                data-ga-click="start_match"
                className="match-setup-start"
                onClick={handleSubmit}
                variant="contained"
                disableElevation
                sx={{
                  height: { xs: 44, sm: 48 },
                  px: 1,
                  borderRadius: 2.5,
                  textTransform: "none",
                  fontWeight: 900,
                  fontSize: "calc(15px * var(--app-font-scale, 1))",
                  whiteSpace: "nowrap",
                  color: BOARD.green,
                  background: `linear-gradient(180deg, ${BOARD.goldLight} 0%, ${BOARD.gold} 100%)`,
                  boxShadow: "0 4px 12px rgba(184,146,60,0.35)",
                  "&:hover": {
                    background: `linear-gradient(180deg, ${BOARD.gold} 0%, #c49f45 100%)`,
                    color: BOARD.green,
                  },
                }}
              >
                {t("Start match")}
              </Button>
            )}
          </Box>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default TeamNameModal;
