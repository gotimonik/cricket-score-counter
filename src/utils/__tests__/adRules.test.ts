import { hasAds, isBreakAfterWatching } from "../adRules";

test("no ads while scoring, on full-screen pictures and in admin tools; everywhere else yes", () => {
  ["/create-game", "/create-game/x", "/tv/ABC234", "/overlay/ABC234", "/camera/ABC234", "/score-here/ABC234", "/scorer-invite/1", "/admin/data"].forEach((p) => expect([p, hasAds(p)]).toEqual([p, false]));
  ["/", "/join-game/ABC234", "/match-history", "/match-history/1", "/t/1", "/tournaments", "/tvs", "/explore/live"].forEach((p) => expect([p, hasAds(p)]).toEqual([p, true]));
});

test("a full-screen ad only after really watching a match, not between its own pages or before scoring", () => {
  const minute = 60_000;
  expect(isBreakAfterWatching("/join-game/A", "/", minute)).toBe(true);
  expect(isBreakAfterWatching("/tv/A", "/join-game/B", minute)).toBe(true);
  expect(isBreakAfterWatching("/join-game/A", "/", minute - 1)).toBe(false);
  expect(isBreakAfterWatching("/tv/A", "/join-game/A", minute)).toBe(false);
  expect(isBreakAfterWatching("/join-game/A", "/create-game", minute)).toBe(false);
  expect(isBreakAfterWatching("/", "/learn", minute)).toBe(false);
});
