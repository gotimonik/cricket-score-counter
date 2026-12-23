import React from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  AddRounded,
  AutoFixHighRounded,
  CalendarMonthRounded,
  DeleteOutlineRounded,
  KeyboardArrowDownRounded,
  KeyboardArrowUpRounded,
} from "@mui/icons-material";
import type { TournamentRecord, TournamentTeam } from "../../types/tournament";
import { TournamentService } from "../../services/TournamentService";
import { buildLeagueSchedule, buildTournamentSchedule, fixtureKey, matchFixtures } from "../../utils/fixtureSchedule";
import { isPlayoffMatch } from "../../utils/playoffs";
import { activeGroups } from "../../utils/tournamentGroups";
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
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.2} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" sx={{ mb: 1.5 }}>
        <Stack direction="row" spacing={1.2} alignItems="center">
          <CalendarMonthRounded sx={{ color: "#D9B45A" }} />
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 900, color: "#0F2E25", lineHeight: 1.2 }}>
              Schedule
              <Chip size="small" label={`${rows.length} matches`} sx={{ ml: 1, fontWeight: 900, bgcolor: "rgba(27,84,67,0.12)", color: "#1b5443" }} />
            </Typography>
            <Typography sx={{ color: "#55665f", fontWeight: 600, fontSize: 14 }}>
              Add fixtures yourself, or let the app add one match between every pair of teams{groups.length ? " in each group" : ""}.
            </Typography>
          </Box>
        </Stack>
        <Button
          variant="contained"
          startIcon={<AutoFixHighRounded />}
          disabled={saving || teams.length < 2}
          onClick={() => void autoSchedule()}
          sx={goldButtonSx}
        >
          Auto schedule
        </Button>
      </Stack>

      {teams.length < 2 ? (
        <Alert severity="info">Make at least two teams to schedule matches.</Alert>
      ) : (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 1.5 }}>
          <TextField select size="small" label="Team 1" value={team1Id} onChange={(e) => setTeam1Id(e.target.value)} sx={{ ...fieldSx, flex: 1 }}>
            {teams.map((t) => (
              <MenuItem key={t.id} value={t.id}>
                {t.name}
              </MenuItem>
            ))}
          </TextField>
          <Typography sx={{ alignSelf: "center", fontWeight: 900, color: "#6b7a74" }}>vs</Typography>
          <TextField select size="small" label="Team 2" value={team2Id} onChange={(e) => setTeam2Id(e.target.value)} sx={{ ...fieldSx, flex: 1 }}>
            {team2Options.map((t) => (
              <MenuItem key={t.id} value={t.id}>
                {t.name}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            disabled={saving || !team1Id || !team2Id || team1Id === team2Id}
            onClick={() => void addFixture()}
            sx={boardButtonSx}
          >
            Add fixture
          </Button>
        </Stack>
      )}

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
            No fixtures yet. Add one above, or tap Auto schedule to add a match between every pair of teams.
          </Alert>
        )
      ) : (
        <Stack spacing={0.75}>
          {rows.map((row, index) => {
            const isLocked = locked(row);
            const status = row.match?.status;
            return (
              <Stack
                key={row.key}
                direction="row"
                alignItems="center"
                spacing={1}
                sx={{ ...softCardSx, borderRadius: 3, p: 1, pl: 1.5 }}
              >
                <Typography sx={{ fontWeight: 700, color: "#56665f", fontSize: 13, width: 78, flex: "none", overflowWrap: "anywhere" }}>
                  Match {row.number}
                  {row.group && <Box component="span" sx={{ display: "block", fontWeight: 500 }}>{row.group}</Box>}
                </Typography>
                <Typography sx={{ fontWeight: 800, color: "#0F2E25", flex: 1, minWidth: 0, whiteSpace: "normal", overflowWrap: "break-word" }}>
                  {row.team1.name} <Box component="span" sx={{ color: "#8a94a6", fontWeight: 700 }}>vs</Box> {row.team2.name}
                </Typography>
                {status === "completed" && <Chip size="small" label="Played" sx={{ fontWeight: 800, bgcolor: "rgba(11,127,97,0.12)", color: "#0b7f61" }} />}
                {status === "in_progress" && <Chip size="small" label="Live" sx={{ fontWeight: 800, bgcolor: "#fdecea", color: "#c62828" }} />}
                <Stack direction="row" sx={{ flex: "none" }}>
                  <IconButton size="small" aria-label="Move up" disabled={saving || index === 0} onClick={() => move(index, -1)}>
                    <KeyboardArrowUpRounded fontSize="small" />
                  </IconButton>
                  <IconButton size="small" aria-label="Move down" disabled={saving || index === rows.length - 1} onClick={() => move(index, 1)}>
                    <KeyboardArrowDownRounded fontSize="small" />
                  </IconButton>
                  <Tooltip title={isLocked ? "Started or played: can't be removed" : "Remove"}>
                    <span>
                      <IconButton size="small" aria-label="Remove fixture" disabled={saving || isLocked} onClick={() => remove(index)}>
                        <DeleteOutlineRounded fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
              </Stack>
            );
          })}
          {unplayedCount > 1 && (
            <Button size="small" disabled={saving} onClick={clearUnplayed} sx={{ ...ghostButtonSx, alignSelf: "flex-start" }}>
              Clear fixtures not yet played
            </Button>
          )}
        </Stack>
      )}
    </Paper>
  );
};

export default FixtureBuilder;
