import { isAdFree } from "./adFree";

/*
 * Where ads may show, for the website and the apps. One list for all of them.
 */

/** Everything that shows an ad asks this first. Later also: no ads for people with Premium. */
export const adsAllowed = (): boolean => !isAdFree();

/**
 * Never an ad here: the scoring screen (thumbs on the keypad), full-screen
 * pictures (stream overlay, TV view, camera), one-button hand-over pages, and
 * admin tools (the owner's own views and taps would count as invalid).
 */
const WITHOUT = /^\/(create-game|overlay|tv|camera|score-here|scorer-invite|admin)(\/|$)/;

export const hasAds = (pathname: string): boolean => adsAllowed() && !WITHOUT.test(pathname);

/** The match being watched (live page or TV view), or "". */
export const watchedMatch = (pathname: string): string => pathname.match(/^\/(?:join-game|tv)\/([^/]+)/)?.[1] ?? "";

/** Watched at least this long before a full-screen ad may follow. */
const WATCHED_MS = 60_000;

/** A natural break: someone is done watching a match, and isn't on the way to scoring. */
export const isBreakAfterWatching = (from: string, to: string, watchedMs: number): boolean =>
  Boolean(watchedMatch(from)) && watchedMatch(from) !== watchedMatch(to) && watchedMs >= WATCHED_MS && hasAds(to);
