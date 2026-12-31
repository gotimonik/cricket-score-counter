import React from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Paper, Stack, TextField, Typography } from "@mui/material";
import { AddRounded, DeleteOutlineRounded, PlayArrowRounded, ShareRounded, SportsCricketRounded } from "@mui/icons-material";
import type { TournamentMatch, TournamentTeam } from "../../types/tournament";
import ConfirmDialog from "../ConfirmDialog";
import { boardButtonSx, ghostButtonSx, ghostIconButtonSx, goldButtonSx, pavilionSectionSx } from "../ui/Pavilion";
import CompletedMatchCard from "./CompletedMatchCard";
import MatchBoardRow from "./MatchBoardRow";
import { INK, SOFT, SOFT_SECTION_BACKGROUND } from "./softCard";
import SwitchTeamsButton from "./SwitchTeamsButton";
import TeamSelect from "./TeamSelect";

interface Props {
  teams: TournamentTeam[];
  matches: TournamentMatch[];
  /** The tournament's overs; missing when the length can't be chosen (by balls). */
  overs?: number;
  /** A match is being opened. */
  busy: boolean;
  onStart: (team1: TournamentTeam, team2: TournamentTeam, overs?: number) => void;
  onResume: (match: TournamentMatch) => void;
  onShare: (match: TournamentMatch) => void;
  /** "118/3 (8.1)". */
  scoreOf: (match: TournamentMatch, team: string) => string;
  onScorecard: (match: TournamentMatch) => void;
  /** Organizer only. */
  onDelete?: (match: TournamentMatch) => Promise<void>;
}

const deleteSx = { minHeight: 36, textTransform: "none", fontWeight: 800, color: "#b42318" } as const;

/** Practice matches between the tournament's teams: on their own, because nothing of them counts. */
const PracticePanel: React.FC<Props> = ({ teams, matches, overs, busy, onStart, onResume, onShare, scoreOf, onScorecard, onDelete }) => {
  const [open, setOpen] = React.useState(false);
  const [ids, setIds] = React.useState(["", ""]);
  const [length, setLength] = React.useState("");
  const [removing, setRemoving] = React.useState<TournamentMatch | null>(null);
  const teamOf = (id: string) => teams.find((team) => team.id === id);
  const [team1, team2] = ids.map(teamOf);
  const chosen = Number(length);
  const badLength = overs !== undefined && !(Number.isInteger(chosen) && chosen >= 1 && chosen <= 100);
  const live = matches.filter((m) => m.status !== "completed");
  const finished = matches.filter((m) => m.status === "completed");
  const nameOf = (m: TournamentMatch) => `${m.team1Name} vs ${m.team2Name}`;

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, mt: 2, background: SOFT_SECTION_BACKGROUND }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" sx={{ mb: 1.75 }}>
        <Stack direction="row" spacing={1.2} alignItems="flex-start" sx={{ minWidth: 0 }}>
          <SportsCricketRounded aria-hidden sx={{ color: "#D9B45A", mt: 0.25 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" component="h2" sx={{ fontWeight: 900, color: INK, lineHeight: 1.25 }}>Practice matches</Typography>
            <Typography sx={{ color: SOFT, fontSize: 14.5, lineHeight: 1.45 }}>For warming up or trying things out. They don't count for points, run rate, player stats or awards, and viewers don't see them on the tournament page.</Typography>
          </Box>
        </Stack>
        {teams.length >= 2 && (
          <Button
            startIcon={<AddRounded />}
            disabled={busy}
            onClick={() => {
              setIds(["", ""]);
              setLength(overs ? String(overs) : "");
              setOpen(true);
            }}
            sx={{ ...goldButtonSx, flex: "none" }}
          >
            New practice match
          </Button>
        )}
      </Stack>
      {teams.length < 2 ? (
        <Alert severity="info">Make at least two teams to play a practice match.</Alert>
      ) : matches.length === 0 ? (
        <Typography sx={{ py: 2, textAlign: "center", color: SOFT, fontSize: 14.5 }}>No practice matches yet.</Typography>
      ) : null}

      {live.length > 0 && (
        <Stack spacing={0.75}>
          {live.map((m) => (
            <MatchBoardRow
              key={m.id}
              team1={teamOf(m.team1Id) ?? { id: m.team1Id, name: m.team1Name }}
              team2={teamOf(m.team2Id) ?? { id: m.team2Id, name: m.team2Name }}
              slot={{}}
              state="live"
              note={["Practice", m.overs ? `${m.overs} overs` : ""].filter(Boolean).join(" · ")}
              actionsWidth={onDelete ? 212 : 164}
              actions={
                <>
                  {onDelete && (
                    <IconButton aria-label={`Delete practice match ${nameOf(m)}`} disabled={busy} onClick={() => setRemoving(m)} sx={{ ...ghostIconButtonSx, background: "#fff", color: "#b42318", "&:hover": { background: "#fdeeec" } }}>
                      <DeleteOutlineRounded fontSize="small" />
                    </IconButton>
                  )}
                  {m.liveCode && (
                    <IconButton aria-label={`Share live link for ${nameOf(m)}`} onClick={() => onShare(m)} sx={{ ...ghostIconButtonSx, background: "#fff", "&:hover": { background: "#eff5f2" } }}>
                      <ShareRounded fontSize="small" />
                    </IconButton>
                  )}
                  <Button startIcon={<PlayArrowRounded />} disabled={busy} onClick={() => onResume(m)} sx={{ ...goldButtonSx, flex: "none", minHeight: 40, px: 2, minWidth: 116 }}>Resume</Button>
                </>
              }
            />
          ))}
        </Stack>
      )}
      {finished.length > 0 && (
        <Box sx={{ mt: live.length ? 2 : 0, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, gap: { xs: 1.5, sm: 2 } }}>
          {finished.map((m) => (
            <Box key={m.id} sx={{ minWidth: 0 }}>
              <CompletedMatchCard
                teams={[m.team1Name, m.team2Name].map((name) => ({
                  name,
                  logoUrl: teams.find((team) => team.name === name)?.logoUrl,
                  score: scoreOf(m, name),
                  won: Boolean(name) && m.winnerTeamName === name,
                }))}
                resultText={m.resultText || (m.winnerTeamName ? `${m.winnerTeamName} won` : "Completed")}
                date={m.completedAt}
                stage={["Practice", m.overs ? `${m.overs} overs` : ""].filter(Boolean).join(" · ")}
                onScorecard={() => onScorecard(m)}
                onShare={m.liveCode ? () => onShare(m) : undefined}
              />
              {onDelete && <Button size="small" startIcon={<DeleteOutlineRounded />} aria-label={`Delete practice match ${nameOf(m)}`} disabled={busy} onClick={() => setRemoving(m)} sx={deleteSx}>Delete</Button>}
            </Box>
          ))}
        </Box>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>New practice match</DialogTitle>
        <DialogContent>
          <Stack spacing={1.25} sx={{ pt: 1.5 }}>
            <TeamSelect label="First team" teams={teams} value={ids[0]} onChange={(id) => setIds((old) => [id, old[1] === id ? "" : old[1]])} />
            <SwitchTeamsButton disabled={!ids[0] && !ids[1]} onClick={() => setIds((old) => [old[1], old[0]])} />
            <TeamSelect label="Second team" teams={teams.filter((team) => team.id !== ids[0])} value={ids[1]} onChange={(id) => setIds((old) => [old[0], id])} />
            {overs !== undefined && (
              <TextField
                label="Overs"
                fullWidth
                value={length}
                error={Boolean(length) && badLength}
                helperText={`Tournament matches have ${overs}.`}
                onChange={(e) => setLength(e.target.value.replace(/\D/g, "").slice(0, 3))}
                inputProps={{ inputMode: "numeric" }}
                InputLabelProps={{ shrink: true }}
                sx={{ pt: 0.75, "& .MuiOutlinedInput-root": { borderRadius: 2.5, background: "#fff" } }}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setOpen(false)} sx={{ ...ghostButtonSx, minHeight: { xs: 42, sm: 48 } }}>Cancel</Button>
          <Button
            disabled={!team1 || !team2 || badLength}
            onClick={() => {
              if (!team1 || !team2) return;
              setOpen(false);
              onStart(team1, team2, overs === undefined ? undefined : chosen);
            }}
            sx={{ ...boardButtonSx, flex: 1, minHeight: { xs: 42, sm: 48 } }}
          >
            Continue
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmDialog
        open={Boolean(removing)}
        title="Delete this practice match?"
        content={removing ? `${nameOf(removing)}: its score will be gone for good.` : ""}
        cancelText="Cancel"
        confirmText="Delete"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await onDelete?.(removing);
          setRemoving(null);
        }}
      />
    </Paper>
  );
};

export default PracticePanel;
