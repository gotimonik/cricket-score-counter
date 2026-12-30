import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, IconButton, InputAdornment, Snackbar, Stack, TextField } from "@mui/material";
import { AddRounded, AppsRounded, CampaignRounded, CloseRounded, SearchRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import useUrlTab from "../../hooks/useUrlTab";
import AuthService from "../../services/AuthService";
import type { PageMeta } from "../../services/ExploreService";
import LookingService, { LOOKING_KINDS, type LookingKind, type LookingPost, type MyLooking } from "../../services/LookingService";
import PlayerAccountService from "../../services/PlayerAccountService";
import InlineAd from "../InlineAd";
import AppBar from "../AppBar";
import ConfirmDialog from "../ConfirmDialog";
import MetaHelmet from "../MetaHelmet";
import { goldButtonSx } from "../ui/Pavilion";
import { ListRowSkeleton, SkeletonGroup } from "../ui/Skeletons";
import { SportyHeader, SportyNotice, SportyPage } from "../ui/SportyKit";
import { BarChips, BarSwitch, FilterBar, barButtonSx, usePhone } from "../ui/FilterBar";
import { keepPage, peekPage } from "../../utils/pageCache";
import type { Shirt } from "../home/sporty";
import { KINDS } from "./labels";
import { PostDialog, ReplyDialog, ReportDialog, type About } from "./LookingDialogs";
import MyLookingPanel from "./MyLookingPanel";
import PostCard, { quietButtonSx } from "./PostCard";

const TABS = ["board", "mine"] as const;
const PATH = "/looking";
const kindChoices: Array<{ value: LookingKind | ""; text: string; icon: React.ReactNode; shirt: Shirt }> = [
  { value: "", text: "Everything", icon: <AppsRounded />, shirt: "green" },
  ...LOOKING_KINDS.map((k) => ({ value: k, text: KINDS[k].filter, icon: KINDS[k].icon, shirt: KINDS[k].shirt })),
];

/** /looking -- teams, players, opponents, umpires and scorers finding each other. */
const LookingPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const phone = usePhone();
  const [searching, setSearching] = React.useState(false);
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useUrlTab<(typeof TABS)[number]>("tab", TABS, "board");
  const signedIn = AuthService.isLoggedIn();
  const [kind, setKind] = React.useState<LookingKind | "">("");
  // A reminder about new posts opens the board for one city: /looking?q=Surat
  const [asked] = React.useState(() => (params.get("q") ?? "").trim().slice(0, 60));
  const [query, setQuery] = React.useState(asked);
  const [search, setSearch] = React.useState(asked.length >= 2 ? asked : "");
  type Board = { posts: LookingPost[]; pagination: PageMeta };
  const [before] = React.useState(() => peekPage<Board>(`looking||${search}`));
  const [posts, setPosts] = React.useState<LookingPost[] | null>(before?.posts ?? null);
  const [meta, setMeta] = React.useState<PageMeta | null>(before?.pagination ?? null);
  /** Another filter's posts are on their way; the ones shown are the last filter's. */
  const [filtering, setFiltering] = React.useState(false);
  const [mine, setMine] = React.useState<MyLooking | null>(null);
  const [problem, setProblem] = React.useState("");
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [city, setCity] = React.useState("");
  const [writing, setWriting] = React.useState(false);
  const [replyTo, setReplyTo] = React.useState<LookingPost | null>(null);
  const [reporting, setReporting] = React.useState<About | null>(null);
  const [blocking, setBlocking] = React.useState<About | null>(null);
  const [notice, setNotice] = React.useState("");
  /** Goes up to load again (after posting, blocking, "Try again"). */
  const [turn, setTurn] = React.useState(0);
  const reload = () => setTurn((n) => n + 1);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim().length >= 2 ? query.trim() : ""), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    if (tab !== "board") return undefined;
    let cancelled = false;
    setProblem("");
    const key = `looking|${kind}|${search}`;
    const known = peekPage<Board>(key);
    if (known) {
      setPosts(known.posts);
      setMeta(known.pagination);
    }
    setFiltering(!known);
    LookingService.list({ kind, q: search })
      .then((r) => {
        keepPage<Board>(key, { posts: r.posts, pagination: r.pagination });
        if (cancelled) return;
        setPosts(r.posts);
        setMeta(r.pagination);
      })
      .catch((error) => !cancelled && setProblem(error instanceof Error ? error.message : t("Couldn't load the board.")))
      .finally(() => !cancelled && setFiltering(false));
    return () => {
      cancelled = true;
    };
  }, [tab, kind, search, turn, t]);

  React.useEffect(() => {
    if (tab !== "mine" || !signedIn) return undefined;
    let cancelled = false;
    setProblem("");
    LookingService.mine()
      .then((r) => !cancelled && setMine(r))
      .catch((error) => !cancelled && setProblem(error instanceof Error ? error.message : t("Couldn't load your posts.")));
    return () => {
      cancelled = true;
    };
  }, [tab, signedIn, turn, t]);

  // The city on the player's own profile saves typing it.
  React.useEffect(() => {
    if (!writing || city) return;
    PlayerAccountService.getMyPlayer()
      .then((r) => setCity(r.player?.city ?? ""))
      .catch(() => undefined);
  }, [writing, city]);

  const signIn = (next: string) => navigate("/login", { state: { next_redirect: next } });
  const write = () => (signedIn ? setWriting(true) : signIn(`${PATH}?new=1`));
  // Back from signing in to write a post.
  const wantsNew = params.get("new") === "1";
  React.useEffect(() => {
    if (!wantsNew) return;
    if (AuthService.isLoggedIn()) setWriting(true);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("new");
      return next;
    }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsNew]);

  const more = async () => {
    if (!meta?.hasMore) return;
    setLoadingMore(true);
    try {
      const r = await LookingService.list({ kind, q: search, page: meta.page + 1 });
      // A new post in the meantime moves the others down: skip the ones already here.
      setPosts((prev) => [...(prev ?? []), ...r.posts.filter((p) => !(prev ?? []).some((x) => x.id === p.id))]);
      setMeta(r.pagination);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("Couldn't load more."));
    } finally {
      setLoadingMore(false);
    }
  };

  const act = (about: About, next: (value: About) => void) => (signedIn ? next(about) : signIn(PATH));
  const block = async () => {
    const about = blocking;
    if (!about) return;
    try {
      await LookingService.block(about.postId, about.replyId);
      setNotice(t("{{name}} is blocked. You won't see each other here.", { name: about.name }));
      reload();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("Something went wrong. Please try again."));
    } finally {
      setBlocking(null);
    }
  };

  const loading = (
    <SkeletonGroup label={t("Loading")}>
      <Stack spacing={1.5}>{[0, 1, 2].map((i) => <ListRowSkeleton key={i} tone="dark" />)}</Stack>
    </SkeletonGroup>
  );
  const box = (title: string, body: string, action?: React.ReactNode) => (
    <SportyNotice icon={<CampaignRounded />} title={title} text={body}>{action}</SportyNotice>
  );

  return (
    <>
      <MetaHelmet
        pageTitle="Looking for cricket players, teams, opponents, umpires and scorers"
        description="Find players for your cricket team, a team to play for, an opponent for a friendly match, an umpire or a scorer near you. Free to post."
        canonical={PATH}
      />
      <AppBar showHomeMenuItem />
      <SportyPage>
        <SportyHeader title={t("Looking for")} text={t("Find players, a team, an opponent, an umpire or a scorer near you.")} icon={<CampaignRounded />} shirt="teal" />
          <FilterBar watch={[tab, kind, search].join("|")}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <BarSwitch label={t("Board or my posts")} ga="looking_tab" options={[{ value: "board", text: t("Board") }, { value: "mine", text: t(phone ? "My posts" : "My posts and replies") }]} value={tab} onPick={setTab} />
              <Button startIcon={<AddRounded />} onClick={write} aria-label={t("Post what you need")} data-ga-click="looking_new" sx={{ ...goldButtonSx, flexShrink: 0, minHeight: { xs: 40, sm: 46 }, px: 2 }}>
                {t(phone ? "Post" : "Post what you need")}
              </Button>
            </Box>
            {/* Phones: one row for both, the search opens over the choices. */}
            {tab === "board" && (!phone || searching || query) && (
                <TextField
                  fullWidth
                  autoFocus={phone && searching}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(phone ? "City, area or team" : "Search by city, area or team")}
                  inputProps={{ "aria-label": t("Search by city, area or team"), maxLength: 60, enterKeyHint: "search" }}
                  InputProps={{
                    startAdornment: <InputAdornment position="start"><SearchRounded /></InputAdornment>,
                    endAdornment: (phone || query) && (
                      <IconButton
                        edge="end"
                        aria-label={t("Close search")}
                        onClick={() => {
                          setQuery("");
                          setSearching(false);
                        }}
                        sx={{ width: 44, height: 44 }}
                      >
                        <CloseRounded />
                      </IconButton>
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { minHeight: 48, borderRadius: 99, background: "#fff" }, "& .MuiInputBase-input": { py: 1.25 } }}
                />
            )}
            {tab === "board" && (!phone || !(searching || query)) && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                  {phone && <Button onClick={() => setSearching(true)} aria-label={t("Search by city, area or team")} data-ga-click="looking_search" sx={{ ...barButtonSx, width: 44, minHeight: { xs: 38, sm: 44 }, px: 0 }}>
                    <SearchRounded />
                  </Button>}
                  <BarChips<LookingKind | ""> label={t("What they are looking for")} ga="looking_filter" options={kindChoices} value={kind} onPick={setKind} />
                </Box>
            )}
          </FilterBar>

          {problem ? (
            <Alert severity="error" action={<Button onClick={reload} data-loads sx={quietButtonSx}>{t("Try again")}</Button>}>{problem}</Alert>
          ) : tab === "mine" ? (
            !signedIn ? (
              box(t("Sign in to see your posts"), t("Your posts, the replies to them and your own replies are here."), <Button onClick={() => signIn(`${PATH}?tab=mine`)} sx={goldButtonSx}>{t("Sign in")}</Button>)
            ) : mine ? (
              <MyLookingPanel data={mine} onChanged={(message) => { setNotice(message); reload(); }} onReport={setReporting} onBlock={setBlocking} />
            ) : loading
          ) : !posts ? loading : posts.length === 0 ? (
            kind || search
              ? box(t("Nothing here yet"), t("Try another city, or post what you need yourself."))
              : box(t("The board is empty"), t("Be the first: post what you need and people nearby can reply."))
          ) : (
            <Box aria-busy={filtering} sx={{ opacity: filtering ? 0.45 : 1, transition: "opacity 160ms ease", pointerEvents: filtering ? "none" : undefined }}>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: 1.5 }}>
                {posts.map((post, i) => {
                  const about: About = { postId: post.id, name: post.by.name };
                  return (
                    <React.Fragment key={post.id}>
                    <PostCard
                      post={post}
                      onReply={() => (signedIn ? setReplyTo(post) : signIn(PATH))}
                      onReport={() => act(about, setReporting)}
                      onBlock={() => act(about, setBlocking)}
                    />
                    <InlineAd index={i} count={posts.length} />
                    </React.Fragment>
                  );
                })}
              </Box>
              {meta?.hasMore && (
                <Box sx={{ mt: 2, textAlign: "center" }}>
                  <Button onClick={more} disabled={loadingMore} sx={{ ...quietButtonSx, background: "#fff" }}>{t(loadingMore ? "Loading…" : "Show more")}</Button>
                </Box>
              )}
            </Box>
          )}
      </SportyPage>

      <PostDialog
        open={writing}
        kind={kind}
        city={city}
        onClose={() => setWriting(false)}
        onPosted={() => {
          setWriting(false);
          setNotice(t("Your post is on the board. We'll tell you when someone replies."));
          reload();
        }}
      />
      <ReplyDialog
        post={replyTo}
        onClose={() => setReplyTo(null)}
        onReplied={(id, contact) => setPosts((prev) => prev?.map((p) => (p.id === id ? { ...p, replied: true, contact } : p)) ?? null)}
      />
      <ReportDialog
        about={reporting}
        onClose={() => setReporting(null)}
        onDone={(message) => {
          setReporting(null);
          setNotice(message);
          reload();
        }}
      />
      <ConfirmDialog
        open={Boolean(blocking)}
        title={t("Block {{name}}?", { name: blocking?.name })}
        content="You won't see each other's posts and replies here. You can undo this under My posts and replies."
        confirmText={t("Block")}
        onClose={() => setBlocking(null)}
        onConfirm={block}
      />
      <Snackbar open={Boolean(notice)} autoHideDuration={6000} onClose={() => setNotice("")} message={notice} />
    </>
  );
};

export default LookingPage;
