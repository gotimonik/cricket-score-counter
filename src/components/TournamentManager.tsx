import AppSpinner from "./AppSpinner";
import React, { useEffect, useRef } from "react";
import useSWRInfinite from "swr/infinite";
import {
  AddRounded,
  EmojiEventsRounded,
  LoginRounded,
  SaveRounded,
  SearchRounded,
  SportsCricketRounded,
} from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  InputAdornment,
  Paper,
  Snackbar,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import AppBar from "./AppBar";
import {
  PavilionHero,
  PavilionListRow,
  GlassChip,
  StatusPill,
  goldButtonSx,
  ghostButtonSx,
  pavilionPageSx,
  pavilionSectionSx,
} from "./ui/Pavilion";
import MatchFormatPicker from "./match/MatchFormatPicker";
import { TEST_MATCHES_OPEN, formatText, lengthOf, lengthProblem, lengthToTournament } from "../utils/matchFormats";
import ListHeader, { flatSx } from "./ui/ListHeader";
import { ListSkeleton } from "./ui/Skeletons";
import { BOARD } from "../utils/brand";
import MetaHelmet from "./MetaHelmet";
import PageTitleWithBack from "./PageTitleWithBack";
import PlaceField from "./location/PlaceField";
import LogoUploadField from "./tournament/LogoUploadField";
import VisibilityPicker, { TOURNAMENT_VISIBILITY_OPTIONS } from "./privacy/VisibilityPicker";
import AuthService from "../services/AuthService";
import TeamLibraryService from "../services/TeamLibraryService";
import { joinTournament } from "./team/joinTournament";
import TournamentService, {
  type PaginationMeta,
} from "../services/TournamentService";
import { getTeamAvatarGradient } from "../utils/teamAvatar";
import type {
  TournamentBallType,
  TournamentFormat,
  TournamentInput,
  TournamentRecord,
  TournamentSquadMode,
  TournamentStatus,
} from "../types/tournament";
import { canUnlockWithVideo, useAdMob } from "../hooks/useAdMob";
import { mayCreate, spendPass } from "../utils/videoPass";

// The phone's own day: toISOString() is still yesterday in the early morning in India.
const today = new Date().toLocaleDateString("en-CA");

const defaultTournamentForm: TournamentInput = {
  name: "",
  organizerName: "",
  startDate: today,
  endDate: today,
  location: "",
  logoUrl: "",
  ballType: "tennis",
  customBallType: "",
  oversPerMatch: 10,
  matchLengthMode: "overs",
  ballsPerMatch: 30,
  format: "league",
  status: "draft",
  squadMode: "teams_only",
  visibility: "public",
};

// Fields get their look from the theme (MuiOutlinedInput); only the label
// weight is set here.
const fieldSx = {
  "& .MuiInputLabel-root": {
    color: "#55665f",
    fontWeight: 700,
  },
  "& .MuiInputLabel-root.Mui-focused": { color: BOARD.green },
} as const;

const sectionSx = pavilionSectionSx;

const primaryButtonSx = goldButtonSx;

const softButtonSx = ghostButtonSx;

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
  mapUrl: form.mapUrl?.trim() || undefined,
  logoUrl: form.logoUrl?.trim(),
  customBallType: form.ballType === "custom" ? form.customBallType?.trim() : "",
  oversPerMatch: Math.max(1, Number(form.oversPerMatch) || 1),
  matchLengthMode: form.matchLengthMode === "balls" ? "balls" : "overs",
  ballsPerMatch: Math.min(
    300,
    Math.max(5, Math.round((Number(form.ballsPerMatch) || 30) / 5) * 5),
  ),
});

const statusLabel = (status: TournamentStatus) => {
  if (status === "active") return "Live";
  if (status === "completed") return "Completed";
  return "Upcoming";
};

const squadModeLabel = (mode?: TournamentSquadMode) =>
  mode === "with_players" ? "Teams with players" : "Teams only";

const TournamentManager: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { showInterstitial } = useAdMob();
  // Deterministic false on first render -- see the matching comment in
  // AppBar.tsx. The effect below syncs the real value immediately after
  // mount instead of reading AuthService synchronously here.
  const [isLoggedIn, setIsLoggedIn] = React.useState(false);
  const [tournamentSearchQuery, setTournamentSearchQuery] = React.useState("");
  // What's actually sent to the server: the typed text, settled for a moment
  // so we don't query on every keystroke.
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<TournamentStatus | "all">("all");
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(tournamentSearchQuery.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [tournamentSearchQuery]);
  const isFiltering = Boolean(debouncedSearch) || statusFilter !== "all";
  const [tournamentForm, setTournamentForm] = React.useState<TournamentInput>(
    defaultTournamentForm,
  );
  const [showTournamentForm, setShowTournamentForm] = React.useState(false);
  const [createStep, setCreateStep] = React.useState(0);
  const [savingTournament, setSavingTournament] = React.useState(false);
  const [error, setError] = React.useState("");
  const [formError, setFormError] = React.useState("");
  const [showMore, setShowMore] = React.useState(false);
  const [success, setSuccess] = React.useState("");
  const interstitialShown = useRef(false);

  useEffect(() => {
    if (interstitialShown.current) return;

    interstitialShown.current = true;
    // Coming to create one: a video may be asked for next, so not two in a row.
    if (canUnlockWithVideo() && new URLSearchParams(window.location.search).get("create") === "1") return;
    showInterstitial();
  }, [showInterstitial]);

  React.useEffect(() => {
    setIsLoggedIn(AuthService.isLoggedIn());
    return AuthService.subscribe(() => {
      setIsLoggedIn(AuthService.isLoggedIn());
    });
  }, []);

  type TournamentsPage = {
    tournaments: TournamentRecord[];
    pagination?: PaginationMeta;
  };

  // Keyed, page-cached tournament list -- SWR keeps each loaded page around
  // (keyed on ["tournaments-list", page]) so leaving this screen and coming
  // back (e.g. from a tournament's detail page) renders the previously
  // loaded pages instantly from cache while it quietly revalidates in the
  // background, instead of showing a blank spinner every time.
  const getTournamentsPageKey = React.useCallback(
    (pageIndex: number, previousPageData: TournamentsPage | null) => {
      if (!isLoggedIn) return null;
      if (previousPageData && !previousPageData.pagination?.hasMore) {
        return null;
      }
      return ["tournaments-list", pageIndex + 1, debouncedSearch, statusFilter] as const;
    },
    [isLoggedIn, debouncedSearch, statusFilter],
  );

  const {
    data: tournamentPages,
    error: tournamentsError,
    isLoading: loading,
    isValidating: isValidatingTournaments,
    size: tournamentsPageCount,
    setSize: setTournamentsPageCount,
  } = useSWRInfinite<TournamentsPage>(
    getTournamentsPageKey,
    ([, page, q, status]: readonly [string, number, string, TournamentStatus | "all"]) =>
      TournamentService.getTournaments({ page, q, status: status === "all" ? undefined : status }),
    // Keep showing the current list while a new search loads.
    { keepPreviousData: true },
  );

  const tournaments = React.useMemo(
    () => (tournamentPages ?? []).flatMap((page) => page.tournaments),
    [tournamentPages],
  );
  const hasMoreTournaments = Boolean(
    tournamentPages &&
      tournamentPages[tournamentPages.length - 1]?.pagination?.hasMore,
  );
  const loadingMoreTournaments =
    isValidatingTournaments && tournamentsPageCount > 1;

  React.useEffect(() => {
    if (tournamentsError) {
      setError(
        tournamentsError instanceof Error
          ? tournamentsError.message
          : "Unable to load tournaments right now.",
      );
    } else if (tournamentPages) {
      setError((current) => (current ? "" : current));
    }
  }, [tournamentsError, tournamentPages]);

  // Searching and filtering happen on the server, across every tournament
  // (not just the pages loaded so far).
  const filteredTournaments = tournaments;
  const tournamentsTotal = tournamentPages?.[0]?.pagination?.total ?? tournaments.length;
  // Shown once there's something to search, and kept while a search is
  // active even if it narrows the list down to a few.
  const [showSearchTools, setShowSearchTools] = React.useState(false);
  React.useEffect(() => {
    if (!isFiltering && tournamentsTotal > 3) setShowSearchTools(true);
  }, [isFiltering, tournamentsTotal]);

  const loadMoreTournaments = React.useCallback(() => {
    if (loadingMoreTournaments || !hasMoreTournaments) return;
    void setTournamentsPageCount((size) => size + 1);
  }, [hasMoreTournaments, loadingMoreTournaments, setTournamentsPageCount]);

  React.useEffect(() => {
    const deletedTournamentName = (
      location.state as { deletedTournamentName?: string } | null
    )?.deletedTournamentName;
    if (deletedTournamentName) {
      setSuccess(`"${deletedTournamentName}" was deleted.`);
      navigate(location.pathname, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  React.useEffect(() => {
    if (!loading && isLoggedIn && tournamentPages && !isFiltering && tournaments.length === 0 && !showTournamentForm) {
      openCreateForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, loading, tournaments.length]);

  const updateTournamentField = <K extends keyof TournamentInput>(
    field: K,
    value: TournamentInput[K],
  ) => {
    setFormError("");
    setTournamentForm((current) => ({ ...current, [field]: value }));
  };

  // Validates one step of the create flow; returns an error message or "".
  const validateCreateStep = (step: number): string => {
    const f = tournamentForm;
    if (step === 0) {
      if (!f.name.trim()) return "Give your tournament a name.";
      if (!f.location.trim()) return "Add the ground or city.";
      if (!f.organizerName.trim()) return "Add the organizer's name.";
      if (f.startDate < today) return "Start date should be today or later.";
      if (f.endDate < f.startDate) return "End date should be on or after the start date.";
    }
    if (step === 1) {
      if (f.ballType === "custom" && !f.customBallType?.trim()) return "Name the custom ball type.";
      return lengthProblem(lengthOf(f));
    }
    return "";
  };

  const goToCreateStep = (target: number) => {
    for (let step = 0; step < target; step += 1) {
      const problem = validateCreateStep(step);
      if (problem) {
        setFormError(problem);
        setCreateStep(step);
        return;
      }
    }
    setFormError("");
    setCreateStep(target);
  };

  /** Most people run the same kind of tournament at the same ground again. */
  const rulesOfLast = (): Partial<TournamentInput> => {
    const last = tournaments.find((tournament) => tournament.myRole !== "scorer");
    if (!last) return {};
    return {
      location: last.location ?? "",
      mapUrl: last.mapUrl ?? "",
      ballType: last.ballType,
      customBallType: last.customBallType ?? "",
      // A Test's 90 is overs in a day, not the length of a match.
      oversPerMatch: (last.matchType !== "test" && last.oversPerMatch) || defaultTournamentForm.oversPerMatch,
      matchLengthMode: last.matchLengthMode ?? "overs",
      ballsPerMatch: last.ballsPerMatch || defaultTournamentForm.ballsPerMatch,
      ...(TEST_MATCHES_OPEN ? { matchType: last.matchType, testDays: last.testDays } : {}),
    };
  };
  // Opened from Home or My Teams, the form is there before the list is loaded:
  // fill it in then, unless something was typed already.
  const hasTournaments = tournaments.length > 0;
  useEffect(() => {
    if (!hasTournaments || !showTournamentForm || createStep > 0) return;
    setTournamentForm((current) => (current.location ? current : { ...current, ...rulesOfLast() }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasTournaments]);

  const openCreateForm = () => {
    const userName = (AuthService.getUser() as { name?: string } | null)?.name ?? "";
    setTournamentForm({
      ...defaultTournamentForm,
      ...rulesOfLast(),
      organizerName: userName,
      squadMode: "with_players",
    });
    setShowMore(!userName);
    setCreateStep(0);
    setFormError("");
    setShowTournamentForm(true);
  };

  /** In the apps, every tournament after the first one asks for a video. */
  const startCreating = async () => {
    if (await mayCreate("tournament")) openCreateForm();
  };

  // Each step starts at its top, not where the last one was left.
  useEffect(() => {
    if (showTournamentForm) window.scrollTo({ top: 0, behavior: "auto" });
  }, [createStep, showTournamentForm]);

  // "Create tournament" on Home links here with ?create=1: open the form
  // straight away (once we know the user is logged in), then drop the flag
  // so a refresh or back doesn't reopen it.
  useEffect(() => {
    if (!isLoggedIn) return;
    const params = new URLSearchParams(location.search);
    if (params.get("create") !== "1") return;
    void startCreating();
    params.delete("create");
    const rest = params.toString();
    navigate({ pathname: location.pathname, search: rest ? `?${rest}` : "" }, { replace: true, state: location.state });
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, location.search]);

  const handleSaveTournament = async (event: React.FormEvent) => {
    event.preventDefault();
    if (createStep < 2) {
      goToCreateStep(createStep + 1);
      return;
    }
    const payload = normalizeTournamentInput(tournamentForm);
    const problemStep = [0, 1].find((step) => validateCreateStep(step));
    if (problemStep !== undefined) {
      goToCreateStep(2);
      return;
    }

    setSavingTournament(true);
    setFormError("");
    setSuccess("");
    try {
      const saved = await TournamentService.createTournament(payload);
      spendPass("tournament");
      setTournamentForm(defaultTournamentForm);
      setShowTournamentForm(false);
      // "New tournament with this team" on My Teams: put the team in straight away.
      const teamId = (location.state as { focusSavedTeamId?: string } | null)?.focusSavedTeamId;
      if (teamId) {
        try {
          const team = (await TeamLibraryService.getTeams()).find((x) => x.id === teamId);
          if (team) await joinTournament(team, saved);
        } catch {
          // The tournament is there; the team can be added on its page.
        }
      }
      navigate(`/tournaments/${saved.id}${teamId ? "?tab=teams" : ""}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save tournament.",
      );
    } finally {
      setSavingTournament(false);
    }
  };

  const handleLogin = () => {
    navigate("/login", {
      state: { next_redirect: `${location.pathname}${location.search}` },
    });
  };

  return (
    <>
      <MetaHelmet
        pageTitle="Tournament Management"
        canonical={location.pathname}
        description="Create cricket tournaments, register teams, add players, and prepare league or knockout fixtures."
      />
      <AppBar showHomeMenuItem />
      <Box
        sx={{
          py: { xs: 2.5, sm: 4 },
          px: { xs: 1.4, sm: 2.5 },
          pb: { xs: 8, sm: 8 },
          ...pavilionPageSx,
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
            {showTournamentForm ? "New tournament" : "Tournaments"}
          </PageTitleWithBack>

          {!isLoggedIn && !showTournamentForm && (
          <PavilionHero
            sx={{ mb: 2 }}
            eyebrow="League · Knockout"
            title="Run your own tournament"
            subtitle="Name it, pick the overs, add the teams. It takes about a minute."
            watermark={<EmojiEventsRounded />}
            chips={
              <>
                <GlassChip icon={<EmojiEventsRounded />}>League</GlassChip>
                <GlassChip icon={<SportsCricketRounded />}>Knockout</GlassChip>
              </>
            }
          />
          )}

          {isLoggedIn && !showTournamentForm && (
            <ListHeader
              summary={
                loading
                  ? "Your tournaments"
                  : `${tournamentsTotal} ${tournamentsTotal === 1 ? "tournament" : "tournaments"}`
              }
              action="New tournament"
              onAction={() => void startCreating()}
              gaClick="create_tournament"
            />
          )}

          {!isLoggedIn && (
            <Alert
              severity="info"
              action={
                <Button
                  startIcon={<LoginRounded />}
                  onClick={handleLogin}
                  size="small"
                  sx={{ fontWeight: 900 }}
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
                sx={{ fontWeight: 900, color: BOARD.green, mb: 0.5 }}
              >
                Login to manage tournaments
              </Typography>
              <Typography sx={{ color: "#526274", fontWeight: 600, mb: 2 }}>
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
                {!showTournamentForm ? null : (
                  <Paper
                    component="form"
                    elevation={0}
                    onSubmit={handleSaveTournament}
                    sx={sectionSx}
                  >
                    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 1.5 }}>
                      <Typography component="h2" sx={{ fontWeight: 900, color: BOARD.green, fontSize: "calc(19px * var(--app-font-scale, 1))", lineHeight: 1.25 }}>
                        {["Name, place and dates", "How will you play?", "Teams"][createStep]}
                      </Typography>
                      <Button
                        type="button"
                        onClick={() => {
                          setTournamentForm(defaultTournamentForm);
                          setFormError("");
                          setShowTournamentForm(false);
                        }}
                        sx={{ ...softButtonSx, flexShrink: 0 }}
                      >
                        Cancel
                      </Button>
                    </Stack>

                    {/* Step indicator */}
                    <Stack direction="row" spacing={1} sx={{ mb: 2.25 }}>
                      {["Basics", "Rules", "Teams"].map((label, index) => (
                        <Box
                          key={label}
                          component="button"
                          type="button"
                          onClick={() => (index < createStep ? setCreateStep(index) : goToCreateStep(index))}
                          sx={{ all: "unset", cursor: "pointer", flex: 1 }}
                        >
                          <Box sx={{ height: 5, borderRadius: 99, background: index <= createStep ? "linear-gradient(90deg, #1f5443 0%, #0F2E25 100%)" : "#e3e9ef" }} />
                          <Typography sx={{ mt: 0.6, fontSize: 12.5, fontWeight: 900, color: index <= createStep ? BOARD.green : "#8a96a3" }}>
                            {index + 1}. {label}
                          </Typography>
                        </Box>
                      ))}
                    </Stack>

                    {createStep === 0 && (
                      <Box sx={{ ...gridSx, gridTemplateColumns: "repeat(auto-fit, minmax(min(145px, 100%), 1fr))" }}>
                        <TextField
                          label="Tournament name"
                          placeholder="e.g. Monsoon Premier League"
                          value={tournamentForm.name}
                          onChange={(event) => updateTournamentField("name", event.target.value)}
                          sx={{ ...fieldSx, gridColumn: "1 / -1" }}
                        />
                        <PlaceField
                          suggest
                          label="Ground / city"
                          placeholder="e.g. Shivaji Park, Mumbai"
                          value={{ name: tournamentForm.location, mapUrl: tournamentForm.mapUrl ?? "" }}
                          onChange={({ name, mapUrl }) => {
                            setFormError("");
                            setTournamentForm((current) => ({ ...current, location: name, mapUrl }));
                          }}
                          sx={{ gridColumn: "1 / -1", minWidth: 0 }}
                          inputSx={fieldSx}
                        />
                        <TextField
                          label="Starts"
                          type="date"
                          value={tournamentForm.startDate}
                          onChange={(event) => {
                            const nextStartDate = event.target.value;
                            setTournamentForm((current) => ({
                              ...current,
                              startDate: nextStartDate,
                              endDate: current.endDate < nextStartDate ? nextStartDate : current.endDate,
                            }));
                          }}
                          InputLabelProps={{ shrink: true }}
                          inputProps={{ min: today }}
                          sx={fieldSx}
                        />
                        <TextField
                          label="Ends"
                          type="date"
                          value={tournamentForm.endDate}
                          onChange={(event) => updateTournamentField("endDate", event.target.value)}
                          InputLabelProps={{ shrink: true }}
                          inputProps={{ min: tournamentForm.startDate || today }}
                          sx={fieldSx}
                        />
                        {showMore ? (
                          <>
                        <TextField
                          label="Organizer"
                          value={tournamentForm.organizerName}
                          onChange={(event) => updateTournamentField("organizerName", event.target.value)}
                          sx={{ ...fieldSx, gridColumn: "1 / -1" }}
                        />
                        <Box sx={{ gridColumn: "1 / -1" }}>
                          <LogoUploadField
                            label="Logo (optional)"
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
                          </>
                        ) : (
                          <Button
                            type="button"
                            startIcon={<AddRounded />}
                            onClick={() => setShowMore(true)}
                            sx={{ gridColumn: "1 / -1", justifySelf: "start", minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: BOARD.green }}
                          >
                            Add a logo or change the organizer
                          </Button>
                        )}
                      </Box>
                    )}

                    {createStep === 1 && (
                      <Stack spacing={2.25}>
                        <Box>
                          <Typography sx={{ fontWeight: 900, color: BOARD.green, mb: 0.75 }}>Ball</Typography>
                          <ToggleButtonGroup
                            value={tournamentForm.ballType}
                            exclusive
                            size="small"
                            onChange={(_event, value) => value && updateTournamentField("ballType", value as TournamentBallType)}
                          >
                            <ToggleButton value="tennis" sx={{ px: 2, fontWeight: 800, textTransform: "none" }}>🎾 Tennis</ToggleButton>
                            <ToggleButton value="leather" sx={{ px: 2, fontWeight: 800, textTransform: "none" }}>🏏 Leather</ToggleButton>
                            <ToggleButton value="custom" sx={{ px: 2, fontWeight: 800, textTransform: "none" }}>Other</ToggleButton>
                          </ToggleButtonGroup>
                          {tournamentForm.ballType === "custom" && (
                            <TextField
                              label="Ball type"
                              placeholder="e.g. Rubber, Season"
                              size="small"
                              value={tournamentForm.customBallType}
                              onChange={(event) => updateTournamentField("customBallType", event.target.value)}
                              sx={{ ...fieldSx, mt: 1, display: "block", maxWidth: 280 }}
                            />
                          )}
                        </Box>
                        <Box>
                          <Typography sx={{ fontWeight: 900, color: BOARD.green, mb: 0.75 }}>Match format</Typography>
                          <MatchFormatPicker
                            allowTest
                            value={lengthOf(tournamentForm)}
                            onChange={(length) => {
                              setFormError("");
                              setTournamentForm((current) => ({ ...current, ...lengthToTournament(length) }));
                            }}
                          />
                        </Box>
                        <Box>
                          <Typography sx={{ fontWeight: 900, color: BOARD.green, mb: 0.75 }}>Type of tournament</Typography>
                          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: 1 }}>
                            {([
                              { value: "league", title: "League (round robin)", body: "Teams play each other for points. Add groups, semi-finals and a final later if you want." },
                              { value: "knockout", title: "Knockout", body: "Lose and you're out. Quickest way to a champion." },
                            ] as const).map((option) => {
                              const selected = tournamentForm.format === option.value;
                              return (
                                <Box
                                  key={option.value}
                                  component="button"
                                  type="button"
                                  onClick={() => updateTournamentField("format", option.value as TournamentFormat)}
                                  sx={{
                                    all: "unset",
                                    cursor: "pointer",
                                    p: 1.5,
                                    borderRadius: 2,
                                    border: "2px solid",
                                    borderColor: selected ? BOARD.green : "rgba(12,53,88,0.14)",
                                    background: selected ? "rgba(217,180,90,0.14)" : "#fff",
                                  }}
                                >
                                  <Typography sx={{ fontWeight: 900, color: BOARD.green }}>{option.title}</Typography>
                                  <Typography sx={{ fontSize: 13, color: "#526274", fontWeight: 600 }}>{option.body}</Typography>
                                </Box>
                              );
                            })}
                          </Box>
                        </Box>
                      </Stack>
                    )}

                    {createStep === 2 && (
                      <Stack spacing={2}>
                        <Box>
                          <Typography sx={{ fontWeight: 900, color: BOARD.green, mb: 0.75 }}>How will teams be added?</Typography>
                          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" }, gap: 1 }}>
                            {([
                              { value: "with_players", title: "Teams with players", badge: "Recommended", body: "Add squads (or pick saved teams). Unlocks player stats, leaders and records, and players get notified." },
                              { value: "players_first", title: "Start with players", badge: "Make teams later", body: "Add everyone who's playing first, then pick them into teams. Same player stats as teams with players." },
                              { value: "teams_only", title: "Teams only", badge: "Fastest", body: "Just team names and captains. Scores and points table only, no player stats." },
                            ] as const).map((option) => {
                              const current =
                                tournamentForm.teamSetup === "players" ? "players_first" : tournamentForm.squadMode ?? "teams_only";
                              const selected = current === option.value;
                              return (
                                <Box
                                  key={option.value}
                                  component="button"
                                  type="button"
                                  onClick={() =>
                                    setTournamentForm((prev) => ({
                                      ...prev,
                                      squadMode: option.value === "teams_only" ? "teams_only" : "with_players",
                                      teamSetup: option.value === "players_first" ? "players" : "teams",
                                    }))
                                  }
                                  sx={{
                                    all: "unset",
                                    cursor: "pointer",
                                    p: 1.5,
                                    borderRadius: 2,
                                    border: "2px solid",
                                    borderColor: selected ? BOARD.green : "rgba(12,53,88,0.14)",
                                    background: selected ? "rgba(217,180,90,0.14)" : "#fff",
                                  }}
                                >
                                  <Stack direction="row" spacing={0.75} alignItems="center">
                                    <Typography sx={{ fontWeight: 900, color: BOARD.green }}>{option.title}</Typography>
                                    <Chip size="small" label={option.badge} sx={{ height: 20, fontSize: 11, fontWeight: 900, bgcolor: "rgba(11,127,97,0.12)", color: "#0b7f61" }} />
                                  </Stack>
                                  <Typography sx={{ fontSize: 13, color: "#526274", fontWeight: 600, mt: 0.25 }}>{option.body}</Typography>
                                </Box>
                              );
                            })}
                          </Box>
                        </Box>
                        <Box>
                          <Typography sx={{ fontWeight: 900, color: BOARD.green, mb: 0.75 }}>Who can see it?</Typography>
                          <VisibilityPicker
                            value={tournamentForm.visibility ?? "public"}
                            options={TOURNAMENT_VISIBILITY_OPTIONS}
                            onChange={(v) => updateTournamentField("visibility", v)}
                          />
                          <Typography sx={{ fontSize: 12.5, color: "#6b7785", fontWeight: 600, mt: 0.75 }}>
                            You can change this any time from the tournament page.
                          </Typography>
                        </Box>
                        <Typography sx={{ fontWeight: 700, color: BOARD.green, fontSize: "calc(14px * var(--app-font-scale, 1))", overflowWrap: "anywhere" }}>
                          {[
                            tournamentForm.name.trim(),
                            tournamentForm.location.trim(),
                            formatText(tournamentForm),
                            tournamentForm.format === "knockout" ? "Knockout" : "League",
                          ].join(" · ")}
                          <Box component="span" sx={{ display: "block", mt: 0.25, color: "#526274", fontWeight: 600, fontSize: "calc(12.5px * var(--app-font-scale, 1))" }}>
                            Next you add the teams. Everything can be changed later.
                          </Box>
                        </Typography>
                      </Stack>
                    )}

                    {formError && (
                      <Alert severity="error" sx={{ mt: 2, fontWeight: 700, borderRadius: 2 }}>
                        {formError}
                      </Alert>
                    )}
                    <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                      {createStep > 0 && (
                        <Button
                          type="button"
                          onClick={() => {
                            setFormError("");
                            setCreateStep((step) => Math.max(0, step - 1));
                          }}
                          sx={{ ...softButtonSx, minHeight: { xs: 42, sm: 48 }, flexShrink: 0 }}
                        >
                          Back
                        </Button>
                      )}
                      <Button
                        type="submit"
                        variant="contained"
                        startIcon={
                          savingTournament ? (
                            <AppSpinner size={18} color="inherit" />
                          ) : createStep === 2 ? (
                            <SaveRounded />
                          ) : undefined
                        }
                        disabled={savingTournament}
                        sx={{ ...primaryButtonSx, flex: 1, minHeight: { xs: 42, sm: 48 } }}
                      >
                        {createStep === 2 ? "Create tournament" : "Next"}
                      </Button>
                    </Stack>
                  </Paper>
                )}

                {!showTournamentForm && (
                <Paper elevation={0} sx={{ ...sectionSx, ...flatSx }}>
                  <Stack
                    sx={{ mb: showSearchTools ? 1.5 : 0 }}
                  >
                    {showSearchTools && (
                      <TextField
                        placeholder="Search by name or place"
                        size="small"
                        value={tournamentSearchQuery}
                        onChange={(event) =>
                          setTournamentSearchQuery(event.target.value)
                        }
                        sx={{ ...fieldSx, width: "100%", maxWidth: { sm: 420 } }}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <SearchRounded
                                fontSize="small"
                                sx={{ color: "#526274" }}
                              />
                            </InputAdornment>
                          ),
                        }}
                      />
                    )}
                  </Stack>

                  {showSearchTools && (
                    <ToggleButtonGroup
                      exclusive
                      size="small"
                      value={statusFilter}
                      onChange={(_event, value: TournamentStatus | "all" | null) => value && setStatusFilter(value)}
                      sx={{
                        mb: 1.5,
                        flexWrap: "wrap",
                      }}
                    >
                      <ToggleButton value="all">All</ToggleButton>
                      <ToggleButton value="active">Live</ToggleButton>
                      <ToggleButton value="draft">Upcoming</ToggleButton>
                      <ToggleButton value="completed">Completed</ToggleButton>
                    </ToggleButtonGroup>
                  )}

                  {loading ? (
                    <ListSkeleton rows={4} label="Loading tournaments" />
                  ) : tournaments.length === 0 && isFiltering ? (
                    <Alert severity="info">
                      {debouncedSearch
                        ? `No ${statusFilter === "all" ? "" : `${statusLabel(statusFilter).toLowerCase()} `}tournaments match “${debouncedSearch}”.`
                        : `No ${statusLabel(statusFilter as TournamentStatus).toLowerCase()} tournaments.`}
                    </Alert>
                  ) : tournaments.length === 0 ? (
                    <Stack
                      alignItems="center"
                      spacing={1.2}
                      sx={{
                        py: 4,
                        px: 2,
                        borderRadius: 2,
                        border: "1.5px dashed rgba(217,180,90,0.55)",
                        background: "rgba(217,180,90,0.06)",
                        textAlign: "center",
                      }}
                    >
                      <Avatar
                        sx={{
                          width: 52,
                          height: 52,
                          background: "linear-gradient(150deg, #1d4b3b 0%, #0F2E25 100%)",
                          color: BOARD.goldLight,
                        }}
                      >
                        <EmojiEventsRounded />
                      </Avatar>
                      <Typography sx={{ color: BOARD.green, fontWeight: 900 }}>
                        No tournaments yet
                      </Typography>
                      <Typography sx={{ color: "#526274", fontWeight: 600 }}>
                        Tap New tournament above to start registering teams and
                        scheduling matches.
                      </Typography>
                    </Stack>
                  ) : (
                    <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: filteredTournaments.length > 1 ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)" } }}>
                      {filteredTournaments.map((tournament) => {
                        return (
                          <PavilionListRow
                            key={tournament.id}
                            onClick={() =>
                              navigate(`/tournaments/${tournament.id}`)
                            }
                            accent={
                              tournament.status === "active"
                                ? "linear-gradient(180deg, #2fb37a, #1b8a5a)"
                                : tournament.status === "completed"
                                  ? undefined
                                  : "linear-gradient(180deg, #b8c4bf, #8fa09a)"
                            }
                            avatar={
                              <Avatar
                                src={tournament.logoUrl || undefined}
                                sx={{
                                  width: 46,
                                  height: 46,
                                  fontWeight: 900,
                                  border: "2px solid rgba(217,180,90,0.55)",
                                  boxShadow: "0 3px 10px rgba(6,24,18,0.15)",
                                  background: tournament.logoUrl
                                    ? undefined
                                    : getTeamAvatarGradient(
                                        tournament.id || tournament.name,
                                      ),
                                }}
                              >
                                {tournament.name.slice(0, 1).toUpperCase()}
                              </Avatar>
                            }
                            title={tournament.name}
                            meta={
                              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                                <StatusPill status={tournament.status} label={statusLabel(tournament.status)} />
                                <Typography sx={{ color: "#55665f", fontSize: 12.5, fontWeight: 700 }}>
                                  {tournament.myRole === "scorer" ? "You score · " : ""}{(tournament.teams ?? []).length} teams · {squadModeLabel(tournament.squadMode)}
                                </Typography>
                              </Stack>
                            }
                          />
                        );
                      })}
                    </Box>
                  )}
                  {hasMoreTournaments && (
                    <Button
                      type="button"
                      onClick={loadMoreTournaments}
                      disabled={loadingMoreTournaments}
                      sx={{ ...ghostButtonSx, mt: 1.5, display: "flex", mx: "auto" }}
                    >
                      {loadingMoreTournaments ? "Loading..." : "Load more"}
                    </Button>
                  )}
                </Paper>
                )}
              </Stack>
            </Box>
          )}
        </Box>
      </Box>
    </>
  );
};

export default TournamentManager;
