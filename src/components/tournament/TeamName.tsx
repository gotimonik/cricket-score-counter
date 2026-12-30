import React from "react";
import { Box } from "@mui/material";
import TeamBadge from "./TeamBadge";

type Team = { id: string; name: string; logoUrl?: string };

const TournamentTeams = React.createContext<Team[]>([]);

/** The teams of the page's tournament, so any part of it can show a team with its logo by name alone. */
export const TournamentTeamsProvider: React.FC<{ teams: Team[]; children: React.ReactNode }> = ({ teams, children }) => (
  <TournamentTeams.Provider value={teams}>{children}</TournamentTeams.Provider>
);

const key = (name: string) => name.trim().toLowerCase();

/** A team's name with its logo in front; the name alone when it isn't one of the tournament's teams ("Winner SF1"). */
const TeamName: React.FC<{ name: string; id?: string; size?: number }> = ({ name, id, size = 24 }) => {
  const teams = React.useContext(TournamentTeams);
  const team = teams.find((t) => t.id === id) ?? teams.find((t) => key(t.name) === key(name));
  if (!team) return <>{name}</>;
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: `${Math.round(size / 3.2)}px`, maxWidth: "100%", verticalAlign: "middle" }}>
      <TeamBadge team={team} size={size} />
      <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{name}</Box>
    </Box>
  );
};

export default TeamName;
