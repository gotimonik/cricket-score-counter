import InlineAd from "./InlineAd";
import { formatText } from "../utils/matchFormats";
import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  InputAdornment,
  Paper,
  Stack,
  Tab,
  TextField,
  Typography,
} from "@mui/material";
import { EmojiEventsRounded, CampaignRounded, LeaderboardRounded, RefreshRounded, PersonSearchRounded, PlaceRounded, SearchRounded } from "@mui/icons-material";
import AppBar from "./AppBar";
import LiveAuctions, { useLiveAuctions } from "./auction/LiveAuctions";
import MetaHelmet from "./MetaHelmet";
import PageTitleWithBack from "./PageTitleWithBack";
import ExploreService, { tournamentWhen, type LiveMatchSummary, type PageMeta, type PublicTournamentSummary, type TournamentWhen } from "../services/ExploreService";
import type { PublicPlayer } from "../services/PlayerAccountService";
import { resolveApiMediaUrl } from "../utils/mediaUrl";
import { startAs } from "../utils/playerOnboarding";
import PlayerAvatar from "./player/PlayerAvatar";
import RegisteredBadge from "./player/RegisteredBadge";
import { primaryButtonSx } from "./player/buttonStyles";
import useSwipeTabs from "../hooks/useSwipeTabs";
import LiveMatchCard, { livePulseDotSx as pulseDotSx } from "./live/LiveMatchCard";
import { keepLiveMatchOrder } from "../utils/liveMatchOrder";
import { FadeIn, ListRowSkeleton, LiveMatchCardSkeleton, SkeletonGroup } from "./ui/Skeletons";
import { keepPage, peekPage } from "../utils/pageCache";
import { formatDate, ink, muted, sectionSx } from "./profile/ProfileUi";
import SlideTabs from "./ui/SlideTabs";

type Kind = "players" | "tournaments" | "live";
type StatusFilter = "" | TournamentWhen;
/** The "All" tournaments view: one section per status, each with a few cards. */
type SectionStatus = Exclude<StatusFilter, "">;
type TournamentSection = { items: PublicTournamentSummary[]; total: number };
const SECTION_PREVIEW = 4;
const TOURNAMENT_SECTIONS: ReadonlyArray<{ status: SectionStatus; title: string; empty: string }> = [
  { status: "live", title: "Live tournaments", empty: "No tournaments are on today." },
  { status: "upcoming", title: "Upcoming tournaments", empty: "No upcoming tournaments announced yet." },
  { status: "recent", title: "Recent tournaments", empty: "No tournaments have finished yet." },
];
const KINDS: readonly Kind[] = ["players", "tournaments", "live"];
const KIND_PATH: Record<Kind, string> = { players: "/explore", tournaments: "/explore/tournaments", live: "/explore/live" };
const LIVE_REFRESH_MS = 10_000;

const kindFromPath = (pathname: string): Kind =>
  pathname.endsWith("/tournaments") ? "tournaments" : pathname.endsWith("/live") ? "live" : "players";


const useDebounced = <T,>(value: T, ms = 350) => {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
};

/** Live / Upcoming / Completed, from the tournament's dates (not its status). */
const whenChip = (t: { startDate: string; endDate: string }) => {
  const map: Record<TournamentWhen, { label: string; bg: string; fg: string }> = {
    live: { label: "Live", bg: "#dcf5e7", fg: "#0d6b3d" },
    recent: { label: "Completed", bg: "#edf1f4", fg: "#4a5560" },
    upcoming: { label: "Upcoming", bg: "#fff0c2", fg: "#6b4a00" },
  };
  const m = map[tournamentWhen(t)];
  return <Chip size="small" label={m.label} sx={{ height: 20, fontSize: 11, fontWeight: 900, bgcolor: m.bg, color: m.fg }} />;
};

const PlayerCard: React.FC<{ p: PublicPlayer; onOpen: () => void }> = ({ p, onOpen }) => (
  <Paper
    elevation={0}
    onClick={onOpen}
    sx={{ ...sectionSx, p: { xs: 1.25, sm: 1.5 }, cursor: "pointer", transition: "transform 120ms, box-shadow 120ms", "&:hover": { transform: "translateY(-2px)", boxShadow: "0 14px 34px rgba(8,26,56,0.12)" } }}
  >
    <Stack direction="row" spacing={1.25} alignItems="center">
      <PlayerAvatar name={p.name} avatarUrl={p.avatarUrl} size={52} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 900, color: ink, fontSize: 15.5, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>{p.name}</Typography>
          {p.registered && <RegisteredBadge />}
        </Stack>
        <Typography sx={{ color: muted, fontWeight: 700, fontSize: 12.5, whiteSpace: "normal", overflowWrap: "break-word" }}>
          @{p.username}
          {p.city ? ` · ${p.city}` : ""}
        </Typography>
        <Stack direction="row" spacing={0.5} sx={{ mt: 0.4 }} flexWrap="wrap" useFlexGap>
          {[p.role, p.battingStyle, p.bowlingStyle].filter(Boolean).slice(0, 2).map((x) => (
            <Chip key={x} size="small" label={x} sx={{ height: 20, fontSize: 11, fontWeight: 800, background: "#eef5f7", color: "#185a9d" }} />
          ))}
        </Stack>
      </Box>
    </Stack>
  </Paper>
);

const TournamentCard: React.FC<{ t: PublicTournamentSummary; onOpen: () => void }> = ({ t, onOpen }) => (
  <Paper
    elevation={0}
    onClick={onOpen}
    sx={{ ...sectionSx, p: { xs: 1.25, sm: 1.5 }, cursor: "pointer", transition: "transform 120ms, box-shadow 120ms", "&:hover": { transform: "translateY(-2px)", boxShadow: "0 14px 34px rgba(8,26,56,0.12)" } }}
  >
    <Stack direction="row" spacing={1.25} alignItems="center">
      <Avatar
        src={resolveApiMediaUrl(t.logoUrl) || undefined}
        variant="rounded"
        sx={{ width: { xs: 46, sm: 52 }, height: { xs: 46, sm: 52 }, flex: "none", borderRadius: 2, background: "linear-gradient(135deg, var(--app-accent-start, #43cea2) 0%, var(--app-accent-end, #185a9d) 100%)" }}
      >
        <EmojiEventsRounded sx={{ color: "#fff", fontSize: { xs: 24, sm: 28 }, filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.35))" }} />
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 900, color: ink, fontSize: { xs: 15, sm: 15.5 }, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>{t.name}</Typography>
          <Box sx={{ flex: "none" }}>{whenChip(t)}</Box>
        </Stack>
        <Stack direction="row" spacing={0.4} alignItems="center" sx={{ color: muted, minWidth: 0 }}>
          <PlaceRounded sx={{ fontSize: 14, flex: "none" }} />
          <Typography sx={{ fontWeight: 700, fontSize: 12.5, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>
            {t.location} · {formatDate(t.startDate, false)} – {formatDate(t.endDate)}
          </Typography>
        </Stack>
        <Typography sx={{ color: "#526274", fontWeight: 700, fontSize: 12.5, whiteSpace: "normal", overflowWrap: "break-word" }}>
          {t.teamsCount ?? 0} teams · {t.matchesCompleted ?? 0} played · {formatText(t)}
        </Typography>
        {t.organizerName && (
          <Typography sx={{ color: muted, fontWeight: 600, fontSize: 12, whiteSpace: "normal", overflowWrap: "break-word" }}>
            by {t.organizerName}
          </Typography>
        )}
      </Box>
    </Stack>
  </Paper>
);

/** One answer of the server for the page: what to show for a tab, search and filter. */
type Found =
  | { kind: "live"; matches: LiveMatchSummary[] }
  | { kind: "players"; players: PublicPlayer[]; meta: PageMeta }
  | { kind: "sections"; sections: Record<SectionStatus, TournamentSection> }
  | { kind: "tournaments"; tournaments: PublicTournamentSummary[]; meta: PageMeta };
const cacheKey = (kind: Kind, q: string, status: StatusFilter) => `explore|${kind}|${q.length >= 2 ? q : ""}|${kind === "tournaments" ? status : ""}`;

/** /explore — find public players and tournaments, no login needed. */
const ExplorePage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const initialKind: Kind = kindFromPath(location.pathname);
  const [kind, setKind] = React.useState<Kind>(initialKind);
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("");
  const q = useDebounced(query.trim());
  // Coming back from a player or tournament: what was here, at once.
  const [before] = React.useState(() => peekPage<Found>(cacheKey(initialKind, "", "")));
  const [players, setPlayers] = React.useState<PublicPlayer[]>(before?.kind === "players" ? before.players : []);
  const [tournaments, setTournaments] = React.useState<PublicTournamentSummary[]>([]);
  const [sections, setSections] = React.useState<Record<SectionStatus, TournamentSection> | null>(before?.kind === "sections" ? before.sections : null);
  const [liveMatches, setLiveMatches] = React.useState<LiveMatchSummary[] | null>(before?.kind === "live" ? before.matches : null);
  const [liveUpdatedAt, setLiveUpdatedAt] = React.useState<number | null>(null);
  const [liveRefreshing, setLiveRefreshing] = React.useState(false);
  const [meta, setMeta] = React.useState<PageMeta | null>(null);
  const [loading, setLoading] = React.useState(!before);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState("");

  const load = React.useCallback(
    async (page: number): Promise<Found> => {
      const searchTerm = q.length >= 2 ? q : "";
      if (kind === "live") return { kind: "live", matches: (await ExploreService.live()).matches ?? [] };
      if (kind === "players") {
        const res = await ExploreService.players(searchTerm, page);
        return { kind: "players", players: res.players, meta: res.pagination };
      }
      if (status || searchTerm) {
        const res = await ExploreService.tournaments(searchTerm, status, page);
        return { kind: "tournaments", tournaments: res.tournaments, meta: res.pagination };
      }
      // No filter or search: Live, Upcoming and Recent sections.
      const [live, upcoming, recent] = await Promise.all(
        (["live", "upcoming", "recent"] as const).map((w) => ExploreService.tournaments("", w, 1)),
      );
      const section = (res: typeof live): TournamentSection => ({
        items: res.tournaments.slice(0, SECTION_PREVIEW),
        total: res.pagination?.total ?? res.tournaments.length,
      });
      return { kind: "sections", sections: { live: section(live), upcoming: section(upcoming), recent: section(recent) } };
    },
    [kind, q, status],
  );
  const show = React.useCallback((found: Found, page: number) => {
    const add = <T,>(prev: T[], next: T[]) => (page === 1 ? next : [...prev, ...next]);
    if (found.kind === "live") {
      setLiveMatches((prev) => keepLiveMatchOrder(prev, found.matches));
      setLiveUpdatedAt(Date.now());
    } else if (found.kind === "players") setPlayers((prev) => add(prev, found.players));
    else if (found.kind === "sections") setSections(found.sections);
    else setTournaments((prev) => add(prev, found.tournaments));
    setMeta("meta" in found ? found.meta : null);
  }, []);

  // The Live tab's count shows on every tab, so fetch it once up front.
  React.useEffect(() => {
    if (kind === "live") return;
    ExploreService.live()
      .then((res) => setLiveMatches((prev) => keepLiveMatchOrder(prev, res.matches ?? [])))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep live scores fresh while the Live tab is open and visible, and
  // refresh straight away when the tab comes back into view (e.g. after
  // scoring a few balls in another tab) instead of waiting for the next tick.
  const refreshLive = React.useCallback(() => {
    setLiveRefreshing(true);
    return ExploreService.live()
      .then((res) => {
        setLiveMatches((prev) => keepLiveMatchOrder(prev, res.matches ?? []));
        setLiveUpdatedAt(Date.now());
      })
      .catch(() => undefined)
      .finally(() => setLiveRefreshing(false));
  }, []);
  React.useEffect(() => {
    if (kind !== "live") return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshLive();
    }, LIVE_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshLive();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [kind, refreshLive]);

  React.useEffect(() => {
    let cancelled = false;
    const key = cacheKey(kind, q, status);
    const known = peekPage<Found>(key);
    if (known) show(known, 1);
    // Seen before: it stays as it is until the latest is here.
    setLoading(!known);
    setError("");
    load(1)
      .then((found) => {
        keepPage(key, found);
        if (!cancelled) show(found, 1);
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Couldn't load results."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [load, show, kind, q, status]);

  const switchKind = (next: Kind) => {
    setKind(next);
    setMeta(null);
    navigate(KIND_PATH[next], { replace: true });
  };

  const loadMore = async () => {
    if (!meta?.hasMore) return;
    setLoadingMore(true);
    try {
      show(await load(meta.page + 1), meta.page + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load more.");
    } finally {
      setLoadingMore(false);
    }
  };

  const liveFiltered = React.useMemo(() => {
    const all = liveMatches ?? [];
    const needle = q.length >= 2 ? q.toLowerCase() : "";
    if (!needle) return all;
    return all.filter((m) =>
      [m.team1Name, m.team2Name, m.tournament?.name ?? "", m.tournament?.location ?? ""].some((v) => v.toLowerCase().includes(needle)),
    );
  }, [liveMatches, q]);
  const liveAuctions = useLiveAuctions(kind === "live");
  const auctionsFound = q.length >= 2 ? liveAuctions.filter((a) => [a.name, a.city, ...a.teams.map((x) => x.name)].some((v) => v.toLowerCase().includes(q.toLowerCase()))) : liveAuctions;
  const liveCount = (liveMatches?.length ?? 0) + liveAuctions.length;
  const showSections = kind === "tournaments" && !status && q.length < 2;
  const sectionItems = React.useMemo(
    () => (sections ? [...sections.live.items, ...sections.upcoming.items, ...sections.recent.items] : []),
    [sections],
  );
  const list: unknown[] =
    kind === "players" ? players : kind === "tournaments" ? (showSections ? sectionItems : tournaments) : liveFiltered;
  const swipe = useSwipeTabs(KINDS, kind, switchKind);

  return (
    <>
      <MetaHelmet
        pageTitle={
          kind === "players"
            ? "Explore cricket players – stats & achievements"
            : kind === "live"
              ? "Live cricket matches – scores ball by ball"
              : "Explore cricket tournaments – points tables & results"
        }
        description="Browse public cricket player profiles and tournaments: career stats, achievements, points tables, results and leaders."
        canonical={KIND_PATH[kind]}
      />
      <AppBar showHomeMenuItem />
      <Box sx={{ flex: "1 0 auto", bgcolor: "#eef5f7", pb: 6 }}>
        <Box sx={{ maxWidth: 1080, mx: "auto", px: { xs: 1.4, md: 3 }, pt: 2 }}>
          <PageTitleWithBack
            titleSx={{ fontSize: { xs: "calc(24px * var(--app-font-scale, 1))", sm: "calc(32px * var(--app-font-scale, 1))" }, fontWeight: 900, color: "var(--app-accent-text, #185a9d)" }}
          >
            Explore
          </PageTitleWithBack>
          <Typography sx={{ color: "#526274", fontWeight: 600, mb: 1.5, fontSize: { xs: 14, sm: 16 } }}>
            Find players, follow tournaments and watch matches live. Only profiles and tournaments set to <b>Public</b> are listed here.
          </Typography>
          <Button
            variant="outlined"
            startIcon={<LeaderboardRounded />}
            onClick={() => navigate("/explore/leaderboards")}
            data-ga-click="explore_leaderboards"
            sx={{
              mb: 1.5,
              fontWeight: 900,
              textTransform: "none",
              borderRadius: 99,
              color: "#0F2E25",
              borderColor: "#D9B45A",
              background: "#fffaf0",
              "&:hover": { borderColor: "#c79a2a", background: "#fff4dc" },
              // Never wider than the screen; long text wraps instead of
              // running off the right edge on narrow phones.
              maxWidth: "100%",
              whiteSpace: "normal",
              textAlign: "left",
              lineHeight: 1.3,
            }}
          >
            {/* Short label on phones, the full one from tablet width up. */}
            <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
              Leaderboards: top runs, wickets & sixes
            </Box>
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
              Leaderboards: most runs, wickets, sixes and more
            </Box>
          </Button>
          <Button
            variant="outlined"
            startIcon={<CampaignRounded />}
            onClick={() => navigate("/looking")}
            data-ga-click="explore_looking"
            sx={{
              mb: 1.5,
              ml: { xs: 0, md: 1 },
              fontWeight: 900,
              textTransform: "none",
              borderRadius: 99,
              color: "#0F2E25",
              borderColor: "#8fc7ae",
              background: "#f1faf5",
              "&:hover": { borderColor: "#5fa987", background: "#e2f4ea" },
              // Never wider than the screen; long text wraps.
              maxWidth: "100%",
              lineHeight: 1.3,
              textAlign: "left",
            }}
          >
            Find players, a team, an opponent or an umpire
          </Button>

          <Paper elevation={0} sx={{ ...sectionSx, p: 1.25, mb: 2 }}>
            <SlideTabs
              value={kind}
              onChange={(_, v: Kind) => switchKind(v)}
              fill
              sx={{ mb: 1.5 }}
              // Icons only where there's room.
              tabsSx={{ "& .MuiTab-iconWrapper": { display: { xs: "none", sm: "inline-flex" } } }}
            >
              <Tab value="players" icon={<PersonSearchRounded />} iconPosition="start" label="Players" />
              <Tab value="tournaments" icon={<EmojiEventsRounded />} iconPosition="start" label="Tournaments" />
              <Tab
                value="live"
                label={
                  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.6 }}>
                    <Box component="span" sx={{ ...pulseDotSx, opacity: liveCount ? undefined : 0.35, animation: liveCount ? pulseDotSx.animation : "none" }} />
                    Live
                    {liveCount > 0 && (
                      <Box component="span" sx={{ px: 0.7, borderRadius: 99, bgcolor: "#e53935", color: "#fff", fontSize: 11, fontWeight: 900, lineHeight: "18px" }}>
                        {liveCount}
                      </Box>
                    )}
                  </Box>
                }
              />
            </SlideTabs>
            <TextField
              fullWidth
              size="small"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                kind === "players"
                  ? "Search by name, @username or city"
                  : kind === "live"
                    ? "Search by team, tournament or city"
                    : "Tournament, city or organizer"
              }
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded />
                  </InputAdornment>
                ),
              }}
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, background: "#fff" } }}
            />
            {kind === "tournaments" && (
              <Stack direction="row" spacing={0.75} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                {([
                  ["", "All"],
                  ["live", "Live"],
                  ["upcoming", "Upcoming"],
                  ["recent", "Recent"],
                ] as const).map(([value, label]) => (
                  <Chip
                    key={value || "all"}
                    label={label}
                    onClick={() => setStatus(value)}
                    sx={{
                      fontWeight: 800,
                      bgcolor: status === value ? "#0F2E25" : "#f1eee4",
                      color: status === value ? "#fff" : "#0F2E25",
                      "&:hover": { bgcolor: status === value ? "#0F2E25" : "#e8e3d4" },
                    }}
                  />
                ))}
              </Stack>
            )}
          </Paper>

          <Box {...swipe.handlers} key={kind} sx={{ ...swipe.enterSx, minHeight: "50vh" }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {kind === "live" && <LiveAuctions auctions={auctionsFound} titleColor={ink} />}

          {loading && list.length === 0 ? (
            // First load for this tab: placeholders in the same grid as the
            // results, so the page keeps its shape.
            <SkeletonGroup label={`Loading ${kind}`}>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", md: kind === "tournaments" ? "repeat(2, minmax(0, 1fr))" : "repeat(3, minmax(0, 1fr))" }, gap: 1.25, mt: 4.5 }}>
                {Array.from({ length: 6 }, (_, i) =>
                  kind === "live" ? <LiveMatchCardSkeleton key={i} /> : <ListRowSkeleton key={i} />,
                )}
              </Box>
            </SkeletonGroup>
          ) : list.length === 0 ? (
            <Paper elevation={0} sx={{ ...sectionSx, textAlign: "center", py: 4 }}>
              <Typography sx={{ fontWeight: 900, color: ink, fontSize: 17 }}>
                {q
                  ? "No matches for that search"
                  : kind === "players"
                    ? "No public players yet"
                    : kind === "live"
                      ? "No matches live right now"
                      : "No public tournaments yet"}
              </Typography>
              <Typography sx={{ color: muted, fontWeight: 600, mt: 0.5, mb: 2 }}>
                {kind === "players"
                  ? "Players set to Link only can still be found by their exact @username."
                  : kind === "live"
                    ? "Matches show up here as soon as the first ball is scored. This list refreshes on its own."
                    : "Organizers can make a tournament public from its page."}
              </Typography>
              {kind === "live" && (
                <Button variant="contained" onClick={() => navigate("/create-game")} sx={primaryButtonSx}>
                  Score a match
                </Button>
              )}
              {kind === "players" && (
                <Button variant="contained" onClick={() => startAs(navigate, "player")} sx={primaryButtonSx}>
                  Create my player profile
                </Button>
              )}
            </Paper>
          ) : (
            showSections && sections ? (
              <FadeIn sx={{ opacity: loading ? 0.55 : 1, transition: "opacity 160ms ease", pointerEvents: loading ? "none" : undefined }}>
                <Stack spacing={2.5}>
                  {TOURNAMENT_SECTIONS.map(({ status: sectionStatus, title, empty }) => {
                    const section = sections[sectionStatus];
                    return (
                      <Box key={sectionStatus} component="section" aria-labelledby={`explore-${sectionStatus}`}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 1 }}>
                          <Stack direction="row" alignItems="center" spacing={0.75}>
                            {sectionStatus === "live" && section.total > 0 && <Box component="span" sx={pulseDotSx} />}
                            <Typography
                              id={`explore-${sectionStatus}`}
                              component="h2"
                              sx={{ fontWeight: 900, color: ink, fontSize: "calc(15px * var(--app-font-scale, 1))" }}
                            >
                              {title}
                              {section.total > 0 && (
                                <Box component="span" sx={{ color: muted, fontWeight: 800, ml: 0.75 }}>
                                  {section.total}
                                </Box>
                              )}
                            </Typography>
                          </Stack>
                          {section.total > section.items.length && (
                            <Button
                              size="small"
                              onClick={() => setStatus(sectionStatus)}
                              sx={{ textTransform: "none", fontWeight: 900, color: "var(--app-accent-text, #185a9d)", flex: "none", minWidth: 0 }}
                            >
                              See all
                            </Button>
                          )}
                        </Stack>
                        {section.items.length === 0 ? (
                          <Paper elevation={0} sx={{ ...sectionSx, py: 2, textAlign: "center" }}>
                            <Typography sx={{ color: muted, fontWeight: 700, fontSize: 13.5 }}>{empty}</Typography>
                          </Paper>
                        ) : (
                          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.25 }}>
                            {section.items.map((t) => (
                              <TournamentCard key={t.id} t={t} onOpen={() => navigate(`/t/${t.id}`)} />
                            ))}
                          </Box>
                        )}
                      </Box>
                    );
                  })}
                </Stack>
              </FadeIn>
            ) : (
            // Refreshing / searching with results already on screen: keep
            // them (dimmed) instead of swapping in a spinner.
            <FadeIn sx={{ opacity: loading ? 0.55 : 1, transition: "opacity 160ms ease", pointerEvents: loading ? "none" : undefined }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 1 }}>
              <Typography
                component="h2"
                sx={{ fontWeight: 900, color: ink, fontSize: "calc(15px * var(--app-font-scale, 1))" }}
              >
                {q.length >= 2
                  ? `Results for “${q}”`
                  : kind === "live"
                    ? `${liveFiltered.length} ${liveFiltered.length === 1 ? "match" : "matches"} live now`
                    : kind === "players"
                    ? "Latest public players"
                    : status === "live"
                      ? "Live tournaments"
                      : status === "upcoming"
                        ? "Upcoming tournaments"
                        : status === "recent"
                          ? "Recent tournaments"
                          : "Latest public tournaments"}
              </Typography>
              {kind === "live" && (
                <Button
                  size="small"
                  onClick={() => refreshLive()}
                  disabled={liveRefreshing}
                  startIcon={<RefreshRounded sx={{ animation: liveRefreshing ? "exploreSpin 0.8s linear infinite" : "none", "@keyframes exploreSpin": { to: { transform: "rotate(360deg)" } } }} />}
                  sx={{ textTransform: "none", fontWeight: 800, color: muted, flex: "none", minWidth: 0 }}
                >
                  {liveUpdatedAt ? `Updated ${new Date(liveUpdatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })}` : "Refresh"}
                </Button>
              )}
              </Stack>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", md: kind === "tournaments" ? "repeat(2, minmax(0, 1fr))" : "repeat(3, minmax(0, 1fr))" }, gap: 1.25 }}>
                {kind === "players"
                  ? players.map((p, i) => (
                      <React.Fragment key={p.id}>
                        <PlayerCard p={p} onOpen={() => navigate(`/players/${p.id}`)} />
                        <InlineAd index={i} count={players.length} />
                      </React.Fragment>
                    ))
                  : kind === "live"
                    ? liveFiltered.map((m, i) => (
                      <React.Fragment key={m.code}>
                        <LiveMatchCard m={m} onOpen={() => navigate(`/join-game/${m.code}`, { state: { backLabel: "Live matches" } })} />
                        <InlineAd index={i} count={liveFiltered.length} />
                      </React.Fragment>
                    ))
                    : tournaments.map((t, i) => (
                      <React.Fragment key={t.id}>
                        <TournamentCard t={t} onOpen={() => navigate(`/t/${t.id}`)} />
                        <InlineAd index={i} count={tournaments.length} />
                      </React.Fragment>
                    ))}
              </Box>
              {meta?.hasMore && (
                <Box sx={{ textAlign: "center", mt: 2 }}>
                  <Button onClick={loadMore} disabled={loadingMore} variant="outlined" sx={{ textTransform: "none", fontWeight: 900, borderRadius: 2 }}>
                    {loadingMore ? "Loading…" : "Show more"}
                  </Button>
                </Box>
              )}
            </FadeIn>
            )
          )}
          </Box>
        </Box>
      </Box>
    </>
  );
};

export default ExplorePage;
