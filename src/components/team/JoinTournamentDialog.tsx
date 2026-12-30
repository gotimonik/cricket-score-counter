import React from "react";
import { Alert, Avatar, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack } from "@mui/material";
import { AddRounded, CheckCircleRounded, CloseRounded } from "@mui/icons-material";
import AppSpinner from "../AppSpinner";
import TournamentService from "../../services/TournamentService";
import type { SavedPlayerTeam } from "../../types/playerTeam";
import type { TournamentRecord } from "../../types/tournament";
import { BOARD } from "../../utils/brand";
import { getTeamAvatarGradient } from "../../utils/teamAvatar";
import { isInTournament, joinTournament } from "./joinTournament";

const MUTED = "#55665f";
const size = (px: number) => `calc(${px}px * var(--app-font-scale, 1))`;

/** "Join tournament" on a saved team: pick one of your tournaments and the team is in. */
const JoinTournamentDialog: React.FC<{
  team: SavedPlayerTeam | null;
  onClose: () => void;
  onOpenTournament: (id: string) => void;
  onNewTournament: (team: SavedPlayerTeam) => void;
}> = ({ team, onClose, onOpenTournament, onNewTournament }) => {
  const [tournaments, setTournaments] = React.useState<TournamentRecord[] | null>(null);
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(false);
  const [joined, setJoined] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState("");
  const [error, setError] = React.useState("");
  const teamId = team?.id;

  React.useEffect(() => {
    if (!teamId) return;
    setTournaments(null);
    setJoined([]);
    setError("");
    setPage(1);
  }, [teamId]);

  React.useEffect(() => {
    if (!teamId) return undefined;
    let cancelled = false;
    TournamentService.getTournaments({ page })
      .then((result) => {
        if (cancelled) return;
        // Only the organizer can add teams; a finished tournament takes none.
        const open = result.tournaments.filter((x) => x.myRole !== "scorer" && x.status !== "completed");
        setTournaments((current) => (page === 1 ? open : [...(current ?? []), ...open]));
        setHasMore(Boolean(result.pagination?.hasMore));
      })
      .catch((err) => {
        if (cancelled) return;
        setTournaments((current) => current ?? []);
        setError(err instanceof Error ? err.message : "Unable to load your tournaments.");
      });
    return () => {
      cancelled = true;
    };
  }, [teamId, page]);

  // Nothing to pick on this page of results: look at the next one.
  React.useEffect(() => {
    if (tournaments?.length === 0 && hasMore) {
      setHasMore(false);
      setPage((n) => n + 1);
    }
  }, [tournaments, hasMore]);

  const join = async (tournament: TournamentRecord) => {
    if (!team || busy) return;
    setBusy(tournament.id);
    setError("");
    try {
      await joinTournament(team, tournament);
      setJoined((current) => [...current, tournament.id]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add the team.");
    } finally {
      setBusy("");
    }
  };

  return (
    <Dialog open={Boolean(team)} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>
        Join a tournament
        <Box component="span" className="modal-subtitle" sx={{ display: "block", overflowWrap: "anywhere" }}>
          {team ? `${team.name} · ${team.players.length} players` : ""}
        </Box>
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", top: 12, right: 12 }}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 2.5 }, pb: 2 }}>
        {error && <Alert severity="error" sx={{ mb: 1.5, fontWeight: 700 }}>{error}</Alert>}
        {tournaments === null ? (
          <Box sx={{ py: 5, display: "grid", placeItems: "center" }}><AppSpinner size={26} /></Box>
        ) : tournaments.length === 0 ? (
          <Box sx={{ py: 3, textAlign: "center", color: MUTED, fontWeight: 600 }}>
            You have no upcoming or live tournaments. Create one and this team is added to it.
          </Box>
        ) : (
          <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: "none" }}>
            {tournaments.map((tournament) => {
              const added = joined.includes(tournament.id);
              const already = !added && team ? isInTournament(team, tournament) : false;
              const count = tournament.teams.length + (added ? 1 : 0);
              return (
                <Box component="li" key={tournament.id} sx={{ display: "flex", alignItems: "center", gap: 1.25, p: 1.25, borderRadius: 3, background: "#fff", border: `1.5px solid ${added ? "#1b8a5a" : "rgba(15,46,37,0.12)"}` }}>
                  <Avatar src={tournament.logoUrl || undefined} sx={{ width: 42, height: 42, fontWeight: 900, background: tournament.logoUrl ? undefined : getTeamAvatarGradient(tournament.id) }}>
                    {tournament.name.slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ color: BOARD.green, fontWeight: 900, fontSize: size(15), lineHeight: 1.25, overflowWrap: "anywhere" }}>{tournament.name}</Box>
                    <Box role={added ? "status" : undefined} sx={{ mt: 0.25, color: added ? "#126b45" : MUTED, fontWeight: added ? 800 : 600, fontSize: size(12.5), lineHeight: 1.35 }}>
                      {added
                        ? "Your team is in"
                        : `${tournament.status === "active" ? "Live" : "Upcoming"} · ${count} ${count === 1 ? "team" : "teams"}${tournament.squadMode === "teams_only" ? " · no player stats" : ""}`}
                    </Box>
                  </Box>
                  {added ? (
                    <Button onClick={() => onOpenTournament(tournament.id)} sx={{ flexShrink: 0, minHeight: { xs: 38, sm: 44 }, fontWeight: 800, textTransform: "none", color: BOARD.green }}>Open</Button>
                  ) : already ? (
                    <Box sx={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 0.5, color: "#126b45", fontWeight: 800, fontSize: size(13) }}>
                      <CheckCircleRounded sx={{ fontSize: 18 }} /> Already in
                    </Box>
                  ) : (
                    <Button
                      variant="contained"
                      disabled={Boolean(busy)}
                      aria-label={`Add ${team?.name ?? "team"} to ${tournament.name}`}
                      onClick={() => join(tournament)}
                      sx={{ flexShrink: 0, minHeight: { xs: 38, sm: 44 }, minWidth: 72, borderRadius: 2.5, fontWeight: 900 }}
                    >
                      {busy === tournament.id ? <AppSpinner size={18} color="inherit" /> : "Add"}
                    </Button>
                  )}
                </Box>
              );
            })}
            {hasMore && (
              <Button onClick={() => { setHasMore(false); setPage((n) => n + 1); }} sx={{ minHeight: { xs: 38, sm: 44 }, fontWeight: 800, textTransform: "none", color: BOARD.green }}>
                Show more
              </Button>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button
          variant={tournaments?.length === 0 ? "contained" : "text"}
          startIcon={<AddRounded />}
          onClick={() => team && onNewTournament(team)}
          sx={{ flex: 1, minHeight: { xs: 40, sm: 46 }, borderRadius: 2.5, fontWeight: 900, textTransform: "none", color: BOARD.green }}
        >
          New tournament with this team
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default JoinTournamentDialog;
