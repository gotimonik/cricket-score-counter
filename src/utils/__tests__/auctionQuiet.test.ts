import { isLate, isQuiet } from "../auctionQuiet";

const NOW = Date.parse("2026-12-28T12:00:00Z");
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

test("a running auction is quiet after 45 minutes, one on a break after 3 hours", () => {
  expect(isQuiet("live", ago(44), NOW)).toBe(false);
  expect(isQuiet("live", ago(45), NOW)).toBe(true);
  expect(isQuiet("paused", ago(100), NOW)).toBe(false);
  expect(isQuiet("paused", ago(180), NOW)).toBe(true);
  expect(isQuiet("done", ago(9999), NOW)).toBe(false);
  expect(isQuiet("live", undefined, NOW)).toBe(false);
});

test("late means not started after its time", () => {
  expect(isLate("setup", ago(4), NOW)).toBe(false);
  expect(isLate("setup", ago(5), NOW)).toBe(true);
  expect(isLate("setup", ago(-60), NOW)).toBe(false);
  expect(isLate("setup", null, NOW)).toBe(false);
  expect(isLate("live", ago(60), NOW)).toBe(false);
});
