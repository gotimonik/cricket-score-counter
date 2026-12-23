import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Chip, InputAdornment, Snackbar, Stack, Tab, TextField, Typography } from "@mui/material";
import { AddRounded, SearchRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import useUrlTab from "../../hooks/useUrlTab";
import AuthService from "../../services/AuthService";
import type { PageMeta } from "../../services/ExploreService";
import LookingService, { LOOKING_KINDS, type LookingKind, type LookingPost, type MyLooking } from "../../services/LookingService";
import PlayerAccountService from "../../services/PlayerAccountService";
import AppBar from "../AppBar";
import ConfirmDialog from "../ConfirmDialog";
import MetaHelmet from "../MetaHelmet";
import PageTitleWithBack from "../PageTitleWithBack";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "../tournament/softCard";
import { ListRowSkeleton, SkeletonGroup } from "../ui/Skeletons";
import SlideTabs from "../ui/SlideTabs";
import { KINDS } from "./labels";
import { PostDialog, ReplyDialog, ReportDialog, type About } from "./LookingDialogs";
import MyLookingPanel from "./MyLookingPanel";
import PostCard, { darkButtonSx, quietButtonSx } from "./PostCard";

const TABS = ["board", "mine"] as const;
const PATH = "/looking";

/** /looking -- teams, players, opponents, umpires and scorers finding each other. */
const LookingPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useUrlTab<(typeof TABS)[number]>("tab", TABS, "board");
  const signedIn = AuthService.isLoggedIn();
  const [kind, setKind] = React.useState<LookingKind | "">("");
  const [query, setQuery] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [posts, setPosts] = React.useState<LookingPost[] | null>(null);
  const [meta, setMeta] = React.useState<PageMeta | null>(null);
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
    LookingService.list({ kind, q: search })
      .then((r) => {
        if (cancelled) return;
        setPosts(r.posts);
        setMeta(r.pagination);
      })
      .catch((error) => !cancelled && setProblem(error instanceof Error ? error.message : t("Couldn't load the board.")));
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
    setBlocking(null);
    if (!about) return;
    try {
      await LookingService.block(about.postId, about.replyId);
      setNotice(t("{{name}} is blocked. You won't see each other here.", { name: about.name }));
      reload();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("Something went wrong. Please try again."));
    }
  };

  const chip = (value: LookingKind | "", label: string) => (
    <Chip
      key={value || "all"}
      label={t(label)}
      aria-pressed={kind === value}
      onClick={() => setKind(value)}
      sx={{
        fontWeight: 700,
        fontSize: 14,
        color: kind === value ? "#fff" : INK,
        background: kind === value ? "#0F2E25" : "#fff",
        "&:hover, &.Mui-focusVisible": { background: kind === value ? "#1a4638" : "#e6eeea" },
      }}
    />
  );
  const loading = (
    <SkeletonGroup label={t("Loading")}>
      <Stack spacing={1.5}>{[0, 1, 2].map((i) => <ListRowSkeleton key={i} />)}</Stack>
    </SkeletonGroup>
  );
  const box = (title: string, body: string, action?: React.ReactNode) => (
    <Box sx={{ ...softCardSx, p: 3, textAlign: "center" }}>
      <Typography sx={{ fontWeight: 800, fontSize: 17, color: `${INK} !important` }}>{title}</Typography>
      <Typography sx={{ mt: 0.5, mb: action ? 2 : 0, fontWeight: 500, fontSize: 15, color: `${SOFT} !important` }}>{body}</Typography>
      {action}
    </Box>
  );

  return (
    <>
      <MetaHelmet
        pageTitle="Looking for cricket players, teams, opponents, umpires and scorers"
        description="Find players for your cricket team, a team to play for, an opponent for a friendly match, an umpire or a scorer near you. Free to post."
        canonical={PATH}
      />
      <AppBar showHomeMenuItem />
      <Box sx={{ flex: "1 0 auto", bgcolor: SOFT_SECTION_BACKGROUND, pb: 6 }}>
        <Box sx={{ maxWidth: 940, mx: "auto", px: { xs: 1.5, md: 3 }, pt: 2 }}>
          <PageTitleWithBack titleSx={{ fontSize: { xs: "calc(24px * var(--app-font-scale, 1))", sm: "calc(32px * var(--app-font-scale, 1))" }, fontWeight: 900, color: INK }}>
            {t("Looking for")}
          </PageTitleWithBack>
          <Typography sx={{ mb: 2, fontWeight: 500, fontSize: 15.5, lineHeight: 1.5, color: `${SOFT} !important` }}>
            {t("Find players, a team, an opponent, an umpire or a scorer near you.")}
          </Typography>
          <Button startIcon={<AddRounded />} onClick={write} data-ga-click="looking_new" sx={{ ...darkButtonSx, mb: 2, width: { xs: "100%", sm: "auto" } }}>
            {t("Post what you need")}
          </Button>

          <SlideTabs value={tab} onChange={(_, v) => setTab(v)} fill sx={{ mb: 2 }}>
            <Tab value="board" label={t("Board")} />
            <Tab value="mine" label={t("My posts and replies")} />
          </SlideTabs>

          {tab === "board" && (
            <>
              <TextField
                fullWidth
                size="small"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search by city, area or team")}
                inputProps={{ "aria-label": t("Search by city, area or team"), maxLength: 60 }}
                InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded /></InputAdornment> }}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: 3, background: "#fff" } }}
              />
              <Stack direction="row" gap={0.75} flexWrap="wrap" useFlexGap role="group" aria-label={t("What they are looking for")} sx={{ my: 1.5 }}>
                {chip("", "Everything")}
                {LOOKING_KINDS.map((k) => chip(k, KINDS[k].filter))}
              </Stack>
            </>
          )}

          {problem ? (
            <Alert severity="error" action={<Button onClick={reload} sx={quietButtonSx}>{t("Try again")}</Button>}>{problem}</Alert>
          ) : tab === "mine" ? (
            !signedIn ? (
              box(t("Sign in to see your posts"), t("Your posts, the replies to them and your own replies are here."), <Button onClick={() => signIn(`${PATH}?tab=mine`)} sx={darkButtonSx}>{t("Sign in")}</Button>)
            ) : mine ? (
              <MyLookingPanel data={mine} onChanged={(message) => { setNotice(message); reload(); }} onReport={setReporting} onBlock={setBlocking} />
            ) : loading
          ) : !posts ? loading : posts.length === 0 ? (
            kind || search
              ? box(t("Nothing here yet"), t("Try another city, or post what you need yourself."))
              : box(t("The board is empty"), t("Be the first: post what you need and people nearby can reply."))
          ) : (
            <>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: 1.5 }}>
                {posts.map((post) => {
                  const about: About = { postId: post.id, name: post.by.name };
                  return (
                    <PostCard
                      key={post.id}
                      post={post}
                      onReply={() => (signedIn ? setReplyTo(post) : signIn(PATH))}
                      onReport={() => act(about, setReporting)}
                      onBlock={() => act(about, setBlocking)}
                    />
                  );
                })}
              </Box>
              {meta?.hasMore && (
                <Box sx={{ mt: 2, textAlign: "center" }}>
                  <Button onClick={more} disabled={loadingMore} sx={{ ...quietButtonSx, background: "#fff" }}>{t(loadingMore ? "Loading…" : "Show more")}</Button>
                </Box>
              )}
            </>
          )}
        </Box>
      </Box>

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
