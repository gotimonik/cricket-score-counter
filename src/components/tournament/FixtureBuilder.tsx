import React from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  AddRounded,
  AutoFixHighRounded,
  CalendarMonthRounded,
  DeleteOutlineRounded,
  KeyboardArrowDownRounded,
  KeyboardArrowUpRounded,
  MoreVertRounded,
} from "@mui/icons-material";
import type { TournamentRecord, TournamentTeam } from "../../types/tournament";
import { TournamentService } from "../../services/TournamentService";
import { buildLeagueSchedule, buildTournamentSchedule, fixtureKey, matchFixtures } from "../../utils/fixtureSchedule";
import { isPlayoffMatch } from "../../utils/playoffs";
import { activeGroups } from "../../utils/tournamentGroups";
import MatchTeams from "./MatchTeams";
import { SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";
import { boardButtonSx, ghostButtonSx, goldButtonSx, pavilionSectionSx } from "../ui/Pavilion";

/**
 * The league schedule: fixtures the organizer adds one by one, and
 * "Auto schedule", which adds every pairing not in the list yet so each team
 * plays every other team once. Fixtures that have started or finished are
 * locked. Older tournaments (automatic round-robin) can switch to this.
 */

type Draft = { id?: string; team1Id: string; team2Id: string };

const fieldSx = {
  "& .MuiOutlinedInput-root": { borderRadius: 1.5, background: "#fff" },
  "& .MuiInputLabel-root": { fontWeight: 700 },
} as const;

interface Props {
  tournament: TournamentRecord;
  teams: TournamentTeam[];
  onSaved: (tournament: TournamentRecord) => void;
  onMessage: (message: { success?: string; error?: string }) => void;
}

const FixtureBuilder: React.FC<Props> = ({ tournament, teams, onSaved, onMessage }) => {
  const [team1Id, setTeam1Id] = React.useState("");
  const [team2Id, setTeam2Id] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  /** The match whose menu is open. */
  const [menu, setMenu] = React.useState<{ anchor: HTMLElement; index: number } | null>(null);
  const isCustom = tournament.scheduleMode === "custom";
  const nameOf = React.useMemo(() => new Map(teams.map((t) => [t.id, t.name])), [teams]);

  // Each saved fixture with the match that played it (if any).
  const rows = React.useMemo(() => {
    const schedule = buildTournamentSchedule(teams, tournament);
    const league = (tournament.matches ?? [])
      .filter((m) => !isPlayoffMatch(m))
      .sort((a, b) => (a.startedAt || a.createdAt).localeCompare(b.startedAt || b.createdAt));
    const played = matchFixtures(schedule, league);
    return schedule.map((f) => ({ ...f, match: played.get(f.key) }));
  }, [teams, tournament]);
  const groups = React.useMemo(() => activeGroups(teams, tournament.groups), [teams, tournament.groups]);
  const locked = (row: (typeof rows)[number]) =>
    row.match?.status === "in_progress" || row.match?.status === "completed";

  const save = async (next: Draft[], message: string) => {
    setSaving(true);
    try {
      const saved = await TournamentService.updateFixtures(tournament.id, next);
      onSaved(saved);
      onMessage({ success: message });
      return true;
    } catch (err) {
      onMessage({ error: err instanceof Error ? err.message : "Unable to save the schedule." });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const current: Draft[] = rows.map((r) => ({ id: r.fixtureId, team1Id: r.team1.id, team2Id: r.team2.id }));

  const addFixture = async () => {
    if (!team1Id || !team2Id || team1Id === team2Id) {
      onMessage({ error: "Pick two different teams." });
      return;
    }
    const n = current.length + 1;
    if (await save([...current, { team1Id, team2Id }], `Match ${n}: ${nameOf.get(team1Id)} vs ${nameOf.get(team2Id)} added.`)) {
      setTeam1Id("");
      setTeam2Id("");
      setAdding(false);
    }
  };

  // Every team plays every other team (of its group) once: add the pairings still missing,
  // in round-robin order (so teams get a rest between games).
  const autoSchedule = async () => {
    const have = new Set(current.map((f) => fixtureKey(f.team1Id, f.team2Id)));
    const missing = buildLeagueSchedule(teams, groups)
      .filter((f) => !have.has(f.key))
      .map((f) => ({ team1Id: f.team1.id, team2Id: f.team2.id }));
    if (missing.length === 0) {
      onMessage({ success: groups.length ? "Every team already plays the others in its group." : "Every team already plays every other team in the schedule." });
      return;
    }
    await save(
      [...current, ...missing],
      `${missing.length} ${missing.length === 1 ? "fixture" : "fixtures"} added: every team plays ${groups.length ? "the others in its group" : "each other"} once.`,
    );
  };

  const move = (index: number, by: -1 | 1) => {
    const next = [...current];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    void save(next, "Order saved.");
  };

  const remove = (index: number) => {
    const row = rows[index];
    void save(
      current.filter((_, i) => i !== index),
      `${row.team1.name} vs ${row.team2.name} removed.`,
    );
  };

  // Left over from before the groups were made.
  const betweenGroups = groups.length ? rows.filter((r) => !r.group && !locked(r)) : [];
  const removeBetweenGroups = () =>
    void save(current.filter((_, i) => !betweenGroups.includes(rows[i])), "Matches between different groups were removed.");

  const clearUnplayed = () => {
    const kept = current.filter((_, i) => locked(rows[i]));
    void save(kept, kept.length ? "Fixtures not yet played were removed." : "Schedule cleared.");
  };

  // Older tournaments: the automatic round-robin, until the organizer edits it.
  if (!isCustom) {
    return (
      <Paper elevation={0} sx={{ ...pavilionSectionSx, background: SOFT_SECTION_BACKGROUND }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.2} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between">
          <Stack direction="row" spacing={1.2} alignItems="center">
            <CalendarMonthRounded sx={{ color: "#D9B45A" }} />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 900, color: "#0F2E25", lineHeight: 1.2 }}>
                Schedule
              </Typography>
              <Typography sx={{ color: "#55665f", fontWeight: 600, fontSize: 14 }}>
                Made automatically: every team plays {groups.length ? "the others in its group" : "every other team"} once.
              </Typography>
            </Box>
          </Stack>
          <Button
            disabled={saving || teams.length < 2}
            onClick={() => void save(current, "You can now add, remove and reorder fixtures.")}
            sx={ghostButtonSx}
          >
            Edit schedule
          </Button>
        </Stack>
      </Paper>
    );
  }

  const team2Options = teams.filter((t) => t.id !== team1Id);
  const unplayedCount = rows.filter((r) => !locked(r)).length;

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, background: SOFT_SECTION_BACKGROUND }}>
      <Stack direction="row" spacing={1.2} alignItems="flex-start" sx={{ mb: 1.75 }}>
        <CalendarMonthRounded aria-hidden sx={{ color: "#D9B45A", mt: 0.25 }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 900, color: "#0F2E25", lineHeight: 1.25 }}>Schedule</Typography>
          <Typography sx={{ color: "#55665f", fontWeight: 500, fontSize: 14.5, lineHeight: 1.45 }}>
            {rows.length === 0 ? "No matches yet." : `${rows.length} ${rows.length === 1 ? "match" : "matches"}, in playing order.`}
          </Typography>
        </Box>
      </Stack>

      {teams.length < 2 ? (
        <Alert severity="info">Make at least two teams to schedule matches.</Alert>
      ) : (
        <>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1, maxWidth: { sm: 420 } }}>
            <Button startIcon={<AddRounded />} disabled={saving} onClick={() => setAdding(true)} sx={{ ...goldButtonSx, px: 1, minHeight: { xs: 42, sm: 48 } }}>
              Add match
            </Button>
            <Button startIcon={<AutoFixHighRounded />} disabled={saving} onClick={() => void autoSchedule()} sx={{ ...ghostButtonSx, px: 1, minHeight: { xs: 42, sm: 48 } }}>
              Auto schedule
            </Button>
          </Box>
          <Typography sx={{ mt: 1, mb: 1.75, color: "#55665f", fontWeight: 500, fontSize: 13.5, lineHeight: 1.45 }}>
            Auto schedule adds one match between every pair of teams{groups.length ? " in each group" : ""}.
          </Typography>
        </>
      )}

      <Dialog open={adding} onClose={() => !saving && setAdding(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add a match</DialogTitle>
        <DialogContent>
          <Stack spacing={1.25} sx={{ pt: 1.5 }}>
            <TextField select label="First team" value={team1Id} onChange={(e) => setTeam1Id(e.target.value)} sx={fieldSx} fullWidth>
              {teams.map((t) => (
                <MenuItem key={t.id} value={t.id} sx={{ whiteSpace: "normal" }}>
                  {t.name}
                </MenuItem>
              ))}
            </TextField>
            <Typography sx={{ textAlign: "center", fontWeight: 900, color: "#6b7a74" }}>vs</Typography>
            <TextField select label="Second team" value={team2Id} onChange={(e) => setTeam2Id(e.target.value)} sx={fieldSx} fullWidth>
              {team2Options.map((t) => (
                <MenuItem key={t.id} value={t.id} sx={{ whiteSpace: "normal" }}>
                  {t.name}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button disabled={saving} onClick={() => setAdding(false)} sx={{ ...ghostButtonSx, minHeight: { xs: 42, sm: 48 } }}>
            Cancel
          </Button>
          <Button disabled={saving || !team1Id || !team2Id || team1Id === team2Id} onClick={() => void addFixture()} sx={{ ...boardButtonSx, flex: 1, minHeight: { xs: 42, sm: 48 } }}>
            Add match
          </Button>
        </DialogActions>
      </Dialog>

      {betweenGroups.length > 0 && (
        <Alert
          severity="info"
          sx={{ mb: 1.5, borderRadius: 3, flexWrap: "wrap" }}
          action={<Button size="small" disabled={saving} onClick={removeBetweenGroups} sx={{ ...ghostButtonSx, minHeight: 36 }}>Remove them</Button>}
        >
          {betweenGroups.length} {betweenGroups.length === 1 ? "match is" : "matches are"} between teams of different groups. If you keep them, they count for the points tables.
        </Alert>
      )}

      {rows.length === 0 ? (
        teams.length >= 2 && (
          <Alert severity="info">
            Add your first match, or let Auto schedule make them all.
          </Alert>
        )
      ) : (
        <Stack spacing={0.75}>
          {rows.map((row, index) => {
            const status = row.match?.status;
            return (
              <Stack key={row.key} direction="row" alignItems="center" spacing={1} sx={{ ...softCardSx, borderRadius: 3, p: 1.5, pr: 0.5 }}>
                <MatchTeams team1={row.team1} team2={row.team2} caption={`Match ${row.number}${row.group ? ` · ${row.group}` : ""}`} />
                {status === "completed" && <Chip size="small" label="Played" sx={{ flex: "none", fontWeight: 800, bgcolor: "rgba(11,127,97,0.12)", color: "#0b7f61" }} />}
                {status === "in_progress" && <Chip size="small" label="Live" sx={{ flex: "none", fontWeight: 800, bgcolor: "#fdecea", color: "#c62828" }} />}
                <IconButton
                  aria-label={`Change match ${row.number}: ${row.team1.name} vs ${row.team2.name}`}
                  aria-haspopup="menu"
                  disabled={saving}
                  onClick={(e) => setMenu({ anchor: e.currentTarget, index })}
                  sx={{ width: 44, height: 44, flex: "none", color: "#56665f" }}
                >
                  <MoreVertRounded />
                </IconButton>
              </Stack>
            );
          })}
          {unplayedCount > 1 && (
            <Button size="small" disabled={saving} onClick={clearUnplayed} sx={{ ...ghostButtonSx, alignSelf: "flex-start" }}>
              Remove all matches not played yet
            </Button>
          )}
        </Stack>
      )}
      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {[
          { text: "Move up", icon: <KeyboardArrowUpRounded />, off: !menu || menu.index === 0, act: (i: number) => move(i, -1) },
          { text: "Move down", icon: <KeyboardArrowDownRounded />, off: !menu || menu.index === rows.length - 1, act: (i: number) => move(i, 1) },
          {
            text: menu && rows[menu.index] && locked(rows[menu.index]) ? "Started or played: can't be removed" : "Remove match",
            icon: <DeleteOutlineRounded />,
            off: !menu || !rows[menu.index] || locked(rows[menu.index]),
            act: remove,
          },
        ].map(({ text, icon, off, act }) => (
          <MenuItem
            key={icon.type === DeleteOutlineRounded ? "remove" : text}
            disabled={off}
            onClick={() => {
              const index = menu?.index;
              setMenu(null);
              if (index !== undefined) act(index);
            }}
            sx={{ minHeight: 48 }}
          >
            <ListItemIcon>{icon}</ListItemIcon>
            {text}
          </MenuItem>
        ))}
      </Menu>
    </Paper>
  );
};

export default FixtureBuilder;
