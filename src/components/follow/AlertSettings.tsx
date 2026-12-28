import React from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Avatar, Box, Button, FormControlLabel, Paper, Stack, Switch, Typography } from "@mui/material";
import { EmojiEventsRounded, GavelRounded, NotificationsActiveRounded, SportsCricketRounded } from "@mui/icons-material";
import FollowService, { type AlertPrefs, type FollowItem } from "../../services/FollowService";
import { resolveApiMediaUrl } from "../../utils/mediaUrl";
import { enablePush, pushState, type PushState } from "../../utils/push";

const ACCENT = "var(--app-accent-text, #185a9d)";
const TOGGLES: Array<{ key: keyof AlertPrefs; label: string; help: string }> = [
  { key: "matchStart", label: "Match or auction starts", help: "A match, team, player or auction you follow is starting" },
  { key: "wickets", label: "Wickets", help: "Every wicket in the matches you follow" },
  { key: "milestones", label: "Milestones", help: "Fifties, hundreds and three or five wickets" },
  { key: "results", label: "Innings break and result", help: "The target, who won, and the squads after an auction" },
  { key: "myFigures", label: "Your figures", help: "Your runs and wickets after a match, Man of the Match, and your week" },
  { key: "reminders", label: "Reminders", help: "Your tournament is tomorrow, or a match was left unfinished" },
  { key: "nearby", label: "New posts in your city", help: "Teams, players, umpires or scorers wanted near you, at most every 3 days" },
];
const pageOf = (f: FollowItem) => (f.kind === "player" ? `/players/${f.id}` : f.kind === "tournament" ? `/t/${f.id}` : f.kind === "auction" ? `/auction/${f.id}` : `/join-game/${f.id}`);

/** What this account follows and which alerts it gets. The bell links to #alerts. */
const AlertSettings: React.FC = () => {
  const navigate = useNavigate();
  const box = React.useRef<HTMLDivElement | null>(null);
  const [prefs, setPrefs] = React.useState<AlertPrefs | null>(null);
  const [follows, setFollows] = React.useState<FollowItem[]>([]);
  const [push, setPush] = React.useState<PushState>("unsupported");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    FollowService.list()
      .then((r) => {
        if (cancelled) return;
        setPrefs(r.prefs);
        setFollows(r.follows);
        if (window.location.hash === "#alerts") window.setTimeout(() => box.current?.scrollIntoView({ block: "start" }), 0);
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Couldn't load your alerts."));
    pushState().then((s) => !cancelled && setPush(s));
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = async (key: keyof AlertPrefs, on: boolean) => {
    setError("");
    setPrefs((p) => p && { ...p, [key]: on });
    try {
      await FollowService.setPrefs({ [key]: on });
    } catch (e) {
      setPrefs((p) => p && { ...p, [key]: !on });
      setError(e instanceof Error ? e.message : "Couldn't save that.");
    }
  };

  const unfollow = async (f: FollowItem) => {
    setError("");
    try {
      await FollowService.unfollow(f.kind, f.id);
      setFollows((list) => list.filter((x) => x.kind !== f.kind || x.id !== f.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't unfollow.");
    }
  };

  return (
    <Paper
      ref={box}
      id="alerts"
      elevation={0}
      sx={{
        mt: 2,
        p: { xs: 1.75, sm: 2.25 },
        borderRadius: 3,
        scrollMarginTop: 80,
        border: "1.5px solid color-mix(in srgb, var(--app-accent-start, #43cea2) 40%, transparent 60%)",
        background: "rgba(255,255,255,0.76)",
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        <NotificationsActiveRounded sx={{ color: ACCENT }} />
        <Typography component="h2" sx={{ fontWeight: 900, color: ACCENT, fontSize: "calc(16px * var(--app-font-scale, 1))" }}>
          Following and alerts
        </Typography>
      </Stack>
      {error && <Alert severity="error" sx={{ mt: 1.25 }}>{error}</Alert>}
      {push === "prompt" && (
        <Alert severity="info" sx={{ mt: 1.25 }} action={<Button size="small" onClick={() => enablePush().then(setPush)} sx={{ fontWeight: 900, textTransform: "none" }}>Turn on</Button>}>
          Get these on your phone as they happen.
        </Alert>
      )}
      {push === "denied" && (
        <Alert severity="info" sx={{ mt: 1.25 }}>
          Notifications are off for this app in your phone's settings, so alerts only show in the bell.
        </Alert>
      )}
      {prefs && (
        <Stack sx={{ mt: 1 }}>
          {TOGGLES.filter(({ key }) => prefs[key] !== undefined).map(({ key, label, help }) => (
            <FormControlLabel
              key={key}
              labelPlacement="start"
              control={<Switch checked={Boolean(prefs[key])} onChange={(_, on) => toggle(key, on)} />}
              label={
                <Box>
                  <Typography sx={{ fontWeight: 800, fontSize: "calc(14.5px * var(--app-font-scale, 1))", color: "#0c3558" }}>{label}</Typography>
                  <Typography sx={{ fontSize: "calc(12.5px * var(--app-font-scale, 1))", color: "#526274" }}>{help}</Typography>
                </Box>
              }
              sx={{ m: 0, py: 0.75, justifyContent: "space-between", gap: 1.5, borderBottom: "1px solid #e6ecf1" }}
            />
          ))}
        </Stack>
      )}
      {prefs && (follows.length === 0 ? (
        <Typography sx={{ mt: 1.5, fontSize: "calc(13.5px * var(--app-font-scale, 1))", color: "#526274" }}>
          You don't follow anything yet. Open a player, a tournament or a live match and tap Follow.
        </Typography>
      ) : (
        <Stack component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1.5 }} spacing={1}>
          {follows.map((f) => (
            <Stack component="li" key={`${f.kind}-${f.id}`} direction="row" spacing={1.25} alignItems="center">
              <Avatar src={resolveApiMediaUrl(f.imageUrl) || undefined} alt="" variant={f.kind === "player" ? "circular" : "rounded"} sx={{ width: 38, height: 38, bgcolor: "#0F2E25", color: "#F1D68A" }}>
                {f.kind === "player" ? f.name.charAt(0) : f.kind === "tournament" ? <EmojiEventsRounded /> : f.kind === "auction" ? <GavelRounded /> : <SportsCricketRounded />}
              </Avatar>
              <Box
                component="button"
                type="button"
                onClick={() => navigate(pageOf(f))}
                sx={{ flex: 1, minWidth: 0, p: 0, border: 0, background: "none", font: "inherit", textAlign: "left", cursor: "pointer", "&:hover .name": { textDecoration: "underline" } }}
              >
                <Box className="name" sx={{ fontWeight: 800, color: "#0c3558", overflowWrap: "anywhere" }}>{f.name}</Box>
                <Box sx={{ fontSize: 12.5, color: "#526274", overflowWrap: "anywhere" }}>
                  {[f.kind === "player" ? "Player" : f.kind === "tournament" ? "Tournament" : f.kind === "auction" ? "Player auction" : "Match", f.detail].filter(Boolean).join(" · ")}
                </Box>
              </Box>
              <Button size="small" aria-label={`Unfollow ${f.name}`} onClick={() => unfollow(f)} sx={{ flex: "none", textTransform: "none", fontWeight: 800 }}>
                Unfollow
              </Button>
            </Stack>
          ))}
        </Stack>
      ))}
    </Paper>
  );
};

export default AlertSettings;
