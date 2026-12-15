import React from "react";
import { Box, Paper, Typography } from "@mui/material";
import { StadiumRounded } from "@mui/icons-material";
import ExploreService, { type GroundInsightsResponse } from "../../services/ExploreService";

const Tile: React.FC<{ label: string; value: React.ReactNode; hint?: string }> = ({ label, value, hint }) => (
  <Box sx={{ p: 1, borderRadius: 2, background: "#f3f6f8", textAlign: "center", minWidth: 0 }}>
    <Typography sx={{ fontWeight: 900, fontSize: 18, color: "#0F2E25", lineHeight: 1.2 }}>{value}</Typography>
    <Typography sx={{ fontWeight: 800, fontSize: 10.5, color: "#5b6976", textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</Typography>
    {hint && <Typography sx={{ fontWeight: 600, fontSize: 11, color: "#7a8794", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{hint}</Typography>}
  </Box>
);

/** How the tournament's ground plays, from completed matches there. Hidden until there are some. */
const GroundInsightsCard: React.FC<{ tournamentId: string; sx?: object }> = ({ tournamentId, sx }) => {
  const [data, setData] = React.useState<GroundInsightsResponse | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    ExploreService.groundInsights(tournamentId)
      .then((res) => !cancelled && setData(res))
      .catch(() => !cancelled && setData(null));
    return () => {
      cancelled = true;
    };
  }, [tournamentId]);

  if (!data || data.matches < 2) return null;
  const decided = data.batFirstWins + data.chaseWins;
  const batPct = decided ? Math.round((data.batFirstWins * 100) / decided) : null;
  const top = data.highestTotals[0];

  return (
    <Paper elevation={0} sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3, border: "1px solid #e3e9ee", background: "#fff", ...sx }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <StadiumRounded sx={{ color: "#c79a2a" }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 900, color: "#0c3558", fontSize: 16 }}>Ground insights</Typography>
          <Typography sx={{ fontWeight: 600, color: "#5b6976", fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {data.location} · {data.matches} matches{data.tournaments > 1 ? ` across ${data.tournaments} tournaments` : ""}
          </Typography>
        </Box>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: "repeat(4, minmax(0,1fr))" }, gap: 0.75 }}>
        <Tile label="Avg 1st innings" value={data.avgFirstInnings ?? "–"} hint={data.avgFirstInningsRate ? `${data.avgFirstInningsRate} an over` : undefined} />
        <Tile label="Avg 2nd innings" value={data.avgSecondInnings ?? "–"} />
        <Tile label="Won batting first" value={batPct === null ? "–" : `${batPct}%`} hint={`${data.batFirstWins} of ${decided}`} />
        <Tile label="Won chasing" value={batPct === null ? "–" : `${100 - batPct}%`} hint={`${data.chaseWins} of ${decided}`} />
        <Tile label="Toss winner won" value={data.toss.winnerWonPct === null ? "–" : `${data.toss.winnerWonPct}%`} hint={data.toss.decided ? `${data.toss.decided} matches` : undefined} />
        <Tile label="Toss choice" value={data.toss.choseBat + data.toss.choseBowl ? `${data.toss.choseBat} bat · ${data.toss.choseBowl} bowl` : "–"} />
        <Tile label="Highest total" value={top ? `${top.runs}/${top.wickets}` : "–"} hint={top ? top.team : undefined} />
        <Tile label="Lowest defended" value={data.lowestDefended?.runs ?? "–"} hint={data.lowestDefended?.team} />
      </Box>
      {data.notes.length > 0 && (
        <Box sx={{ mt: 1 }}>
          {data.notes.map((n) => (
            <Typography key={n} sx={{ fontWeight: 700, fontSize: 13.5, color: "#26343f", py: 0.3 }}>• {n}</Typography>
          ))}
        </Box>
      )}
      <Typography sx={{ mt: 0.75, fontWeight: 600, fontSize: 11.5, color: "#7a8794" }}>
        Matches of different lengths are mixed, so the run rate is the fairer guide.
      </Typography>
    </Paper>
  );
};

export default GroundInsightsCard;
