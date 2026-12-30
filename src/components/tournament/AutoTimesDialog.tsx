import React from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, TextField, Typography } from "@mui/material";
import { dayText, endText, guessMatchMinutes, planTimes, spreadMatches, timeText, tournamentDayCount, type DayPlan, type MatchSlot } from "../../utils/matchSlots";
import { boardButtonSx, ghostButtonSx } from "../ui/Pavilion";
import { INK, SOFT, softCardSx } from "./softCard";
import { selectProps, TimeFields } from "./SlotFields";

interface Props {
  dates: { startDate?: string; endDate?: string };
  overs?: number;
  /** Matches that haven't started, with the knockouts. */
  matches: number;
  /** "the semi-final and the final": the last ones of `matches`. */
  knockouts?: string;
  /** Some have a day or time already. */
  replaces: boolean;
  saving: boolean;
  /** Days and times in playing order; matches past the end get none. */
  onSave: (slots: MatchSlot[]) => void;
  onClose: () => void;
}

const wholeNumber = (text: string, min: number, max: number): number | null => {
  const n = Number(text);
  return text.trim() && Number.isInteger(n) && n >= min && n <= max ? n : null;
};

/** Times for the whole schedule from the first start, how long a match takes and the break after it. */
const AutoTimesDialog: React.FC<Props> = ({ dates, overs, matches, knockouts, replaces, saving, onSave, onClose }) => {
  const dayCount = tournamentDayCount(dates);
  const [days, setDays] = React.useState<DayPlan[]>(() => spreadMatches(matches, dayCount).map((n) => ({ start: "09:00", matches: n })));
  const [length, setLength] = React.useState(String(guessMatchMinutes(overs)));
  const [pause, setPause] = React.useState("10");
  const matchMinutes = wholeNumber(length, 5, 900);
  const breakMinutes = wholeNumber(pause, 0, 600);
  const plan = matchMinutes !== null && breakMinutes !== null ? planTimes(days, matchMinutes, breakMinutes) : null;
  const placed = days.reduce((n, d) => n + d.matches, 0);

  /** The first day's start goes for the other days too, until they get their own. */
  const setStart = (at: number, start: string) => setDays((list) => list.map((d, i) => (i === at || (at === 0 && d.start === list[0].start) ? { ...d, start } : d)));
  /** The days after it share what is left. */
  const setCount = (at: number, count: number) =>
    setDays((list) => {
      const before = list.slice(0, at).reduce((n, d) => n + d.matches, 0);
      const rest = spreadMatches(matches - before - count, list.length - at - 1);
      return list.map((d, i) => (i < at ? d : { ...d, matches: i === at ? count : rest[i - at - 1] }));
    });

  const minutesField = (label: string, value: string, set: (v: string) => void, bad: boolean) => (
    <TextField
      label={label}
      size="small"
      fullWidth
      disabled={saving}
      value={value}
      error={bad}
      onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 3))}
      inputProps={{ inputMode: "numeric" }}
      InputLabelProps={{ shrink: true }}
      InputProps={{ endAdornment: <InputAdornment position="end">min</InputAdornment> }}
      sx={selectProps.sx}
    />
  );

  return (
    <Dialog open onClose={() => !saving && onClose()} fullWidth maxWidth="sm">
      <DialogTitle>Set times for all matches</DialogTitle>
      <DialogContent>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1.25, pt: 1 }}>
          {minutesField("One match takes", length, setLength, matchMinutes === null)}
          {minutesField("Break in between", pause, setPause, breakMinutes === null)}
        </Box>
        {knockouts && <Typography sx={{ mt: 1.5, fontSize: 13.5, color: SOFT }}>The last of the {matches} matches: {knockouts}. You can change their time afterwards.</Typography>}
        <Box sx={{ mt: 1.75, display: "grid", gap: 1.25 }}>
          {days.map((d, i) => {
            const before = days.slice(0, i).reduce((n, x) => n + x.matches, 0);
            const name = dayCount > 1 ? dayText(i + 1, dates) : "First match starts at";
            return (
              <Box key={i} role="group" aria-label={name} sx={{ ...softCardSx, borderRadius: 3, p: 1.5, display: "grid", gap: 1.5 }}>
                <Typography sx={{ fontWeight: 800, fontSize: 15, color: INK }}>{name}</Typography>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: dayCount > 1 ? "minmax(0, 1fr) minmax(0, 2.4fr)" : "minmax(0, 1fr)" }, gap: 1.5 }}>
                  {dayCount > 1 && (
                    <TextField {...selectProps} label="Matches" disabled={saving} value={d.matches} onChange={(e) => setCount(i, Number(e.target.value))}>
                      {Array.from({ length: matches - before + 1 }, (_, n) => <option key={n} value={n}>{n || "None"}</option>)}
                    </TextField>
                  )}
                  <TimeFields required label={`First match, ${name}`} value={d.start} disabled={saving || !d.matches} onChange={(t) => t && setStart(i, t)} />
                </Box>
                {plan && d.matches > 0 && (
                  plan.late.includes(i + 1)
                    ? <Typography role="alert" sx={{ fontSize: 13.5, fontWeight: 700, color: "#b3261e" }}>Too many matches for one day: the last would start after midnight.</Typography>
                    : <Typography sx={{ fontSize: 13.5, color: SOFT }}>{d.matches} {d.matches === 1 ? "match" : "matches"}, {timeText(d.start)} to about {endText(plan.ends[i])}</Typography>
                )}
              </Box>
            );
          })}
        </Box>
        {placed < matches && <Alert severity="info" sx={{ mt: 1.5, borderRadius: 3 }}>The last {matches - placed === 1 ? "match gets" : `${matches - placed} matches get`} no day or time.</Alert>}
        {replaces && <Typography sx={{ mt: 1.5, fontSize: 13.5, color: SOFT }}>This replaces the days and times you set before. Matches that have started stay as they are.</Typography>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button disabled={saving} onClick={onClose} sx={{ ...ghostButtonSx, minHeight: { xs: 42, sm: 48 } }}>Cancel</Button>
        <Button disabled={saving || !plan || plan.late.length > 0 || (!placed && !replaces)} onClick={() => plan && onSave(plan.slots)} sx={{ ...boardButtonSx, flex: 1, minHeight: { xs: 42, sm: 48 } }}>
          {placed || !replaces ? "Set times" : "Remove all times"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AutoTimesDialog;
