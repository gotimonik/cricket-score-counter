import { formatText, isTestTournament, lengthText } from "../../utils/matchFormats";
import React from "react";
import { Box, Button, ButtonBase, Paper, Stack, Typography } from "@mui/material";
import { CheckCircleRounded, DeleteOutlineRounded, EditRounded, RadioButtonUncheckedRounded } from "@mui/icons-material";
import type { TournamentRecord, TournamentStatus } from "../../types/tournament";
import { knockoutRoundName, knockoutSize, type KnockoutSize } from "../../utils/playoffs";
import { ghostButtonSx, pavilionSectionSx } from "../ui/Pavilion";
import { shortDate } from "./CompletedMatchCard";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";
import VenueMapCard from "./VenueMapCard";

/** The same words people see on the public page. */
export const TOURNAMENT_STATUS_OPTIONS: Array<{ value: TournamentStatus; label: string; hint: string }> = [
  { value: "draft", label: "Upcoming", hint: "Not started yet" },
  { value: "active", label: "Live", hint: "Matches are being played" },
  { value: "completed", label: "Completed", hint: "All matches are done" },
];

export const tournamentStatusLabel = (status: TournamentStatus): string =>
  TOURNAMENT_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? "Upcoming";

/** Dates are saved as plain days, so read them as local days (not UTC, which can show the day before). */
export const shortDay = (value: string) => shortDate(`${value.slice(0, 10)}T00:00`) || value;

/** A nudge when the dates and the chosen status don't agree. */
export const statusTip = (status: TournamentStatus, startDate: string, endDate: string, today: string): string => {
  if (status !== "completed" && endDate && today > endDate.slice(0, 10)) return "The end date has passed. If the last match is done, choose Completed.";
  if (status === "draft" && startDate && today >= startDate.slice(0, 10)) return "The start date is here. Choose Live once matches begin.";
  return "";
};

const stages = (t: TournamentRecord, teamsCount: number) => ({
  groups: (t.groups ?? []).length >= 2 ? t.groups.length : 0,
  knockout: knockoutSize(teamsCount, t.knockoutTeams),
});
const formatNote = (groups: number, knockout: KnockoutSize) => {
  const first = groups ? `${groups} groups` : "Every team plays every other team";
  return knockout ? `${first}, then ${knockout === 2 ? "a" : "the"} ${knockoutRoundName(knockout)}` : first;
};

interface Props {
  tournament: TournamentRecord;
  ball: string;
  teamsCount: number;
  playersCount: number;
  /** "2026-12-22" */
  today: string;
  savingStatus?: boolean;
  /** Organizer only; without these the card is read-only. */
  onStatus?: (status: TournamentStatus) => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

const headingSx = { fontSize: 16, fontWeight: 800, lineHeight: 1.35, color: INK } as const;
const cardSx = { ...softCardSx, p: { xs: 2, sm: 2.5 } } as const;

/** Overview tab: the tournament at a glance, the venue, and its status. */
const TournamentDetailsCard: React.FC<Props> = ({ tournament: t, ball, teamsCount, playersCount, today, savingStatus, onStatus, onEdit, onDelete }) => {
  const start = shortDay(t.startDate);
  const end = shortDay(t.endDate);
  const { groups, knockout } = stages(t, teamsCount);
  const playoffs = t.matchLengthMode === "balls" || isTestTournament(t) ? [] : [
    t.quarterFinalOvers && t.quarterFinalOvers !== t.oversPerMatch && knockout === 8 ? `Quarter-finals: ${t.quarterFinalOvers} overs` : "",
    t.semiFinalOvers && t.semiFinalOvers !== t.oversPerMatch ? `Semi-finals: ${t.semiFinalOvers} overs` : "",
    t.finalOvers && t.finalOvers !== t.oversPerMatch ? `Final: ${t.finalOvers} overs` : "",
  ].filter(Boolean);
  const facts: Array<[string, string, string?]> = [
    ["Dates", start === end ? start : `${start} to ${end}`],
    [
      "Match length",
      isTestTournament(t) ? `${formatText(t)} · ${lengthText(t)}` : formatText(t) === lengthText(t) ? `${lengthText(t)} a side` : `${formatText(t)} · ${lengthText(t)} a side`,
      isTestTournament(t) ? "Two innings each, no limit on overs" : playoffs.join(" · ") || undefined,
    ],
    ["Format", t.format === "league" ? "League" : "Knockout", t.format === "league" ? formatNote(groups, knockout) : "Lose and you're out"],
    ["Ball", ball],
    ["Teams", String(teamsCount)],
    t.squadMode === "with_players" ? ["Players", String(playersCount)] : ["Players", "Not listed", "Only team scores are kept"],
  ];
  if (!onStatus) facts.push(["Status", tournamentStatusLabel(t.status)]);
  const tip = statusTip(t.status, t.startDate, t.endDate, today);

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, background: SOFT_SECTION_BACKGROUND }}>
      <Stack direction="row" spacing={1.5} useFlexGap alignItems="center" sx={{ mb: 2, flexWrap: "wrap" }}>
        <Box sx={{ flex: "1 1 200px", minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 800, color: INK, lineHeight: 1.3 }}>
            Tournament details
          </Typography>
          <Typography sx={{ fontSize: 14.5, color: SOFT, overflowWrap: "anywhere" }}>Organized by {t.organizerName}</Typography>
        </Box>
        {onEdit && (
          <Button startIcon={<EditRounded />} onClick={onEdit} sx={{ ...ghostButtonSx, flex: "none" }}>
            Edit details
          </Button>
        )}
      </Stack>

      <Stack spacing={2}>
        <Box
          component="dl"
          sx={{ ...cardSx, m: 0, display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" }, columnGap: 2, rowGap: 2.5 }}
        >
          {facts.map(([label, value, note]) => (
            <Box key={label} sx={{ minWidth: 0 }}>
              <Typography component="dt" sx={{ fontSize: 14, lineHeight: 1.4, color: SOFT }}>{label}</Typography>
              <Typography component="dd" sx={{ m: 0, fontSize: 16.5, lineHeight: 1.4, fontWeight: 700, color: INK, overflowWrap: "anywhere" }}>
                {value}
                {note && <Box component="span" sx={{ display: "block", fontSize: 13.5, fontWeight: 400, color: SOFT }}>{note}</Box>}
              </Typography>
            </Box>
          ))}
        </Box>

        {(t.location.trim() || t.mapUrl) && (
          <Box sx={cardSx}>
            <VenueMapCard bare location={t.location} mapUrl={t.mapUrl} />
            {onEdit && !t.mapUrl && (
              <Typography sx={{ mt: 1.5, fontSize: 14, lineHeight: 1.5, color: SOFT }}>
                Want players to get directions to the exact ground? Add the Google Maps link in{" "}
                <Box
                  component="button"
                  type="button"
                  onClick={onEdit}
                  sx={{ p: 0, border: 0, background: "none", cursor: "pointer", font: "inherit", fontWeight: 700, color: "#1b5443", textDecoration: "underline" }}
                >
                  Edit details
                </Box>
                .
              </Typography>
            )}
          </Box>
        )}

        {onStatus && (
          <Box sx={cardSx} role="group" aria-labelledby="tournament-status-title">
            <Typography id="tournament-status-title" component="h3" sx={headingSx}>Tournament status</Typography>
            <Typography sx={{ fontSize: 14, color: SOFT }}>This is what people see on the tournament page.</Typography>
            <Box sx={{ mt: 1.5, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" }, gap: 1 }}>
              {TOURNAMENT_STATUS_OPTIONS.map(({ value, label, hint }) => {
                const on = t.status === value;
                return (
                  <ButtonBase
                    key={value}
                    aria-pressed={on}
                    disabled={savingStatus}
                    onClick={() => !on && onStatus(value)}
                    sx={{
                      fontFamily: "inherit",
                      minHeight: 60,
                      px: 1.5,
                      py: 1,
                      gap: 1.25,
                      justifyContent: "flex-start",
                      textAlign: "left",
                      borderRadius: 3,
                      border: "2px solid",
                      borderColor: on ? "#1b5443" : "#dfe8e4",
                      background: on ? "#eaf4ef" : "#fff",
                      opacity: savingStatus ? 0.6 : 1,
                      "&:hover": { borderColor: on ? "#1b5443" : "#a9c0b6" },
                      "&.Mui-focusVisible": { outline: "3px solid #D9B45A", outlineOffset: 2 },
                    }}
                  >
                    {on ? <CheckCircleRounded sx={{ color: "#1b5443" }} /> : <RadioButtonUncheckedRounded sx={{ color: "#7d8f87" }} />}
                    <Box component="span" sx={{ minWidth: 0 }}>
                      <Box component="span" sx={{ display: "block", fontSize: 15.5, fontWeight: 700, lineHeight: 1.35, color: INK }}>{label}</Box>
                      <Box component="span" sx={{ display: "block", fontSize: 13.5, lineHeight: 1.35, color: SOFT }}>{hint}</Box>
                    </Box>
                  </ButtonBase>
                );
              })}
            </Box>
            {tip && (
              <Typography sx={{ mt: 1.5, px: 1.5, py: 1, borderRadius: 2.5, fontSize: 14, lineHeight: 1.45, color: "#6b4a00", background: "#fdf8ec" }}>{tip}</Typography>
            )}
          </Box>
        )}
      </Stack>

      {onDelete && (
        <Button
          startIcon={<DeleteOutlineRounded />}
          onClick={onDelete}
          sx={{ mt: 1.5, minHeight: { xs: 36, sm: 42 }, px: 1.5, borderRadius: 99, textTransform: "none", fontSize: 14.5, fontWeight: 700, color: "#b42318", "&:hover": { background: "#fdf0ee" } }}
        >
          Delete tournament
        </Button>
      )}
    </Paper>
  );
};

export default TournamentDetailsCard;
