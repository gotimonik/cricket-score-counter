import React from "react";
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { AddRounded } from "@mui/icons-material";
import TournamentService from "../../services/TournamentService";
import TeamLogoPicker from "../team/TeamLogoPicker";
import { goldButtonSx, pavilionSectionSx } from "../ui/Pavilion";
import { INK, SOFT, SOFT_SECTION_BACKGROUND } from "./softCard";

/** Only a name to start with; logo, captain and players can follow with Edit team. */
const QuickAddTeam: React.FC<{ tournamentId: string; usesPlayers: boolean; onAdded: (name: string) => void | Promise<void> }> = ({ tournamentId, usesPlayers, onAdded }) => {
  const [name, setName] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const team = name.trim();
    if (!team) return setError("Give the team a name.");
    setBusy(true);
    setError("");
    try {
      await TournamentService.addTeam(tournamentId, { name: team, logoUrl, captainName: "", contactNumber: "", players: [] });
      setName("");
      setLogoUrl("");
      await onAdded(team);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Unable to add the team.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper component="form" elevation={0} onSubmit={add} noValidate sx={{ ...pavilionSectionSx, mb: 2, background: SOFT_SECTION_BACKGROUND }}>
      <Typography variant="h6" component="h2" sx={{ fontWeight: 800, color: INK }}>Quick add</Typography>
      <Typography sx={{ color: SOFT, fontSize: 14.5 }}>
        {usesPlayers ? "Just the name for now. Add the logo and players later with Edit." : "Just the name for now. Add the logo and captain later with Edit."}
      </Typography>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 1.5 }}>
        <TeamLogoPicker name={name} value={logoUrl} onChange={setLogoUrl} size={48} />
        <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: 1 }}>
          <TextField
            label="Team name"
            size="small"
            fullWidth
            value={name}
            inputProps={{ maxLength: 60 }}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
          />
          <Button type="submit" data-ga-click="tournament_team_quick_add" variant="contained" disabled={busy} startIcon={<AddRounded />} sx={{ ...goldButtonSx, flex: "none" }}>
            Add
          </Button>
        </Box>
      </Stack>
      {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
    </Paper>
  );
};

export default QuickAddTeam;
