import React from "react";
import { Avatar, Box, Stack, Typography } from "@mui/material";
import type { TournamentTeam } from "../../types/tournament";
import { getTeamAvatarGradient } from "../../utils/teamAvatar";
import { INK, SOFT } from "./softCard";

type Team = Pick<TournamentTeam, "id" | "name" | "logoUrl">;

/**
 * Who plays whom, one team under the other with its badge, and a small line
 * above ("Match 3 · Up next"). Each name gets the full width, so long names
 * stay readable on a phone.
 */
const MatchTeams: React.FC<{ team1: Team; team2: Team; caption: React.ReactNode }> = ({ team1, team2, caption }) => (
  <Box sx={{ flex: 1, minWidth: 0 }}>
    <Typography component="div" sx={{ mb: 0.75, fontWeight: 700, fontSize: 13, lineHeight: 1.35, color: SOFT }}>{caption}</Typography>
    <Stack spacing={0.75}>
      {[team1, team2].map((team) => (
        <Stack key={team.id} direction="row" alignItems="center" spacing={1}>
          <Avatar
            aria-hidden
            src={team.logoUrl || undefined}
            sx={{ width: 28, height: 28, flex: "none", fontWeight: 900, fontSize: 13, color: "#fff", background: team.logoUrl ? undefined : getTeamAvatarGradient(team.id || team.name) }}
          >
            {team.name.slice(0, 1).toUpperCase()}
          </Avatar>
          <Typography sx={{ minWidth: 0, fontWeight: 800, fontSize: 15.5, lineHeight: 1.25, overflowWrap: "anywhere", color: INK }}>{team.name}</Typography>
        </Stack>
      ))}
    </Stack>
  </Box>
);

export default MatchTeams;
