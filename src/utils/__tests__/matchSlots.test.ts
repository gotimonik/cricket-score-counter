import { endText, guessMatchMinutes, keepSlots, placeSlot, planTimes, spreadMatches, readTime, slotText, timeRange, timeText, tournamentDayCount, writeTime, type MatchSlot } from "../matchSlots";

const dates = { startDate: "2027-01-02T00:00:00.000Z", endDate: "2027-01-03T00:00:00.000Z" };
type Item = MatchSlot & { id: string };
const ids = (list: Item[]) => list.map((m) => m.id).join("");

test("days and AM / PM", () => {
  expect(tournamentDayCount(dates)).toBe(2);
  expect(tournamentDayCount({ startDate: dates.startDate, endDate: dates.startDate })).toBe(1);
  expect(slotText({ day: 2, time: "14:05" }, dates)).toBe("Day 2 · Sun 3 Jan · 2:05 PM");
  expect(slotText({ day: 1, time: "09:00" }, { startDate: dates.startDate, endDate: dates.startDate })).toBe("9:00 AM");
  expect(["00:00", "12:00", "11:59", "23:30", "", "25:00"].map(timeText)).toEqual(["12:00 AM", "12:00 PM", "11:59 AM", "11:30 PM", "", ""]);
  for (const time of ["00:00", "12:00", "11:55", "23:30"]) expect(writeTime(readTime(time)!)).toBe(time);
});

test("a match goes where its time belongs, and stays when it already fits", () => {
  const list: Item[] = [{ id: "a", day: 1, time: "09:00" }, { id: "b", day: 1, time: "11:00" }, { id: "c", day: 2, time: "09:00" }, { id: "d" }, { id: "e" }];
  expect(ids(placeSlot(list, 4, { day: 1, time: "10:00" }))).toBe("aebcd");
  expect(ids(placeSlot(list, 0, { day: 2 }))).toBe("bacde");
  expect(ids(placeSlot(list, 3, { day: 2, time: "13:00" }))).toBe("abcde");
  expect(ids(placeSlot(list, 1, {}))).toBe("abcde");
});

test("another order keeps the days and times in place", () => {
  const list: Item[] = [{ id: "a", day: 1, time: "09:00" }, { id: "b", day: 2 }, { id: "c" }];
  expect(keepSlots(list, [list[2], list[0], list[1]])).toEqual([{ id: "c", day: 1, time: "09:00" }, { id: "a", day: 2 }, { id: "b" }]);
});

test("times for a whole schedule", () => {
  expect(spreadMatches(15, 2)).toEqual([8, 7]);
  expect(guessMatchMinutes(12)).toBe(105);
  const plan = planTimes([{ start: "09:00", matches: 2 }, { start: "14:30", matches: 1 }], 105, 10);
  expect(plan.slots).toEqual([{ day: 1, time: "09:00", minutes: 105 }, { day: 1, time: "10:55", minutes: 105 }, { day: 2, time: "14:30", minutes: 105 }]);
  expect(timeRange(plan.slots[1])).toBe("10:55 AM – 12:40 PM");
  expect(timeRange({ time: "09:00" })).toBe("9:00 AM");
  expect(plan.ends.map(endText)).toEqual(["12:40 PM", "4:15 PM"]);
  expect(planTimes([{ start: "09:00", matches: 2 }], 60, 0).slots).toEqual([{ time: "09:00", minutes: 60 }, { time: "10:00", minutes: 60 }]);
  expect(planTimes([{ start: "22:00", matches: 3 }], 60, 0).late).toEqual([1]);
});
