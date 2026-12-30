import React from "react";
import { Box, Typography } from "@mui/material";
import type { TournamentTeam } from "../../types/tournament";
import { INK, SOFT } from "./softCard";
import TeamBadge from "./TeamBadge";

type Team = Pick<TournamentTeam, "id" | "name" | "logoUrl">;

const TeamName: React.FC<{ team: Team }> = ({ team }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
    <TeamBadge team={team} size={26} />
    <Typography sx={{ minWidth: 0, fontWeight: 800, fontSize: 15, lineHeight: 1.25, overflowWrap: "anywhere", color: INK }}>{team.name}</Typography>
  </Box>
);

/**
 * Who plays whom, kept low so a long schedule needs little scrolling: the
 * match number, then both teams on one line ("A vs B"). On a phone the teams
 * go one under the other, so long names stay readable.
 */
const MatchTeams: React.FC<{ team1: Team; team2: Team; number?: number; note?: React.ReactNode }> = ({ team1, team2, number, note }) => (
  <Box sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: { xs: 1, sm: 1.5 } }}>
    {number !== undefined && (
      <Typography aria-label={`Match ${number}`} role="img" sx={{ minWidth: 26, flex: "none", textAlign: "center", fontWeight: 800, fontSize: 14.5, color: SOFT, fontVariantNumeric: "tabular-nums" }}>{number}</Typography>
    )}
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) auto minmax(0, 1fr)" }, alignItems: "center", columnGap: 1.5, rowGap: 0.5 }}>
        <TeamName team={team1} />
        <Typography aria-hidden sx={{ display: { xs: "none", sm: "block" }, fontWeight: 600, fontSize: 13, color: SOFT }}>vs</Typography>
        <TeamName team={team2} />
      </Box>
      {note && <Typography component="div" sx={{ mt: 0.5, fontWeight: 700, fontSize: 13, lineHeight: 1.35, color: SOFT }}>{note}</Typography>}
    </Box>
  </Box>
);

export default MatchTeams;
