import React from "react";
import { Box, Button, IconButton, Tooltip, Typography } from "@mui/material";
import { ChevronRightRounded, DeleteOutlineRounded, EditOutlined, GroupAddRounded } from "@mui/icons-material";
import type { TournamentTeam } from "../../types/tournament";
import PlayerAvatar from "../player/PlayerAvatar";
import PreviewableImage from "../ui/ImagePreview";
import { ghostButtonSx } from "../ui/Pavilion";
import { INK, SOFT, softCardSx } from "./softCard";
import TeamBadge from "./TeamBadge";
import IconPlayerBadge from "../player/IconPlayerBadge";

interface Props {
  team: TournamentTeam;
  /** False: the tournament is scored by team only, so there are no players to count. */
  showPlayers: boolean;
  /** Opens its players, numbers and matches. */
  onOpen: () => void;
  /** Organizer only. */
  onEdit?: () => void;
  onDelete?: () => void;
}

/** Faces on the card; the rest is counted. */
const FACES = 4;
const faceSx = { width: 30, height: 30, flex: "none", borderRadius: "50%", border: "2px solid #fff", boxSizing: "content-box", ml: "-8px", "&:first-of-type": { ml: "-2px" } } as const;
const actionSx = { width: 40, height: 40, borderRadius: 2.5, color: SOFT } as const;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** One registered team in short, so many teams fit on a screen. A tap opens everything about it. */
const TeamCard: React.FC<Props> = ({ team, showPlayers, onOpen, onEdit, onDelete }) => {
  const players = team.players ?? [];
  const captain = players.find((player) => player.role?.trim().toLowerCase() === "captain")?.name ?? team.captainName;
  const icons = players.filter((player) => player.isIcon);
  // Icon players first, then those with a photo.
  const faces = [...players].sort((a, b) => Number(Boolean(b.isIcon)) - Number(Boolean(a.isIcon)) || Number(Boolean(b.avatarUrl)) - Number(Boolean(a.avatarUrl))).slice(0, players.length === FACES + 1 ? FACES + 1 : FACES);
  const played = team.statistics?.matchesPlayed ?? team.stats?.played ?? 0;
  const facts = [
    showPlayers && (players.length ? count(players.length, "player", "players") : "No players yet"),
    played > 0 && `${played} played`,
    played > 0 && `${team.statistics?.wins ?? team.stats?.won ?? 0} won`,
    played > 0 && count(team.statistics?.points ?? team.stats?.points ?? 0, "point", "points"),
  ].filter(Boolean);
  return (
    <Box component="article" aria-label={team.name} sx={{ ...softCardSx, position: "relative", borderRadius: 3.5, p: 1.5, pr: 1, display: "flex", alignItems: "center", gap: 1.5, transition: "box-shadow 180ms ease", "&:hover": { boxShadow: "0 2px 4px rgba(15,46,37,0.06), 0 10px 26px rgba(15,46,37,0.12)" } }}>
      <Box sx={{ position: "relative", zIndex: 1, flex: "none", lineHeight: 0 }}>
        <PreviewableImage src={team.logoUrl} name={team.name} radius="14px">
          <TeamBadge team={team} size={52} />
        </PreviewableImage>
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {/* The button covers the whole card; the logo and the icons lie above it. */}
        <Box
          component="button"
          type="button"
          data-ga-click="tournament_team_open"
          onClick={onOpen}
          sx={{ p: 0, border: 0, background: "none", font: "inherit", fontSize: 16.5, lineHeight: 1.25, fontWeight: 800, color: INK, textAlign: "left", overflowWrap: "anywhere", cursor: "pointer", "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: "14px" }, "&:focus-visible": { outline: "none" }, "&:focus-visible::after": { outline: "3px solid #D9B45A" } }}
        >
          {team.name}
        </Box>
        {captain && <Typography sx={{ fontSize: 14, lineHeight: 1.4, color: SOFT, overflowWrap: "anywhere" }}>Captain: {captain}</Typography>}
        {showPlayers && icons.length > 0 && (
          <Typography component="div" sx={{ fontSize: 14, lineHeight: 1.5, color: INK, overflowWrap: "anywhere" }}>{icons.map((player) => player.name).join(", ")}<IconPlayerBadge /></Typography>
        )}
        {facts.length > 0 && <Typography sx={{ fontSize: 14, lineHeight: 1.4, color: SOFT }}>{facts.join(" · ")}</Typography>}
        {showPlayers && players.length > 0 && (
          <Box aria-hidden sx={{ mt: 0.75, display: "flex", alignItems: "center" }}>
            {faces.map((player) => (
              <Box key={player.id} title={player.name} sx={player.isIcon ? { ...faceSx, borderColor: "#D9B45A" } : faceSx}><PlayerAvatar name={player.name} avatarUrl={player.avatarUrl} size={30} /></Box>
            ))}
            {players.length > faces.length && (
              <Box sx={{ ...faceSx, display: "grid", placeItems: "center", background: "#dcebe4", color: INK, fontSize: 12.5, fontWeight: 800 }}>+{players.length - faces.length}</Box>
            )}
          </Box>
        )}
        {showPlayers && !players.length && onEdit && (
          <Button size="small" startIcon={<GroupAddRounded />} onClick={onEdit} sx={{ ...ghostButtonSx, position: "relative", zIndex: 1, mt: 0.75, minHeight: 38 }}>
            Add players
          </Button>
        )}
      </Box>
      {(onEdit || onDelete) && (
        <Box sx={{ position: "relative", zIndex: 1, flex: "none", display: "flex" }}>
          {onEdit && (
            <Tooltip title="Edit team">
              <IconButton aria-label={`Edit ${team.name}`} data-ga-click="tournament_team_edit" onClick={onEdit} sx={{ ...actionSx, "&:hover": { color: INK, background: "#eff5f2" } }}>
                <EditOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {onDelete && (
            <Tooltip title="Delete team">
              <IconButton aria-label={`Delete ${team.name}`} onClick={onDelete} sx={{ ...actionSx, "&:hover": { color: "#b42318", background: "#fdf0ee" } }}>
                <DeleteOutlineRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      )}
      <ChevronRightRounded aria-hidden sx={{ flex: "none", ml: -0.75, color: SOFT }} />
    </Box>
  );
};

export default TeamCard;
