import React from "react";
import { Alert, Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Typography } from "@mui/material";
import { ArrowBackRounded, ArrowForwardRounded, CheckRounded, CloseRounded, EventBusyRounded, MonetizationOnRounded, PlayArrowRounded } from "@mui/icons-material";
import AppSpinner from "../AppSpinner";
import type { TournamentTeam } from "../../types/tournament";
import { initialLineup, MIN_PLAYING } from "../../utils/playingTeam";
import { ghostButtonSx, goldButtonSx } from "../ui/Pavilion";
import FixtureToss, { type FixtureTossResult } from "./FixtureToss";
import PlayingTeamPicker from "./PlayingTeamPicker";
import { INK, SOFT } from "./softCard";
import TeamBadge from "./TeamBadge";

interface Fixture {
  key: string;
  team1: TournamentTeam;
  team2: TournamentTeam;
}

interface Props {
  /** The match to start; null keeps the window closed. */
  fixture: Fixture | null;
  /** False: scored by team only, so there is just the toss. */
  usesPlayers: boolean;
  /** Picked squad entries by team id. */
  lineups: Record<string, string[]>;
  onLineup: (teamId: string, ids: string[]) => void;
  keep: Record<string, boolean>;
  /** Missing: the usual team can't be changed (invited scorers). */
  onKeep?: (teamId: string, keep: boolean) => void;
  toss: FixtureTossResult | null;
  onToss: (toss: FixtureTossResult | null) => void;
  /** The tournament's dates don't fit today. */
  warning: { title: string; text: string } | null;
  onChangeDates?: () => void;
  /** Opens the team to add players; missing: the hint says who can. */
  onAddPlayers?: (team: TournamentTeam) => void;
  addPlayersHint: string;
  starting: boolean;
  /** Counts for nothing. */
  practice?: boolean;
  onStart: () => void;
  onClose: () => void;
}

const tooFew = (team: TournamentTeam) => team.players.length < MIN_PLAYING;

const Steps: React.FC<Props & { fixture: Fixture }> = ({ fixture, usesPlayers, lineups, onLineup, keep, onKeep, toss, onToss, warning, onChangeDates, onAddPlayers, addPlayersHint, starting, practice, onStart, onClose }) => {
  const teams = [fixture.team1, fixture.team2];
  const last = usesPlayers ? 2 : 0;
  // Opens on the first thing that is left to do: a team with a usual line-up is picked already.
  const [first] = React.useState(() => {
    const open = teams.findIndex((team) => initialLineup(team).length < MIN_PLAYING);
    return !usesPlayers || open < 0 ? last : open;
  });
  const [step, setStep] = React.useState(first);
  const picked = (team: TournamentTeam) => lineups[team.id]?.length ?? 0;
  const ready = (team: TournamentTeam) => !usesPlayers || picked(team) >= MIN_PLAYING;
  const onTheToss = step === last;
  const team = onTheToss ? null : teams[step];
  const waiting = teams.find((t) => !ready(t));
  const [a, b] = [picked(fixture.team1), picked(fixture.team2)];

  const tab = (index: number, picture: React.ReactNode, name: string, note: string, done: boolean) => {
    const current = step === index;
    return (
      <ButtonBase
        key={index}
        aria-current={current ? "step" : undefined}
        data-ga-click={`tournament_start_step_${index + 1}`}
        onClick={() => setStep(index)}
        sx={{ flex: "1 1 0", minWidth: 0, flexDirection: "column", justifyContent: "flex-start", gap: 0.5, px: 0.75, pt: 1.25, pb: 1, fontFamily: "inherit", borderBottom: `3px solid ${current ? "#D9B45A" : "transparent"}`, background: current ? "#f3f8f5" : "transparent", "&.Mui-focusVisible": { outline: "3px solid #D9B45A", outlineOffset: -3 } }}
      >
        <Box component="span" sx={{ position: "relative", lineHeight: 0 }}>
          {picture}
          {done && (
            <Box component="span" aria-hidden sx={{ position: "absolute", right: -7, bottom: -5, width: 19, height: 19, borderRadius: "50%", display: "grid", placeItems: "center", background: "#1b7a55", border: "2px solid #fff", boxSizing: "border-box" }}>
              <CheckRounded sx={{ fontSize: 13, color: "#fff" }} />
            </Box>
          )}
        </Box>
        <Box component="span" sx={{ fontSize: 13, lineHeight: 1.2, fontWeight: 800, color: INK, textAlign: "center", overflowWrap: "anywhere" }}>{name}</Box>
        <Box component="span" sx={{ fontSize: 12.5, lineHeight: 1.2, fontWeight: 600, color: done ? "#146043" : SOFT, textAlign: "center" }}>{note}</Box>
      </ButtonBase>
    );
  };

  return (
    <>
      <DialogTitle>
        {practice ? "Start practice match" : "Start match"}
        <Box component="span" className="modal-subtitle" sx={{ display: "block" }}>
          {usesPlayers ? "Pick both teams, then the toss" : `${fixture.team1.name} vs ${fixture.team2.name}`}
        </Box>
        <IconButton aria-label="Close" onClick={onClose} disabled={starting} sx={{ position: "absolute", top: 12, right: 12 }}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>
      {usesPlayers && (
        <Box component="nav" aria-label="Steps" sx={{ flex: "none", display: "flex", alignItems: "stretch", background: "#fff", borderBottom: "1px solid rgba(15,46,37,0.12)" }}>
          {teams.map((t, index) => tab(index, <TeamBadge team={t} size={36} />, t.name, ready(t) ? `${picked(t)} playing` : "Pick players", ready(t)))}
          {tab(
            last,
            <Box component="span" sx={{ width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", background: "linear-gradient(180deg, #F8E4A6 0%, #D9B45A 100%)" }}>
              <MonetizationOnRounded sx={{ fontSize: 22, color: "#4a3500" }} />
            </Box>,
            "Toss",
            toss ? "Done" : "Who bats first?",
            Boolean(toss),
          )}
        </Box>
      )}
      {/* A new step starts at its top. */}
      <DialogContent key={step} sx={{ px: { xs: 2, sm: 3 }, pt: "16px !important", pb: 2, minHeight: { sm: 320 } }}>
        {/* When it opens and before the start, not on every step. */}
        {warning && (step === first || onTheToss) && (
          <Box role="note" sx={{ mb: 2, display: "flex", alignItems: "center", gap: 1.25, px: 1.5, py: 1, borderRadius: 3, background: "#fdf3d7" }}>
            <EventBusyRounded sx={{ flex: "none", fontSize: 22, color: "#8a5f00" }} />
            <Typography sx={{ flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 1.4, color: "#5c3d00" }}>
              <Box component="span" sx={{ fontWeight: 800 }}>{warning.title}.</Box> {warning.text}
            </Typography>
            {onChangeDates && (
              <Button size="small" disabled={starting} onClick={onChangeDates} sx={{ flex: "none", fontWeight: 800, color: "#5c3d00 !important", textDecoration: "underline", textUnderlineOffset: 3 }}>
                Change dates
              </Button>
            )}
          </Box>
        )}
        {team &&
          (tooFew(team) ? (
            <Box sx={{ py: 4, textAlign: "center" }}>
              <Typography sx={{ fontSize: 16, fontWeight: 800, color: INK, overflowWrap: "anywhere" }}>{team.name} needs at least {MIN_PLAYING} players</Typography>
              {onAddPlayers ? (
                <Button onClick={() => onAddPlayers(team)} sx={{ ...goldButtonSx, mt: 1.5 }}>Add players</Button>
              ) : (
                <Typography sx={{ mt: 0.5, fontSize: 14.5, color: SOFT }}>{addPlayersHint}</Typography>
              )}
            </Box>
          ) : (
            <PlayingTeamPicker
              team={team}
              selected={lineups[team.id] ?? []}
              onChange={(ids) => onLineup(team.id, ids)}
              keep={Boolean(keep[team.id])}
              onKeepChange={onKeep && ((value) => onKeep(team.id, value))}
            />
          ))}
        {onTheToss && usesPlayers && !waiting && a !== b && (
          <Alert severity="info" sx={{ mb: 2 }}>
            The teams have different numbers of players ({a} v {b}). You can still start.
          </Alert>
        )}
        {onTheToss && <FixtureToss team1={fixture.team1} team2={fixture.team2} value={toss} onChange={onToss} />}
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 1.5, flexWrap: "nowrap !important" }}>
        {step > 0 && usesPlayers ? (
          <Button startIcon={<ArrowBackRounded />} onClick={() => setStep(step - 1)} disabled={starting} sx={ghostButtonSx}>Back</Button>
        ) : (
          <Button onClick={onClose} disabled={starting} sx={ghostButtonSx}>Cancel</Button>
        )}
        <Box sx={{ flex: 1 }} />
        {team ? (
          <Button data-ga-click="tournament_start_next" endIcon={<ArrowForwardRounded />} disabled={!ready(team)} onClick={() => setStep(step + 1)} sx={{ ...goldButtonSx, px: 3.5 }}>
            {step === 0 ? "Next team" : "Next: toss"}
          </Button>
        ) : waiting ? (
          // Says what is missing, and goes there.
          <Button onClick={() => setStep(teams.indexOf(waiting))} sx={{ ...goldButtonSx, whiteSpace: "normal" }}>Pick {waiting.name}</Button>
        ) : (
          <Button
            data-ga-click="tournament_start_match"
            startIcon={starting ? <AppSpinner size={18} color="inherit" /> : <PlayArrowRounded />}
            disabled={starting || !toss}
            onClick={onStart}
            sx={{ ...goldButtonSx, px: 3.5 }}
          >
            Start match
          </Button>
        )}
      </DialogActions>
    </>
  );
};

/** Everything before the first ball of a tournament match, one thing at a time: the two playing teams, then the toss. */
const StartMatchDialog: React.FC<Props> = (props) => (
  <Dialog open={Boolean(props.fixture)} onClose={() => !props.starting && props.onClose()} fullWidth maxWidth="sm">
    {props.fixture && <Steps key={props.fixture.key} {...props} fixture={props.fixture} />}
  </Dialog>
);

export default StartMatchDialog;
