import React from "react";
import { Box, Button, Collapse, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { ExpandMoreRounded } from "@mui/icons-material";
import { formatOvers } from "../../utils/matchStats";
import type { KnockoutSize } from "../../utils/playoffs";
import {
  mostBallsToChase,
  mostToConcede,
  netRunRate,
  teamChances,
  winsNeeded,
  type Pairing,
  type RateFigures,
  type TeamChance,
  type WinsOutcome,
} from "../../utils/qualification";
import type { TournamentGroup } from "../../utils/tournamentGroups";
import { ghostButtonSx } from "../ui/Pavilion";
import { INK, SOFT, softCardSx } from "./softCard";
import TeamName from "./TeamName";

export type QualificationRow = { teamId: string; teamName: string; points: number; won: number } & Partial<RateFigures>;

interface Props {
  /** In points-table order. */
  rows: QualificationRow[];
  /** League matches without a result yet, in playing order. */
  left: Pairing[];
  size: KnockoutSize;
  groups: TournamentGroup[];
  /** Legal balls in a full innings. */
  matchBalls: number;
}

const CHANCE: Record<TeamChance, { label: string; color: string; background: string }> = {
  through: { label: "Through", color: "#0b6f55", background: "#e3f3ec" },
  open: { label: "Still possible", color: "#6b4a00", background: "#fdf3da" },
  out: { label: "Out", color: "#5a6963", background: "#eef1f0" },
};
const OUTCOME: Record<WinsOutcome, string> = {
  through: "Goes through, whatever the others do.",
  nrr: "Goes through, or is level on points and wins. Then net run rate decides.",
  others: "Can go through, but needs help from other results.",
  "others-nrr": "Can go through only with help from other results and a better net run rate.",
  out: "Out.",
};

const selectSx = { "& .MuiOutlinedInput-root": { borderRadius: 2, background: "#fff" }, "& .MuiSelect-select": { whiteSpace: "normal" } } as const;
const headSx = { fontSize: 16, fontWeight: 700, color: INK } as const;
const signed = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(3)}`;
const figuresOf = (row?: QualificationRow): RateFigures | null =>
  row && row.runsFor !== undefined && row.ballsFaced !== undefined && row.runsAgainst !== undefined && row.ballsBowled !== undefined
    ? { runsFor: row.runsFor, ballsFaced: row.ballsFaced, runsAgainst: row.runsAgainst, ballsBowled: row.ballsBowled }
    : null;

/** Win by how much, or chase how fast, to pass another team on net run rate. */
const RateHelper: React.FC<{ me: QualificationRow; rows: QualificationRow[]; opponents: QualificationRow[]; rivals: QualificationRow[]; balls: number }> = ({ me, rows, opponents, rivals, balls }) => {
  const [opponentId, setOpponentId] = React.useState(opponents[0]?.teamId ?? "");
  const [rivalId, setRivalId] = React.useState(() => {
    // The team just above in the table, or else the one just below.
    const at = (id: string) => rows.findIndex((r) => r.teamId === id);
    const above = rivals.filter((r) => at(r.teamId) < at(me.teamId));
    return (above[above.length - 1] ?? rivals[0])?.teamId ?? "";
  });
  const [first, setFirst] = React.useState(true);
  const [runs, setRuns] = React.useState("");
  const mine = figuresOf(me);
  const rivalRow = rows.find((r) => r.teamId === rivalId);
  const opponent = rows.find((r) => r.teamId === opponentId);
  const rival = figuresOf(rivalRow);
  if (!mine || !rival || !rivalRow || !opponent) return null;

  const score = /^\d{1,3}$/.test(runs.trim()) ? Number(runs) : null;
  const ask = { me: mine, rival, rivalIsOpponent: rivalId === opponentId, balls };
  let answer = "";
  if (score !== null && first) {
    const most = score > 0 ? mostToConcede(ask, score) : null;
    answer = most === null
      ? `No win with ${score} is big enough to pass ${rivalRow.teamName}.`
      : most === score - 1
        ? `Any win is enough to pass ${rivalRow.teamName}.`
        : `Keep ${opponent.teamName} to ${most} or fewer: a win by ${score - most} runs or more.`;
  } else if (score !== null) {
    const used = mostBallsToChase(ask, score);
    answer = used === null
      ? `No win chasing ${score + 1} is quick enough to pass ${rivalRow.teamName}.`
      : used === balls
        ? `Any win is enough to pass ${rivalRow.teamName}.`
        : `Make the ${score + 1} runs in ${formatOvers(used)} overs or fewer.`;
  }

  return (
    <Box sx={{ mt: 2.5, pt: 2, borderTop: "1px solid #edf2ef" }}>
      <Typography component="h4" sx={headSx}>Net run rate</Typography>
      <Typography sx={{ mb: 1.5, fontSize: 14, lineHeight: 1.5, color: SOFT }}>
        What does {me.teamName} need in one match to pass a team? Now: {me.teamName} {signed(netRunRate(mine))}, {rivalRow.teamName} {signed(netRunRate(rival))}.
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.5 }}>
        <TextField select size="small" label="Team to pass" value={rivalId} onChange={(e) => setRivalId(e.target.value)} sx={selectSx}>
          {rivals.map((r) => <MenuItem key={r.teamId} value={r.teamId} sx={{ whiteSpace: "normal" }}><TeamName id={r.teamId} name={r.teamName} /></MenuItem>)}
        </TextField>
        <TextField select size="small" label="Match against" value={opponentId} onChange={(e) => setOpponentId(e.target.value)} sx={selectSx}>
          {opponents.map((r) => <MenuItem key={r.teamId} value={r.teamId} sx={{ whiteSpace: "normal" }}><TeamName id={r.teamId} name={r.teamName} /></MenuItem>)}
        </TextField>
        <TextField select size="small" label="Batting order" value={first ? "first" : "second"} onChange={(e) => setFirst(e.target.value === "first")} sx={selectSx}>
          <MenuItem value="first" sx={{ whiteSpace: "normal" }}>{me.teamName} bats first</MenuItem>
          <MenuItem value="second" sx={{ whiteSpace: "normal" }}>{opponent.teamName} bats first</MenuItem>
        </TextField>
        <TextField
          size="small"
          label="First innings runs"
          value={runs}
          onChange={(e) => setRuns(e.target.value.replace(/\D/g, "").slice(0, 3))}
          inputProps={{ inputMode: "numeric" }}
          InputLabelProps={{ shrink: true }}
          sx={selectSx}
        />
      </Box>
      <Typography role="status" sx={{ mt: 1.5, minHeight: 24, fontSize: 16, lineHeight: 1.45, fontWeight: 700, color: "#0b6f55", overflowWrap: "anywhere" }}>{answer}</Typography>
      <Typography sx={{ fontSize: 13.5, lineHeight: 1.5, color: SOFT }}>
        For {balls / 6}-over innings. A side that is all out counts as using all its overs.{ask.rivalIsOpponent ? "" : ` ${rivalRow.teamName}'s own matches can still move its rate.`}
      </Typography>
    </Box>
  );
};

/** "Who can still go through?": every team's chance, and what one team needs. */
const QualificationCard: React.FC<Props> = ({ rows, left, size, groups, matchBalls }) => {
  const [open, setOpen] = React.useState(false);
  const [picked, setPicked] = React.useState("");
  const inTables = React.useMemo(() => (groups.length ? rows.filter((r) => groups.some((g) => g.teamIds.includes(r.teamId))) : rows), [rows, groups]);
  const chances = React.useMemo(() => (open ? teamChances(inTables, left, size, groups) : null), [open, inTables, left, size, groups]);
  // Starts with the first team that isn't decided yet.
  const teamId = (inTables.find((r) => r.teamId === picked) ?? inTables.find((r) => chances?.get(r.teamId) === "open") ?? inTables[0])?.teamId ?? "";
  const me = inTables.find((r) => r.teamId === teamId);
  const needs = React.useMemo(() => (open && chances ? winsNeeded(inTables, left, size, groups, teamId) : null), [open, chances, inTables, left, size, groups, teamId]);
  if (!size || !left.length || inTables.length <= size) return null;

  const opponentIds = left.flatMap((m) => (m.team1Id === teamId ? [m.team2Id] : m.team2Id === teamId ? [m.team1Id] : []));
  const opponents = rows.filter((r) => opponentIds.includes(r.teamId)).sort((a, b) => opponentIds.indexOf(a.teamId) - opponentIds.indexOf(b.teamId));
  const group = groups.find((g) => g.teamIds.includes(teamId));
  // Uneven groups compare teams across groups too.
  const rivals = inTables.filter((r) => r.teamId !== teamId && (!group || size % groups.length > 0 || group.teamIds.includes(r.teamId)));

  return (
    <Box sx={{ ...softCardSx, p: { xs: 2, sm: 2.5 } }}>
      <Stack direction="row" spacing={1.5} useFlexGap alignItems="center" sx={{ flexWrap: "wrap" }}>
        <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
          <Typography component="h3" sx={{ fontSize: 17, fontWeight: 800, color: INK }}>Who can still go through?</Typography>
          <Typography sx={{ fontSize: 14.5, lineHeight: 1.45, color: SOFT }}>
            {left.length} {left.length === 1 ? "match" : "matches"} left before the knockouts. See what each team needs.
          </Typography>
        </Box>
        <Button
          data-ga-click="qualification_open"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          endIcon={<ExpandMoreRounded sx={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />}
          sx={{ ...ghostButtonSx, flex: "none" }}
        >
          {open ? "Close" : "Work it out"}
        </Button>
      </Stack>
      <Collapse in={open} unmountOnExit>
        {!chances ? (
          <Typography sx={{ mt: 2, fontSize: 15, lineHeight: 1.5, color: INK }}>It's too early to say: too many matches are left. Come back when a few more are played.</Typography>
        ) : (
          <Box sx={{ mt: 2 }}>
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {(groups.length ? groups : [{ id: "", name: "", teamIds: inTables.map((r) => r.teamId) }]).map((g) => (
                <Box component="li" key={g.id} sx={{ mb: 1.5 }}>
                  {g.name && <Typography sx={{ fontSize: 14, fontWeight: 700, color: SOFT, overflowWrap: "anywhere" }}>{g.name}</Typography>}
                  <Box component="ul" aria-label={g.name || "Teams"} sx={{ listStyle: "none", m: 0, p: 0 }}>
                    {inTables.filter((r) => g.teamIds.includes(r.teamId)).map((r) => {
                      const chance = CHANCE[chances.get(r.teamId) ?? "open"];
                      return (
                        <Stack component="li" key={r.teamId} direction="row" alignItems="center" spacing={1.5} sx={{ py: 0.75, borderTop: "1px solid #edf2ef" }}>
                          <Typography sx={{ flex: 1, minWidth: 0, fontSize: 15.5, fontWeight: 600, color: INK, overflowWrap: "anywhere" }}><TeamName id={r.teamId} name={r.teamName} /></Typography>
                          <Typography sx={{ flex: "none", fontSize: 14, color: SOFT }}>{r.points} pts</Typography>
                          <Box component="span" sx={{ flex: "none", minWidth: 104, textAlign: "center", px: 1.25, py: 0.4, borderRadius: 99, fontSize: 13.5, fontWeight: 700, color: chance.color, background: chance.background }}>{chance.label}</Box>
                        </Stack>
                      );
                    })}
                  </Box>
                </Box>
              ))}
            </Box>

            <TextField select fullWidth size="small" label="What does this team need?" value={teamId} onChange={(e) => setPicked(e.target.value)} sx={{ ...selectSx, mt: 1.5 }}>
              {inTables.map((r) => <MenuItem key={r.teamId} value={r.teamId} sx={{ whiteSpace: "normal" }}><TeamName id={r.teamId} name={r.teamName} /></MenuItem>)}
            </TextField>
            {me && (
              <Box sx={{ mt: 1.5 }}>
                {chances.get(teamId) === "through" ? (
                  <Typography sx={{ fontSize: 15.5, lineHeight: 1.5, fontWeight: 600, color: "#0b6f55" }}>{me.teamName} is through already.</Typography>
                ) : chances.get(teamId) === "out" ? (
                  <Typography sx={{ fontSize: 15.5, lineHeight: 1.5, color: INK }}>{me.teamName} can't go through any more.</Typography>
                ) : !needs ? (
                  <Typography sx={{ fontSize: 15, color: INK }}>Too many matches are left to say.</Typography>
                ) : (
                  <Box component="dl" sx={{ m: 0 }}>
                    {needs.map(({ wins, outcome }) => (
                      <Box key={wins} sx={{ py: 1, borderTop: "1px solid #edf2ef" }}>
                        <Typography component="dt" sx={{ fontSize: 15.5, fontWeight: 700, color: INK }}>
                          {opponents.length === 0 ? "No matches left" : wins === 0 ? (opponentIds.length === 1 ? "Lose the last match" : `Lose all ${opponentIds.length} matches`) : opponentIds.length === 1 ? "Win the last match" : wins === opponentIds.length ? `Win all ${wins} matches` : `Win ${wins} of ${opponentIds.length}`}
                        </Typography>
                        <Typography component="dd" sx={{ m: 0, fontSize: 15, lineHeight: 1.45, color: SOFT }}>{OUTCOME[outcome]}</Typography>
                      </Box>
                    ))}
                    {opponents.length > 0 && <Typography sx={{ fontSize: 13.5, color: SOFT }}>A tie or no result gives one point.</Typography>}
                  </Box>
                )}
                {chances.get(teamId) === "open" && opponents.length > 0 && rivals.length > 0 && (
                  <RateHelper key={teamId} me={me} rows={rows} opponents={opponents} rivals={rivals} balls={matchBalls} />
                )}
              </Box>
            )}
          </Box>
        )}
      </Collapse>
    </Box>
  );
};

export default QualificationCard;
