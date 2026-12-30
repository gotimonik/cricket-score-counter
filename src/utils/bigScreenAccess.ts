import { Capacitor } from "@capacitor/core";
import AuthService from "../services/AuthService";
import { ADMIN_ANALYTICS_EMAIL } from "./constant";

/*
 * Being tried out (Monik, 2026-12-30): sponsor kinds, their photo, video and
 * sound, the big screen and the "At the crease" card are for the website only,
 * and only the owner's account can set them up. The server checks the account
 * too (backend utils/bigScreenAccess.ts). To open it for everyone: change
 * canManageBigScreen here and mayUseBigScreen there.
 */

/** Sponsors play and show their kind here: the website, not the phone apps. */
export const showsSponsorPlays = (): boolean => !Capacitor.isNativePlatform();

/** May set sponsors up to play, open the big screen and control it. */
export const canManageBigScreen = (): boolean =>
  showsSponsorPlays() && AuthService.isLoggedIn() && AuthService.getUser()?.email?.trim().toLowerCase() === ADMIN_ANALYTICS_EMAIL;
