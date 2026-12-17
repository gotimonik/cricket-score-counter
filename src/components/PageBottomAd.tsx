import React from "react";
import { Box } from "@mui/material";
import AdSenseBanner from "./AdSenseBanner";

/**
 * One in-flow banner ad at the end of every content page (Learn, guides,
 * FAQ, How It Works, Support, About, calculators...), just above the footer.
 *
 * Only real content pages are listed. Utility and legal pages (privacy,
 * terms, disclaimer, contact, delete account, site map, login, admin) are
 * left out on purpose: AdSense treats ads on low-content pages as a policy
 * risk, and they earn very little. Home has its own in-content slots, and
 * scoring screens stay ad-free. Public tournament, player and live-match
 * pages get one too (see USER_CONTENT_ROUTES).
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
const USER_CONTENT_ROUTES = ["/t", "/u", "/players", "/explore", "/join-game"];

const matches = (routes: string[], path: string) =>
  routes.some((route) => path === route || path.startsWith(`${route}/`));

const normalize = (pathname: string) => pathname.replace(/\/+$/, "") || "/";

/** "content": guide pages; "user": API-loaded pages; null: no bottom ad. */
const adKindFor = (pathname: string): "content" | "user" | null => {
  const path = normalize(pathname);
  if (matches(CONTENT_ROUTES, path)) return "content";
  // /join-game (enter a code) is a form; only /join-game/:code is a match.
  if (path === "/join-game" || path === "/players/compare") return null;
  if (matches(USER_CONTENT_ROUTES, path)) return "user";
  return null;
};

function PageBottomAd({ pathname }: { pathname: string }) {
  const kind = adKindFor(pathname);
  if (!kind) return null;
  return (
    <Box sx={{ width: "100%", px: { xs: 1.5, sm: 2.5 }, pt: { xs: 1, sm: 2 }, pb: 3, boxSizing: "border-box" }}>
      {/* Keyed so each page view gets a fresh ad request. The route list
          already guarantees real content, so skip the text-length check
          (it can run before a lazy-loaded page has rendered its text). */}
      <AdSenseBanner key={pathname} show minContentLength={kind === "content" ? 0 : 900} />
    </Box>
  );
}

export default PageBottomAd;
