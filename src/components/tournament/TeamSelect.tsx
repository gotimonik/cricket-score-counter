import React from "react";
import { Box, MenuItem, TextField } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { CheckRounded, KeyboardArrowDownRounded } from "@mui/icons-material";
import type { TournamentTeam } from "../../types/tournament";
import { INK, SOFT } from "./softCard";
import TeamBadge from "./TeamBadge";

type Team = Pick<TournamentTeam, "id" | "name" | "logoUrl">;

const Row: React.FC<{ team: Team; size: number }> = ({ team, size }) => (
  <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0, flex: 1 }}>
    <TeamBadge team={team} size={size} />
    <Box component="span" sx={{ minWidth: 0, fontWeight: 700, lineHeight: 1.3, color: INK, overflowWrap: "anywhere" }}>{team.name}</Box>
  </Box>
);

/** Pick a team from a list with everybody's logo. */
const TeamSelect: React.FC<{ label: string; teams: Team[]; value: string; onChange: (id: string) => void; small?: boolean; sx?: SxProps<Theme> }> = ({ label, teams, value, onChange, small = false, sx }) => (
  <TextField
    select
    fullWidth
    size={small ? "small" : "medium"}
    label={label}
    value={teams.some((t) => t.id === value) ? value : ""}
    onChange={(e) => onChange(e.target.value)}
    InputLabelProps={{ shrink: true, sx: { fontWeight: 700 } }}
    SelectProps={{
      displayEmpty: true,
      IconComponent: KeyboardArrowDownRounded,
      renderValue: (id) => {
        const team = teams.find((t) => t.id === id);
        return team ? <Row team={team} size={small ? 24 : 34} /> : <Box component="span" sx={{ color: SOFT }}>Choose a team</Box>;
      },
      MenuProps: {
        PaperProps: {
          sx: { mt: 0.75, maxHeight: "min(380px, 55vh)", borderRadius: "14px !important", border: "1px solid rgba(15,46,37,0.1)", background: "#fff !important", boxShadow: "0 16px 44px rgba(6,24,18,0.24) !important" },
        },
        MenuListProps: { sx: { p: 0.75, display: "grid", gap: 0.25 } },
      },
    }}
    sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2.5, background: "#fff" }, "& .MuiSelect-select": { display: "flex", alignItems: "center", minHeight: small ? "26px !important" : "36px !important" }, ...sx }}
  >
    {teams.map((team) => {
      const on = team.id === value;
      return (
        <MenuItem key={team.id} value={team.id} sx={{ minHeight: 52, px: 1.25, gap: 1, borderRadius: 2.5, "&:hover, &.Mui-focusVisible": { background: "#eff5f2" }, "&.Mui-selected, &.Mui-selected:hover": { background: "#e3efe9" } }}>
          <Row team={team} size={36} />
          {on && <CheckRounded aria-hidden sx={{ flex: "none", fontSize: 20, color: "#1b5443" }} />}
        </MenuItem>
      );
    })}
  </TextField>
);

export default TeamSelect;
