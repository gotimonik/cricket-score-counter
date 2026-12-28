import fs from "fs";
import path from "path";
import { hasAds, isAdFreePage, isBreakAfterWatching } from "../adRules";

test("no ads while scoring, on a live match or scorecard, on full-screen pictures and in admin tools; everywhere else yes", () => {
  ["/create-game", "/create-game/x", "/tv/ABC234", "/overlay/ABC234", "/camera/ABC234", "/score-here/ABC234", "/scorer-invite/1", "/admin/data", "/panel/ABC234", "/join-game/ABC234", "/match-history/1"].forEach((p) => expect([p, hasAds(p)]).toEqual([p, false]));
  ["/", "/join-game", "/join-game/", "/match-history", "/match-history/", "/t/1", "/tournaments", "/tvs", "/explore/live"].forEach((p) => expect([p, hasAds(p)]).toEqual([p, true]));
});

test("index.html has the same list, and keeps Tag Manager's own ad tag off", () => {
  const html = fs.readFileSync(path.join(process.cwd(), "public/index.html"), "utf8");
  const source = html.match(/__CSC_NO_ADS__=\/(.+)\/\.test\(location/)?.[1] ?? "";
  const early = new RegExp(source);
  ["/", "/create-game", "/create-games", "/join-game", "/join-game/", "/join-game/A", "/match-history", "/match-history/1", "/tv/A", "/tvs", "/panel/A", "/overlay/A", "/camera/A", "/score-here/A",
    "/scorer-invite/1", "/admin/data", "/auction", "/auction/A", "/auction/new", "/auction/A/desk", "/auction/A/screen", "/t/1", "/explore/live"].forEach((p) => expect([p, early.test(p)]).toEqual([p, isAdFreePage(p)]));
  expect(html.indexOf("'gtm.blocklist':['html']")).toBeGreaterThan(0);
  expect(html.indexOf("'gtm.blocklist':['html']")).toBeLessThan(html.indexOf("googletagmanager.com/gtm.js"));
});

test("a full-screen ad only after really watching a match, not between its own pages or before scoring", () => {
  const minute = 60_000;
  expect(isBreakAfterWatching("/join-game/A", "/", minute)).toBe(true);
  expect(isBreakAfterWatching("/tv/A", "/explore/live", minute)).toBe(true);
  expect(isBreakAfterWatching("/tv/A", "/join-game/B", minute)).toBe(false);
  expect(isBreakAfterWatching("/join-game/A", "/", minute - 1)).toBe(false);
  expect(isBreakAfterWatching("/tv/A", "/join-game/A", minute)).toBe(false);
  expect(isBreakAfterWatching("/join-game/A", "/create-game", minute)).toBe(false);
  expect(isBreakAfterWatching("/", "/learn", minute)).toBe(false);
});
