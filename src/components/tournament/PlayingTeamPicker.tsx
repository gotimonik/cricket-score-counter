import React from "react";
import { Box, Button, ButtonBase, Checkbox, FormControlLabel, Typography } from "@mui/material";
import { CheckRounded } from "@mui/icons-material";
import type { TournamentTeam } from "../../types/tournament";
import { canKeepLineup, isDefaultLineup, MIN_PLAYING } from "../../utils/playingTeam";
import IconPlayerBadge from "../player/IconPlayerBadge";
import PlayerAvatar from "../player/PlayerAvatar";
import { INK, SOFT } from "./softCard";

interface Props {
  team: TournamentTeam;
  /** Ids from team.players. */
  selected: string[];
  onChange: (ids: string[]) => void;
  /** Save this pick as the team's default in the tournament. */
  keep: boolean;
  /** Missing: the team's default can't be changed (invited scorers). */
  onKeepChange?: (keep: boolean) => void;
}

const quietButtonSx = { px: 1.25, borderRadius: 99, fontWeight: 700, fontSize: 13.5, color: `${INK} !important`, background: "#eff5f2", "&:hover": { background: "#dfebe5" }, "&.Mui-disabled": { opacity: 0.45 } } as const;

/** "Who is playing?" for one team: every player with photo, a tap puts them in or out. */
const PlayingTeamPicker: React.FC<Props> = ({ team, selected, onChange, keep, onKeepChange }) => {
  const total = team.players.length;
  const enough = selected.length >= MIN_PLAYING;
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id]);

  return (
    <Box role="group" aria-label={`${team.name} playing team`}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 1.25 }}>
        <Box role="status" sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 16, lineHeight: 1.3, color: INK, overflowWrap: "anywhere" }}>
            {enough ? `${selected.length} of ${total} playing` : "Who is playing?"}
          </Typography>
          <Typography sx={{ fontSize: 13.5, lineHeight: 1.4, color: SOFT }}>
            {isDefaultLineup(team, selected) ? "Your usual team" : enough ? "Tap a player to change" : `Tap the players, ${total} in the squad`}
          </Typography>
        </Box>
        <Button size="small" disabled={selected.length === total} onClick={() => onChange(team.players.map((player) => player.id))} sx={quietButtonSx}>
          All
        </Button>
        <Button size="small" disabled={!selected.length} onClick={() => onChange([])} sx={quietButtonSx}>
          Clear
        </Button>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1, "@media (max-width: 345px)": { gridTemplateColumns: "minmax(0, 1fr)" } }}>
        {team.players.map((player) => {
          const checked = selected.includes(player.id);
          return (
            <ButtonBase
              key={player.id}
              role="checkbox"
              aria-checked={checked}
              aria-label={[player.name, player.role].filter(Boolean).join(", ")}
              onClick={() => toggle(player.id)}
              sx={{
                justifyContent: "flex-start",
                gap: 1,
                minHeight: 56,
                px: 1,
                py: 0.75,
                borderRadius: 3,
                fontFamily: "inherit",
                textAlign: "left",
                background: checked ? "#e3f1ea" : "#fff",
                boxShadow: checked ? "inset 0 0 0 2px #1b7a55" : "inset 0 0 0 1px rgba(15,46,37,0.14)",
                transition: "background 140ms ease, box-shadow 140ms ease",
                "&:hover": { background: checked ? "#d8ebe2" : "#f3f8f5" },
                "&.Mui-focusVisible": { outline: "3px solid #D9B45A", outlineOffset: 2 },
              }}
            >
              <Box component="span" sx={{ position: "relative", flex: "none", lineHeight: 0 }}>
                <PlayerAvatar name={player.name} avatarUrl={player.avatarUrl} size={38} />
                {checked && (
                  <Box component="span" sx={{ position: "absolute", right: -5, bottom: -4, width: 19, height: 19, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: "#1b7a55", border: "2px solid #fff", boxSizing: "border-box" }}>
                    <CheckRounded sx={{ fontSize: 13, color: "#fff" }} />
                  </Box>
                )}
              </Box>
              <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                <Box component="span" sx={{ display: "block", fontSize: 13.5, lineHeight: 1.25, fontWeight: 700, color: INK, overflowWrap: "anywhere" }}>
                  {player.name}
                  {player.isIcon && <IconPlayerBadge />}
                </Box>
                {player.role && <Box component="span" sx={{ display: "block", fontSize: 12.5, lineHeight: 1.35, color: SOFT }}>{player.role}</Box>}
              </Box>
            </ButtonBase>
          );
        })}
      </Box>

      {onKeepChange && canKeepLineup(team, selected) && (
        <FormControlLabel
          control={<Checkbox size="small" checked={keep} onChange={(event) => onKeepChange(event.target.checked)} />}
          label={team.defaultLineup?.length ? "Make this the new default team for this tournament" : "Use this team for every match in this tournament"}
          sx={{ mt: 1, mx: 0, width: "100%", boxSizing: "border-box", "& .MuiFormControlLabel-label": { fontSize: 14, fontWeight: 600, color: INK } }}
        />
      )}
    </Box>
  );
};

export default PlayingTeamPicker;
