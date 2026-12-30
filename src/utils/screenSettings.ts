import { parseOverlayBar, type OverlayBar } from "./overlayBars";
import { parseOverlayTheme } from "./overlayThemes";
import { SPONSOR_CUES, type SponsorCue } from "./sponsors";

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
  };
};
