import { Capacitor } from "@capacitor/core";

/*
 * Sponsor kinds, their photo, video and sound, the big screen and the "At the
 * crease" card: for everyone since 2026-12-31, but on the website only.
 */

/** Sponsors play and show their kind here: the website, not the phone apps. */
export const showsSponsorPlays = (): boolean => !Capacitor.isNativePlatform();

/** Setting sponsors up to play, opening the big screen and controlling it. The server checks whose tournament it is. */
export const canManageBigScreen = (): boolean => showsSponsorPlays();
