import React from "react";
import { Box, Button, ButtonBase, Checkbox, Collapse, FormControlLabel, Typography } from "@mui/material";
import { ExpandMoreRounded } from "@mui/icons-material";
import type { TournamentTeam } from "../../types/tournament";
import { canKeepLineup, initialLineup, isDefaultLineup, MIN_PLAYING } from "../../utils/playingTeam";
import TeamName from "./TeamName";
import IconPlayerBadge from "../player/IconPlayerBadge";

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

const DARK = "#0F2E25";

/** "Who is playing?" for one team, before the toss. Closed when already picked. */
const PlayingTeamPicker: React.FC<Props> = ({ team, selected, onChange, keep, onKeepChange }) => {
  // Closed when the team starts out picked; the first tap takes over. (The
  // parent fills `selected` just after mounting, so don't judge by it.)
  const [opened, setOpen] = React.useState<boolean | null>(null);
  const open = opened ?? initialLineup(team).length < MIN_PLAYING;
  const total = team.players.length;
  const isDefault = isDefaultLineup(team, selected);
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id]);
  const listId = `playing-${team.id}`;

  return (
    <Box role="group" aria-label={`${team.name} playing team`} sx={{ borderRadius: 2, border: "1px solid rgba(15,46,37,0.18)", background: "#fff", overflow: "hidden" }}>
      <ButtonBase
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={listId}
        sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1.1, textAlign: "left" }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 900, fontSize: 15, color: `${DARK} !important` }}>
            <TeamName id={team.id} name={team.name} size={28} />
          </Typography>
          <Typography sx={{ fontWeight: 650, fontSize: 12.5, color: selected.length < MIN_PLAYING ? "#b3261e !important" : "#52635c !important" }}>
            {selected.length < MIN_PLAYING
              ? `Pick who is playing (${total} in the squad)`
              : `${selected.length} of ${total} playing${isDefault ? " · default team" : ""}`}
          </Typography>
        </Box>
        <Typography component="span" sx={{ fontWeight: 800, fontSize: 13, color: "#1b5443 !important" }}>
          {open ? "Done" : "Change"}
        </Typography>
        <ExpandMoreRounded sx={{ color: "#1b5443", transform: open ? "rotate(180deg)" : "none", transition: "transform 200ms" }} />
      </ButtonBase>

      <Collapse in={open} id={listId} unmountOnExit>
        <Box sx={{ px: 1.5, pb: 1 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 0.5 }}>
            <Typography role="status" sx={{ flex: 1, fontWeight: 900, fontSize: 14, color: `${DARK} !important` }}>
              {selected.length} selected
            </Typography>
            <Button size="small" onClick={() => onChange(team.players.map((player) => player.id))} sx={{ fontWeight: 800, textTransform: "none" }}>
              All
            </Button>
            <Button size="small" onClick={() => onChange([])} sx={{ fontWeight: 800, textTransform: "none" }}>
              Clear
            </Button>
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, columnGap: 1 }}>
            {team.players.map((player) => {
              const checked = selected.includes(player.id);
              return (
                <FormControlLabel
                  key={player.id}
                  control={<Checkbox size="small" checked={checked} onChange={() => toggle(player.id)} sx={{ py: 0.6 }} />}
                  label={
                    <>
                      {player.name}
                      {player.isIcon && <IconPlayerBadge />}
                      {player.role && (
                        <Box component="span" sx={{ ml: 0.75, fontSize: 12, fontWeight: 600, color: "#6b7785" }}>
                          {player.role}
                        </Box>
                      )}
                    </>
                  }
                  sx={{
                    m: 0,
                    borderRadius: 1.5,
                    background: checked ? "rgba(217,180,90,0.18)" : "transparent",
                    "& .MuiFormControlLabel-label": { fontSize: 14, fontWeight: checked ? 800 : 600, color: DARK, overflowWrap: "anywhere" },
                  }}
                />
              );
            })}
          </Box>
        </Box>
      </Collapse>

      {onKeepChange && canKeepLineup(team, selected) && (
        <FormControlLabel
          control={<Checkbox size="small" checked={keep} onChange={(event) => onKeepChange(event.target.checked)} />}
          label={team.defaultLineup?.length ? "Make this the new default team for this tournament" : "Use this team for every match in this tournament"}
          sx={{ m: 0, px: 1, width: "100%", boxSizing: "border-box", borderTop: "1px solid rgba(15,46,37,0.1)", "& .MuiFormControlLabel-label": { fontSize: 13, fontWeight: 700, color: DARK } }}
        />
      )}
    </Box>
  );
};

export default PlayingTeamPicker;
