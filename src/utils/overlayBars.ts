/**
 * Shapes of the score bar on the stream overlay and in TV view. Colours come
 * from the theme (overlayThemes.ts), so every shape works with every theme.
 * The scorer picks one in "Show on stream" (it travels with the live score,
 * ScoreState.overlayBar), and a streamer can fix one in the link (?bar=).
 * Upright videos always use the stacked bar.
 */
export type OverlayBar = "strip" | "blocks" | "rounded" | "centre" | "rows" | "angled" | "wings" | "slim";

export const DEFAULT_OVERLAY_BAR: OverlayBar = "strip";

export const OVERLAY_BARS: { id: OverlayBar; label: string }[] = [
  { id: "strip", label: "Full strip" },
  { id: "blocks", label: "Blocks" },
  { id: "rounded", label: "Rounded" },
  { id: "centre", label: "Score in the middle" },
  { id: "rows", label: "Two rows" },
  { id: "angled", label: "Angled" },
  { id: "wings", label: "Both teams" },
  { id: "slim", label: "Slim" },
];

/** ?bar= or ScoreState.overlayBar → a known shape, or "" (none chosen). */
export const parseOverlayBar = (value: unknown): OverlayBar | "" => {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  return OVERLAY_BARS.find((b) => b.id === raw)?.id ?? "";
};

// The scorer's choice, remembered on this device for the next matches.
const STORAGE_KEY = "csc-stream-bar";
export const loadStreamBar = (): OverlayBar | "" => {
  try {
    return parseOverlayBar(localStorage.getItem(STORAGE_KEY));
  } catch {
    return "";
  }
};
export const saveStreamBar = (bar: OverlayBar | ""): void => {
  try {
    localStorage.setItem(STORAGE_KEY, bar);
  } catch {
    // storage blocked: only this match uses it
  }
};
