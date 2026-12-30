import { Capacitor, registerPlugin } from "@capacitor/core";
import type { ScoreState } from "../types/cricket";
import { isTextField } from "./textField";

/*
 * Google Play's own rating pop-up, in the Android app only, right after
 * someone finished scoring a real match.
 *
 * Google's rules: no question of our own before it ("Do you like the app?"),
 * and no button that opens it. Google also limits how often it shows, and
 * never tells us whether it did, so don't wait for an answer.
 */
const Rating = registerPlugin<{ ask(): Promise<void> }>("Rating");

const KEY = "csc-rating-asked";
const AGAIN_MS = 60 * 24 * 60 * 60_000;
/** Fewer balls than this: someone was only trying it out. */
const MIN_BALLS = 12;
/** The result pop-up has closed and the next page is there. */
const CALM_MS = 1_500;

let pending = false;
/** True from the end of the match until the rating is over: no full-screen ad in between. */
export const isRatingPending = (): boolean => pending;

const ballsOf = (match: Pick<ScoreState, "recentEventsByTeams">): number =>
  Object.values(match.recentEventsByTeams ?? {}).reduce(
    (sum, overs) => sum + Object.values(overs ?? {}).reduce((n, balls) => n + (balls?.length ?? 0), 0),
    0,
  );

const askedLately = (): boolean => {
  try {
    const at = Number(localStorage.getItem(KEY)) || 0;
    return Date.now() - at < AGAIN_MS;
  } catch {
    // Nothing can be remembered here: rather never than after every match.
    return true;
  }
};

/** Call when a match is over and saved. Not for dummy matches. */
export const askForRatingAfter = (match: Pick<ScoreState, "recentEventsByTeams">): void => {
  if (pending || Capacitor.getPlatform() !== "android" || !Capacitor.isPluginAvailable("Rating")) return;
  if (ballsOf(match) < MIN_BALLS || askedLately()) return;
  pending = true;
  window.setTimeout(async () => {
    try {
      // Already typing the next match: then after another one.
      if (isTextField(document.activeElement)) return;
      await Rating.ask();
      localStorage.setItem(KEY, String(Date.now()));
    } catch {
      // No internet or no Google Play: the next match asks again.
    } finally {
      pending = false;
    }
  }, CALM_MS);
};
