import React from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CloseRounded, SearchRounded } from "@mui/icons-material";
import PlayerAccountService, { type MyRosterPlayer } from "../../services/PlayerAccountService";
import PlayerAvatar from "./PlayerAvatar";
import RegisteredBadge from "./RegisteredBadge";

export type RosterPick = { name: string; playerId?: string; username?: string; role?: string };

const keyOf = (p: { name: string; playerId?: string }) => (p.playerId ? `id:${p.playerId}` : `name:${p.name.trim().toLowerCase()}`);

// One fetch per page visit; reopening the dialog is instant.
let cache: Promise<MyRosterPlayer[]> | null = null;
const loadMine = () => {
  if (!cache) {
    cache = PlayerAccountService.mine()
      .then((r) => r.players)
      .catch((err) => {
        cache = null;
        throw err;
      });
  }
  return cache;
};
/** Call after saving a squad so the next open shows the change. */
export const refreshMyPlayers = () => {
  cache = null;
};

/**
 * "Your players": everyone the organizer has put in a squad before, to pick
 * into this tournament. Players already here are ticked and locked.
 */
const MyPlayersDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  /** Already on this list / team. */
  existing: Array<{ name: string; playerId?: string }>;
  /** Players who can't be picked here (e.g. in another team), with why. */
  unavailable?: Map<string, string>;
  onAdd: (players: RosterPick[]) => void | Promise<unknown>;
  title?: string;
}> = ({ open, onClose, existing, unavailable, onAdd, title = "Your players" }) => {
  const [players, setPlayers] = React.useState<MyRosterPlayer[] | null>(null);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [picked, setPicked] = React.useState<Set<string>>(new Set());
  const [adding, setAdding] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setPicked(new Set());
    setQuery("");
    setError("");
    let cancelled = false;
    loadMine()
      .then((list) => !cancelled && setPlayers(list))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Unable to load your players."));
    return () => {
      cancelled = true;
    };
  }, [open]);

  const here = React.useMemo(() => {
    const ids = new Set(existing.flatMap((p) => (p.playerId ? [p.playerId] : [])));
    const names = new Set(existing.map((p) => p.name.trim().toLowerCase()));
    return (p: MyRosterPlayer) => (p.playerId && ids.has(p.playerId)) || names.has(p.name.trim().toLowerCase());
  }, [existing]);

  const shown = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return (players ?? []).filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.player?.username ?? "").toLowerCase().includes(q) ||
        p.lastTeam.toLowerCase().includes(q),
    );
  }, [players, query]);
  const pickable = shown.filter((p) => !here(p) && !unavailable?.has(keyOf(p)));
  const allShownPicked = pickable.length > 0 && pickable.every((p) => picked.has(keyOf(p)));

  const toggle = (key: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const add = async () => {
    const chosen = (players ?? []).filter((p) => picked.has(keyOf(p)));
    if (chosen.length === 0) return;
    setAdding(true);
    try {
      await onAdd(
        chosen.map((p) => ({
          name: p.name,
          playerId: p.playerId || undefined,
          username: p.player?.username || undefined,
          role: p.role || undefined,
        })),
      );
    } finally {
      setAdding(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 900, pr: 6 }}>
        {title}
        <Typography sx={{ color: "#55665f", fontWeight: 600, fontSize: 13.5 }}>
          Everyone you've added to your tournaments and saved teams.
        </Typography>
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 10, top: 10 }}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ pt: 1.5 }}>
        {error ? (
          <Alert severity="error">{error}</Alert>
        ) : players === null ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : players.length === 0 ? (
          <Alert severity="info">
            No players yet. Players you add to tournaments and saved teams will show up here for next time.
          </Alert>
        ) : (
          <>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <TextField
                size="small"
                fullWidth
                placeholder="Search by name, @username or team"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRounded fontSize="small" />
                    </InputAdornment>
                  ),
                }}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: 1.5, background: "#fff" } }}
              />
              <Button
                size="small"
                disabled={pickable.length === 0}
                onClick={() =>
                  setPicked((prev) => {
                    const next = new Set(prev);
                    pickable.forEach((p) => (allShownPicked ? next.delete(keyOf(p)) : next.add(keyOf(p))));
                    return next;
                  })
                }
                sx={{ whiteSpace: "nowrap", fontWeight: 800, flex: "none" }}
              >
                {allShownPicked ? "Clear" : "Select all"}
              </Button>
            </Stack>
            {shown.length === 0 ? (
              <Typography sx={{ color: "#6b7a74", fontWeight: 600, py: 2, textAlign: "center" }}>
                No players match "{query}".
              </Typography>
            ) : (
              <Stack spacing={0.5}>
                {shown.map((p) => {
                  const key = keyOf(p);
                  const already = here(p);
                  const blocked = unavailable?.get(key);
                  const disabled = already || Boolean(blocked);
                  const on = already || picked.has(key);
                  const meta = [
                    p.role,
                    p.player?.username ? `@${p.player.username}` : "",
                    p.lastTeam ? `last in ${p.lastTeam}` : "",
                    p.tournaments > 1 ? `${p.tournaments} tournaments` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <Stack
                      key={key}
                      direction="row"
                      alignItems="center"
                      spacing={1}
                      onClick={() => !disabled && toggle(key)}
                      sx={{
                        px: 0.75,
                        py: 0.5,
                        borderRadius: 1.5,
                        cursor: disabled ? "default" : "pointer",
                        opacity: disabled ? 0.6 : 1,
                        border: "1px solid",
                        borderColor: on && !disabled ? "rgba(11,127,97,0.45)" : "rgba(15,46,37,0.1)",
                        background: on && !disabled ? "rgba(11,127,97,0.06)" : "#fff",
                      }}
                    >
                      <Checkbox
                        size="small"
                        checked={on}
                        disabled={disabled}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggle(key)}
                        inputProps={{ "aria-label": `Pick ${p.name}` }}
                        sx={{ p: 0.5 }}
                      />
                      <PlayerAvatar name={p.name} avatarUrl={p.player?.avatarUrl} size={32} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Typography sx={{ fontWeight: 800, color: "#0F2E25", fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {p.name}
                          </Typography>
                          {p.player?.registered && <RegisteredBadge />}
                        </Stack>
                        <Typography sx={{ fontSize: 12, color: "#6b7a74", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {already ? "Already added" : blocked || meta || "\u00a0"}
                        </Typography>
                      </Box>
                    </Stack>
                  );
                })}
              </Stack>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ fontWeight: 800 }}>
          Cancel
        </Button>
        <Button variant="contained" disabled={adding || picked.size === 0} onClick={() => void add()} sx={{ fontWeight: 900, borderRadius: 99 }}>
          {picked.size > 0 ? `Add ${picked.size} ${picked.size === 1 ? "player" : "players"}` : "Add players"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default MyPlayersDialog;
