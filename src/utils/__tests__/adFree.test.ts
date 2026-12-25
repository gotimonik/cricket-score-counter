import { AD_FREE_MS, adFreeUntil, isAdFree, startAdFree, subscribeAdFree } from "../adFree";
import { hasAds } from "../adRules";

test("no ads for 24 hours, then they are back by themselves", () => {
  jest.useFakeTimers();
  localStorage.clear();
  const told = jest.fn();
  const stop = subscribeAdFree(told);
  expect(hasAds("/")).toBe(true);
  startAdFree();
  expect(told).toHaveBeenCalledTimes(1);
  expect(hasAds("/")).toBe(false);
  jest.advanceTimersByTime(AD_FREE_MS - 1000);
  expect(isAdFree()).toBe(true);
  jest.advanceTimersByTime(3000);
  expect(told).toHaveBeenCalledTimes(2);
  expect(hasAds("/")).toBe(true);
  // A changed clock can't make it longer.
  localStorage.setItem("csc-ad-free-until", String(Date.now() + 10 * AD_FREE_MS));
  expect(adFreeUntil()).toBe(0);
  stop();
  jest.useRealTimers();
});
