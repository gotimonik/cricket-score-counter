import { Capacitor } from "@capacitor/core";
import AuthService from "../services/AuthService";

/** Left behind by starting a match, keeping players, or finishing a match. */
const TRACES = ["csc-last-match-length", "cricket-team-players", "cricket-completed-matches"];

/**
 * In the phone apps: someone who hasn't started a match on this phone and
 * isn't signed in. They get "Score your first match" on the home page and no
 * news pop-up. Only call it after mount: the prerendered page doesn't know.
 */
export const isNewHere = (): boolean => {
  if (!Capacitor.isNativePlatform() || AuthService.isLoggedIn()) return false;
  try {
    return TRACES.every((key) => !localStorage.getItem(key));
  } catch {
    return false;
  }
};
