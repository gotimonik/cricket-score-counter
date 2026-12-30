import React from "react";
import { Alert, Box, Button, ButtonBase, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import { CasinoRounded, CheckCircleRounded, EditRounded, RadioButtonUncheckedRounded } from "@mui/icons-material";
import TournamentService from "../../services/TournamentService";
import type { TournamentRecord, TournamentTeam } from "../../types/tournament";
import { describeKnockouts, isPlayoffMatch, knockoutSize, type KnockoutSize } from "../../utils/playoffs";
import { activeGroups, dealIntoGroups, groupLetterName, MAX_GROUPS } from "../../utils/tournamentGroups";
import { boardButtonSx, ghostButtonSx, pavilionSectionSx } from "../ui/Pavilion";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";
import TeamName from "./TeamName";

type DraftGroup = { id?: string; name: string };
type Draft = { groups: DraftGroup[]; /** Team id → index in `groups`. */ place: Record<string, number>; knockout: KnockoutSize };

interface Props {
  tournament: TournamentRecord;
  teams: TournamentTeam[];
  onSaved: (tournament: TournamentRecord) => void;
  onMessage: (message: { success?: string; error?: string }) => void;
}

const KNOCKOUTS: Array<{ size: KnockoutSize; label: string; hint: string }> = [
  { size: 0, label: "No knockouts", hint: "The points table decides the winner" },
  { size: 2, label: "Final only", hint: "2 teams go through" },
  { size: 3, label: "One semi-final, then the final", hint: "1st goes straight to the final, 2nd plays 3rd" },
  { size: 4, label: "Semi-finals", hint: "4 teams go through" },
  { size: 8, label: "Quarter-finals", hint: "8 teams go through" },
];

const labelSx = { fontSize: 16, fontWeight: 700, color: INK } as const;
const fieldSx = { "& .MuiOutlinedInput-root": { borderRadius: 2, background: "#fff" } } as const;

/** A big button to pick one of a few answers. */
const Choice: React.FC<{ on: boolean; label: string; hint?: string; disabled?: boolean; onClick: () => void }> = ({ on, label, hint, disabled, onClick }) => (
  <ButtonBase
    aria-pressed={on}
    disabled={disabled}
    onClick={onClick}
    sx={{
      minHeight: 56,
      px: 1.5,
      py: 1,
      gap: 1.25,
      justifyContent: "flex-start",
      textAlign: "left",
      fontFamily: "inherit",
      borderRadius: 3,
      border: "2px solid",
      borderColor: on ? "#1b5443" : "#dfe8e4",
      background: on ? "#eaf4ef" : "#fff",
      opacity: disabled ? 0.55 : 1,
      "&:hover": { borderColor: on ? "#1b5443" : "#a9c0b6" },
      "&.Mui-focusVisible": { outline: "3px solid #D9B45A", outlineOffset: 2 },
    }}
  >
    {on ? <CheckCircleRounded sx={{ color: "#1b5443" }} /> : <RadioButtonUncheckedRounded sx={{ color: "#7d8f87" }} />}
    <Box component="span" sx={{ minWidth: 0 }}>
      <Box component="span" sx={{ display: "block", fontSize: 15.5, fontWeight: 700, lineHeight: 1.35, color: INK }}>{label}</Box>
      {hint && <Box component="span" sx={{ display: "block", fontSize: 13.5, lineHeight: 1.35, color: SOFT }}>{hint}</Box>}
    </Box>
  </ButtonBase>
);

/** Organizer: one table or groups, and who goes through to the knockouts. */
const StagesCard: React.FC<Props> = ({ tournament, teams, onSaved, onMessage }) => {
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Order they were added in, so dealing them out gives the same groups every time.
  const inOrder = React.useMemo(() => [...teams].sort((a, b) => (a.id < b.id ? -1 : 1)), [teams]);
  const groups = React.useMemo(() => activeGroups(teams, tournament.groups), [teams, tournament.groups]);
  const placedCount = groups.reduce((n, g) => n + g.teamIds.length, 0);
  const size = knockoutSize(groups.length ? placedCount : teams.length, tournament.knockoutTeams);
  const locked = (tournament.matches ?? []).some((m) => isPlayoffMatch(m) && m.status !== "scheduled");
  const leftOut = groups.length ? teams.filter((t) => !groups.some((g) => g.teamIds.includes(t.id))) : [];
  const maxGroups = Math.min(MAX_GROUPS, Math.floor(teams.length / 2));

  const start = () =>
    setDraft({
      groups: groups.map(({ id, name }) => ({ id, name })),
      place: Object.fromEntries(groups.flatMap((g, i) => g.teamIds.map((id) => [id, i]))),
      knockout: size,
    });

  const deal = (count: number, shuffle = false) =>
    setDraft((d) => {
      if (!d) return d;
      const ids = inOrder.map((t) => t.id);
      if (shuffle) {
        for (let i = ids.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
      }
      return {
        ...d,
        groups: Array.from({ length: count }, (_, i) => d.groups[i] ?? { name: groupLetterName(i) }),
        place: Object.fromEntries(dealIntoGroups(ids, count).flatMap((list, i) => list.map((id) => [id, i]))),
      };
    });

  const count = draft?.groups.length ?? 0;
  const sizes = Array.from({ length: count }, (_, i) => teams.filter((t) => draft?.place[t.id] === i).length);
  const taking = count ? sizes.reduce((a, b) => a + b, 0) : teams.length;
  const names = draft?.groups.map((g) => g.name.trim().toLowerCase()) ?? [];
  const problem = !draft
    ? ""
    : names.some((n) => !n)
      ? "Give every group a name."
      : new Set(names).size < names.length
        ? "Two groups have the same name."
        : sizes.some((n) => n < 2)
          ? "Every group needs at least 2 teams."
          : draft.knockout > taking
            ? `The ${draft.knockout === 8 ? "quarter-finals need" : draft.knockout === 4 ? "semi-finals need" : draft.knockout === 3 ? "semi-final and final need" : "final needs"} ${draft.knockout} teams in the groups.`
            : "";
  const uneven = count > 0 && Math.max(...sizes) - Math.min(...sizes) > 1;

  const save = async () => {
    if (!draft || problem) return;
    setSaving(true);
    try {
      onSaved(
        await TournamentService.updateStages(tournament.id, {
          groups: draft.groups.map((g, i) => ({ ...g, name: g.name.trim(), teamIds: inOrder.filter((t) => draft.place[t.id] === i).map((t) => t.id) })),
          knockoutTeams: draft.knockout,
        }),
      );
      setDraft(null);
      onMessage({ success: count ? "Groups saved. Now check the Schedule." : "Saved." });
    } catch (e) {
      onMessage({ error: e instanceof Error ? e.message : "Couldn't save the groups." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, background: SOFT_SECTION_BACKGROUND }}>
      <Stack direction="row" spacing={1.5} useFlexGap alignItems="center" sx={{ flexWrap: "wrap" }}>
        <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 800, color: INK, lineHeight: 1.3 }}>Groups and knockouts</Typography>
          <Typography sx={{ fontSize: 14.5, color: SOFT }}>
            {groups.length ? `${groups.length} groups, each with its own points table.` : "One points table for all teams."}{" "}
            {describeKnockouts(size, groups.length) || "No knockouts."}
          </Typography>
        </Box>
        {!draft && !locked && (
          <Button startIcon={<EditRounded />} disabled={teams.length < 2} onClick={start} sx={{ ...ghostButtonSx, flex: "none" }}>
            Change
          </Button>
        )}
      </Stack>

      {locked && <Typography sx={{ mt: 1, fontSize: 14, color: SOFT }}>The knockouts have started, so this can't change any more.</Typography>}
      {!draft && leftOut.length > 0 && !locked && (
        <Alert severity="warning" sx={{ mt: 1.5, borderRadius: 3 }}>
          Not in a group yet: {leftOut.map((t) => t.name).join(", ")}. Tap Change to add {leftOut.length === 1 ? "it" : "them"}.
        </Alert>
      )}

      {!draft && groups.length > 0 && (
        <Box sx={{ mt: 2, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", md: `repeat(${Math.min(4, groups.length)}, minmax(0, 1fr))` }, gap: 1.5 }}>
          {groups.map((g) => (
            <Box key={g.id} sx={{ ...softCardSx, p: 2 }}>
              <Typography component="h3" sx={{ ...labelSx, mb: 0.5, overflowWrap: "anywhere" }}>{g.name}</Typography>
              {inOrder.filter((t) => g.teamIds.includes(t.id)).map((t) => (
                <Typography key={t.id} sx={{ fontSize: 15, lineHeight: 1.6, py: 0.25, color: INK, overflowWrap: "anywhere" }}><TeamName id={t.id} name={t.name} /></Typography>
              ))}
            </Box>
          ))}
        </Box>
      )}

      {draft && (
        <Stack spacing={2} sx={{ mt: 2 }}>
          <Box role="group" aria-labelledby="stages-tables" sx={{ ...softCardSx, p: { xs: 2, sm: 2.5 } }}>
            <Typography id="stages-tables" component="h3" sx={labelSx}>How do the teams play first?</Typography>
            <Box sx={{ mt: 1.25, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1 }}>
              <Choice on={count === 0} label="All together" hint="One points table" onClick={() => setDraft({ ...draft, groups: [], place: {} })} />
              <Choice
                on={count > 0}
                label="In groups"
                hint={maxGroups < 2 ? "Needs at least 4 teams" : "Teams play the others in their group"}
                disabled={maxGroups < 2}
                onClick={() => count === 0 && deal(teams.length >= 12 ? Math.min(4, maxGroups) : 2)}
              />
            </Box>

            {count > 0 && (
              <>
                <Stack direction="row" spacing={1} useFlexGap alignItems="center" sx={{ mt: 2, flexWrap: "wrap" }}>
                  <TextField
                    select
                    size="small"
                    label="Number of groups"
                    value={count}
                    onChange={(e) => deal(Number(e.target.value))}
                    sx={{ ...fieldSx, width: 170 }}
                  >
                    {Array.from({ length: Math.max(count, maxGroups) - 1 }, (_, i) => i + 2).map((n) => (
                      <MenuItem key={n} value={n}>{n} groups</MenuItem>
                    ))}
                  </TextField>
                  <Button startIcon={<CasinoRounded />} onClick={() => deal(count, true)} sx={ghostButtonSx}>Random draw</Button>
                </Stack>
                <Box sx={{ mt: 2, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: `repeat(${Math.min(4, count)}, minmax(0, 1fr))` }, gap: 1 }}>
                  {draft.groups.map((g, i) => (
                    <TextField
                      key={i}
                      size="small"
                      label={`Name of group ${i + 1}`}
                      value={g.name}
                      inputProps={{ maxLength: 30 }}
                      helperText={`${sizes[i]} ${sizes[i] === 1 ? "team" : "teams"}`}
                      onChange={(e) => setDraft({ ...draft, groups: draft.groups.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
                      sx={fieldSx}
                    />
                  ))}
                </Box>
                <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 1.5, p: 0 }}>
                  {inOrder.map((t) => (
                    <Stack component="li" key={t.id} direction="row" spacing={1.5} alignItems="center" sx={{ py: 0.75, borderTop: "1px solid #edf2ef" }}>
                      <Typography sx={{ flex: 1, minWidth: 0, fontSize: 15.5, fontWeight: 600, color: INK, overflowWrap: "anywhere" }}><TeamName id={t.id} name={t.name} /></Typography>
                      <TextField
                        select
                        size="small"
                        value={draft.place[t.id] ?? -1}
                        onChange={(e) => {
                          const place = { ...draft.place };
                          if (Number(e.target.value) < 0) delete place[t.id];
                          else place[t.id] = Number(e.target.value);
                          setDraft({ ...draft, place });
                        }}
                        SelectProps={{ SelectDisplayProps: { "aria-label": `Group of ${t.name}` } as React.HTMLAttributes<HTMLDivElement>, sx: { "& .MuiSelect-select": { whiteSpace: "normal" } } }}
                        sx={{ ...fieldSx, flex: "none", width: { xs: 140, sm: 200 } }}
                      >
                        <MenuItem value={-1}>No group</MenuItem>
                        {draft.groups.map((g, i) => (
                          <MenuItem key={i} value={i} sx={{ whiteSpace: "normal" }}>{g.name.trim() || `Group ${i + 1}`}</MenuItem>
                        ))}
                      </TextField>
                    </Stack>
                  ))}
                </Box>
                {uneven && (
                  <Typography sx={{ mt: 1, fontSize: 14, color: "#6b4a00" }}>The groups are uneven: teams in bigger groups play more matches and can get more points.</Typography>
                )}
              </>
            )}
          </Box>

          <Box role="group" aria-labelledby="stages-knockouts" sx={{ ...softCardSx, p: { xs: 2, sm: 2.5 } }}>
            <Typography id="stages-knockouts" component="h3" sx={labelSx}>What comes after that?</Typography>
            <Box sx={{ mt: 1.25, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1 }}>
              {KNOCKOUTS.map(({ size: n, label, hint }) => (
                <Choice
                  key={n}
                  on={draft.knockout === n}
                  label={label}
                  hint={n > taking ? `Needs at least ${n} teams` : hint}
                  disabled={n > taking && draft.knockout !== n}
                  onClick={() => setDraft({ ...draft, knockout: n })}
                />
              ))}
            </Box>
            {draft.knockout > 0 && !problem && (
              <Typography sx={{ mt: 1.5, fontSize: 14.5, lineHeight: 1.45, color: INK }}>{describeKnockouts(draft.knockout, count)}</Typography>
            )}
          </Box>

          {problem && <Typography role="status" sx={{ fontSize: 14.5, fontWeight: 600, color: "#b42318" }}>{problem}</Typography>}
          <Stack direction="row" spacing={1}>
            <Button data-ga-click="stages_save" variant="contained" disabled={saving || Boolean(problem)} onClick={save} sx={boardButtonSx}>{saving ? "Saving…" : "Save"}</Button>
            <Button disabled={saving} onClick={() => setDraft(null)} sx={ghostButtonSx}>Cancel</Button>
          </Stack>
        </Stack>
      )}
    </Paper>
  );
};

export default StagesCard;
