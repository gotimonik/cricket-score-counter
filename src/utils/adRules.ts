import { isAdFree } from "./adFree";

/*
 * Where ads may show, for the website and the apps. One list for all of them.
 */

/** Everything that shows an ad asks this first. Later also: no ads for people with Premium. */
export const adsAllowed = (): boolean => !isAdFree();

/**
 * Never an ad here: the scoring screen (thumbs on the keypad), a live match
 * and a saved scorecard (Monik, 2026-12-28), full-screen
 * pictures (stream overlay, TV view, camera), one-button hand-over pages, and
 * admin tools (the owner's own views and taps would count as invalid).
 */
const WITHOUT = /^\/(create-game|overlay|tv|camera|panel|screen|score-here|scorer-invite|admin)(\/|$)/;
const MATCH = /^\/(join-game|match-history)\/[^/]/;

/** Where an auction is run or bid in: every tap counts there, and they need the whole screen. */
export const isAuctionRoom = (pathname: string): boolean => /^\/auction\/(new|[^/]+\/(desk|team|join|screen|overlay))(\/|$)/.test(pathname);

/** public/index.html has the same list (__CSC_NO_ADS__): change both. */
export const isAdFreePage = (pathname: string): boolean => WITHOUT.test(pathname) || MATCH.test(pathname) || isAuctionRoom(pathname);

export const hasAds = (pathname: string): boolean => adsAllowed() && !isAdFreePage(pathname);

/** The match being watched (live page or TV view), or "". */
export const watchedMatch = (pathname: string): string => pathname.match(/^\/(?:join-game|tv)\/([^/]+)/)?.[1] ?? "";

/** Watched at least this long before a full-screen ad may follow. */
const WATCHED_MS = 60_000;

/** A natural break: someone is done watching a match, and isn't on the way to scoring. */
export const isBreakAfterWatching = (from: string, to: string, watchedMs: number): boolean =>
  Boolean(watchedMatch(from)) && watchedMatch(from) !== watchedMatch(to) && watchedMs >= WATCHED_MS && hasAds(to);
