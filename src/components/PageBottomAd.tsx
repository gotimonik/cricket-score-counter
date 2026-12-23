import React from "react";
import { Box } from "@mui/material";
import AdSenseBanner from "./AdSenseBanner";

/**
 * One in-flow banner ad at the end of every content page (Learn, guides,
 * FAQ, How It Works, Support, About, calculators...), just above the footer.
 *
 * Every page gets one except the scoring screen, the stream overlay and
 * admin (NO_AD_ROUTES). It is an in-flow box with reserved height, so it
 * never covers anything. Pages without much text of their own (login, a
 * form) only show it once the page has enough content, because AdSense
 * treats ads on screens without content as a policy risk.
 */
const CONTENT_ROUTES = [
  "/learn",
  "/cricket-rules-guide",
  "/cricket-scoring-guide",
  "/scorekeeping-tips",
  "/cricket-glossary",
  "/cricket-calculators",
  "/cricket-resources",
  "/cricket-match-formats",
  "/cricket-statistics-guide",
  "/cricket-tournament-guide",
  "/how-it-works",
  "/faq",
  "/support",
  "/about",
  "/cricket-grounds",
  "/cricket-rules-3d",
];

/**
 * Pages people create (tournaments, player profiles, live matches) and the
 * explore pages: a lot of search and shared-link traffic, and viewers stay
 * long. Their content loads from the API, so the banner waits until the page
 * actually has text (and never shows on an empty, private or not-found one).
 */
const USER_CONTENT_ROUTES = [
  "/t",
  "/u",
  "/players",
  "/explore",
  "/looking",
  "/join-game",
  "/tournaments",
  "/match-history",
  "/my-teams",
  "/me",
];

/**
 * No ad at all: the scoring screen (people are tapping the keypad), the
 * stream overlay (drawn over someone's video), the TV view, and admin tools (only the
 * site owner sees them; clicks there would count as invalid traffic).
 * The match-history list has its own banner under the list.
 */
const NO_AD_ROUTES = ["/create-game", "/overlay", "/tv", "/camera", "/admin", "/score-here", "/scorer-invite"];

const matches = (routes: string[], path: string) =>
  routes.some((route) => path === route || path.startsWith(`${route}/`));

const normalize = (pathname: string) => pathname.replace(/\/+$/, "") || "/";

/**
 * "content": guide pages; "user": API-loaded pages; "other": every other
 * page (Home, legal, account, premium, login...); null: no bottom ad.
 */
const adKindFor = (pathname: string): "content" | "user" | "other" | null => {
  const path = normalize(pathname);
  if (matches(NO_AD_ROUTES, path)) return null;
  // Home has its own in-content slots; the list page has one under the list.
  if (path === "/" || path === "/match-history") return null;
  if (matches(CONTENT_ROUTES, path)) return "content";
  if (matches(USER_CONTENT_ROUTES, path)) return "user";
  return "other";
};

function PageBottomAd({ pathname }: { pathname: string }) {
  const kind = adKindFor(pathname);
  if (!kind) return null;
  return (
    <Box sx={{ width: "100%", px: { xs: 1.5, sm: 2.5 }, pt: { xs: 1, sm: 2 }, pb: 3, boxSizing: "border-box" }}>
      {/* Keyed so each page view gets a fresh ad request. The route list
          already guarantees real content, so skip the text-length check
          (it can run before a lazy-loaded page has rendered its text). */}
      <AdSenseBanner
        key={pathname}
        show
        minContentLength={kind === "content" ? 0 : kind === "user" ? 900 : 400}
        // Short pages (login, a code form) only get the ad when the page
        // itself, not just the header and footer, has real text on it.
        measureSelector={kind === "content" ? undefined : "main"}
      />
    </Box>
  );
}

export default PageBottomAd;
