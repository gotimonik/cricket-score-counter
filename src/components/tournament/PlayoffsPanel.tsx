import React from "react";
import { Alert, Box, Button, Chip, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import { EmojiEventsRounded, PlayArrowRounded } from "@mui/icons-material";
import type { TournamentMatch, TournamentTeam } from "../../types/tournament";
import type { PlayoffSlotId, PlayoffSlotPlan } from "../../utils/playoffs";

type Plan = PlayoffSlotPlan<TournamentTeam, TournamentMatch>;

interface Props {
  plan: Plan[];
  teams: TournamentTeam[];
  leagueComplete: boolean;
  /** Overs each playoff is played over (can be more than league matches). */
  oversBySlot?: Partial<Record<PlayoffSlotId, number>>;
  /** Slot currently being started, to show a spinner/disable buttons. */
  busySlot?: string;
  disabled?: boolean;
  onStart: (slot: PlayoffSlotId, team1: TournamentTeam, team2: TournamentTeam, match?: TournamentMatch) => void;
  sectionSx: object;
  buttonSx: object;
}

const stageChipSx = (isFinal: boolean) => ({
  height: 22,
  fontWeight: 900,
  fontSize: 11,
  letterSpacing: 0.3,
  bgcolor: isFinal ? "#fff3cd" : "rgba(27,84,67,0.1)",
  color: isFinal ? "#7a5300" : "#1b5443",
});

/**
 * Semi-finals and final for the organizer: who plays (from the points table),
 * a chance to swap teams before a playoff starts, and Start/Resume.
 */
export default function PlayoffsPanel({ plan, teams, leagueComplete, oversBySlot, busySlot, disabled, onStart, sectionSx, buttonSx }: Props) {
  const [overrides, setOverrides] = React.useState<Record<string, { team1Id: string; team2Id: string }>>({});
  if (plan.length === 0) return null;
  const hasSemis = plan.some((p) => p.slot !== "F");
  const byId = new Map(teams.map((t) => [t.id, t]));

  return (
    <Paper elevation={0} sx={{ ...sectionSx, mt: 2 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <EmojiEventsRounded sx={{ color: "#c98a00" }} />
        <Typography variant="h6" sx={{ fontWeight: 900, color: "#0F2E25" }}>
          Playoffs
        </Typography>
      </Stack>
      <Typography sx={{ color: "#55665f", fontWeight: 600, mb: 1.5 }}>
        {hasSemis
          ? "Top 4 after the league: 1st v 4th and 2nd v 3rd in the semi-finals, winners meet in the final. Playoffs don't change the points table."
          : "The top 2 after the league meet in the final. It doesn't change the points table."}
      </Typography>
      {!leagueComplete && (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          Teams fill in from the points table once every league match is completed.
        </Alert>
      )}

      <Stack spacing={1}>
        {plan.map((p) => {
          const isFinal = p.slot === "F";
          const status = p.match?.status;
          const completed = status === "completed";
          const live = status === "in_progress";
          const editable = !completed && !live && p.ready;
          const o = overrides[p.slot];
          const team1 = (o && byId.get(o.team1Id)) || p.team1;
          const team2 = (o && byId.get(o.team2Id)) || p.team2;
          const canStart = Boolean(team1 && team2 && team1.id !== team2.id);
          const setSide = (side: "team1Id" | "team2Id", id: string) =>
            setOverrides((cur) => ({
              ...cur,
              [p.slot]: {
                ...(cur[p.slot] ?? { team1Id: team1?.id ?? "", team2Id: team2?.id ?? "" }),
                [side]: id,
              },
            }));

          return (
            <Box
              key={p.slot}
              sx={{
                p: 1.4,
                borderRadius: 2,
                border: "1px solid",
                borderColor: live ? "rgba(224,70,60,0.35)" : isFinal ? "rgba(201,138,0,0.4)" : "rgba(15,46,37,0.12)",
                background: live ? "rgba(224,70,60,0.05)" : isFinal ? "linear-gradient(135deg, #fffaf0 0%, #fff 70%)" : "#fff",
              }}
            >
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                <Chip size="small" label={p.label.toUpperCase()} sx={stageChipSx(isFinal)} />
                {oversBySlot?.[p.slot] && (
                  <Typography sx={{ color: "#6b7a74", fontWeight: 800, fontSize: 12 }}>
                    {oversBySlot[p.slot]} overs
                  </Typography>
                )}
                {live && <Chip size="small" label="LIVE" sx={{ height: 20, fontSize: 10.5, fontWeight: 900, bgcolor: "#e53935", color: "#fff" }} />}
                {completed && <Chip size="small" label="Completed" sx={{ height: 20, fontSize: 10.5, fontWeight: 900, bgcolor: "rgba(11,127,97,0.1)", color: "#0b6f55" }} />}
              </Stack>

              {editable ? (
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
                  {(["team1Id", "team2Id"] as const).map((side, i) => (
                    <React.Fragment key={side}>
                      {i === 1 && (
                        <Typography sx={{ color: "#8d9b95", fontWeight: 800, textAlign: "center", px: 0.5 }}>vs</Typography>
                      )}
                      <TextField
                        select
                        size="small"
                        label={i === 0 ? p.seed1 : p.seed2}
                        value={(i === 0 ? team1 : team2)?.id ?? ""}
                        onChange={(e) => setSide(side, e.target.value)}
                        sx={{ flex: 1 }}
                      >
                        {teams.map((t) => (
                          <MenuItem key={t.id} value={t.id}>
                            {t.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    </React.Fragment>
                  ))}
                  <Button
                    variant="contained"
                    startIcon={<PlayArrowRounded />}
                    disabled={disabled || !canStart || Boolean(busySlot)}
                    onClick={() => team1 && team2 && onStart(p.slot, team1, team2, p.match)}
                    sx={{ ...buttonSx, minHeight: 40, px: 2, flex: "none" }}
                  >
                    {busySlot === p.slot ? "Starting…" : "Start"}
                  </Button>
                </Stack>
              ) : (
                <Stack direction="row" spacing={1} alignItems="center">
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 900, color: "#0F2E25", fontSize: 15.5 }}>
                      {team1?.name ?? p.seed1} <Box component="span" sx={{ color: "#8d9b95", fontWeight: 700 }}>vs</Box> {team2?.name ?? p.seed2}
                    </Typography>
                    {completed ? (
                      <Typography sx={{ color: "#1b5443", fontWeight: 750, fontSize: 13 }}>
                        {p.match?.resultText || (p.match?.winnerTeamName ? `${p.match.winnerTeamName} won` : "Completed")}
                        {isFinal && p.match?.winnerTeamName ? ` · 🏆 ${p.match.winnerTeamName} are champions` : ""}
                      </Typography>
                    ) : (
                      <Typography sx={{ color: "#6b7a74", fontWeight: 700, fontSize: 12.5 }}>
                        {live
                          ? "● Live – in progress"
                          : team1 || team2
                            ? "Waiting for the other team"
                            : `${p.seed1} vs ${p.seed2}`}
                      </Typography>
                    )}
                  </Box>
                  {live && team1 && team2 && (
                    <Button
                      variant="contained"
                      disabled={disabled || Boolean(busySlot)}
                      onClick={() => onStart(p.slot, team1, team2, p.match)}
                      sx={{ ...buttonSx, minHeight: 38, px: 2, flex: "none" }}
                    >
                      Resume
                    </Button>
                  )}
                </Stack>
              )}
              {completed && p.match?.manOfTheMatch && (
                <Typography sx={{ color: "#7a5300", fontWeight: 750, fontSize: 12.5, mt: 0.5 }}>
                  🏅 Man of the Match: {p.match.manOfTheMatch.name}
                </Typography>
              )}
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}
