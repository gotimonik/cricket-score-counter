import React from "react";
import { Alert, Box, Dialog, DialogContent, IconButton, Typography, useMediaQuery, useTheme } from "@mui/material";
import { CloseRounded, InfoOutlined, TrendingDownRounded, TrendingUpRounded } from "@mui/icons-material";
import ExploreService, { type TeamInsightsResponse } from "../../services/ExploreService";
import { ListSkeleton } from "../ui/Skeletons";
import { BOARD } from "../../utils/brand";

const SubTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Typography sx={{ fontWeight: 900, color: "#526274", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, mt: 2, mb: 0.75 }}>{children}</Typography>
);
const Tile: React.FC<{ label: string; value: React.ReactNode; hint?: string }> = ({ label, value, hint }) => (
  <Box sx={{ p: 1, borderRadius: 2, background: "#f3f6f8", textAlign: "center", minWidth: 0 }}>
    <Typography sx={{ fontWeight: 900, fontSize: 18, color: "#0F2E25", lineHeight: 1.2 }}>{value}</Typography>
    <Typography sx={{ fontWeight: 800, fontSize: 10.5, color: "#5b6976", textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</Typography>
    {hint && <Typography sx={{ fontWeight: 600, fontSize: 11, color: "#7a8794" }}>{hint}</Typography>}
  </Box>
);
const dash = (v: number | null | undefined) => (v === null || v === undefined ? "–" : String(v));

/** Study a team: results, toss habits, batting first vs chasing, phases, key players. */
const TeamInsightsDialog: React.FC<{ tournamentId: string; team: { id: string; name: string } | null; onClose: () => void }> = ({
  tournamentId,
  team,
  onClose,
}) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const [data, setData] = React.useState<TeamInsightsResponse | null>(null);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    setData(null);
    setError("");
    if (!team) return;
    let cancelled = false;
    ExploreService.teamInsights(tournamentId, team.id)
      .then((res) => !cancelled && setData(res))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Couldn't load team insights."));
    return () => {
      cancelled = true;
    };
  }, [tournamentId, team]);

  if (!team) return null;
  const formColor = (r: string) => (r === "W" ? "#1f7a5c" : r === "L" ? "#d6334a" : "#7a8794");

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen} PaperProps={{ sx: { borderRadius: fullScreen ? 0 : 4 } }}>
      <Box sx={{ position: "relative", px: 2, py: 1.75, color: "#fff", background: "linear-gradient(135deg, #1a4638 0%, #0F2E25 60%, #0A1F1A 100%)" }}>
        <Typography sx={{ color: BOARD.goldLight, fontWeight: 900, fontSize: 11.5, letterSpacing: 0.6, textTransform: "uppercase" }}>Team insights</Typography>
        <Typography sx={{ fontWeight: 900, fontSize: 21 }}>{team.name}</Typography>
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8, color: "rgba(255,255,255,0.8)" }}>
          <CloseRounded />
        </IconButton>
      </Box>
      <DialogContent sx={{ px: 2, pt: 1, pb: 2.5 }}>
        {error ? (
          <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>
        ) : !data ? (
          <Box sx={{ mt: 1.5 }}><ListSkeleton rows={4} label="Loading team insights" /></Box>
        ) : data.matches === 0 ? (
          <Alert severity="info" sx={{ mt: 1.5 }}>No completed matches yet for this team.</Alert>
        ) : (
          <>
            <Typography sx={{ mt: 1, color: "#5b6976", fontWeight: 600, fontSize: 12.5 }}>
              From {data.matches} completed match{data.matches === 1 ? "" : "es"}
              {data.sources.otherTournaments > 0 ? ` (${data.sources.otherTournaments} in other public tournaments under the same name)` : ""}.
            </Typography>

            <SubTitle>Record</SubTitle>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 0.75 }}>
              <Tile label="Played" value={data.matches} />
              <Tile label="Won" value={data.won} />
              <Tile label="Lost" value={data.lost} />
              <Tile label="Win %" value={data.winPct === null ? "–" : `${data.winPct}%`} />
            </Box>
            {data.form.length > 0 && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.6, mt: 1 }}>
                <Typography sx={{ fontWeight: 800, fontSize: 12.5, color: "#5b6976", mr: 0.5 }}>Last {data.form.length}:</Typography>
                {data.form.map((r, i) => (
                  <Box key={i} sx={{ width: 24, height: 24, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", fontWeight: 900, fontSize: 12, background: formColor(r) }}>
                    {r}
                  </Box>
                ))}
              </Box>
            )}

            {data.notes.length > 0 && (
              <>
                <SubTitle>Strengths & weaknesses</SubTitle>
                {data.notes.map((n) => {
                  const Icon = n.kind === "strength" ? TrendingUpRounded : n.kind === "weakness" ? TrendingDownRounded : InfoOutlined;
                  const color = n.kind === "strength" ? "#0d6b3d" : n.kind === "weakness" ? "#8a1c1c" : "#185a9d";
                  return (
                    <Box key={n.text} sx={{ display: "flex", gap: 1, py: 0.6, borderBottom: "1px solid #edf1f4" }}>
                      <Icon sx={{ color, fontSize: 20 }} />
                      <Typography sx={{ fontWeight: 700, fontSize: 14, color: "#26343f" }}>{n.text}</Typography>
                    </Box>
                  );
                })}
              </>
            )}

            <SubTitle>Batting first vs chasing</SubTitle>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 0.75 }}>
              <Tile label="Batting first" value={`${data.battingFirst.won}/${data.battingFirst.matches} won`} hint={`avg score ${dash(data.battingFirst.avgScore)}`} />
              <Tile label="Chasing" value={`${data.chasing.won}/${data.chasing.matches} won`} hint={`avg score ${dash(data.chasing.avgScore)}`} />
            </Box>

            <SubTitle>Toss</SubTitle>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 0.75 }}>
              <Tile label="Tosses won" value={data.toss.won} />
              <Tile label="Chose" value={data.toss.won ? `${data.toss.bat} bat · ${data.toss.bowl} bowl` : "–"} />
              <Tile label="Won after toss" value={data.toss.winPctAfterToss === null ? "–" : `${data.toss.winPctAfterToss}%`} />
            </Box>

            <SubTitle>Run rate by phase</SubTitle>
            <Box sx={{ display: "grid", gridTemplateColumns: "auto repeat(3, minmax(0,1fr))", gap: 0.75, alignItems: "center" }}>
              <span />
              {["Powerplay", "Middle", "Death"].map((h) => (
                <Typography key={h} sx={{ textAlign: "center", fontWeight: 800, fontSize: 11.5, color: "#5b6976", textTransform: "uppercase" }}>{h}</Typography>
              ))}
              <Typography sx={{ fontWeight: 800, fontSize: 13 }}>Scoring</Typography>
              {(["powerplay", "middle", "death"] as const).map((p) => <Tile key={p} label="per over" value={dash(data.phases.batting[p])} />)}
              <Typography sx={{ fontWeight: 800, fontSize: 13 }}>Conceding</Typography>
              {(["powerplay", "middle", "death"] as const).map((p) => <Tile key={p} label="per over" value={dash(data.phases.bowling[p])} />)}
            </Box>

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
              <Box>
                <SubTitle>Top run scorers</SubTitle>
                {data.topBatters.map((b) => (
                  <Box key={b.name} sx={{ display: "flex", justifyContent: "space-between", py: 0.5, borderBottom: "1px solid #edf1f4" }}>
                    <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>{b.name}</Typography>
                    <Typography sx={{ fontWeight: 900, fontSize: 13.5 }}>
                      {b.runs} <Box component="span" sx={{ color: "#7a8794", fontWeight: 600 }}>SR {dash(b.strikeRate)}</Box>
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Box>
                <SubTitle>Top wicket takers</SubTitle>
                {data.topBowlers.map((b) => (
                  <Box key={b.name} sx={{ display: "flex", justifyContent: "space-between", py: 0.5, borderBottom: "1px solid #edf1f4" }}>
                    <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>{b.name}</Typography>
                    <Typography sx={{ fontWeight: 900, fontSize: 13.5 }}>
                      {b.wickets} <Box component="span" sx={{ color: "#7a8794", fontWeight: 600 }}>Econ {b.economy}</Box>
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Box>

            {(data.highest || data.lowest) && (
              <>
                <SubTitle>Totals</SubTitle>
                <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 0.75 }}>
                  <Tile label="Highest" value={dash(data.highest?.runs)} hint={data.highest ? `v ${data.highest.against}` : undefined} />
                  <Tile label="Lowest" value={dash(data.lowest?.runs)} hint={data.lowest ? `v ${data.lowest.against}` : undefined} />
                  <Tile label="Avg conceded" value={dash(data.avgConceded)} />
                </Box>
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TeamInsightsDialog;
