import React from "react";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import { PlayArrowRounded } from "@mui/icons-material";
import type { TournamentMatch, TournamentTeam } from "../../types/tournament";
import type { PlayoffSlotId, PlayoffSlotPlan } from "../../utils/playoffs";
import { slotText, timeRange } from "../../utils/matchSlots";
import { boardButtonSx, pavilionSectionSx } from "../ui/Pavilion";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";
import TeamSelect from "./TeamSelect";
import TeamName from "./TeamName";

type Plan = PlayoffSlotPlan<TournamentTeam, TournamentMatch>;

interface Props {
  dates: { startDate?: string; endDate?: string };
  plan: Plan[];
  teams: TournamentTeam[];
  leagueComplete: boolean;
  /** Who goes through, in words. */
  description: string;
  /** Overs of a knockout match (can be more than league matches). */
  oversOf?: (slot: PlayoffSlotId) => number;
  /** Slot currently being started. */
  busySlot?: string;
  disabled?: boolean;
  onStart: (slot: PlayoffSlotId, team1: TournamentTeam, team2: TournamentTeam, match?: TournamentMatch) => void;
}

const buttonSx = { ...boardButtonSx, minHeight: { xs: 36, sm: 42 }, px: 2.25, flex: "none" } as const;

/**
 * The knockouts for the organizer: who plays (from the points tables), a
 * chance to change the teams before a match starts, and Start/Resume.
 */
export default function PlayoffsPanel({ dates, plan, teams, leagueComplete, description, oversOf, busySlot, disabled, onStart }: Props) {
  const [picks, setPicks] = React.useState<Record<string, { team1Id?: string; team2Id?: string }>>({});
  if (plan.length === 0) return null;
  const byId = new Map(teams.map((t) => [t.id, t]));

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, mt: 2, background: SOFT_SECTION_BACKGROUND }}>
      <Typography variant="h6" component="h2" sx={{ fontWeight: 800, color: INK, lineHeight: 1.3 }}>Knockouts</Typography>
      <Typography sx={{ mb: 2, fontSize: 14.5, color: SOFT }}>
        {description} {leagueComplete ? "These matches don't change the points table." : "The teams fill in when every match before them is finished."}
      </Typography>

      <Stack spacing={1.25}>
        {plan.map((p) => {
          const isFinal = p.slot === "F";
          const completed = p.match?.status === "completed";
          const live = p.match?.status === "in_progress";
          const editable = !completed && !live && (p.ready || p.open);
          const team1 = byId.get((editable && picks[p.slot]?.team1Id) || "") ?? p.team1;
          const team2 = byId.get((editable && picks[p.slot]?.team2Id) || "") ?? p.team2;
          const canStart = Boolean(team1 && team2 && team1.id !== team2.id);
          const overs = oversOf?.(p.slot);
          return (
            <Box component="article" aria-label={p.label} key={p.slot} sx={{ ...softCardSx, p: 2 }}>
              <Typography sx={{ mb: editable ? 1.5 : 0.25, fontSize: 14, color: SOFT }}>
                <Box component="span" sx={{ fontWeight: 700, color: isFinal ? "#7a5300" : "#1b5443" }}>{p.label}</Box>
                {overs ? ` · ${overs} overs` : ""}
                {!completed && p.when.time ? ` · ${[slotText({ day: p.when.day }, dates), timeRange(p.when)].filter(Boolean).join(" · ")}` : ""}
                {live && <Box component="span" sx={{ fontWeight: 700, color: "#b3261e" }}> · Live now</Box>}
              </Typography>

              {editable ? (
                <>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems={{ xs: "stretch", sm: "center" }}>
                    {(["team1Id", "team2Id"] as const).map((side, i) => (
                      <TeamSelect
                        key={side}
                        small
                        label={i === 0 ? p.seed1 : p.seed2}
                        teams={teams}
                        value={(i === 0 ? team1 : team2)?.id ?? ""}
                        onChange={(id) => setPicks((all) => ({ ...all, [p.slot]: { ...all[p.slot], [side]: id } }))}
                        sx={{ flex: 1, minWidth: 0 }}
                      />
                    ))}
                    <Button
                      variant="contained"
                      startIcon={<PlayArrowRounded />}
                      disabled={disabled || !canStart || Boolean(busySlot)}
                      onClick={() => team1 && team2 && onStart(p.slot, team1, team2, p.match)}
                      sx={buttonSx}
                    >
                      {busySlot === p.slot ? "Starting…" : "Start"}
                    </Button>
                  </Stack>
                  {!p.ready && (
                    <Typography sx={{ mt: 1, fontSize: 14, lineHeight: 1.45, color: "#6b4a00" }}>A match before this had no winner. Choose who goes through.</Typography>
                  )}
                  {team1 && team1.id === team2?.id && (
                    <Typography sx={{ mt: 1, fontSize: 14, color: "#b42318" }}>Pick two different teams.</Typography>
                  )}
                </>
              ) : (
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 16, lineHeight: 1.4, fontWeight: 700, color: INK, overflowWrap: "anywhere" }}>
                      {team1 ? <TeamName id={team1.id} name={team1.name} /> : p.seed1} <Box component="span" sx={{ fontWeight: 400, color: SOFT }}>vs</Box> {team2 ? <TeamName id={team2.id} name={team2.name} /> : p.seed2}
                    </Typography>
                    {completed && (
                      <Typography sx={{ fontSize: 14.5, fontWeight: 600, color: "#0b6f55", overflowWrap: "anywhere" }}>
                        {p.match?.resultText || (p.match?.winnerTeamName ? `${p.match.winnerTeamName} won` : "Completed")}
                        {isFinal && p.match?.winnerTeamName ? `. ${p.match.winnerTeamName} are the champions!` : ""}
                      </Typography>
                    )}
                    {completed && p.match?.manOfTheMatch && (
                      <Typography sx={{ fontSize: 14, color: SOFT }}>Man of the Match: {p.match.manOfTheMatch.name}</Typography>
                    )}
                  </Box>
                  {live && team1 && team2 && (
                    <Button variant="contained" disabled={disabled || Boolean(busySlot)} onClick={() => onStart(p.slot, team1, team2, p.match)} sx={buttonSx}>
                      Resume
                    </Button>
                  )}
                </Stack>
              )}
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}
