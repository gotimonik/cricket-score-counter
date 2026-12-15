import React from "react";
import { Box, Typography } from "@mui/material";
import type { TournamentPlayerStatsResponse } from "../../services/PlayerStatsService";
import { statTileBackground } from "../../utils/cardSurface";

type Boundaries = NonNullable<TournamentPlayerStatsResponse["boundaries"]>;

const SIX = "#8e3bc9";
const FOUR = "#2876b8";

const Bar: React.FC<{ fours: number; sixes: number; max: number }> = ({ fours, sixes, max }) => (
  <Box sx={{ display: "flex", height: 8, borderRadius: 99, overflow: "hidden", gap: "2px", width: `${Math.max(4, ((fours + sixes) / Math.max(1, max)) * 100)}%`, mt: 0.4 }}>
    {sixes > 0 && <Box sx={{ flex: sixes, background: SIX }} />}
    {fours > 0 && <Box sx={{ flex: fours, background: FOUR }} />}
  </Box>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <Box sx={{ p: { xs: 1.25, sm: 1.5 }, borderRadius: 3, border: "1px solid rgba(15,46,37,0.1)", background: "rgba(255,255,255,0.9)" }}>
    <Typography sx={{ fontWeight: 900, fontSize: 12.5, textTransform: "uppercase", letterSpacing: 0.5, color: "#526274", mb: 1 }}>{title}</Typography>
    {children}
  </Box>
);

/** Fours and sixes across the tournament: totals, teams, hitters, matches. */
const BoundaryTracker: React.FC<{ b: Boundaries; onOpenPlayer?: (playerId?: string) => void }> = ({ b, onOpenPlayer }) => {
  if (b.fours + b.sixes === 0) {
    return <Typography sx={{ color: "#5b6976", fontWeight: 600 }}>No boundaries hit yet.</Typography>;
  }
  const teamMax = Math.max(1, ...b.teams.map((t) => t.fours + t.sixes));
  const matchMax = Math.max(1, ...b.matches.map((m) => m.fours + m.sixes));
  const tiles = [
    { label: "Sixes", value: b.sixes, color: SIX },
    { label: "Fours", value: b.fours, color: FOUR },
    { label: "Boundary runs", value: b.sixes * 6 + b.fours * 4, color: "#0F2E25" },
  ];
  const hitters = (rows: Boundaries["topSixHitters"], key: "sixes" | "fours") =>
    rows.map((r, i) => (
      <Box
        key={r.playerKey}
        onClick={() => onOpenPlayer?.(r.playerId)}
        sx={{ display: "grid", gridTemplateColumns: "22px minmax(0,1fr) auto", gap: 1, alignItems: "center", py: 0.6, borderBottom: "1px solid #edf1f4", cursor: r.playerId ? "pointer" : "default" }}
      >
        <Typography sx={{ fontWeight: 900, color: "#5b6976", fontSize: 13 }}>{i + 1}</Typography>
        <Typography sx={{ fontWeight: 800, fontSize: 14, color: "#1f2d3a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {r.name} <Box component="span" sx={{ color: "#7a8794", fontWeight: 600, fontSize: 12 }}>{r.teamName}</Box>
        </Typography>
        <Typography sx={{ fontWeight: 900, fontSize: 16, color: key === "sixes" ? SIX : FOUR }}>{r[key]}</Typography>
      </Box>
    ));

  return (
    <Box sx={{ display: "grid", gap: 1.25 }}>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 1 }}>
        {tiles.map((t) => (
          <Box key={t.label} sx={{ p: 1.25, borderRadius: 2.5, textAlign: "center", background: statTileBackground, border: "1px solid rgba(15,46,37,0.1)" }}>
            <Typography sx={{ fontWeight: 900, fontSize: { xs: 24, sm: 30 }, color: t.color, lineHeight: 1.1 }}>{t.value}</Typography>
            <Typography sx={{ fontWeight: 800, fontSize: 11.5, color: "#5b6976", textTransform: "uppercase", letterSpacing: 0.4 }}>{t.label}</Typography>
          </Box>
        ))}
      </Box>

      {(b.topSixHitters.length > 0 || b.topFourHitters.length > 0) && (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.25 }}>
          {b.topSixHitters.length > 0 && <Section title="Most sixes">{hitters(b.topSixHitters, "sixes")}</Section>}
          {b.topFourHitters.length > 0 && <Section title="Most fours">{hitters(b.topFourHitters, "fours")}</Section>}
        </Box>
      )}

      <Section title="By team">
        {b.teams.map((t) => (
          <Box key={t.teamId} sx={{ py: 0.6 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 14, color: "#1f2d3a" }}>{t.teamName}</Typography>
              <Typography sx={{ fontWeight: 800, fontSize: 13.5 }}>
                <Box component="span" sx={{ color: SIX }}>{t.sixes} × 6</Box> · <Box component="span" sx={{ color: FOUR }}>{t.fours} × 4</Box>
              </Typography>
            </Box>
            <Bar fours={t.fours} sixes={t.sixes} max={teamMax} />
          </Box>
        ))}
      </Section>

      <Section title="Most boundaries in a match">
        {b.matches.map((m) => (
          <Box key={m.matchId} sx={{ py: 0.6 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
              <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: "#1f2d3a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {m.team1} vs {m.team2}
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: 13.5, flex: "none" }}>
                <Box component="span" sx={{ color: SIX }}>{m.sixes} × 6</Box> · <Box component="span" sx={{ color: FOUR }}>{m.fours} × 4</Box>
              </Typography>
            </Box>
            <Bar fours={m.fours} sixes={m.sixes} max={matchMax} />
          </Box>
        ))}
      </Section>
    </Box>
  );
};

export default BoundaryTracker;
