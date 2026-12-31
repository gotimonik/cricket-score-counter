import { parseOverlayBar, type OverlayBar } from "./overlayBars";
import { parseOverlayTheme } from "./overlayThemes";
import { parseSponsorLook } from "./sponsorLooks";
import { SPONSOR_CUES, type SponsorCue } from "./sponsors";

/** What a sponsor plays: all of it, or only one part. Same lists in the backend (utils/screenSettings.ts). */
export const SPONSOR_PLAYS = ["all", "sound", "video", "animation"] as const;
export type SponsorPlays = (typeof SPONSOR_PLAYS)[number];
/** Where the sponsor banner is on the big screen; "" = next to the score, as without a choice. */
export const BANNER_PLACES = ["", "top-left", "top", "top-right", "center", "bottom-left", "bottom", "bottom-right"] as const;
export type BannerPlace = (typeof BANNER_PLACES)[number];
/** Per cent of its usual size. */
export const BANNER_SIZE = { min: 50, max: 400, step: 25 } as const;

/**
 * A tournament's graphics, set on the big screen's control panel. They hold
 * for every match, on the big screen, streams, TV view and the match page.
 */
export interface ScreenSettings {
  /** Colours and shape of the score bar; "" = as the scorer picks. */
  theme: string;
  bar: OverlayBar | "";
  /** Sponsors of these don't play by themselves. */
  autoOff: SponsorCue[];
  /** Sponsors play without sound. */
  soundOff: boolean;
  plays: SponsorPlays;
  /** The big screen at the ground only: no score bar; the sponsor banner off, moved or resized. */
  scoreOff: boolean;
  bannerOff: boolean;
  bannerPlace: BannerPlace;
  bannerSize: number;
  /** Colours of the sponsors (utils/sponsorLooks.ts), "" = gold; missing: an older server, which can't keep it. */
  sponsorLook?: string;
}

/** undefined: an older server, which has none. */
export const readScreenSettings = (value: unknown): ScreenSettings | undefined => {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  return {
    theme: parseOverlayTheme(v.theme),
    bar: parseOverlayBar(v.bar),
    autoOff: SPONSOR_CUES.filter((cue) => Array.isArray(v.autoOff) && v.autoOff.includes(cue)),
    soundOff: v.soundOff === true,
    plays: SPONSOR_PLAYS.find((p) => p === v.plays) ?? "all",
    scoreOff: v.scoreOff === true,
    bannerOff: v.bannerOff === true,
    bannerPlace: BANNER_PLACES.find((p) => p === v.bannerPlace) ?? "",
    bannerSize: Math.min(Math.max(Number(v.bannerSize) || 100, BANNER_SIZE.min), BANNER_SIZE.max),
    ...(typeof v.sponsorLook === "string" ? { sponsorLook: parseSponsorLook(v.sponsorLook) } : {}),
  };
};
