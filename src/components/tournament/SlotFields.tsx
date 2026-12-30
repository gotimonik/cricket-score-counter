import React from "react";
import { Box, InputAdornment, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { dayText, readTime, timeRange, tournamentDayCount, writeTime, type ClockTime, type MatchSlot } from "../../utils/matchSlots";
import { SOFT } from "./softCard";

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
/** A native list: quick to use on a phone. */
export const selectProps = {
  select: true,
  fullWidth: true,
  size: "small",
  SelectProps: { native: true },
  InputLabelProps: { shrink: true },
  sx: { "& .MuiOutlinedInput-root": { borderRadius: 2.5, background: "#fff" } },
} as const;
/** A new hour without AM or PM chosen: 7 to 11 is the morning, the rest is not. */
const usuallyPm = (hour: number) => hour === 12 || hour < 7;

/** Hour, minutes, AM or PM. `required`: "No time" can't be chosen. */
export const TimeFields: React.FC<{ label: string; value?: string; onChange: (time: string | undefined) => void; disabled?: boolean; required?: boolean }> = ({ label, value, onChange, disabled, required }) => {
  const time = readTime(value);
  const minutes = Array.from({ length: 12 }, (_, i) => i * 5);
  if (time && !minutes.includes(time.minute)) minutes.push(time.minute);
  const setTime = (next: Partial<ClockTime>) => time && onChange(writeTime({ ...time, ...next }));
  return (
    <Box role="group" aria-label={label} sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr) auto", gap: 1 }}>
      <TextField
        {...selectProps}
        label="Hour"
        disabled={disabled}
        value={time?.hour ?? ""}
        onChange={(e) => {
          const hour = Number(e.target.value);
          onChange(hour ? writeTime({ hour, minute: time?.minute ?? 0, pm: time?.pm ?? usuallyPm(hour) }) : undefined);
        }}
      >
        {!required && <option value="">No time</option>}
        {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
      </TextField>
      <TextField {...selectProps} label="Minutes" disabled={disabled || !time} value={time?.minute ?? 0} onChange={(e) => setTime({ minute: Number(e.target.value) })}>
        {minutes.map((m) => <option key={m} value={m}>{String(m).padStart(2, "0")}</option>)}
      </TextField>
      <ToggleButtonGroup exclusive size="small" aria-label="AM or PM" disabled={disabled || !time} value={time ? (time.pm ? "pm" : "am") : null} onChange={(_, v: string | null) => v && setTime({ pm: v === "pm" })}>
        {["am", "pm"].map((v) => (
          <ToggleButton key={v} value={v} sx={{ px: 1.5, fontWeight: 800, color: "#0F2E25", "&.Mui-selected, &.Mui-selected:hover": { background: "#0F2E25", color: "#fff" } }}>{v.toUpperCase()}</ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
};

/** The day (in a tournament of more than one) and the start time of a match. Both optional. */
const SlotFields: React.FC<{ dates: { startDate?: string; endDate?: string }; value: MatchSlot; onChange: (slot: MatchSlot) => void; disabled?: boolean }> = ({ dates, value, onChange, disabled }) => {
  // A day from before the dates were made shorter can still be seen.
  const days = Math.max(tournamentDayCount(dates), value.day ?? 1);
  const needsDay = days > 1 && !value.day;
  const [length, setLength] = React.useState(value.minutes ? String(value.minutes) : "");
  return (
    <Box sx={{ display: "grid", gap: 1.75 }}>
      {days > 1 && (
        <TextField {...selectProps} label="Day" disabled={disabled} value={value.day ?? ""} onChange={(e) => onChange(e.target.value ? { ...value, day: Number(e.target.value) } : {})}>
          <option value="">Not decided yet</option>
          {Array.from({ length: days }, (_, i) => <option key={i} value={i + 1}>{dayText(i + 1, dates)}</option>)}
        </TextField>
      )}
      <TimeFields label="Start time" value={value.time} disabled={disabled || needsDay} onChange={(time) => onChange({ ...value, time })} />
      <TextField
        label="How long (optional)"
        size="small"
        disabled={disabled || !value.time}
        value={length}
        onChange={(e) => {
          const text = e.target.value.replace(/\D/g, "").slice(0, 3);
          setLength(text);
          const minutes = Number(text);
          onChange({ ...value, minutes: minutes >= 5 && minutes <= 900 ? minutes : undefined });
        }}
        inputProps={{ inputMode: "numeric" }}
        InputLabelProps={{ shrink: true }}
        InputProps={{ endAdornment: <InputAdornment position="end">min</InputAdornment> }}
        helperText={value.time && value.minutes ? timeRange(value) : undefined}
        sx={selectProps.sx}
      />
      {needsDay && <Typography sx={{ fontSize: 13.5, color: SOFT }}>Choose the day first, then the time.</Typography>}
    </Box>
  );
};

export default SlotFields;
