import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Autocomplete, Box, Chip, CircularProgress, Paper, Stack, TextField, Typography } from "@mui/material";
import { CompareArrowsRounded } from "@mui/icons-material";
import AppBar from "./AppBar";
import MetaHelmet from "./MetaHelmet";
import PageTitleWithBack from "./PageTitleWithBack";
import PlayerAvatar from "./player/PlayerAvatar";
import ExploreService from "../services/ExploreService";
import type { PublicPlayer } from "../services/PlayerAccountService";
import { PlayerStatsService, type PlayerCareerResponse } from "../services/PlayerStatsService";
import { PHASE_LABELS, type ProInsights } from "../utils/proInsights";
import type { CareerStats } from "../utils/matchStats";
import { ink, muted, sectionSx } from "./profile/ProfileUi";

type Scope = "overall" | "tournament" | "friendly";
type Better = "high" | "low" | "none";
type Row = { label: string; a: number | null; b: number | null; better: Better; digits?: number; show?: (v: number | null) => string };

const fmt = (v: number | null, digits = 0) => (v === null || Number.isNaN(v) ? "–" : digits ? v.toFixed(digits) : String(v));

const batRows = (a: CareerStats, b: CareerStats): Row[] => [
  { label: "Matches", a: a.matches, b: b.matches, better: "high" },
  { label: "Innings", a: a.batting.innings, b: b.batting.innings, better: "none" },
  { label: "Runs", a: a.batting.runs, b: b.batting.runs, better: "high" },
  { label: "Average", a: a.batting.average, b: b.batting.average, better: "high", digits: 1 },
  { label: "Strike rate", a: a.batting.strikeRate, b: b.batting.strikeRate, better: "high", digits: 1 },
  { label: "Highest", a: a.batting.highest, b: b.batting.highest, better: "high" },
  { label: "50s / 100s", a: a.batting.fifties + a.batting.hundreds, b: b.batting.fifties + b.batting.hundreds, better: "high" },
  { label: "Fours", a: a.batting.fours, b: b.batting.fours, better: "high" },
  { label: "Sixes", a: a.batting.sixes, b: b.batting.sixes, better: "high" },
  { label: "Ducks", a: a.batting.ducks, b: b.batting.ducks, better: "low" },
];
const bowlRows = (a: CareerStats, b: CareerStats): Row[] => [
  { label: "Wickets", a: a.bowling.wickets, b: b.bowling.wickets, better: "high" },
  { label: "Economy", a: a.bowling.economy, b: b.bowling.economy, better: "low", digits: 2 },
  { label: "Average", a: a.bowling.average, b: b.bowling.average, better: "low", digits: 1 },
  { label: "Strike rate", a: a.bowling.strikeRate, b: b.bowling.strikeRate, better: "low", digits: 1 },
  { label: "3+ wicket hauls", a: a.bowling.threeWickets + a.bowling.fiveWickets, b: b.bowling.threeWickets + b.bowling.fiveWickets, better: "high" },
  { label: "Maidens", a: a.bowling.maidens, b: b.bowling.maidens, better: "high" },
];
const fieldRows = (a: CareerStats, b: CareerStats): Row[] => [
  { label: "Catches", a: a.fielding.catches, b: b.fielding.catches, better: "high" },
  { label: "Stumpings", a: a.fielding.stumpings ?? 0, b: b.fielding.stumpings ?? 0, better: "high" },
  { label: "Run outs", a: a.fielding.runOuts, b: b.fielding.runOuts, better: "high" },
  { label: "Win %", a: a.matches ? Math.round((a.wins * 100) / a.matches) : null, b: b.matches ? Math.round((b.wins * 100) / b.matches) : null, better: "high", show: (v) => (v === null ? "–" : `${v}%`) },
];
const phaseRows = (a?: ProInsights, b?: ProInsights): Row[] =>
  a && b && a.matches > 0 && b.matches > 0
    ? [
        ...(["powerplay", "middle", "death"] as const).map((ph) => ({
          label: `SR · ${PHASE_LABELS[ph]}`,
          a: a.batting.phases.find((p) => p.phase === ph)?.strikeRate ?? null,
          b: b.batting.phases.find((p) => p.phase === ph)?.strikeRate ?? null,
          better: "high" as Better,
          digits: 1,
        })),
        { label: "Avg batting first", a: a.batting.setting.average, b: b.batting.setting.average, better: "high", digits: 1 },
        { label: "Avg chasing", a: a.batting.chasing.average, b: b.batting.chasing.average, better: "high", digits: 1 },
        ...(["powerplay", "death"] as const).map((ph) => ({
          label: `Econ · ${PHASE_LABELS[ph]}`,
          a: a.bowling.phases.find((p) => p.phase === ph)?.economy ?? null,
          b: b.bowling.phases.find((p) => p.phase === ph)?.economy ?? null,
          better: "low" as Better,
          digits: 2,
        })),
      ]
    : [];

const winnerOf = (r: Row): "a" | "b" | null => {
  if (r.better === "none" || r.a === null || r.b === null || r.a === r.b) return null;
  return (r.better === "high" ? r.a > r.b : r.a < r.b) ? "a" : "b";
};

const CompareTable: React.FC<{ title: string; rows: Row[] }> = ({ title, rows }) =>
  rows.length === 0 ? null : (
    <Paper elevation={0} sx={{ ...sectionSx, p: 0, overflow: "hidden" }}>
      <Typography sx={{ px: 1.5, py: 1, fontWeight: 900, fontSize: 12.5, textTransform: "uppercase", letterSpacing: 0.5, color: "#526274", background: "#f3f6f8" }}>
        {title}
      </Typography>
      {rows.map((r) => {
        const w = winnerOf(r);
        const cellSx = (side: "a" | "b") => ({
          fontWeight: 900,
          fontSize: 16,
          textAlign: "center" as const,
          color: w === side ? "#0F2E25" : "#40505e",
          background: w === side ? "linear-gradient(180deg, #F6E1A2 0%, #D9B45A 100%)" : "transparent",
          borderRadius: 1.5,
          py: 0.4,
        });
        const show = (v: number | null) => (r.show ? r.show(v) : fmt(v, r.digits));
        return (
          <Box key={r.label} sx={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1fr", gap: 1, alignItems: "center", px: 1.25, py: 0.6, borderTop: "1px solid #edf1f4" }}>
            <Typography sx={cellSx("a")}>{show(r.a)}</Typography>
            <Typography sx={{ textAlign: "center", fontWeight: 700, fontSize: 13, color: muted }}>{r.label}</Typography>
            <Typography sx={cellSx("b")}>{show(r.b)}</Typography>
          </Box>
        );
      })}
    </Paper>
  );

const PlayerPicker: React.FC<{ value: PublicPlayer | null; onChange: (p: PublicPlayer | null) => void; label: string }> = ({ value, onChange, label }) => {
  const [input, setInput] = React.useState("");
  const [options, setOptions] = React.useState<PublicPlayer[]>([]);
  const [loading, setLoading] = React.useState(false);
  React.useEffect(() => {
    if (input.trim().length < 2) return undefined;
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      ExploreService.players(input.trim())
        .then((res) => !cancelled && setOptions(res.players))
        .catch(() => !cancelled && setOptions([]))
        .finally(() => !cancelled && setLoading(false));
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [input]);
  return (
    <Autocomplete
      value={value}
      onChange={(_, v) => onChange(v)}
      inputValue={input}
      onInputChange={(_, v) => setInput(v)}
      options={value && !options.some((o) => o.id === value.id) ? [value, ...options] : options}
      getOptionLabel={(o) => o.name}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      filterOptions={(x) => x}
      loading={loading}
      noOptionsText={input.trim().length < 2 ? "Type a name or @username" : "No public players found"}
      renderOption={(props, o) => (
        <li {...props} key={o.id}>
          <Stack direction="row" spacing={1} alignItems="center">
            <PlayerAvatar name={o.name} avatarUrl={o.avatarUrl} size={28} />
            <span>
              <b>{o.name}</b> <span style={{ color: "#7a8794" }}>@{o.username}{o.city ? ` · ${o.city}` : ""}</span>
            </span>
          </Stack>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          size="small"
          label={label}
          InputProps={{ ...params.InputProps, endAdornment: <>{loading ? <CircularProgress size={16} /> : null}{params.InputProps.endAdornment}</> }}
          sx={{ "& .MuiOutlinedInput-root": { background: "#fff", borderRadius: 2 } }}
        />
      )}
    />
  );
};

/** Two players side by side: batting, bowling, fielding and phase insights. */
const PlayerComparePage: React.FC = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const idA = params.get("a") ?? "";
  const idB = params.get("b") ?? "";
  const [scope, setScope] = React.useState<Scope>("overall");
  const [careers, setCareers] = React.useState<Record<string, PlayerCareerResponse | "error">>({});

  React.useEffect(() => {
    [idA, idB].filter(Boolean).forEach((id) => {
      if (careers[id]) return;
      PlayerStatsService.getCareer(id)
        .then((res) => setCareers((c) => ({ ...c, [id]: res })))
        .catch(() => setCareers((c) => ({ ...c, [id]: "error" })));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idA, idB]);

  const pick = (side: "a" | "b", p: PublicPlayer | null) => {
    const next = new URLSearchParams(params);
    if (p) next.set(side, p.id);
    else next.delete(side);
    setParams(next, { replace: true });
  };

  const ca = idA ? careers[idA] : undefined;
  const cb = idB ? careers[idB] : undefined;
  const a = ca && ca !== "error" ? ca : undefined;
  const b = cb && cb !== "error" ? cb : undefined;
  const asPublic = (c?: PlayerCareerResponse): PublicPlayer | null => (c ? (c.player as PublicPlayer) : null);

  const head = (c: PlayerCareerResponse | undefined, side: "a" | "b") => (
    <Box sx={{ textAlign: "center", minWidth: 0 }}>
      {c ? (
        <Box onClick={() => navigate(`/players/${c.player.id}`)} sx={{ cursor: "pointer" }}>
          <Box sx={{ display: "flex", justifyContent: "center", mb: 0.75 }}>
            <PlayerAvatar name={c.player.name} avatarUrl={c.player.avatarUrl} size={64} ring />
          </Box>
          <Typography sx={{ fontWeight: 900, color: ink, fontSize: 17, whiteSpace: "normal", overflowWrap: "break-word" }}>{c.player.name}</Typography>
          <Typography sx={{ fontWeight: 600, color: muted, fontSize: 12.5, whiteSpace: "normal", overflowWrap: "break-word" }}>
            {[c.player.role, c.player.city].filter(Boolean).join(" · ") || `@${c.player.username}`}
          </Typography>
        </Box>
      ) : (side === "a" ? ca : cb) === "error" ? (
        <Typography sx={{ color: muted, fontWeight: 700 }}>This profile is private.</Typography>
      ) : (side === "a" ? idA : idB) ? (
        <CircularProgress size={24} />
      ) : (
        <Typography sx={{ color: muted, fontWeight: 700 }}>Pick a player</Typography>
      )}
    </Box>
  );

  const sa = a?.[scope];
  const sb = b?.[scope];

  return (
    <>
      <MetaHelmet pageTitle="Compare cricket players – side by side stats" description="Compare two players' batting, bowling and fielding records side by side." canonical="/players/compare" />
      <AppBar showHomeMenuItem />
      <Box sx={{ flex: "1 0 auto", bgcolor: "#eef5f7", pb: 6 }}>
        <Box sx={{ maxWidth: 820, mx: "auto", px: { xs: 1.4, md: 3 }, pt: 2 }}>
          <PageTitleWithBack
            fallbackTo="/explore"
            titleSx={{ fontSize: { xs: "calc(24px * var(--app-font-scale, 1))", sm: "calc(32px * var(--app-font-scale, 1))" }, fontWeight: 900, color: "var(--app-accent-text, #185a9d)" }}
          >
            Compare players
          </PageTitleWithBack>

          <Paper elevation={0} sx={{ ...sectionSx, p: 1.5, mb: 2 }}>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 1, alignItems: "center" }}>
              <PlayerPicker label="Player 1" value={asPublic(a)} onChange={(p) => pick("a", p)} />
              <CompareArrowsRounded sx={{ color: "#c79a2a" }} />
              <PlayerPicker label="Player 2" value={asPublic(b)} onChange={(p) => pick("b", p)} />
            </Box>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 1, alignItems: "center", mt: 2 }}>
              {head(a, "a")}
              <Typography sx={{ fontWeight: 900, color: "#c79a2a", fontSize: 18 }}>vs</Typography>
              {head(b, "b")}
            </Box>
            <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} justifyContent="center" sx={{ mt: 1.5 }}>
              {([
                ["overall", "All matches"],
                ["tournament", "Tournaments"],
                ["friendly", "Friendly"],
              ] as const).map(([v, l]) => (
                <Chip
                  key={v}
                  label={l}
                  onClick={() => setScope(v)}
                  sx={{ fontWeight: 800, bgcolor: scope === v ? "#0F2E25" : "#f1eee4", color: scope === v ? "#fff" : "#0F2E25", "&:hover": { bgcolor: scope === v ? "#0F2E25" : "#e8e3d4" } }}
                />
              ))}
            </Stack>
          </Paper>

          {sa && sb ? (
            <Stack spacing={1.5}>
              <CompareTable title="Batting" rows={batRows(sa, sb)} />
              <CompareTable title="Bowling" rows={bowlRows(sa, sb)} />
              <CompareTable title="Fielding & results" rows={fieldRows(sa, sb)} />
              <CompareTable title="Insights" rows={phaseRows(a?.proInsights?.[scope], b?.proInsights?.[scope])} />
              <Typography sx={{ color: muted, fontWeight: 600, fontSize: 12.5, textAlign: "center" }}>
                Gold marks the better figure. Only matches you can see are counted.
              </Typography>
            </Stack>
          ) : (
            <Alert severity="info">Choose two public players to compare their records side by side.</Alert>
          )}
        </Box>
      </Box>
    </>
  );
};

export default PlayerComparePage;
