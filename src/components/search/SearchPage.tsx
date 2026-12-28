import React from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import useSWR from "swr";
import { Avatar, Box, Button, ButtonBase, IconButton, InputAdornment, Paper, Stack, TextField, Typography } from "@mui/material";
import {
  AppsRounded, ArrowForwardRounded, CampaignRounded, CloseRounded, EmojiEventsRounded, GavelRounded, HistoryRounded,
  LeaderboardRounded, PersonRounded, PodcastsRounded, SearchRounded,
} from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import useDebounced from "../../hooks/useDebounced";
import AuthService from "../../services/AuthService";
import AuctionService, { type AuctionCard } from "../../services/AuctionService";
import ExploreService, { type LiveMatchSummary, type PublicTournamentSummary } from "../../services/ExploreService";
import type { PublicPlayer } from "../../services/PlayerAccountService";
import TournamentService from "../../services/TournamentService";
import { isLate, isQuiet } from "../../utils/auctionQuiet";
import { BOARD } from "../../utils/brand";
import { resolveApiMediaUrl } from "../../utils/mediaUrl";
import { codeIn, forgetSearches, keepSearch, recentSearches } from "../../utils/searchHistory";
import AppBar from "../AppBar";
import MetaHelmet from "../MetaHelmet";
import PageTitleWithBack from "../PageTitleWithBack";
import { PlayerCard, TournamentCard } from "../explore/ResultCards";
import LiveMatchCard from "../live/LiveMatchCard";
import { formatDate, ink, muted, sectionSx } from "../profile/ProfileUi";
import { BarChips, FilterBar, usePhone } from "../ui/FilterBar";
import { pavilionPageSx } from "../ui/Pavilion";
import { ListRowSkeleton, SkeletonGroup } from "../ui/Skeletons";

const KINDS = ["tournaments", "players", "auctions", "live"] as const;
type Kind = (typeof KINDS)[number];
type Choice = Kind | "all";

const CHOICES: ReadonlyArray<{ value: Choice; text: string; icon: React.ReactNode }> = [
  { value: "all", text: "Everything", icon: <AppsRounded /> },
  { value: "tournaments", text: "Tournaments", icon: <EmojiEventsRounded /> },
  { value: "players", text: "Players", icon: <PersonRounded /> },
  { value: "auctions", text: "Auctions", icon: <GavelRounded /> },
  { value: "live", text: "Live matches", icon: <PodcastsRounded /> },
];
const PLACES = [
  { text: "Live matches", to: "/explore/live", icon: <PodcastsRounded /> },
  { text: "Tournaments", to: "/explore/tournaments", icon: <EmojiEventsRounded /> },
  { text: "Players", to: "/explore", icon: <PersonRounded /> },
  { text: "Player auctions", to: "/auction", icon: <GavelRounded /> },
  { text: "Leaderboards", to: "/explore/leaderboards", icon: <LeaderboardRounded /> },
  { text: "Find players, teams & umpires", to: "/looking", icon: <CampaignRounded /> },
] as const;
/** Of each kind while everything is shown. */
const FEW = 4;

type Tournament = PublicTournamentSummary & { mine?: boolean };
interface Found<T> { items: T[]; total: number; more: boolean }

/** Public ones, and first the person's own, which may be private or not started. */
const findTournaments = async (q: string, pages: number, signedIn: boolean): Promise<Found<Tournament>> => {
  const [lists, own] = await Promise.all([
    Promise.all(Array.from({ length: pages }, (_, i) => ExploreService.tournaments(q, "", i + 1))),
    signedIn ? TournamentService.getTournaments({ q, limit: 12 }).catch(() => null) : null,
  ]);
  const needle = q.toLowerCase();
  const mine: Tournament[] = (own?.tournaments ?? [])
    .filter((x) => [x.name, x.location, x.organizerName].some((v) => (v ?? "").toLowerCase().includes(needle)))
    .map((x) => ({ ...x, logoUrl: x.logoUrl ?? "", matchesCompleted: undefined, mine: true }));
  const ids = new Set(mine.map((x) => x.id));
  const open = lists.flatMap((l) => l.tournaments);
  const twice = open.filter((x) => ids.has(x.id)).length;
  const meta = lists[lists.length - 1].pagination;
  return { items: [...mine, ...open.filter((x) => !ids.has(x.id))], total: mine.length + (meta?.total ?? open.length) - twice, more: Boolean(meta?.hasMore) };
};
const findPlayers = async (q: string, pages: number): Promise<Found<PublicPlayer>> => {
  const lists = await Promise.all(Array.from({ length: pages }, (_, i) => ExploreService.players(q, i + 1)));
  const items = lists.flatMap((l) => l.players);
  const meta = lists[lists.length - 1].pagination;
  return { items, total: meta?.total ?? items.length, more: Boolean(meta?.hasMore) };
};
const whole = <T,>(items: T[]): Found<T> => ({ items, total: items.length, more: false });
const findLive = async (q: string): Promise<Found<LiveMatchSummary>> => {
  const needle = q.toLowerCase();
  const { matches } = await ExploreService.live();
  return whole((matches ?? []).filter((m) => [m.team1Name, m.team2Name, m.tournament?.name, m.tournament?.location].some((v) => (v ?? "").toLowerCase().includes(needle))));
};

const auctionLine = (a: AuctionCard, t: (text: string) => string): string => {
  const state = isQuiet(a.status, a.touchedAt) ? "Not finished yet"
    : isLate(a.status, a.startsAt) ? "Not started yet"
    : a.status === "live" ? "Live now" : a.status === "paused" ? "On a break" : a.status === "done" ? "Finished" : "Coming up";
  return [t(state), a.city, formatDate(a.startsAt)].filter(Boolean).join(" · ");
};

const AuctionResult: React.FC<{ a: AuctionCard; onOpen: () => void }> = ({ a, onOpen }) => {
  const { t } = useTranslation();
  return (
    <Paper elevation={0} onClick={onOpen} sx={{ ...sectionSx, p: { xs: 1.25, sm: 1.5 }, cursor: "pointer", "&:hover": { boxShadow: "0 14px 34px rgba(8,26,56,0.12)" } }}>
      <Stack direction="row" spacing={1.25} alignItems="center">
        <Avatar src={resolveApiMediaUrl(a.logoUrl) || undefined} variant="rounded" sx={{ width: 50, height: 50, flex: "none", borderRadius: 2, background: BOARD.green }}>
          <GavelRounded sx={{ color: BOARD.goldLight }} />
        </Avatar>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontWeight: 900, color: ink, fontSize: 15.5, overflowWrap: "anywhere" }}>{a.name}</Typography>
          <Typography sx={{ color: muted, fontWeight: 700, fontSize: 12.5, overflowWrap: "anywhere" }}>{auctionLine(a, t)}</Typography>
          <Typography sx={{ color: "#526274", fontWeight: 700, fontSize: 12.5, overflowWrap: "anywhere" }}>
            {[a.teams.length ? t(a.teams.length === 1 ? "1 team" : "{{count}} teams").replace("{{count}}", String(a.teams.length)) : "", a.organizerName ? `${t("by")} ${a.organizerName}` : ""].filter(Boolean).join(" · ")}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
};

const rowSx = { width: "100%", justifyContent: "flex-start", textAlign: "left", gap: 1.5, px: 1.5, minHeight: 54, borderRadius: 3, fontFamily: "inherit", fontWeight: 800, fontSize: "calc(15px * var(--app-font-scale, 1))", color: BOARD.green, background: "#fff", border: "1px solid rgba(15,46,37,0.1)", "&:hover": { borderColor: BOARD.gold }, "&.Mui-focusVisible": { outline: `3px solid ${BOARD.gold}` } } as const;
const headSx = { fontWeight: 900, color: BOARD.green, fontSize: "calc(16px * var(--app-font-scale, 1))" } as const;
const linkSx = { textTransform: "none", fontWeight: 900, color: BOARD.green } as const;

/** What was typed on a page of the history, so "back" from a result finds the results again. Not in the address: that is counted as a page view. */
let left: { key: string; q: string; kind: Choice; pages: number } | null = null;

/** /search -- tournaments, players, auctions and live matches in one place. */
const SearchPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { key } = useLocation();
  const phone = usePhone();
  const [params] = useSearchParams();
  const [start] = React.useState(() => (left && left.key === key ? left : { q: (params.get("q") ?? "").slice(0, 60), kind: "all" as Choice, pages: 1 }));
  const [query, setQuery] = React.useState(start.q);
  const [kind, setKind] = React.useState<Choice>(start.kind);
  const [pages, setPages] = React.useState(start.pages);
  const [recent, setRecent] = React.useState(recentSearches);
  const field = React.useRef<HTMLInputElement | null>(null);
  const settled = useDebounced(query.trim());
  const q = query.trim().length < 2 ? "" : settled.length < 2 ? "" : settled;
  const signedIn = AuthService.isLoggedIn();

  React.useEffect(() => {
    left = { key, q: query, kind, pages };
  }, [key, query, kind, pages]);
  // On phones the keyboard only comes up when the field is tapped.
  React.useEffect(() => {
    if (!phone && !start.q) field.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const on = (k: Kind) => Boolean(q) && (kind === "all" || kind === k);
  const options = { keepPreviousData: true, revalidateOnFocus: false };
  const tournaments = useSWR(on("tournaments") ? ["search", "tournaments", q, pages, signedIn] : null, () => findTournaments(q, pages, signedIn), options);
  const players = useSWR(on("players") ? ["search", "players", q, pages] : null, () => findPlayers(q, pages), options);
  const auctions = useSWR(on("auctions") ? ["search", "auctions", q, signedIn] : null, async () => whole(await AuctionService.search(q)), options);
  const live = useSWR(on("live") ? ["search", "live", q] : null, () => findLive(q), options);

  const open = (path: string, state?: unknown) => {
    if (q) keepSearch(q);
    navigate(path, state === undefined ? undefined : { state });
  };
  const type = (value: string) => {
    setQuery(value);
    setPages(1);
  };
  const pick = (value: Choice) => {
    setKind(value);
    setPages(1);
  };

  const groups: Array<{ kind: Kind; title: string; answer: { data?: Found<unknown>; error?: unknown; isLoading: boolean; isValidating: boolean; mutate: () => unknown }; card: (item: any) => React.ReactNode }> = [
    { kind: "live", title: "Live matches", answer: live, card: (m: LiveMatchSummary) => <LiveMatchCard key={m.code} m={m} onOpen={() => open(`/join-game/${m.code}`, { backLabel: "Search" })} /> },
    { kind: "tournaments", title: "Tournaments", answer: tournaments, card: (x: Tournament) => <TournamentCard key={x.id} t={x} onOpen={() => open(x.mine ? `/tournaments/${x.id}` : `/t/${x.id}`)} /> },
    { kind: "players", title: "Players", answer: players, card: (p: PublicPlayer) => <PlayerCard key={p.id} p={p} onOpen={() => open(`/players/${p.id}`)} /> },
    { kind: "auctions", title: "Auctions", answer: auctions, card: (a: AuctionCard) => <AuctionResult key={a.code} a={a} onOpen={() => open(`/auction/${a.code}`)} /> },
  ];
  const asked = groups.filter((g) => on(g.kind));
  const nothing = asked.length > 0 && asked.every((g) => g.answer.data && !g.answer.error && !g.answer.data.items.length);
  const code = codeIn(query);

  return (
    <>
      <MetaHelmet pageTitle="Search players, tournaments and auctions" description="Search cricket players, tournaments, player auctions and live matches." canonical="/search" robots="noindex,follow" />
      <AppBar showHomeMenuItem />
      <Box sx={{ ...pavilionPageSx, minWidth: 0 }}>
        <Box sx={{ width: "100%", maxWidth: 1080, mx: "auto", px: { xs: 1.5, sm: 3 }, pt: 2, pb: 6, boxSizing: "border-box" }}>
          <PageTitleWithBack titleSx={{ fontWeight: 900, fontSize: "calc(30px * var(--app-font-scale, 1))" }}>{t("Search")}</PageTitleWithBack>
          <FilterBar watch={kind}>
            <Box component="form" role="search" onSubmit={(e: React.FormEvent) => { e.preventDefault(); if (q) { keepSearch(q); setRecent(recentSearches()); } field.current?.blur(); }}>
              <TextField
                fullWidth
                size="small"
                value={query}
                inputRef={field}
                onChange={(e) => type(e.target.value)}
                placeholder={t(phone ? "Name, team, city or code" : "Player, tournament, auction, team, city or code")}
                inputProps={{ "aria-label": t("Search"), maxLength: 60, enterKeyHint: "search", autoComplete: "off", autoCorrect: "off", spellCheck: false }}
                InputProps={{
                  startAdornment: <InputAdornment position="start"><SearchRounded /></InputAdornment>,
                  endAdornment: query ? (
                    <IconButton edge="end" aria-label={t("Clear")} onClick={() => { type(""); setRecent(recentSearches()); field.current?.focus(); }} sx={{ width: 44, height: 44 }}><CloseRounded /></IconButton>
                  ) : undefined,
                }}
                sx={{ "& .MuiOutlinedInput-root": { minHeight: 48, borderRadius: 99, background: "#fff" }, "& .MuiInputBase-input": { py: 1.25 } }}
              />
            </Box>
            <BarChips<Choice> label={t("What to search")} ga="search_kind" options={CHOICES} value={kind} onPick={pick} />
          </FilterBar>

          {code && (
            <ButtonBase onClick={() => open(code.path)} data-ga-click="search_open_code" sx={{ ...rowSx, mb: 2 }}>
              {code.auction ? <GavelRounded /> : <PodcastsRounded />}
              <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{t(code.auction ? "Open the auction with code" : "Watch the match with ID")} {code.code}</Box>
              <ArrowForwardRounded />
            </ButtonBase>
          )}

          {!q ? (
            query.trim().length < 2 && (
              <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" } }}>
                {recent.length > 0 && (
                  <Box sx={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <Typography component="h2" sx={headSx}>{t("Your last searches")}</Typography>
                    <Button onClick={() => { forgetSearches(); setRecent([]); }} sx={linkSx}>{t("Clear")}</Button>
                  </Box>
                )}
                {recent.map((r) => (
                  <ButtonBase key={r} onClick={() => type(r)} sx={rowSx}>
                    <HistoryRounded sx={{ opacity: 0.7 }} />
                    <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{r}</Box>
                  </ButtonBase>
                ))}
                <Typography component="h2" sx={{ ...headSx, gridColumn: "1 / -1", mt: recent.length ? 1.5 : 0 }}>{t("Or look around")}</Typography>
                {PLACES.map((p) => (
                  <ButtonBase key={p.to} onClick={() => navigate(p.to)} data-ga-click="search_place" sx={rowSx}>
                    {p.icon}
                    <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{t(p.text)}</Box>
                    <ArrowForwardRounded sx={{ opacity: 0.5 }} />
                  </ButtonBase>
                ))}
              </Box>
            )
          ) : nothing ? (
            <Paper elevation={0} sx={{ ...sectionSx, textAlign: "center", py: 4 }}>
              <Typography sx={{ fontWeight: 900, color: ink, fontSize: 17, overflowWrap: "anywhere" }}>{t("Nothing found for")} “{q}”</Typography>
              <Typography sx={{ color: muted, fontWeight: 600, mt: 0.5 }}>{t("Check the spelling or try a shorter word. Private players, tournaments and auctions aren't shown.")}</Typography>
              {kind !== "all" && <Button onClick={() => pick("all")} sx={{ ...linkSx, mt: 1 }}>{t("Search everything")}</Button>}
            </Paper>
          ) : (
            <Stack spacing={2.5}>
              {asked.map((g) => {
                const { data, error, isValidating, mutate } = g.answer;
                // In "Everything" only what was found takes room.
                if (data && !error && !data.items.length) return null;
                const items = data ? (kind === "all" ? data.items.slice(0, FEW) : data.items) : [];
                return (
                  <Box key={g.kind} component="section" aria-label={t(g.title)} aria-busy={isValidating}>
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 40, mb: 0.5 }}>
                      <Typography component="h2" sx={headSx}>
                        {t(g.title)}
                        {data && <Box component="span" sx={{ ml: 0.75, color: muted }}>{data.total}</Box>}
                      </Typography>
                      {data && data.total > items.length && kind === "all" && <Button onClick={() => pick(g.kind)} aria-label={`${t("See all")}: ${t(g.title)}`} sx={linkSx}>{t("See all")}</Button>}
                    </Box>
                    {error ? (
                      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                        <Typography sx={{ color: muted, fontWeight: 700, fontSize: 14 }}>{t("This couldn't be loaded.")}</Typography>
                        <Button data-loads onClick={() => mutate()} sx={linkSx}>{t("Try again")}</Button>
                      </Box>
                    ) : !data ? (
                      <SkeletonGroup label={t("Searching")}><ListRowSkeleton /></SkeletonGroup>
                    ) : (
                      <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" }, opacity: isValidating ? 0.6 : 1, transition: "opacity 160ms ease" }}>
                        {items.map(g.card)}
                      </Box>
                    )}
                    {kind === g.kind && data?.more && (
                      <Box sx={{ mt: 2, textAlign: "center" }}>
                        <Button variant="outlined" disabled={isValidating} onClick={() => setPages((n) => n + 1)} sx={{ ...linkSx, borderColor: BOARD.green, borderRadius: 2 }}>{t(isValidating ? "Loading…" : "Show more")}</Button>
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Stack>
          )}
        </Box>
      </Box>
    </>
  );
};

export default SearchPage;
