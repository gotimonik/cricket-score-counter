import React from "react";
import { Avatar, Box, Chip, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { DeleteOutlineRounded } from "@mui/icons-material";
import type { TournamentTeam } from "../../types/tournament";
import { rateColumn } from "../../utils/tableOrder";
import { getPlayerRoleIcon } from "../../utils/playerRoles";
import { getTeamAvatarGradient } from "../../utils/teamAvatar";
import { INK, SOFT, softCardSx, softChipSx } from "./softCard";

interface Props {
  team: TournamentTeam;
  /** False: the tournament is scored by team only, so there are no players to list. */
  showPlayers: boolean;
  /** Test matches: runs per wicket in place of net run rate. */
  test?: boolean;
  /** Organizer only. */
  onDelete?: () => void;
}

/** One registered team: its record so far and who plays in it. */
const TeamCard: React.FC<Props> = ({ team, showPlayers, test = false, onDelete }) => {
  const players = team.players ?? [];
  const withRole = (role: string) => players.find((player) => player.role?.trim().toLowerCase() === role);
  const captain = withRole("captain");
  const viceCaptain = withRole("vice captain");
  const others = players.filter((player) => player !== captain && player !== viceCaptain);
  const stats: Array<[string, string, string | number]> = [
    ["Played", "Matches played", team.statistics?.matchesPlayed ?? team.stats?.played ?? 0],
    ["Won", "Matches won", team.statistics?.wins ?? team.stats?.won ?? 0],
    ["Lost", "Matches lost", team.statistics?.losses ?? team.stats?.lost ?? 0],
    ["Points", "Points", team.statistics?.points ?? team.stats?.points ?? 0],
    [rateColumn(test).label, rateColumn(test).title, (team.statistics?.netRunRate ?? team.stats?.netRunRate ?? 0).toFixed(2)],
  ];
  const leaders: Array<[string, string, string | undefined]> = [];
  const captainName = captain?.name ?? team.captainName;
  if (captainName) leaders.push(["Captain", captainName, captain?.username]);
  if (viceCaptain) leaders.push(["Vice captain", viceCaptain.name, viceCaptain.username]);

  return (
    <Box component="article" aria-label={team.name} sx={{ ...softCardSx, p: { xs: 2, sm: 2.5 } }}>
      <Stack direction="row" spacing={1.5} alignItems="flex-start">
        <Avatar
          src={team.logoUrl || undefined}
          alt=""
          sx={{ width: 44, height: 44, flex: "none", fontWeight: 800, background: team.logoUrl ? "#fff" : getTeamAvatarGradient(team.id || team.name) }}
        >
          {team.name.slice(0, 1).toUpperCase()}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 17, lineHeight: 1.3, fontWeight: 800, color: INK, overflowWrap: "anywhere" }}>{team.name}</Typography>
          {leaders.map(([label, name, username]) => (
            <Typography key={label} sx={{ fontSize: 14, lineHeight: 1.45, color: SOFT, overflowWrap: "anywhere" }}>
              {label}: <Box component="span" sx={{ fontWeight: 600, color: INK }}>{name}</Box>
              {username ? ` @${username}` : ""}
            </Typography>
          ))}
        </Box>
        {onDelete && (
          <Tooltip title="Delete team">
            <IconButton
              aria-label={`Delete ${team.name}`}
              onClick={onDelete}
              sx={{ flex: "none", width: 40, height: 40, mt: -0.5, mr: -1, color: "#8a9791", "&:hover": { color: "#b42318", background: "#fdf0ee" } }}
            >
              <DeleteOutlineRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", my: 2 }}>
        {stats.map(([label, title, value]) => (
          <Box key={label} title={title} sx={{ textAlign: "center" }}>
            <Typography sx={{ fontSize: 18, lineHeight: 1.3, fontWeight: 700, color: INK, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
            <Typography sx={{ fontSize: 12.5, lineHeight: 1.4, color: SOFT }}>{label}</Typography>
          </Box>
        ))}
      </Box>

      {showPlayers ? (
        <>
          <Typography sx={{ mb: 1, fontSize: 13.5, fontWeight: 600, color: SOFT }}>
            {players.length} {players.length === 1 ? "player" : "players"}
          </Typography>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {others.map((player) => (
              <Chip
                key={player.id}
                icon={getPlayerRoleIcon(player.role)}
                title={player.role || "Player"}
                label={
                  <>
                    {player.name}
                    {player.username ? <Box component="span" sx={{ fontWeight: 500, color: SOFT }}> @{player.username}</Box> : null}
                  </>
                }
                sx={softChipSx}
              />
            ))}
          </Stack>
        </>
      ) : (
        <Typography sx={{ fontSize: 14, color: SOFT }}>Scored by team only</Typography>
      )}
    </Box>
  );
};

export default TeamCard;
