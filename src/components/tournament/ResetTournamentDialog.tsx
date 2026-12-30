import React from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from "@mui/material";
import AppSpinner from "../AppSpinner";
import { ghostButtonSx } from "../ui/Pavilion";
import { INK, SOFT } from "./softCard";

/** What has to be typed: a reset can't be undone, so one wrong tap must not do it. */
const WORD = "RESET";

const List: React.FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <Box>
    <Typography sx={{ fontSize: 15, fontWeight: 800, color: INK }}>{title}</Typography>
    <Box component="ul" sx={{ m: 0, mt: 0.25, pl: 2.5, fontSize: 14.5, lineHeight: 1.55, color: SOFT }}>
      {items.map((item) => <li key={item}>{item}</li>)}
    </Box>
  </Box>
);

/** Asks before every match of a tournament is erased. `onReset` rejects when it didn't work. */
const ResetTournamentDialog: React.FC<{ open: boolean; name: string; played: number; live: number; onClose: () => void; onReset: () => Promise<void> }> = ({ open, name, played, live, onClose, onReset }) => {
  const [typed, setTyped] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  React.useEffect(() => {
    if (!open) return;
    setTyped("");
    setError("");
  }, [open]);
  const ready = typed.trim().toUpperCase() === WORD;
  const reset = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      await onReset();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to reset the tournament. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} fullWidth maxWidth="xs" aria-labelledby="reset-tournament-title">
      <DialogTitle id="reset-tournament-title">Reset {name}?</DialogTitle>
      <DialogContent>
        <Box component="form" id="reset-tournament" onSubmit={(e: React.FormEvent) => { e.preventDefault(); void reset(); }} sx={{ display: "grid", gap: 1.75, pt: 2 }}>
          {live > 0 && (
            <Alert severity="warning">{live === 1 ? "A match is" : `${live} matches are`} being scored right now. Scoring stops and {live === 1 ? "it is" : "they are"} erased too.</Alert>
          )}
          <List
            title="Erased for good"
            items={[
              `${played + live === 1 ? "1 match" : `All ${played + live} matches`} with scorecards and results`,
              "Points table, and these runs and wickets in player profiles and leaderboards",
              "Man of the Match and Man of the Tournament",
            ]}
          />
          <List title="Stays as it is" items={["Teams and players", "Schedule, groups and knockouts", "Sponsors and scorers"]} />
          <TextField
            label={`Type ${WORD} to confirm`}
            value={typed}
            disabled={busy}
            onChange={(e) => setTyped(e.target.value)}
            inputProps={{ autoComplete: "off", autoCapitalize: "characters", spellCheck: false }}
            InputLabelProps={{ shrink: true }}
            sx={{ mt: 0.5, "& .MuiOutlinedInput-root": { background: "#fff" } }}
          />
          {error && <Alert severity="error">{error}</Alert>}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.5 }}>
        <Button data-ga-click="tournament_reset_cancel" disabled={busy} onClick={onClose} sx={{ ...ghostButtonSx, minHeight: 46 }}>Cancel</Button>
        <Button
          type="submit"
          form="reset-tournament"
          data-ga-click="tournament_reset_confirm"
          disabled={!ready || busy}
          startIcon={busy ? <AppSpinner size={18} color="inherit" /> : undefined}
          sx={{ flex: 1, minHeight: 46, borderRadius: 99, textTransform: "none", fontWeight: 800, color: "#fff", background: "#b3261e", "&:hover": { background: "#8f1d17" }, "&.Mui-disabled": { color: "#7b6a68", background: "#eadedc" } }}
        >
          Erase all matches
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ResetTournamentDialog;
