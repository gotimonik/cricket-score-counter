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

test("a premium account has no ads while it is signed in and until it ends, and is told at once", () => {
  localStorage.clear();
  const told = jest.fn();
  const stop = subscribeAdFree(told);
  const session = (user: object | null) => {
    localStorage.clear();
    if (user) {
      localStorage.setItem("cricket-auth-token", "t");
      localStorage.setItem("cricket-auth-user", JSON.stringify(user));
    }
    window.dispatchEvent(new Event("auth-session-changed"));
  };
  session({ id: "1", userType: "free" });
  expect(hasAds("/")).toBe(true);
  session({ id: "2" });
  expect(hasAds("/")).toBe(true);
  session({ id: "3", userType: "premium", premiumUntil: new Date(Date.now() - 1000).toISOString() });
  expect(hasAds("/")).toBe(true);
  session({ id: "3", userType: "premium", premiumUntil: new Date(Date.now() + 60_000).toISOString() });
  expect(hasAds("/")).toBe(false);
  session({ id: "3", userType: "premium", premiumUntil: "" });
  expect(hasAds("/")).toBe(false);
  // It is the account, not "24 hours": no time when the ads are back.
  expect(adFreeUntil()).toBe(0);
  session(null);
  expect(hasAds("/")).toBe(true);
  expect(told).toHaveBeenCalledTimes(6);
  stop();
});
