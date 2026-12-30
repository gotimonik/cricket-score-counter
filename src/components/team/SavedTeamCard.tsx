import React from "react";
import { Avatar, Box, Button, ButtonBase, IconButton, ListItemIcon, Menu, MenuItem } from "@mui/material";
import { ChevronRightRounded, DeleteOutlineRounded, EditRounded, EmojiEventsRounded, MoreVertRounded, SportsCricketRounded } from "@mui/icons-material";
import type { SavedPlayerTeam } from "../../types/playerTeam";
import { BOARD } from "../../utils/brand";
import { getTeamAvatarGradient } from "../../utils/teamAvatar";

const MUTED = "#55665f";
const LINE = "rgba(15,46,37,0.1)";
const size = (px: number) => `calc(${px}px * var(--app-font-scale, 1))`;
const withRole = (team: SavedPlayerTeam, role: string) => team.players.find((p) => p.role?.trim().toLowerCase() === role)?.name;

/** One saved team: tap it to see the squad, two big things to do with it, the rest under the dots. */
const SavedTeamCard: React.FC<{
  team: SavedPlayerTeam;
  onOpen: () => void;
  onStartMatch: () => void;
  onJoinTournament: () => void;
  onDelete: () => void;
}> = ({ team, onOpen, onStartMatch, onJoinTournament, onDelete }) => {
  const [menu, setMenu] = React.useState<HTMLElement | null>(null);
  const captain = withRole(team, "captain") ?? team.captainName;
  const vice = withRole(team, "vice captain");
  const action = { flex: 1, minHeight: { xs: 42, sm: 48 }, borderRadius: 0, textTransform: "none", fontWeight: 800, fontSize: size(14), lineHeight: 1.2, color: BOARD.green, "& svg": { color: "#8a6200" } } as const;

  return (
    <Box component="article" aria-label={team.name} sx={{ position: "relative", height: "100%", display: "flex", flexDirection: "column", borderRadius: 4, overflow: "hidden", background: "#fff", border: `1px solid ${LINE}`, boxShadow: "0 2px 8px rgba(6,24,18,0.06)" }}>
      <ButtonBase
        onClick={onOpen}
        aria-label={`Open ${team.name}`}
        sx={{ flex: 1, width: "100%", justifyContent: "flex-start", gap: 1.5, p: 1.75, pr: 6, textAlign: "left", fontFamily: "inherit", "&.Mui-focusVisible": { outline: `3px solid ${BOARD.gold}`, outlineOffset: -3 } }}
      >
        <Avatar src={team.logoUrl || undefined} sx={{ width: 50, height: 50, fontWeight: 900, background: team.logoUrl ? undefined : getTeamAvatarGradient(team.id || team.name), boxShadow: `0 0 0 2px #fff, 0 0 0 3.5px ${BOARD.gold}` }}>
          {team.name.slice(0, 1).toUpperCase()}
        </Avatar>
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          <Box component="span" sx={{ display: "block", color: BOARD.green, fontWeight: 900, fontSize: size(16.5), lineHeight: 1.25, overflowWrap: "anywhere" }}>
            {team.name}
          </Box>
          <Box component="span" sx={{ display: "block", mt: 0.35, color: MUTED, fontWeight: 600, fontSize: size(13), lineHeight: 1.4, overflowWrap: "anywhere" }}>
            {team.players.length} players
            {captain ? ` · Captain ${captain}` : ""}
            {vice ? ` · Vice ${vice}` : ""}
          </Box>
        </Box>
        <ChevronRightRounded sx={{ flexShrink: 0, color: "#9aa8a2" }} />
      </ButtonBase>
      <IconButton aria-label={`More for ${team.name}`} aria-haspopup="menu" onClick={(event) => setMenu(event.currentTarget)} sx={{ position: "absolute", top: "calc(50% - 46px)", right: 4, width: 44, height: 44, color: MUTED }}>
        <MoreVertRounded />
      </IconButton>
      <Box sx={{ display: "flex", borderTop: `1px solid ${LINE}`, "& > * + *": { borderLeft: `1px solid ${LINE} !important` } }}>
        <Button data-ga-click="team_start_match" startIcon={<SportsCricketRounded />} onClick={onStartMatch} sx={action}>Start match</Button>
        <Button data-ga-click="team_join_tournament" startIcon={<EmojiEventsRounded />} onClick={onJoinTournament} sx={action}>Join tournament</Button>
      </Box>
      <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
        <MenuItem
          onClick={() => {
            setMenu(null);
            onOpen();
          }}
          sx={{ minHeight: 48, fontWeight: 700 }}
        >
          <ListItemIcon><EditRounded fontSize="small" /></ListItemIcon>
          Edit team
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMenu(null);
            onDelete();
          }}
          sx={{ minHeight: 48, fontWeight: 700, color: "#9b2c22" }}
        >
          <ListItemIcon sx={{ color: "inherit" }}><DeleteOutlineRounded fontSize="small" /></ListItemIcon>
          Delete team
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default SavedTeamCard;
