import React from "react";
import { Alert, Box, Button, ButtonBase, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography } from "@mui/material";
import { AddRounded, CloseRounded, DeleteOutlineRounded, ExpandMoreRounded, StarBorderRounded, StarRounded, VerifiedRounded } from "@mui/icons-material";
import AppSpinner from "../AppSpinner";
import ConfirmDialog from "../ConfirmDialog";
import PlayerAvatar from "../player/PlayerAvatar";
import PlayerPicker, { type PickedPlayer } from "../player/PlayerPicker";
import QuickAddPlayers from "../player/QuickAddPlayers";
import { refreshMyPlayers } from "../player/MyPlayersDialog";
import TeamLibraryService from "../../services/TeamLibraryService";
import type { SavedPlayerTeam, SavedPlayerTeamInput } from "../../types/playerTeam";
import type { TournamentTeam, TournamentTeamInput } from "../../types/tournament";
import { BOARD } from "../../utils/brand";
import { parsePlayerNames } from "../../utils/playerNames";
import TeamLogoPicker from "./TeamLogoPicker";
import IconPlayerBadge from "../player/IconPlayerBadge";

/** The server asks for this many too (playerTeamController). */
export const MIN_SAVED_TEAM = 8;
const ROLES = ["Batsman", "Bowler", "All Rounder", "Wicket Keeper", "Vice Captain"];
const MUTED = "#55665f";
const LINE = "rgba(15,46,37,0.14)";
const size = (px: number) => `calc(${px}px * var(--app-font-scale, 1))`;

type Player = SavedPlayerTeamInput["players"][number];
type Form = { name: string; logoUrl: string; players: Player[]; captainName: string; contactNumber: string };
type EditedTeam = SavedPlayerTeam | TournamentTeam;

/** Editing a team inside a tournament: players may come later, and what has been played stays. */
export interface TournamentTeamMode {
  /** False: scored by team only, or its players come from the tournament's player list. */
  showPlayers: boolean;
  /** Asks for the captain's name (scored by team only). */
  askCaptain: boolean;
  /** Who has played already, by lower-case name (playedFor); null: no match started yet. */
  played: Set<string> | null;
  save: (input: Partial<TournamentTeamInput>) => Promise<unknown>;
}

const isCaptain = (p: { role?: string }) => p.role?.trim().toLowerCase() === "captain";
/** "N/A" is what the server keeps when there is no number. */
const phoneOf = (value?: string) => (value && value !== "N/A" ? value : "");

const formOf = (team: EditedTeam | null): Form => ({
  captainName: team?.captainName ?? "",
  contactNumber: phoneOf(team?.contactNumber),
  name: team?.name ?? "",
  logoUrl: team?.logoUrl ?? "",
  // The captain is always the first in this form.
  players: [...(team?.players ?? [])].sort((a, b) => Number(isCaptain(b)) - Number(isCaptain(a))).map((p) => ({
    playerId: p.playerId,
    username: p.username,
    name: p.name,
    role: p.role ?? "",
    contactNumber: p.contactNumber ?? "",
    ...("isIcon" in p && p.isIcon ? { isIcon: true } : {}),
  })),
});

/** The first player is the captain; everyone else keeps their role, with one vice captain. */
const withCaptainFirst = (players: Player[]): Player[] => {
  let vice = false;
  return players.map((p, index) => {
    if (index === 0) return { ...p, role: "Captain" };
    if (p.role === "Captain" || (p.role === "Vice Captain" && vice)) return { ...p, role: "" };
    if (p.role === "Vice Captain") vice = true;
    return p;
  });
};

/**
 * Create or edit a saved team: one box to add players, and a short list to
 * tap when a role or name needs changing.
 */
const TeamFormDialog: React.FC<{
  open: boolean;
  team: EditedTeam | null;
  tournament?: TournamentTeamMode;
  onClose: () => void;
  onSaved: (wasEditing: boolean) => void | Promise<void>;
}> = ({ open, team, tournament, onClose, onSaved }) => {
  const nameFixed = Boolean(tournament?.played);
  const hasPlayed = (player: Player) => Boolean(tournament?.played?.has(player.name.trim().toLowerCase()));
  const [form, setForm] = React.useState<Form>(() => formOf(team));
  const [draft, setDraft] = React.useState<PickedPlayer>({ name: "" });
  const [openRow, setOpenRow] = React.useState<number | null>(null);
  const [error, setError] = React.useState("");
  const [note, setNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setForm(formOf(team));
    setDraft({ name: "" });
    setOpenRow(null);
    setError("");
    setNote("");
    setLeaving(false);
  }, [open, team]);

  const dirty = Boolean(draft.name.trim()) || JSON.stringify(form) !== JSON.stringify(formOf(team));
  const askClose = () => {
    if (saving) return;
    if (dirty) setLeaving(true);
    else onClose();
  };

  const setPlayers = (change: (players: Player[]) => Player[]) => {
    setError("");
    setForm((current) => ({ ...current, players: withCaptainFirst(change(current.players)) }));
  };
  /** The list with these added; names already there are left out. */
  const merged = (players: Player[], incoming: PickedPlayer[]) => {
    const names = new Set(players.map((p) => p.name.trim().toLowerCase()));
    const skipped: string[] = [];
    const next = [...players];
    incoming.forEach((p) => {
      const name = p.name.trim();
      if (!name) return;
      if (names.has(name.toLowerCase())) {
        skipped.push(name);
        return;
      }
      names.add(name.toLowerCase());
      next.push({ name, playerId: p.playerId, username: p.username, role: "", contactNumber: "" });
    });
    return { next, skipped };
  };
  const add = (incoming: PickedPlayer[]) => {
    const { next, skipped } = merged(form.players, incoming);
    setPlayers(() => next);
    setNote(skipped.length ? `Already in this team: ${skipped.join(", ")}` : "");
  };
  const draftPlayers = (): PickedPlayer[] =>
    draft.playerId ? [draft] : parsePlayerNames(draft.name, 60).map((name) => ({ name }));
  const addDraft = () => {
    const players = draftPlayers();
    if (!players.length) return;
    add(players);
    setDraft({ name: "" });
  };

  const setRole = (index: number, role: string) =>
    setPlayers((players) =>
      players.map((p, i) =>
        i === index ? { ...p, role: p.role === role ? "" : role } : role === "Vice Captain" && p.role === role ? { ...p, role: "" } : p,
      ),
    );

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    // A name typed but not added yet is still meant for the team.
    const players = withCaptainFirst(merged(form.players, draftPlayers()).next)
      .map((p) => ({ ...p, name: p.name.trim(), role: p.role?.trim(), contactNumber: p.contactNumber?.trim() }))
      .filter((p) => p.name);
    const name = form.name.trim();
    if (!name) return setError("Give your team a name.");
    if (!tournament && players.length < MIN_SAVED_TEAM) {
      const missing = MIN_SAVED_TEAM - players.length;
      return setError(`Add ${missing} more ${missing === 1 ? "player" : "players"}. A saved team needs at least ${MIN_SAVED_TEAM}.`);
    }
    const names = players.map((p) => p.name.toLowerCase());
    const twice = players.find((p, i) => names.indexOf(p.name.toLowerCase()) !== i);
    if (twice) return setError(`${twice.name} is in the list twice.`);
    setSaving(true);
    setError("");
    try {
      const payload = { name, logoUrl: form.logoUrl.trim(), players };
      if (tournament) {
        await tournament.save({
          name,
          logoUrl: payload.logoUrl,
          contactNumber: form.contactNumber.trim() || "N/A",
          ...(tournament.showPlayers ? { players, captainName: players[0]?.name ?? "" } : tournament.askCaptain ? { captainName: form.captainName.trim() } : {}),
        });
      } else if (team) await TeamLibraryService.updateTeam(team.id, payload);
      else await TeamLibraryService.createTeam(payload);
      refreshMyPlayers();
      await onSaved(Boolean(team));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save team.");
    } finally {
      setSaving(false);
    }
  };

  // Photos come with a tournament's team only, for players with a profile.
  const photoOf = new Map((team?.players ?? []).flatMap((p) => (p.playerId && "avatarUrl" in p && p.avatarUrl ? [[p.playerId, p.avatarUrl] as const] : [])));

  const count = form.players.length;
  const enough = count >= MIN_SAVED_TEAM;

  return (
    <>
      <Dialog
        open={open}
        onClose={askClose}
        fullWidth
        maxWidth="sm"
        PaperProps={{ component: "form", onSubmit: save, noValidate: true } as object}
      >
        <DialogTitle>
          {team ? "Edit team" : "New team"}
          <Box component="span" className="modal-subtitle" sx={{ display: "block" }}>
            {tournament ? "Name, logo and players in this tournament" : "Save it once, use it in any match or tournament"}
          </Box>
          <IconButton aria-label="Close" onClick={askClose} sx={{ position: "absolute", top: 12, right: 12 }}>
            <CloseRounded fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: { xs: 2, sm: 3 }, pb: 2 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <TextField
                fullWidth
                label="Team name"
                placeholder="e.g. Rahul Eleven"
                value={form.name}
                disabled={nameFixed}
                helperText={nameFixed ? "This team has started a match, so its name stays: scorecards are kept under it." : undefined}
                onChange={(event) => {
                  setError("");
                  setForm((current) => ({ ...current, name: event.target.value }));
                }}
              />
            </Box>
            <TeamLogoPicker name={form.name} value={form.logoUrl} onChange={(logoUrl) => setForm((current) => ({ ...current, logoUrl }))} size={52} />
          </Stack>

          {tournament && (
            <Box sx={{ mt: 2, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: tournament.askCaptain ? "1fr 1fr" : "minmax(0, 1fr)" } }}>
              {tournament.askCaptain && (
                <TextField label="Captain (optional)" value={form.captainName} onChange={(event) => setForm((current) => ({ ...current, captainName: event.target.value }))} />
              )}
              <TextField
                label="Captain's mobile number (optional)"
                type="tel"
                inputProps={{ inputMode: "tel" }}
                value={form.contactNumber}
                onChange={(event) => setForm((current) => ({ ...current, contactNumber: event.target.value }))}
              />
            </Box>
          )}
          {(!tournament || tournament.showPlayers) && (<>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 2, mb: 1 }}>
            <Typography sx={{ fontWeight: 900, color: BOARD.green, fontSize: size(16) }}>Players</Typography>
            <Chip
              size="small"
              label={tournament || enough ? `${count} ${count === 1 ? "player" : "players"}` : `${count} of ${MIN_SAVED_TEAM} needed`}
              sx={{ fontWeight: 800, bgcolor: tournament || enough ? "rgba(27,138,90,0.14)" : "rgba(217,180,90,0.24)", color: tournament || enough ? "#126b45" : "#6e5000" }}
            />
          </Stack>

          <Box
            sx={{ display: "flex", gap: 1, mb: 1 }}
            onKeyDown={(event) => {
              // Enter on a suggestion has picked it already; otherwise it adds the typed name.
              if (event.key !== "Enter" || event.defaultPrevented) return;
              event.preventDefault();
              addDraft();
            }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <PlayerPicker
                label="Type a player's name"
                value={draft}
                excludeIds={form.players.map((p) => p.playerId ?? "").filter(Boolean)}
                onChange={(next) => {
                  // Picked from the suggestions: no need to press Add as well.
                  if (next.playerId && next.playerId !== draft.playerId) {
                    add([next]);
                    setDraft({ name: "" });
                  } else setDraft(next);
                }}
              />
            </Box>
            <Button type="button" variant="contained" startIcon={<AddRounded />} onClick={addDraft} sx={{ flexShrink: 0, fontWeight: 800, borderRadius: 2.5 }}>
              Add
            </Button>
          </Box>
          {note && <Typography role="status" sx={{ mb: 1, color: "#9b2c22", fontWeight: 700, fontSize: size(13) }}>{note}</Typography>}
          <QuickAddPlayers existing={form.players} onAdd={add} />

          {count === 0 ? (
            <Typography sx={{ py: 2, textAlign: "center", color: MUTED, fontWeight: 600, fontSize: size(13.5) }}>
              Add the captain first, then everyone else.
            </Typography>
          ) : (
            <Box component="ol" aria-label="Players in this team" sx={{ m: 0, p: 0, listStyle: "none", borderRadius: 3, background: "#fff", border: `1px solid ${LINE}`, overflow: "hidden" }}>
              {form.players.map((player, index) => {
                const expanded = openRow === index;
                return (
                  <Box component="li" key={index} sx={{ borderTop: index ? `1px solid ${LINE}` : 0 }}>
                    <ButtonBase
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpenRow(expanded ? null : index)}
                      sx={{ width: "100%", minHeight: 48, px: 1.5, py: 0.75, gap: 1.25, justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit" }}
                    >
                      <Box component="span" sx={{ width: 24, flexShrink: 0, color: MUTED, fontWeight: 800, fontSize: size(13) }}>{index + 1}</Box>
                      {tournament && <Box component="span" aria-hidden sx={{ flexShrink: 0 }}><PlayerAvatar name={player.name} avatarUrl={photoOf.get(player.playerId ?? "")} size={34} /></Box>}
                      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="span" sx={{ display: "block", color: BOARD.green, fontWeight: 800, fontSize: size(14.5), overflowWrap: "anywhere" }}>
                          {player.name || "No name"}
                          {player.isIcon && <IconPlayerBadge />}
                          {player.playerId ? <VerifiedRounded titleAccess="Has a player profile" sx={{ ml: 0.5, fontSize: 15, verticalAlign: "-2px", color: "#0b7f61" }} /> : null}
                        </Box>
                        {player.role ? (
                          <Box component="span" sx={{ display: "block", color: index === 0 ? "#7a5a00" : MUTED, fontWeight: 700, fontSize: size(12) }}>{player.role}</Box>
                        ) : null}
                      </Box>
                      <ExpandMoreRounded sx={{ color: MUTED, transform: expanded ? "rotate(180deg)" : "none" }} />
                    </ButtonBase>
                    {expanded && (
                      <Box sx={{ px: 1.5, pb: 1.5, pt: 0.75 }}>
                        {hasPlayed(player) ? (
                          <Typography sx={{ color: MUTED, fontWeight: 600, fontSize: size(12.5) }}>
                            Has played for this team, so the name stays: scorecards are kept under it.
                          </Typography>
                        ) : <PlayerPicker
                          label="Name"
                          value={player}
                          excludeIds={form.players.map((p) => p.playerId ?? "").filter(Boolean)}
                          onChange={(next) =>
                            setPlayers((players) => players.map((p, i) => (i === index ? { ...p, name: next.name, playerId: next.playerId, username: next.username } : p)))
                          }
                        />}
                        {tournament && (
                          <TextField
                            fullWidth
                            size="small"
                            type="tel"
                            label="Mobile number (optional)"
                            inputProps={{ inputMode: "tel" }}
                            value={player.contactNumber ?? ""}
                            onChange={(event) => setPlayers((players) => players.map((p, i) => (i === index ? { ...p, contactNumber: event.target.value } : p)))}
                            sx={{ mt: 1.25 }}
                          />
                        )}
                        {index > 0 && (
                          <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} sx={{ mt: 1.25 }} role="group" aria-label={`Role of ${player.name}`}>
                            {ROLES.map((role) => {
                              const on = player.role === role;
                              return (
                                <Chip
                                  key={role}
                                  label={role}
                                  onClick={() => setRole(index, role)}
                                  aria-pressed={on}
                                  sx={{
                                    height: 36,
                                    fontWeight: 800,
                                    color: on ? "#fff" : BOARD.green,
                                    background: on ? BOARD.green : "rgba(15,46,37,0.07)",
                                    "&:hover, &.Mui-focusVisible": { background: on ? BOARD.green : "rgba(15,46,37,0.14)" },
                                  }}
                                />
                              );
                            })}
                          </Stack>
                        )}
                        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} sx={{ mt: 1 }}>
                          {tournament && (
                            <Button
                              type="button"
                              aria-pressed={Boolean(player.isIcon)}
                              startIcon={player.isIcon ? <StarRounded /> : <StarBorderRounded />}
                              onClick={() => setPlayers((players) => players.map((p, i) => (i === index ? { ...p, isIcon: !p.isIcon } : p)))}
                              sx={{ minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: "#7a5a00" }}
                            >
                              {player.isIcon ? "Remove icon badge" : "Make icon player"}
                            </Button>
                          )}
                          {index > 0 && (
                            <Button
                              type="button"
                              startIcon={<StarRounded />}
                              onClick={() => {
                                setPlayers((players) => [players[index], ...players.filter((_, i) => i !== index)]);
                                setOpenRow(null);
                              }}
                              sx={{ minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: "#7a5a00" }}
                            >
                              Make captain
                            </Button>
                          )}
                          {!hasPlayed(player) && <Button
                            type="button"
                            startIcon={<DeleteOutlineRounded />}
                            onClick={() => {
                              setPlayers((players) => players.filter((_, i) => i !== index));
                              setOpenRow(null);
                            }}
                            sx={{ minHeight: { xs: 38, sm: 44 }, textTransform: "none", fontWeight: 800, color: "#9b2c22" }}
                          >
                            Remove
                          </Button>}
                        </Stack>
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Box>
          )}
          {count > 0 && (
            <Typography sx={{ mt: 1, color: MUTED, fontWeight: 600, fontSize: size(12.5) }}>
              Tap a player to change the name, set a role or make them captain. Roles are optional.
            </Typography>
          )}
          </>)}
        </DialogContent>
        <DialogActions sx={{ flexDirection: "column", alignItems: "stretch" }}>
          {error && <Alert severity="error" sx={{ fontWeight: 700 }}>{error}</Alert>}
          <Button type="submit" variant="contained" disabled={saving} startIcon={saving ? <AppSpinner size={18} color="inherit" /> : undefined} sx={{ minHeight: { xs: 42, sm: 48 }, borderRadius: 2.5, fontWeight: 900 }}>
            {team ? "Save changes" : "Save team"}
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmDialog
        open={open && leaving}
        title="Leave without saving?"
        content="The changes to this team will be lost."
        confirmText="Leave"
        cancelText="Keep editing"
        onConfirm={() => {
          setLeaving(false);
          onClose();
        }}
        onClose={() => setLeaving(false)}
      />
    </>
  );
};

export default TeamFormDialog;
