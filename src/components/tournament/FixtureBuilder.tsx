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
  Menu,
  MenuItem,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  AddRounded,
  AutoFixHighRounded,
  CalendarMonthRounded,
  DeleteOutlineRounded,
  DragIndicatorRounded,
  KeyboardArrowDownRounded,
  KeyboardArrowUpRounded,
  MoreVertRounded,
  SwapHorizRounded,
  VerticalAlignBottomRounded,
  VerticalAlignTopRounded,
} from "@mui/icons-material";
import type { TournamentRecord, TournamentTeam } from "../../types/tournament";
import { TournamentService } from "../../services/TournamentService";
import { buildLeagueSchedule, buildTournamentSchedule, fixtureKey, matchFixtures } from "../../utils/fixtureSchedule";
import { isPlayoffMatch } from "../../utils/playoffs";
import { activeGroups } from "../../utils/tournamentGroups";
import { moveItem, useDragSort } from "../../hooks/useDragSort";
import MatchTeams from "./MatchTeams";
import SwitchTeamsButton from "./SwitchTeamsButton";
import TeamSelect from "./TeamSelect";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";
import { boardButtonSx, ghostButtonSx, goldButtonSx, pavilionSectionSx } from "../ui/Pavilion";

/**
 * The league schedule: fixtures the organizer adds one by one, and
 * "Auto schedule", which adds every pairing not in the list yet so each team
 * plays every other team once. Fixtures that have started or finished are
 * locked. Older tournaments (automatic round-robin) can switch to this.
 */

type Draft = { id?: string; team1Id: string; team2Id: string };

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
  const savedRows = React.useMemo(() => {
    const schedule = buildTournamentSchedule(teams, tournament);
    const league = (tournament.matches ?? [])
      .filter((m) => !isPlayoffMatch(m))
      .sort((a, b) => (a.startedAt || a.createdAt).localeCompare(b.startedAt || b.createdAt));
    const played = matchFixtures(schedule, league);
    return schedule.map((f) => ({ ...f, match: played.get(f.key) }));
  }, [teams, tournament]);
  /** The new order (places in `savedRows`) while it is being saved, so a dropped match stays where it was put. */
  const [moved, setMoved] = React.useState<number[] | null>(null);
  const rows = moved && moved.length === savedRows.length ? moved.map((i) => savedRows[i]) : savedRows;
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

  const move = async (from: number, to: number) => {
    if (to < 0 || to >= current.length || to === from) return;
    setMoved(moveItem(savedRows.map((_, i) => i), from, to));
    await save(moveItem(current, from, to), `Order saved: ${rows[from].team1.name} vs ${rows[from].team2.name} is now match ${to + 1}.`);
    setMoved(null);
  };
  const sort = useDragSort({ disabled: saving, onMove: (from, to) => void move(from, to) });

  /** A vs B becomes B vs A. */
  const switchTeams = (index: number) => {
    const { team1, team2 } = rows[index];
    void save(
      current.map((f, i) => (i === index ? { ...f, team1Id: f.team2Id, team2Id: f.team1Id } : f)),
      `Match ${index + 1} is now ${team2.name} vs ${team1.name}.`,
    );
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

  // What can be done with the match whose menu is open.
  const at = menu?.index ?? 0;
  const open = rows[at];
  const fixed = !open || locked(open);
  const last = rows.length - 1;
  const menuItems: Array<{ text: string; detail?: string; icon: React.ReactElement; off?: boolean; danger?: boolean; act: (index: number) => void }> = [
    ...(fixed ? [] : [{ text: "Switch teams", detail: `${open.team2.name} vs ${open.team1.name}`, icon: <SwapHorizRounded />, act: switchTeams }]),
    { text: "Move up", icon: <KeyboardArrowUpRounded />, off: at === 0, act: (i) => void move(i, i - 1) },
    { text: "Move down", icon: <KeyboardArrowDownRounded />, off: at === last, act: (i) => void move(i, i + 1) },
    ...(at > 1 ? [{ text: "Make it the first match", icon: <VerticalAlignTopRounded />, act: (i: number) => void move(i, 0) }] : []),
    ...(at < last - 1 ? [{ text: "Make it the last match", icon: <VerticalAlignBottomRounded />, act: (i: number) => void move(i, last) }] : []),
    { text: fixed ? "Started or played: can't be removed" : "Remove match", icon: <DeleteOutlineRounded />, off: fixed, danger: true, act: remove },
  ];

  const team2Options = teams.filter((t) => t.id !== team1Id);
  const unplayedCount = rows.filter((r) => !locked(r)).length;

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, background: SOFT_SECTION_BACKGROUND }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" sx={{ mb: 1.5 }}>
      <Stack direction="row" spacing={1.2} alignItems="flex-start" sx={{ minWidth: 0 }}>
        <CalendarMonthRounded aria-hidden sx={{ color: "#D9B45A", mt: 0.25 }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 900, color: "#0F2E25", lineHeight: 1.25 }}>Schedule</Typography>
          <Typography sx={{ color: "#55665f", fontWeight: 500, fontSize: 14.5, lineHeight: 1.45 }}>
            {rows.length === 0 ? "No matches yet." : `${rows.length} ${rows.length === 1 ? "match" : "matches"}, in playing order.${rows.length > 1 ? " Drag a match by its dots to move it." : ""}`}
          </Typography>
        </Box>
      </Stack>
      {teams.length >= 2 && (
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1, flex: "none" }}>
            <Button startIcon={<AddRounded />} disabled={saving} onClick={() => setAdding(true)} sx={{ ...goldButtonSx, px: 1, minHeight: { xs: 42, sm: 48 } }}>
              Add match
            </Button>
            <Button startIcon={<AutoFixHighRounded />} disabled={saving} onClick={() => void autoSchedule()} sx={{ ...ghostButtonSx, px: 1, minHeight: { xs: 42, sm: 48 } }}>
              Auto schedule
            </Button>
          </Box>
      )}
      </Stack>
      {teams.length < 2 && <Alert severity="info">Make at least two teams to schedule matches.</Alert>}

      <Dialog open={adding} onClose={() => !saving && setAdding(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add a match</DialogTitle>
        <DialogContent>
          <Stack spacing={1.25} sx={{ pt: 1.5 }}>
            <TeamSelect
              label="First team"
              teams={teams}
              value={team1Id}
              onChange={(id) => {
                setTeam1Id(id);
                if (id === team2Id) setTeam2Id("");
              }}
            />
            <SwitchTeamsButton
              disabled={saving || (!team1Id && !team2Id)}
              onClick={() => {
                setTeam1Id(team2Id);
                setTeam2Id(team1Id);
              }}
            />
            <TeamSelect label="Second team" teams={team2Options} value={team2Id} onChange={setTeam2Id} />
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
            Add your first match, or let Auto schedule add one match between every pair of teams{groups.length ? " in each group" : ""}.
          </Alert>
        )
      ) : (
        <Stack spacing={0.75}>
          <Stack ref={sort.listRef} spacing={0.75} sx={sort.dragging ? { userSelect: "none" } : undefined}>
          {rows.map((row, index) => {
            const status = row.match?.status;
            return (
              <Stack key={row.key} data-sort-item="" direction="row" alignItems="center" spacing={0.5} style={sort.itemStyle(index)} sx={{ ...softCardSx, borderRadius: 3, py: 0.5, minHeight: 54, pl: rows.length > 1 ? 0.5 : 1, pr: 0.5 }}>
                {rows.length > 1 && (
                  <Box
                    component="button"
                    type="button"
                    aria-label={`Move match ${index + 1}: ${row.team1.name} vs ${row.team2.name}. Drag it, or use the arrow keys.`}
                    disabled={saving}
                    {...sort.handleProps(index, rows.length)}
                    sx={{ width: 40, alignSelf: "stretch", minHeight: 48, flex: "none", p: 0, border: 0, borderRadius: 2, background: "none", display: "grid", placeItems: "center", color: "#7d8f87", cursor: sort.dragging ? "grabbing" : "grab", touchAction: "none", "&:hover": { background: "#eff5f2", color: "#0F2E25" }, "&:focus-visible": { outline: "3px solid #D9B45A" }, "&:disabled": { opacity: 0.45, cursor: "default" } }}
                  >
                    <DragIndicatorRounded />
                  </Box>
                )}
                <MatchTeams team1={row.team1} team2={row.team2} number={index + 1} note={row.group || undefined} />
                {status === "completed" && <Chip size="small" label="Played" sx={{ flex: "none", fontWeight: 800, bgcolor: "rgba(11,127,97,0.12)", color: "#0b7f61" }} />}
                {status === "in_progress" && <Chip size="small" label="Live" sx={{ flex: "none", fontWeight: 800, bgcolor: "#fdecea", color: "#c62828" }} />}
                <IconButton
                  aria-label={`Change match ${index + 1}: ${row.team1.name} vs ${row.team2.name}`}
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
          </Stack>
          {unplayedCount > 1 && (
            <Button size="small" disabled={saving} onClick={clearUnplayed} sx={{ ...ghostButtonSx, alignSelf: "flex-start" }}>
              Remove all matches not played yet
            </Button>
          )}
        </Stack>
      )}
      <Menu
        anchorEl={menu?.anchor}
        open={Boolean(menu)}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        PaperProps={{ sx: { width: 300, maxWidth: "calc(100vw - 32px)", borderRadius: "16px !important", border: "1px solid rgba(15,46,37,0.1)", background: "#fff !important", boxShadow: "0 18px 48px rgba(6,24,18,0.26) !important" } }}
        MenuListProps={{ "aria-label": menu ? `Match ${menu.index + 1}` : undefined, sx: { p: 0.75 } }}
      >
        {menuItems.map(({ text, detail, icon, off, danger, act }) => (
          <MenuItem
            key={text}
            disabled={off}
            onClick={() => {
              const index = menu?.index;
              setMenu(null);
              if (index !== undefined) act(index);
            }}
            sx={{
              minHeight: 52,
              px: 1,
              py: 0.75,
              gap: 1.25,
              borderRadius: 2.5,
              whiteSpace: "normal",
              color: danger ? "#b3261e" : INK,
              "&:hover, &.Mui-focusVisible": { background: danger ? "#fdeeec" : "#eff5f2" },
              ...(danger && { mt: 1.5, position: "relative", overflow: "visible", "&::before": { content: '""', position: "absolute", top: -7, left: 4, right: 4, height: "1px", background: "rgba(15,46,37,0.12)" } }),
            }}
          >
            <Box aria-hidden sx={{ width: 36, height: 36, flex: "none", borderRadius: 2.5, display: "grid", placeItems: "center", background: danger ? "#fbe3e0" : "#e3efe9", color: danger ? "#b3261e" : "#1b5443", "& svg": { fontSize: 21 } }}>
              {icon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3, color: "inherit" }}>{text}</Typography>
              {detail && <Typography sx={{ mt: 0.25, fontWeight: 500, fontSize: 13, lineHeight: 1.35, color: SOFT, overflowWrap: "anywhere" }}>{detail}</Typography>}
            </Box>
          </MenuItem>
        ))}
      </Menu>
    </Paper>
  );
};

export default FixtureBuilder;
