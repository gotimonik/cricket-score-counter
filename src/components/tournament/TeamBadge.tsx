import React from "react";
import { Avatar } from "@mui/material";
import type { TournamentTeam } from "../../types/tournament";
import { getTeamAvatarGradient } from "../../utils/teamAvatar";

/** A team's logo in full on a small tile, or its first letter. Goes next to the name, so it says nothing itself. */
const TeamBadge: React.FC<{ team: Pick<TournamentTeam, "id" | "name" | "logoUrl">; size?: number }> = ({ team, size = 32 }) => (
  <Avatar
    component="span"
    aria-hidden
    variant="rounded"
    src={team.logoUrl || undefined}
    sx={{
      width: size,
      height: size,
      flex: "none",
      borderRadius: `${Math.round(size * 0.28)}px`,
      fontWeight: 900,
      fontSize: size * 0.45,
      // On white the letter only shows when the logo can't be loaded.
      color: team.logoUrl ? "#1b5443" : "#fff",
      background: team.logoUrl ? "#fff" : getTeamAvatarGradient(team.id || team.name),
      boxShadow: "0 0 0 1px rgba(15,46,37,0.12)",
      "& img": { objectFit: "contain", p: "2px", boxSizing: "border-box" },
    }}
  >
    {team.name.slice(0, 1).toUpperCase()}
  </Avatar>
);

export default TeamBadge;
