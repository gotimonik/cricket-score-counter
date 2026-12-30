/**
 * When a match in the schedule is played: which day of the tournament (1 is
 * the start date, so everything moves along when the dates change) and the
 * time at the ground, "14:30". Both can be missing.
 */
export type MatchSlot = { day?: number; time?: string; /** How long it takes, for "7:30 AM – 9:15 AM". */ minutes?: number };
/** A knockout's day and time: its teams come later. */
export type KnockoutTime = MatchSlot & { slot: string };
type Dates = { startDate?: string; endDate?: string };

const DAY_MS = 86_400_000;
/** Same limit as the server. */
export const MAX_DAYS = 60;
const startOf = (dates: Dates): number => Date.parse(`${(dates.startDate ?? "").slice(0, 10)}T00:00:00Z`);

export const tournamentDayCount = (dates: Dates): number => {
  const from = startOf(dates);
  const to = Date.parse(`${(dates.endDate ?? "").slice(0, 10)}T00:00:00Z`);
  return from <= to ? Math.min(MAX_DAYS, Math.round((to - from) / DAY_MS) + 1) : 1;
};

/** "Day 2 · Sun 3 Jan". */
export const dayText = (day: number, dates: Dates): string => {
  const from = startOf(dates);
  if (Number.isNaN(from)) return `Day ${day}`;
  const date = new Date(from + (day - 1) * DAY_MS).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "");
  return `Day ${day} · ${date}`;
};

/** "Day 2" and "Sunday, 3 January 2027". */
export const dayParts = (day: number, dates: Dates): { name: string; date: string } => {
  const from = startOf(dates);
  if (Number.isNaN(from)) return { name: `Day ${day}`, date: "" };
  const date = new Date(from + (day - 1) * DAY_MS);
  const part = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
  return { name: `Day ${day}`, date: `${part({ weekday: "long" })}, ${part({ day: "numeric", month: "long", year: "numeric" })}` };
};

export type ClockTime = { hour: number; minute: number; pm: boolean };
export const readTime = (time?: string): ClockTime | null => {
  const parts = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time ?? "");
  if (!parts) return null;
  const hours = Number(parts[1]);
  return { hour: hours % 12 || 12, minute: Number(parts[2]), pm: hours >= 12 };
};
export const writeTime = ({ hour, minute, pm }: ClockTime): string => {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two((hour % 12) + (pm ? 12 : 0))}:${two(minute)}`;
};
/** "2:30 PM", "" without a time. */
export const timeText = (time?: string): string => {
  const t = readTime(time);
  return t ? `${t.hour}:${String(t.minute).padStart(2, "0")} ${t.pm ? "PM" : "AM"}` : "";
};

/** "Day 2 · Sun 3 Jan · 2:30 PM"; a one-day tournament only needs the time. */
export const slotText = (slot: MatchSlot, dates: Dates): string =>
  [slot.day && (slot.day > 1 || tournamentDayCount(dates) > 1) ? dayText(slot.day, dates) : "", timeText(slot.time)].filter(Boolean).join(" · ");

/** Before (< 0) or after (> 0); 0 when it can't be said. */
const compareSlots = (a: MatchSlot, b: MatchSlot): number => {
  if (a.day !== b.day) return a.day && b.day ? a.day - b.day : 0;
  return a.time && b.time ? a.time.localeCompare(b.time) : 0;
};

/** Gives one match a day and time, and moves it only as far as needed to keep the list in order. */
export const placeSlot = <T extends MatchSlot>(list: readonly T[], index: number, slot: MatchSlot): T[] => {
  const item: T = { ...list[index], day: slot.day, time: slot.time, minutes: slot.minutes };
  const rest = list.filter((_, i) => i !== index);
  const order = rest.map((other) => compareSlots(other, item));
  const from = order.reduce((at, o, i) => (o < 0 ? i + 1 : at), 0);
  const later = order.findIndex((o, i) => o > 0 && i >= from);
  const to = Math.max(from, Math.min(index, later < 0 ? rest.length : later));
  return [...rest.slice(0, to), item, ...rest.slice(to)];
};

/** Another order of matches: days and times stay with the places, so match 1 still starts at 9:00. */
export const keepSlots = <T extends MatchSlot>(before: readonly MatchSlot[], after: readonly T[]): T[] =>
  after.map((item, i) => ({ ...item, day: before[i]?.day, time: before[i]?.time, minutes: before[i]?.minutes }));

const toMinutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const toTime = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** About how long a match takes: 4 minutes an over and 10 between the innings, to the nearest 5. */
export const guessMatchMinutes = (overs?: number): number => (overs && overs > 0 ? Math.min(600, Math.round((overs * 8 + 10) / 5) * 5) : 90);

/** `total` matches over the days from `from` on, the earlier days get the extra ones. */
export const spreadMatches = (total: number, days: number): number[] =>
  Array.from({ length: days }, (_, i) => Math.floor(total / days) + (i < total % days ? 1 : 0));

export type DayPlan = { start: string; matches: number };
/** One after the other on each day. `late`: the days (1 is the first) whose last match would start after midnight. */
export const planTimes = (days: readonly DayPlan[], matchMinutes: number, breakMinutes: number): { slots: MatchSlot[]; late: number[]; ends: number[] } => {
  const late: number[] = [];
  const ends: number[] = [];
  const slots = days.flatMap(({ start, matches }, d) => {
    const starts = Array.from({ length: matches }, (_, i) => toMinutes(start) + i * (matchMinutes + breakMinutes));
    ends.push(matches ? starts[matches - 1] + matchMinutes : 0);
    if (starts.some((at) => at >= 1440)) {
      late.push(d + 1);
      return [];
    }
    return starts.map((at): MatchSlot => ({ ...(days.length > 1 ? { day: d + 1 } : {}), time: toTime(at), minutes: matchMinutes }));
  });
  return { slots, late, ends };
};
/** "10:20 PM", for minutes after the day began; past midnight it says so. */
export const endText = (minutes: number): string => `${timeText(toTime(minutes % 1440))}${minutes >= 1440 ? " the next day" : ""}`;
/** "7:30 AM – 9:15 AM", only the start without a length, "" without a time. */
export const timeRange = ({ time, minutes }: MatchSlot): string => {
  const start = timeText(time);
  return start && time && minutes ? `${start} – ${timeText(toTime((toMinutes(time) + minutes) % 1440))}` : start;
};
/** The saved day and time of one knockout match. */
export const knockoutTimeOf = (times: readonly KnockoutTime[] | undefined, slot: string): MatchSlot => {
  const { day, time, minutes } = times?.find((t) => t.slot === slot) ?? {};
  return { day, time, minutes };
};
