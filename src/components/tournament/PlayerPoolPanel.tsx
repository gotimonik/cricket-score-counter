import React from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  AddRounded,
  CloseRounded,
  EditRounded,
  EmojiEventsRounded,
  GroupAddRounded,
  PlaylistAddRounded,
  RecentActorsRounded,
} from "@mui/icons-material";
import type { TournamentPlayer, TournamentRecord, TournamentTeam } from "../../types/tournament";
import { TournamentService } from "../../services/TournamentService";
import { getPlayerRoleIcon } from "../../utils/playerRoles";
import PlayerPicker, { type PickedPlayer } from "../player/PlayerPicker";
import MyPlayersDialog, { refreshMyPlayers } from "../player/MyPlayersDialog";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx, softChipSx } from "./softCard";
import { boardButtonSx, ghostButtonSx, goldButtonSx, pavilionSectionSx } from "../ui/Pavilion";
import TeamName from "./TeamName";

/**
 * "Start with players": the organizer adds everyone who's playing, then
 * picks them into teams. The list is saved on the tournament; each team is
 * an ordinary tournament team whose players come from the list.
 */

/** Roles on the list. Captain is chosen per team when the team is made. */
const POOL_ROLES = ["Batsman", "Bowler", "All Rounder", "Wicket Keeper"];

type PoolInput = { playerId?: string; username?: string; name: string; role?: string; contactNumber?: string };

const nameKey = (name: string) => name.trim().toLowerCase();

const toInput = (p: TournamentPlayer): PoolInput => ({
  playerId: p.playerId || undefined,
  username: p.username || undefined,
  name: p.name,
  role: p.role || undefined,
  contactNumber: p.contactNumber || undefined,
});

/** The team a list player is in: same linked profile, or the same name. */
const teamOfPlayer = (player: TournamentPlayer, teams: readonly TournamentTeam[]) =>
  teams.find((team) =>
    (team.players ?? []).some(
      (tp) => (player.playerId && tp.playerId === player.playerId) || nameKey(tp.name) === nameKey(player.name),
    ),
  );

/** Short role words people type after a name ("Ravi, bowl"). */
const ROLE_WORDS: Array<[string, string]> = [
  ["bat", "Batsman"],
  ["bowl", "Bowler"],
  ["all", "All Rounder"],
  ["ar", "All Rounder"],
  ["wk", "Wicket Keeper"],
  ["keep", "Wicket Keeper"],
  ["wicket", "Wicket Keeper"],
];

/** One player per line, optionally "Name, role". */
const parsePastedPlayers = (text: string): PoolInput[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\d+[.)]\s*/, "").trim()) // "1. Ravi"
    .filter(Boolean)
    .map((line) => {
      const comma = line.lastIndexOf(",");
      if (comma <= 0) return { name: line };
      const roleText = nameKey(line.slice(comma + 1));
      const role = roleText ? ROLE_WORDS.find(([word]) => roleText.startsWith(word))?.[1] : undefined;
      return role ? { name: line.slice(0, comma).trim(), role } : { name: line };
    });

const fieldSx = {
  "& .MuiOutlinedInput-root": { borderRadius: 1.5, background: "#fff" },
  "& .MuiInputLabel-root": { fontWeight: 700 },
} as const;

interface Props {
  tournament: TournamentRecord;
  teams: TournamentTeam[];
  /** Saved list: the tournament as the server now has it. */
  onTournamentSaved: (tournament: TournamentRecord) => void;
  /** A team was made or changed: reload the tournament. */
  onTeamsChanged: () => Promise<void> | void;
  onMessage: (message: { success?: string; error?: string }) => void;
}

const PlayerPoolPanel: React.FC<Props> = ({ tournament, teams, onTournamentSaved, onTeamsChanged, onMessage }) => {
  const pool = tournament.playerPool;
  const [picked, setPicked] = React.useState<PickedPlayer>({ name: "" });
  const [mineOpen, setMineOpen] = React.useState(false);
  const [role, setRole] = React.useState("");
  const [showAssigned, setShowAssigned] = React.useState(false);
  const [pasteOpen, setPasteOpen] = React.useState(false);
  const [pasteText, setPasteText] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [teamDialog, setTeamDialog] = React.useState<{ team?: TournamentTeam } | null>(null);

  const assigned = React.useMemo(
    () => new Map(pool.map((p) => [p.id, teamOfPlayer(p, teams)])),
    [pool, teams],
  );
  const unassigned = pool.filter((p) => !assigned.get(p.id));

  const savePool = async (players: PoolInput[], message: string) => {
    setSaving(true);
    try {
      const saved = await TournamentService.updatePlayerPool(tournament.id, players);
      refreshMyPlayers();
      onTournamentSaved(saved);
      onMessage({ success: message });
      return true;
    } catch (err) {
      onMessage({ error: err instanceof Error ? err.message : "Unable to save the player list." });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const addPlayers = async (incoming: PoolInput[]) => {
    const have = new Set(pool.map((p) => nameKey(p.name)));
    const haveIds = new Set(pool.flatMap((p) => (p.playerId ? [p.playerId] : [])));
    const fresh: PoolInput[] = [];
    incoming.forEach((p) => {
      const key = nameKey(p.name);
      if (!key || have.has(key) || (p.playerId && haveIds.has(p.playerId))) return;
      have.add(key);
      if (p.playerId) haveIds.add(p.playerId);
      fresh.push({ ...p, name: p.name.trim() });
    });
    if (fresh.length === 0) {
      onMessage({ error: incoming.length > 1 ? "Those players are already on the list." : "That player is already on the list." });
      return false;
    }
    return savePool(
      [...pool.map(toInput), ...fresh],
      fresh.length === 1 ? `${fresh[0].name} added.` : `${fresh.length} players added.`,
    );
  };

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!picked.name.trim()) return;
    if (await addPlayers([{ ...picked, role: role || undefined }])) {
      setPicked({ name: "" });
      setRole("");
    }
  };

  const removePlayer = (player: TournamentPlayer) =>
    savePool(
      pool.filter((p) => p.id !== player.id).map(toInput),
      `${player.name} removed from the list.`,
    );

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, background: SOFT_SECTION_BACKGROUND }}>
      <Stack direction="row" spacing={1.2} alignItems="center" sx={{ mb: 1.5 }}>
        <PlaylistAddRounded sx={{ color: "#D9B45A" }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: INK, lineHeight: 1.3 }}>
            1. Player list
            <Chip size="small" label={pool.length} sx={{ ml: 1, fontWeight: 900, bgcolor: "rgba(27,84,67,0.12)", color: "#1b5443" }} />
          </Typography>
          <Typography sx={{ color: SOFT, fontSize: 14.5 }}>
            Add everyone who's playing. Then pick them into teams below.
          </Typography>
        </Box>
      </Stack>

      <Stack component="form" onSubmit={handleAdd} direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 1 }}>
        <PlayerPicker
          label="Player name"
          value={picked}
          onChange={setPicked}
          excludeIds={pool.flatMap((p) => (p.playerId ? [p.playerId] : []))}
          sx={{ ...fieldSx, flex: 1 }}
        />
        <TextField
          select
          size="small"
          label="Role (optional)"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          sx={{ ...fieldSx, minWidth: 170 }}
        >
          <MenuItem value="">No role</MenuItem>
          {POOL_ROLES.map((r) => (
            <MenuItem key={r} value={r}>
              {r}
            </MenuItem>
          ))}
        </TextField>
        <Button type="submit" variant="contained" startIcon={<AddRounded />} disabled={saving || !picked.name.trim()} sx={boardButtonSx}>
          Add
        </Button>
      </Stack>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
        <Button
          startIcon={<RecentActorsRounded />}
          onClick={() => setMineOpen(true)}
          disabled={saving}
          sx={{ ...ghostButtonSx, whiteSpace: "nowrap" }}
        >
          Your players
        </Button>
        <Button onClick={() => setPasteOpen(true)} disabled={saving} sx={{ ...ghostButtonSx, whiteSpace: "nowrap" }}>
          Paste a list
        </Button>
      </Stack>

      {pool.length === 0 ? (
        <Alert severity="info" sx={{ mt: 1 }}>
          No players yet. Pick from players in your earlier tournaments, add them one by one, or paste a list.
        </Alert>
      ) : (
        <Stack spacing={2} sx={{ mt: 2 }}>
          {[
            { title: "Not in a team yet", players: unassigned, folds: false },
            // The team cards below name them too, so this list starts closed.
            { title: "In a team", players: pool.filter((p) => assigned.get(p.id)), folds: true },
          ].map(({ title, players, folds }) => {
            if (players.length === 0) return null;
            const open = !folds || showAssigned;
            return (
              <Box key={title}>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: open ? 1 : 0, minHeight: 32 }}>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: SOFT }}>
                    {title} ({players.length})
                  </Typography>
                  {folds && (
                    <Button
                      size="small"
                      aria-expanded={open}
                      onClick={() => setShowAssigned((prev) => !prev)}
                      sx={{ borderRadius: 99, px: 1.25, textTransform: "none", fontSize: 13.5, fontWeight: 700, color: "#1b5443" }}
                    >
                      {open ? "Hide" : "Show"}
                    </Button>
                  )}
                </Stack>
                {open && <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                  {players.map((player) => {
                    const team = assigned.get(player.id);
                    return (
                      <Chip
                        key={player.id}
                        icon={getPlayerRoleIcon(player.role)}
                        title={player.role || "Player"}
                        label={
                          <span>
                            {player.name}
                            {team ? <Box component="span" sx={{ fontWeight: 500, color: SOFT }}> · {team.name}</Box> : null}
                          </span>
                        }
                        // Players already in a team are taken out of the team first.
                        onDelete={team || saving ? undefined : () => void removePlayer(player)}
                        sx={team ? { ...softChipSx, background: "#e6efeb" } : { ...softChipSx, background: "#fff", boxShadow: softCardSx.boxShadow }}
                      />
                    );
                  })}
                </Box>}
              </Box>
            );
          })}
        </Stack>
      )}

      <Box sx={{ mt: 3, pt: 2.5, borderTop: "1px solid #e1eae6" }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          alignItems={{ xs: "stretch", sm: "center" }}
          justifyContent="space-between"
          sx={{ mb: 1.25 }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, color: INK, lineHeight: 1.3 }}>
              2. Make teams
            </Typography>
            <Typography sx={{ color: SOFT, fontSize: 14.5 }}>
              {pool.length === 0
                ? "Add players first."
                : unassigned.length === 0
                  ? "Everyone on the list is in a team."
                  : `${unassigned.length} of ${pool.length} players not in a team yet.`}
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<GroupAddRounded />}
            disabled={unassigned.length === 0}
            onClick={() => setTeamDialog({})}
            sx={goldButtonSx}
          >
            New team
          </Button>
        </Stack>

        {teams.length > 0 && (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" }, gap: 1.5 }}>
            {teams.map((team) => (
              <Box
                key={team.id}
                sx={{ ...softCardSx, p: 2 }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                  <Typography sx={{ fontSize: 16, fontWeight: 800, color: INK, minWidth: 0, overflowWrap: "anywhere" }}>
                    <TeamName id={team.id} name={team.name} size={30} />
                    <Box component="span" sx={{ color: SOFT, fontWeight: 500, fontSize: 13.5 }}>
                      {" "}· {(team.players ?? []).length} players
                    </Box>
                  </Typography>
                  <IconButton aria-label={`Edit ${team.name}`} sx={{ flex: "none", width: 40, height: 40, color: "#1b5443" }} onClick={() => setTeamDialog({ team })}>
                    <EditRounded fontSize="small" />
                  </IconButton>
                </Stack>
                <Typography sx={{ mt: 0.5, fontSize: 14, lineHeight: 1.55, color: SOFT }}>
                  {(team.players ?? []).map((p) => p.name).join(", ") || "No players"}
                </Typography>
              </Box>
            ))}
          </Box>
        )}
      </Box>

      <Dialog open={pasteOpen} onClose={() => setPasteOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 900 }}>Paste a player list</DialogTitle>
        <DialogContent>
          <Typography sx={{ color: "#55665f", fontWeight: 600, fontSize: 14, mb: 1.5 }}>
            One player per line. Add a role after a comma if you like, e.g. "Ravi, Bowler".
          </Typography>
          <TextField
            multiline
            minRows={8}
            fullWidth
            autoFocus
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={"Ravi, Bowler\nAmit, Batsman\nSohail"}
            sx={fieldSx}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPasteOpen(false)} sx={ghostButtonSx}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={saving || !pasteText.trim()}
            sx={boardButtonSx}
            onClick={async () => {
              if (await addPlayers(parsePastedPlayers(pasteText))) {
                setPasteText("");
                setPasteOpen(false);
              }
            }}
          >
            Add players
          </Button>
        </DialogActions>
      </Dialog>

      <MyPlayersDialog
        open={mineOpen}
        onClose={() => setMineOpen(false)}
        existing={pool}
        onAdd={async (players) => {
          if (await addPlayers(players)) setMineOpen(false);
        }}
        title="Add from your players"
      />

      {teamDialog && (
        <TeamPickerDialog
          tournamentId={tournament.id}
          team={teamDialog.team}
          pool={pool}
          teams={teams}
          onClose={() => setTeamDialog(null)}
          onSaved={async (message) => {
            setTeamDialog(null);
            await onTeamsChanged();
            onMessage({ success: message });
          }}
          onError={(error) => onMessage({ error })}
        />
      )}
    </Paper>
  );
};

/** Make a team, or change one: name, players from the list, captain. */
const TeamPickerDialog: React.FC<{
  tournamentId: string;
  team?: TournamentTeam;
  pool: TournamentPlayer[];
  teams: TournamentTeam[];
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
  onError: (message: string) => void;
}> = ({ tournamentId, team, pool, teams, onClose, onSaved, onError }) => {
  const otherTeams = React.useMemo(() => teams.filter((t) => t.id !== team?.id), [teams, team]);
  // Players this team can have: not in another team. A player of this team
  // who isn't on the list (added before) is still shown so they can be kept.
  const choices = React.useMemo(() => {
    const list = pool.filter((p) => !teamOfPlayer(p, otherTeams));
    (team?.players ?? []).forEach((tp) => {
      if (!list.some((p) => nameKey(p.name) === nameKey(tp.name))) list.push(tp);
    });
    return list;
  }, [pool, otherTeams, team]);
  const keyOf = (p: TournamentPlayer) => nameKey(p.name);
  const [teamName, setTeamName] = React.useState(team?.name ?? `Team ${teams.length + 1}`);
  const [picked, setPicked] = React.useState<Set<string>>(
    () => new Set((team?.players ?? []).map((p) => nameKey(p.name))),
  );
  const [captain, setCaptain] = React.useState(() => {
    const c = team?.players.find((p) => p.role?.toLowerCase() === "captain") ?? team?.players.find((p) => nameKey(p.name) === nameKey(team?.captainName ?? ""));
    return c ? nameKey(c.name) : "";
  });
  const [saving, setSaving] = React.useState(false);

  const toggle = (key: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
        if (captain === key) setCaptain("");
      } else next.add(key);
      return next;
    });

  const pickedPlayers = choices.filter((p) => picked.has(keyOf(p)));
  const captainKey = captain && picked.has(captain) ? captain : pickedPlayers[0] ? keyOf(pickedPlayers[0]) : "";

  const save = async () => {
    const name = teamName.trim();
    if (!name) return onError("Give the team a name.");
    if (pickedPlayers.length === 0) return onError("Pick at least one player.");
    if (otherTeams.some((t) => nameKey(t.name) === nameKey(name))) return onError("Another team already has that name.");
    // The captain is the player with the Captain role (the app's usual way);
    // the old pool role is kept for everyone else.
    const players = pickedPlayers.map((p) => {
      const isCaptain = keyOf(p) === captainKey;
      const poolRole = p.role && p.role.toLowerCase() !== "captain" ? p.role : undefined;
      return {
        playerId: p.playerId || undefined,
        username: p.username || undefined,
        name: p.name,
        role: isCaptain ? "Captain" : poolRole,
        contactNumber: p.contactNumber || undefined,
      };
    });
    const captainPlayer = players.find((p) => p.role === "Captain") ?? players[0];
    const input = {
      name,
      captainName: captainPlayer.name,
      contactNumber: captainPlayer.contactNumber || team?.contactNumber || "N/A",
      players,
    };
    setSaving(true);
    try {
      if (team) await TournamentService.updateTeam(tournamentId, team.id, input);
      else await TournamentService.addTeam(tournamentId, input);
      refreshMyPlayers();
      await onSaved(team ? `${name} updated.` : `${name} created with ${players.length} players.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Unable to save the team.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 900, pr: 6 }}>
        {team ? `Edit ${team.name}` : "New team"}
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 10, top: 10 }}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <TextField
          label="Team name"
          size="small"
          fullWidth
          value={teamName}
          onChange={(e) => setTeamName(e.target.value)}
          sx={{ ...fieldSx, mb: 1.5 }}
          inputProps={{ maxLength: 40 }}
        />
        <Typography sx={{ fontWeight: 800, color: "#0F2E25", mb: 0.5 }}>
          Pick players <Box component="span" sx={{ color: "#6b7a74", fontWeight: 700 }}>({pickedPlayers.length} picked)</Box>
        </Typography>
        <Typography sx={{ fontSize: 12.5, color: "#6b7a74", fontWeight: 600, mb: 1 }}>
          Tap the trophy to make a player captain. Players already in another team aren't shown.
        </Typography>
        {choices.length === 0 ? (
          <Alert severity="info">Everyone on the list is already in a team.</Alert>
        ) : (
          <Stack spacing={0.5}>
            {choices.map((p) => {
              const key = keyOf(p);
              const on = picked.has(key);
              const isCaptain = on && key === captainKey;
              return (
                <Stack
                  key={key}
                  direction="row"
                  alignItems="center"
                  spacing={0.5}
                  sx={{
                    px: 0.5,
                    borderRadius: 1.5,
                    border: "1px solid",
                    borderColor: on ? "rgba(11,127,97,0.45)" : "rgba(15,46,37,0.1)",
                    background: on ? "rgba(11,127,97,0.06)" : "#fff",
                  }}
                >
                  <Checkbox size="small" checked={on} onChange={() => toggle(key)} inputProps={{ "aria-label": `Pick ${p.name}` }} />
                  <Box sx={{ flex: 1, minWidth: 0, cursor: "pointer" }} onClick={() => toggle(key)}>
                    <Typography sx={{ fontWeight: 800, color: "#0F2E25", fontSize: 14.5 }}>{p.name}</Typography>
                    {p.role && p.role.toLowerCase() !== "captain" && (
                      <Typography sx={{ fontSize: 12, color: "#6b7a74", fontWeight: 600 }}>{p.role}</Typography>
                    )}
                  </Box>
                  {on && (
                    <IconButton
                      size="small"
                      aria-label={isCaptain ? `${p.name} is captain` : `Make ${p.name} captain`}
                      onClick={() => setCaptain(key)}
                      sx={{ color: isCaptain ? "#c79a2a" : "rgba(15,46,37,0.3)" }}
                    >
                      <EmojiEventsRounded fontSize="small" />
                    </IconButton>
                  )}
                </Stack>
              );
            })}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={ghostButtonSx}>
          Cancel
        </Button>
        <Button variant="contained" disabled={saving || pickedPlayers.length === 0} onClick={save} sx={boardButtonSx}>
          {team ? "Save team" : "Create team"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PlayerPoolPanel;
