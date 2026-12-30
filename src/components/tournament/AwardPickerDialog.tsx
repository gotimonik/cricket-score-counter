import React from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { EmojiEventsRounded } from "@mui/icons-material";
import { ghostButtonSx, goldButtonSx } from "../ui/Pavilion";
import { BOARD } from "../../utils/brand";
import type { AwardCandidate, PlayerAward } from "../../types/tournament";
import TeamName from "./TeamName";

export type AwardChoice = Pick<PlayerAward, "name" | "teamId" | "playerId" | "summary">;

type SquadTeam = {
  id: string;
  name: string;
  players?: Array<{ name: string; playerId?: string }>;
};

interface Props {
  open: boolean;
  title: string;
  subtitle?: string;
  /** Ranked suggestions; the first is the app's pick. */
  candidates: AwardCandidate[];
  /** Teams whose players can be picked (both sides for a match, all for the tournament). */
  teams: SquadTeam[];
  current?: PlayerAward | null;
  saving?: boolean;
  /** "Use automatic pick" for Man of the Match; "Clear" for the tournament award. */
  resetLabel?: string;
  onSave: (award: AwardChoice | null) => void;
  onClose: () => void;
}

const sameChoice = (a: { name: string; teamId: string }, b?: { name: string; teamId: string } | null) =>
  Boolean(b) && a.teamId === b!.teamId && a.name.trim().toLowerCase() === b!.name.trim().toLowerCase();

/**
 * Pick a Man of the Match / Man of the Tournament: tap a suggestion (ranked
 * from the scorecard), pick anyone from the squads, or type a name for
 * teams-only tournaments.
 */
export default function AwardPickerDialog({
  open,
  title,
  subtitle,
  candidates,
  teams,
  current,
  saving,
  resetLabel,
  onSave,
  onClose,
}: Props) {
  const [choice, setChoice] = React.useState<AwardChoice | null>(null);
  const [manualTeamId, setManualTeamId] = React.useState("");
  const [manualName, setManualName] = React.useState("");
  const candidatesKey = candidates.map((c) => `${c.teamId}:${c.name}`).join("|");
  const teamsKey = teams.map((t) => t.id).join("|");

  React.useEffect(() => {
    if (!open) return;
    setChoice(
      current
        ? { name: current.name, teamId: current.teamId, playerId: current.playerId, summary: current.summary }
        : candidates[0]
          ? { name: candidates[0].name, teamId: candidates[0].teamId, playerId: candidates[0].playerId, summary: candidates[0].summary }
          : null,
    );
    setManualTeamId(teams[0]?.id ?? "");
    setManualName("");
    // Keyed on content, not array identity: callers pass fresh arrays each
    // render, and resetting on those would wipe the user's choice (or loop).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, current?.name, current?.teamId, candidatesKey, teamsKey]);

  const squadOptions = teams.flatMap((team) =>
    (team.players ?? [])
      .filter((p) => p.name.trim())
      .map((p) => ({ key: `${team.id}::${p.name}`, name: p.name, playerId: p.playerId ?? "", teamId: team.id, teamName: team.name })),
  );
  const hasSquads = squadOptions.length > 0;
  const selectedSquadKey =
    choice && squadOptions.find((o) => sameChoice(o, choice))?.key;

  const save = () => {
    if (manualName.trim() && manualTeamId) {
      onSave({ name: manualName.trim(), teamId: manualTeamId, playerId: "", summary: "" });
      return;
    }
    if (choice) onSave(choice);
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ pb: 0.5 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <EmojiEventsRounded sx={{ color: "#c98a00" }} />
          <Typography component="span" sx={{ fontWeight: 900, color: "#0F2E25", fontSize: 19 }}>
            {title}
          </Typography>
        </Stack>
        {subtitle && (
          <Typography sx={{ color: "#55665f", fontWeight: 600, fontSize: 13.5, mt: 0.25 }}>{subtitle}</Typography>
        )}
      </DialogTitle>
      <DialogContent>
        {candidates.length > 0 ? (
          <>
            <Typography sx={{ fontWeight: 800, color: "#55665f", fontSize: 12.5, mt: 1, mb: 0.75, textTransform: "uppercase", letterSpacing: 0.4 }}>
              Top performers
            </Typography>
            <Stack spacing={0.75}>
              {candidates.map((c, index) => {
                const selected = sameChoice(c, choice) && !manualName.trim();
                return (
                  <Box
                    key={`${c.teamId}::${c.name}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setManualName("");
                      setChoice({ name: c.name, teamId: c.teamId, playerId: c.playerId, summary: c.summary });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setManualName("");
                        setChoice({ name: c.name, teamId: c.teamId, playerId: c.playerId, summary: c.summary });
                      }
                    }}
                    sx={{
                      p: 1.1,
                      borderRadius: 1.5,
                      cursor: "pointer",
                      border: "1.5px solid",
                      borderColor: selected ? BOARD.gold : "rgba(15,46,37,0.14)",
                      bgcolor: selected ? "rgba(241,214,138,0.14)" : "#fff",
                      transition: "border-color 120ms ease, background 120ms ease",
                      "&:hover": { borderColor: selected ? BOARD.gold : "rgba(217,180,90,0.6)" },
                    }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 900, color: "#0F2E25", fontSize: 15 }}>
                          {c.name}
                        </Typography>
                        <Typography sx={{ color: "#55665f", fontWeight: 650, fontSize: 12.5 }}>
                          <TeamName name={c.teamName} size={18} />
                          {c.summary ? ` · ${c.summary}` : ""}
                        </Typography>
                      </Box>
                      {index === 0 && (
                        <Chip size="small" label="Suggested" sx={{ fontWeight: 900, fontSize: 11, bgcolor: "#fff3cd", color: "#7a5300" }} />
                      )}
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          </>
        ) : (
          <Typography sx={{ color: "#55665f", fontWeight: 600, mt: 1 }}>
            No ball-by-ball scorecard to suggest from yet. Pick a player below.
          </Typography>
        )}

        {hasSquads && (
          <TextField
            select
            fullWidth
            size="small"
            label="Or pick any player"
            value={manualName.trim() ? "" : selectedSquadKey ?? ""}
            onChange={(e) => {
              const option = squadOptions.find((o) => o.key === e.target.value);
              if (!option) return;
              setManualName("");
              const suggestion = candidates.find((c) => sameChoice(c, option));
              setChoice({ name: option.name, teamId: option.teamId, playerId: option.playerId, summary: suggestion?.summary ?? "" });
            }}
            sx={{ mt: 2 }}
          >
            {squadOptions.map((o) => (
              <MenuItem key={o.key} value={o.key}>
                {o.name}
                <Box component="span" sx={{ color: "#8d9b95", ml: 0.75, fontSize: 13 }}>
                  {o.teamName}
                </Box>
              </MenuItem>
            ))}
          </TextField>
        )}

        <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
          <TextField
            size="small"
            label={hasSquads ? "Or type a name" : "Player name"}
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            sx={{ flex: 1 }}
          />
          <TextField
            select
            size="small"
            label="Team"
            value={manualTeamId}
            onChange={(e) => setManualTeamId(e.target.value)}
            sx={{ width: 140 }}
          >
            {teams.map((t) => (
              <MenuItem key={t.id} value={t.id}>
                <TeamName id={t.id} name={t.name} />
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, justifyContent: "space-between" }}>
        {resetLabel && current ? (
          <Button onClick={() => onSave(null)} disabled={saving} sx={{ ...ghostButtonSx, minHeight: 38, px: 1.75, border: "none", background: "transparent" }}>
            {resetLabel}
          </Button>
        ) : (
          <span />
        )}
        <Stack direction="row" spacing={1}>
          <Button onClick={onClose} disabled={saving} sx={{ ...ghostButtonSx, minHeight: { xs: 36, sm: 40 } }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={save}
            disabled={saving || (!choice && !(manualName.trim() && manualTeamId))}
            sx={{ ...goldButtonSx, minHeight: { xs: 36, sm: 40 }, px: 2.75 }}
          >
            {saving ? "Saving…" : "Save"}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
