import React, { useEffect, useRef } from "react";
import {
  AddRounded,
  EmojiEventsRounded,
  GroupsRounded,
  SearchRounded,
} from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Box,
  Button,
  FormControl,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import AppBar from "./AppBar";
import ConfirmDialog from "./ConfirmDialog";
import MetaHelmet from "./MetaHelmet";
import PageTitleWithBack from "./PageTitleWithBack";
import AuthService from "../services/AuthService";
import TeamLibraryService from "../services/TeamLibraryService";
import type { SavedPlayerTeam } from "../types/playerTeam";
import { useAdMob } from "../hooks/useAdMob";
import JoinTournamentDialog from "./team/JoinTournamentDialog";
import SavedTeamCard from "./team/SavedTeamCard";
import TeamFormDialog from "./team/TeamFormDialog";
import ListHeader, { flatSx } from "./ui/ListHeader";
import { BOARD } from "../utils/brand";
import {
  GlassChip,
  PavilionHero,
  boardButtonSx,
  goldButtonSx,
  pavilionPageSx,
  pavilionSectionSx,
} from "./ui/Pavilion";
import { CardSkeleton, FadeIn, SkeletonGroup } from "./ui/Skeletons";

// Teams from the last load, kept for the session so coming back to My Teams
// shows them straight away (refreshed in the background).
let cachedTeams: SavedPlayerTeam[] | null = null;

const fieldSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: 1.5,
    background: "#fff",
    "& fieldset": {
      borderColor: "rgba(15,46,37,0.2)",
    },
    "&:hover fieldset": {
      borderColor: "rgba(15,46,37,0.4)",
    },
    "&.Mui-focused fieldset": {
      borderColor: BOARD.gold,
      borderWidth: 2,
    },
  },
  "& .MuiInputLabel-root": {
    color: "#55665f",
    fontWeight: 700,
  },
  "& .MuiInputLabel-root.Mui-focused": {
    color: "#7a6220",
  },
} as const;

const sectionSx = pavilionSectionSx;

// Board-green primary (Login), matching the Pavilion kit.
const primaryButtonSx = {
  ...boardButtonSx,
} as const;

const INK = BOARD.green;
const MUTED = "#55665f";

const teamGridSx = {
  display: "grid",
  gridTemplateColumns: {
    xs: "1fr",
    sm: "repeat(2, minmax(0, 1fr))",
    lg: "repeat(3, minmax(0, 1fr))",
  },
  gap: 1.6,
} as const;

const TeamLibraryManager: React.FC = () => {
  const navigate = useNavigate();
  const { showInterstitial } = useAdMob();
  // Deterministic false on first render -- see the matching comment in
  // AppBar.tsx. The effect below syncs the real value immediately after
  // mount instead of reading AuthService synchronously here.
  // Read up front so logged-in users don't see the "please login" card flash.
  const [isLoggedIn, setIsLoggedIn] = React.useState(() => AuthService.isLoggedIn());
  const [teams, setTeams] = React.useState<SavedPlayerTeam[]>(() => cachedTeams ?? []);
  const [editingTeam, setEditingTeam] = React.useState<SavedPlayerTeam | null>(null);
  const [joiningTeam, setJoiningTeam] = React.useState<SavedPlayerTeam | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<SavedPlayerTeam | null>(null);
  const [loading, setLoading] = React.useState(() => cachedTeams === null);
  const [notice, setNotice] = React.useState<{
    open: boolean;
    severity: "success" | "error";
    message: string;
  }>({ open: false, severity: "success", message: "" });
  const [showTeamFormModal, setShowTeamFormModal] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"recent" | "name" | "players">("recent");
  const interstitialShown = useRef(false);

  useEffect(() => {
    if (interstitialShown.current) return;

    interstitialShown.current = true;
    showInterstitial();
  }, [showInterstitial]);

  const filteredTeams = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const matching = !query
      ? teams
      : teams.filter(
          (team) =>
            team.name.toLowerCase().includes(query) ||
            team.players.some((player) =>
              player.name.toLowerCase().includes(query),
            ),
        );
    const sorted = [...matching];
    if (sortBy === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "players") {
      sorted.sort((a, b) => b.players.length - a.players.length || a.name.localeCompare(b.name));
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime(),
      );
    }
    return sorted;
  }, [teams, searchQuery, sortBy]);

  const refreshTeams = React.useCallback(async () => {
    if (!AuthService.isLoggedIn()) {
      cachedTeams = null;
      setTeams([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const next = await TeamLibraryService.getTeams();
      cachedTeams = next;
      setTeams(next);
    } catch (err) {
      setNotice({
        open: true,
        severity: "error",
        message:
          err instanceof Error ? err.message : "Unable to load player teams.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    setIsLoggedIn(AuthService.isLoggedIn());
    void refreshTeams();
    return AuthService.subscribe(() => {
      setIsLoggedIn(AuthService.isLoggedIn());
      void refreshTeams();
    });
  }, [refreshTeams]);

  const handleOpenCreateModal = () => {
    setEditingTeam(null);
    setShowTeamFormModal(true);
  };

  const handleEditTeam = (team: SavedPlayerTeam) => {
    setEditingTeam(team);
    setShowTeamFormModal(true);
  };

  /** Opens "New match" with this team batting first and its players filled in. */
  const handleStartMatch = (team: SavedPlayerTeam) => {
    try {
      const last = JSON.parse(localStorage.getItem("cricket-last-teams") || "[]") as string[];
      const other = last.find((name) => name?.trim() && name.trim().toLowerCase() !== team.name.trim().toLowerCase()) ?? "INDIA B";
      const players = JSON.parse(localStorage.getItem("cricket-team-players") || "{}") as Record<string, string[]>;
      players[team.name] = team.players.map((player) => player.name);
      localStorage.setItem("cricket-last-teams", JSON.stringify([team.name, other]));
      localStorage.setItem("cricket-team-players", JSON.stringify(players));
      localStorage.setItem("cricket-players-enabled", "true");
    } catch {
      // Storage blocked: the match form opens as usual.
    }
    navigate("/create-game");
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await TeamLibraryService.deleteTeam(deleteTarget.id);
      await refreshTeams();
      setDeleteTarget(null);
      setNotice({
        open: true,
        severity: "success",
        message: "Player team deleted.",
      });
    } catch (err) {
      setNotice({
        open: true,
        severity: "error",
        message: err instanceof Error ? err.message : "Unable to delete team.",
      });
    }
  };

  return (
    <>
      <MetaHelmet
        pageTitle="My Teams"
        description="Create reusable cricket teams with stable player identities for tournaments."
        canonical="/my-teams"
        robots="noindex,follow"
      />
      <AppBar showHomeMenuItem />
      <Box
        sx={{
          ...pavilionPageSx,
          py: { xs: 2.5, sm: 4 },
          px: { xs: 1.4, sm: 2.5 },
          pb: { xs: 8, sm: 8 },
        }}
      >
        <Box sx={{ maxWidth: 1180, mx: "auto" }}>
          <PageTitleWithBack
            titleSx={{
              fontSize: {
                xs: "calc(25px * var(--app-font-scale, 1))",
                sm: "calc(34px * var(--app-font-scale, 1))",
              },
              fontWeight: 900,
              color: BOARD.green,
            }}
          >
            My Teams
          </PageTitleWithBack>

          {!isLoggedIn && (
          <PavilionHero
            sx={{ mb: 2 }}
            eyebrow="Squad library"
            title="Build a squad once, reuse it everywhere"
            subtitle="Type the names once. Then start a match or join a tournament without typing them again."
            watermark={<GroupsRounded />}
            chips={
              <>
                <GlassChip icon={<GroupsRounded />}>Captain &amp; vice captain</GlassChip>
                <GlassChip icon={<EmojiEventsRounded />}>Tournament ready</GlassChip>
              </>
            }
          />
          )}

          {isLoggedIn && teams.length > 0 && (
            <ListHeader
              summary={`${teams.length} ${teams.length === 1 ? "team" : "teams"} · ${teams.reduce((sum, team) => sum + team.players.length, 0)} players`}
              action="New team"
              onAction={handleOpenCreateModal}
              gaClick="add_team"
            />
          )}

          {!isLoggedIn ? (
            <Paper elevation={0} sx={sectionSx}>
              <Alert severity="info" sx={{ mb: 2 }}>
                Please login to create reusable player teams.
              </Alert>
              <Button
                variant="contained"
                onClick={() =>
                  navigate("/login", { state: { next_redirect: "/my-teams" } })
                }
                sx={primaryButtonSx}
              >
                Login
              </Button>
            </Paper>
          ) : (
            <Stack spacing={2}>
              <Paper elevation={0} sx={{ ...sectionSx, ...flatSx, mt: { sm: teams.length ? 0 : 1 } }}>
                <Stack spacing={1.4} sx={{ mb: teams.length > 3 ? 1.75 : 0 }}>
                  {teams.length > 3 && (
                    <Stack direction="row" spacing={1}>
                    <TextField
                      fullWidth
                      placeholder="Search"
                      size="small"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      sx={fieldSx}
                      inputProps={{ "aria-label": "Search by team or player name" }}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <SearchRounded
                              fontSize="small"
                              sx={{ color: MUTED }}
                            />
                          </InputAdornment>
                        ),
                      }}
                    />
                    <FormControl size="small" sx={{ ...fieldSx, minWidth: { xs: 128, sm: 180 } }}>
                      <Select
                        value={sortBy}
                        onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
                        inputProps={{ "aria-label": "Sort teams" }}
                      >
                        <MenuItem value="recent">Newest</MenuItem>
                        <MenuItem value="name">Name A–Z</MenuItem>
                        <MenuItem value="players">Most players</MenuItem>
                      </Select>
                    </FormControl>
                    </Stack>
                  )}
                </Stack>

                {loading && teams.length === 0 ? (
                  <SkeletonGroup label="Loading teams">
                    <Box sx={teamGridSx}>
                      <CardSkeleton height={210} />
                      <CardSkeleton height={210} sx={{ display: { xs: "none", sm: "flex" } }} />
                      <CardSkeleton height={210} sx={{ display: { xs: "none", lg: "flex" } }} />
                    </Box>
                  </SkeletonGroup>
                ) : teams.length === 0 ? (
                  <Stack
                    alignItems="center"
                    spacing={1.2}
                    sx={{
                      py: 5,
                      px: 2,
                      borderRadius: 2,
                      border: "1.5px dashed rgba(217,180,90,0.55)",
                      background: "rgba(217,180,90,0.06)",
                      textAlign: "center",
                    }}
                  >
                    <Avatar
                      sx={{
                        width: 56,
                        height: 56,
                        background: `linear-gradient(150deg, #1d4b3b 0%, ${BOARD.green} 100%)`,
                        color: BOARD.goldLight,
                      }}
                    >
                      <GroupsRounded fontSize="medium" />
                    </Avatar>
                    <Typography sx={{ color: INK, fontWeight: 900 }}>
                      No saved teams yet
                    </Typography>
                    <Typography
                      sx={{ color: MUTED, fontWeight: 650, maxWidth: 360 }}
                    >
                      Add your players once, then use the team in any match or
                      tournament.
                    </Typography>
                    <Button
                      variant="contained"
                      startIcon={<AddRounded />}
                      onClick={handleOpenCreateModal}
                      sx={{ ...goldButtonSx, mt: 0.5 }}
                    >
                      Create your first team
                    </Button>
                  </Stack>
                ) : filteredTeams.length === 0 ? (
                  <Alert severity="info">
                    No saved teams match “{searchQuery}”.
                  </Alert>
                ) : (
                  <FadeIn>
                  <Box sx={teamGridSx}>
                    {filteredTeams.map((team) => (
                      <SavedTeamCard
                        key={team.id}
                        team={team}
                        onOpen={() => handleEditTeam(team)}
                        onStartMatch={() => handleStartMatch(team)}
                        onJoinTournament={() => setJoiningTeam(team)}
                        onDelete={() => setDeleteTarget(team)}
                      />
                    ))}
                  </Box>
                  </FadeIn>
                )}
              </Paper>

            </Stack>
          )}
        </Box>
      </Box>
      <Snackbar
        open={notice.open}
        autoHideDuration={notice.severity === "error" ? 4000 : 3000}
        onClose={() => setNotice((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          severity={notice.severity}
          variant="filled"
          onClose={() => setNotice((prev) => ({ ...prev, open: false }))}
          sx={{ fontWeight: 800, borderRadius: 2 }}
        >
          {notice.message}
        </Alert>
      </Snackbar>
      <JoinTournamentDialog
        team={joiningTeam}
        onClose={() => setJoiningTeam(null)}
        onOpenTournament={(id) => navigate(`/tournaments/${id}?tab=teams`)}
        onNewTournament={(team) => navigate("/tournaments?create=1", { state: { focusSavedTeamId: team.id } })}
      />
      <TeamFormDialog
        open={showTeamFormModal}
        team={editingTeam}
        onClose={() => setShowTeamFormModal(false)}
        onSaved={async (wasEditing) => {
          await refreshTeams();
          setShowTeamFormModal(false);
          setNotice({ open: true, severity: "success", message: wasEditing ? "Team updated." : "Team saved." });
        }}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete player team?"
        content={`This removes ${deleteTarget?.name ?? "this team"} from your saved teams. Existing tournaments will keep their copied players.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
};

export default TeamLibraryManager;
