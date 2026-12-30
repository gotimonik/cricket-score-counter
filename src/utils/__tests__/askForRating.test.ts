import type { ScoreState } from "../../types/cricket";

const mockAsk = jest.fn();
let mockPlatform = "android";
jest.mock("@capacitor/core", () => ({
  Capacitor: { getPlatform: () => mockPlatform, isPluginAvailable: () => true },
  registerPlugin: () => ({ ask: () => mockAsk() }),
}));
import { askForRatingAfter, isRatingPending } from "../askForRating";

const match = (balls: number) =>
  ({ recentEventsByTeams: { Lions: { 0: Array.from({ length: balls }, () => ({ type: "run", value: 1 })) } } }) as unknown as ScoreState;
const wait = async () => {
  jest.advanceTimersByTime(2_000);
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  document.body.innerHTML = "";
  mockPlatform = "android";
  mockAsk.mockReset().mockResolvedValue(undefined);
});
afterEach(() => jest.useRealTimers());

test("asks once after a real match, then not for 60 days", async () => {
  askForRatingAfter(match(12));
  expect(mockAsk).not.toHaveBeenCalled();
  expect(isRatingPending()).toBe(true);
  await wait();
  expect(mockAsk).toHaveBeenCalledTimes(1);
  expect(isRatingPending()).toBe(false);
  askForRatingAfter(match(120));
  await wait();
  expect(mockAsk).toHaveBeenCalledTimes(1);
  jest.setSystemTime(Date.now() + 61 * 24 * 60 * 60_000);
  askForRatingAfter(match(120));
  await wait();
  expect(mockAsk).toHaveBeenCalledTimes(2);
});

test("not after a try-out, on an iPhone or on the website", async () => {
  askForRatingAfter(match(11));
  mockPlatform = "ios";
  askForRatingAfter(match(60));
  mockPlatform = "web";
  askForRatingAfter(match(60));
  await wait();
  expect(mockAsk).not.toHaveBeenCalled();
  expect(isRatingPending()).toBe(false);
});

test("not while typing, and a failed try is made again after the next match", async () => {
  document.body.innerHTML = "<input />";
  document.querySelector("input")?.focus();
  askForRatingAfter(match(60));
  await wait();
  expect(mockAsk).not.toHaveBeenCalled();
  expect(isRatingPending()).toBe(false);
  document.querySelector("input")?.blur();
  mockAsk.mockRejectedValueOnce(new Error("offline"));
  askForRatingAfter(match(60));
  await wait();
  askForRatingAfter(match(60));
  await wait();
  expect(mockAsk).toHaveBeenCalledTimes(2);
});
