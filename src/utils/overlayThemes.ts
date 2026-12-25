/**
 * Colour themes for the stream overlay and TV view: the score bar and every
 * card use the same look. The scorer picks one in "Show on stream" (it
 * travels with the live score, ScoreState.overlayTheme), and a streamer can
 * fix one in the overlay link (?theme=).
 */
export type OverlayLook = {
  light: boolean;
  /** Bar and card background, top to bottom. */
  panel: string;
  /** Card headers: always dark enough for white text. */
  accent: string;
  /** Highlight blocks (team, titles) and the text on them. */
  hiBar: string;
  onHi: string;
  /** Thin rules and dots. */
  hi: string;
  /** Highlighted figures on the panel. */
  hiInk: string;
  /** Second innings in graphs (the first is hiInk). */
  second: string;
  /** 1: slanted edges, 0: straight ones. */
  cut: 0 | 1;
  /** How cards and pop-ups come in: wipe up, slide from the left, or pop. */
  motion: "wipe" | "slide" | "pop";
};

const grad = (a: string, b: string, angle = 180) => `linear-gradient(${angle}deg, ${a} 0%, ${b} 100%)`;

const look = (
  panel: [string, string],
  accent: [string, string],
  bar: [string, string],
  onHi: string,
  hiInk: string,
  second: string,
  more: Partial<OverlayLook> = {},
): OverlayLook => ({
  light: false,
  panel: grad(...panel),
  accent: grad(accent[0], accent[1], 135),
  hiBar: grad(...bar),
  hi: bar[1],
  onHi,
  hiInk,
  second,
  cut: 1,
  motion: "wipe",
  ...more,
});

export const DEFAULT_OVERLAY_THEME = "classic";

export const OVERLAY_THEMES: { id: string; label: string; look: OverlayLook }[] = [
  { id: "classic", label: "Green & gold", look: look(["#143429", "#081813"], ["#1f5443", "#0F2E25"], ["#F6E1A2", "#D9B45A"], "#0F2E25", "#F1D68A", "#43cea2") },
  { id: "royal", label: "Royal blue", look: look(["#12306b", "#07142f"], ["#1d4ed8", "#132f7a"], ["#FFE08A", "#F5B921"], "#0b1f4d", "#FFD665", "#7cc4ff", { motion: "slide" }) },
  { id: "crimson", label: "Crimson", look: look(["#5a0f1c", "#22060b"], ["#b3122e", "#6d0b1c"], ["#ffffff", "#e3e6ea"], "#8a0f24", "#FFD9A0", "#ff9aa8") },
  { id: "violet", label: "Purple & pink", look: look(["#33155f", "#140727"], ["#6d28d9", "#3f1485"], ["#ff8fd0", "#ec4899"], "#2a0b36", "#ffa6db", "#8be9fd", { motion: "pop" }) },
  { id: "sunset", label: "Orange & black", look: look(["#2a2522", "#0f0d0c"], ["#9a3b0a", "#5a2106"], ["#ffb066", "#f97316"], "#2a1204", "#ffb877", "#9ad8ff", { motion: "pop" }) },
  { id: "ocean", label: "Navy & aqua", look: look(["#0c2a44", "#04111e"], ["#0f5c7a", "#0a3548"], ["#7df0ea", "#22c7c0"], "#04252b", "#7df0ea", "#ffd166", { cut: 0, motion: "slide" }) },
  { id: "mono", label: "Black & white", look: look(["#26292e", "#0c0d0f"], ["#3f4650", "#1f2329"], ["#ffffff", "#d9dde2"], "#111418", "#ffffff", "#8fd3ff", { cut: 0, motion: "slide" }) },
  { id: "light", label: "Light", look: look(["#ffffff", "#f3f0e6"], ["#1f5443", "#0F2E25"], ["#F6E1A2", "#D9B45A"], "#0F2E25", "#8a6412", "#0b8f6a", { light: true }) },
  { id: "emerald", label: "Emerald & silver", look: look(["#0b4a37", "#04211a"], ["#0b7a55", "#064a35"], ["#ffffff", "#c9d6d2"], "#06382a", "#d5ebe3", "#ffd166", { motion: "slide" }) },
  { id: "volt", label: "Black & lime", look: look(["#23281c", "#0b0d08"], ["#42561a", "#222e0b"], ["#d9ff6a", "#a6e22e"], "#172000", "#c8f55a", "#ffffff", { motion: "pop" }) },
  { id: "coral", label: "Teal & coral", look: look(["#0c4a50", "#052226"], ["#0f7178", "#084247"], ["#ffb3a1", "#ff7a5c"], "#3a0f05", "#ffb7a6", "#8ff0e2") },
  { id: "maroon", label: "Maroon & cream", look: look(["#4a1226", "#1f0710"], ["#85203f", "#511226"], ["#fff3d6", "#ecd3a0"], "#4a1226", "#f6dfb0", "#9ad8ff", { cut: 0 }) },
  { id: "mint", label: "Indigo & mint", look: look(["#232a63", "#0d1030"], ["#3f46b0", "#262b75"], ["#a9ffe0", "#4be3b0"], "#06302a", "#96f7d6", "#ffc46b", { motion: "slide" }) },
  { id: "plum", label: "Plum & copper", look: look(["#3f1a3d", "#190a19"], ["#7a2f74", "#491a45"], ["#ffcfa3", "#e0935a"], "#331208", "#ffc697", "#a5e6ff") },
  { id: "amber", label: "Charcoal & yellow", look: look(["#2b2f36", "#101216"], ["#4b525e", "#2a2f38"], ["#ffe76b", "#ffc800"], "#1d1900", "#ffdc4a", "#8fd3ff", { cut: 0, motion: "pop" }) },
  { id: "sky", label: "White & blue", look: look(["#ffffff", "#e8f0fa"], ["#1558b0", "#0c3a7d"], ["#1f6bd0", "#1558b0"], "#ffffff", "#0f4a99", "#c2410c", { light: true, motion: "slide" }) },
];

// ---- A theme from one colour (the team's shirt) ----------------------------
const HEX = /^#?([0-9a-f]{6})$/i;
type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const hex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: string, b: string, part: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return hex(x.map((v, i) => v + (y[i] - v) * part) as Rgb);
};
const luminance = (color: string) => {
  const [r, g, b] = rgb(color).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** Moves a colour towards black or white until it reads against another. */
const until = (color: string, towards: string, against: string, ratio: number) => {
  let part = 0;
  while (part < 1 && contrast(mix(color, towards, part), against) < ratio) part += 0.05;
  return mix(color, towards, Math.min(part, 1));
};

const customLook = (color: string): OverlayLook => {
  const accent = until(color, "#000000", "#ffffff", 5.5);
  const dark = "#0b0f14";
  // A strong colour (red, green) is used as it is, with white text. Others get
  // dark text, lightened first when they are too dark to stand out.
  const strong = contrast(color, "#ffffff") >= 4.6 && contrast(color, dark) >= 3;
  const top = mix(accent, "#05070a", strong ? 0.72 : 0.55);
  const bar = strong ? color : until(color, "#ffffff", dark, 5);
  const [r, g, b] = rgb(color);
  return look(
    [top, mix(accent, "#05070a", 0.85)],
    [accent, mix(accent, "#05070a", 0.4)],
    strong ? [bar, mix(bar, "#000000", 0.15)] : [mix(bar, "#ffffff", 0.25), bar],
    strong ? "#ffffff" : dark,
    until(bar, "#ffffff", top, 7),
    // Easy to tell from the main colour in graphs.
    g >= r && g >= b ? "#ffd166" : "#43cea2",
  );
};

/** ?theme= or ScoreState.overlayTheme → a known id, "#rrggbb", or "" (none chosen). */
export const parseOverlayTheme = (value: unknown): string => {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (raw === "dark") return DEFAULT_OVERLAY_THEME; // links from before the themes
  if (OVERLAY_THEMES.some((x) => x.id === raw)) return raw;
  const custom = HEX.exec(raw);
  return custom ? `#${custom[1]}` : "";
};

export const overlayLook = (value: unknown): OverlayLook => {
  const theme = parseOverlayTheme(value);
  return theme.startsWith("#") ? customLook(theme) : (OVERLAY_THEMES.find((x) => x.id === theme) ?? OVERLAY_THEMES[0]).look;
};

/** The look as CSS variables, for the cards (streamOverlay/look.ts). */
export const overlayLookVars = (l: OverlayLook): Record<string, string> => ({
  "--csc-hi": l.hi,
  "--csc-hi-bar": l.hiBar,
  "--csc-hi-ink": l.hiInk,
  "--csc-on-hi": l.onHi,
  "--csc-second": l.second,
  "--csc-accent": l.accent,
  "--csc-cut": String(l.cut),
  // Names of the keyframes in streamOverlay/look.ts.
  "--csc-in": `cscIn-${l.motion}`,
  "--csc-flash": `cscFlash-${l.motion}`,
});

// The scorer's choice, remembered on this device for the next matches.
const STORAGE_KEY = "csc-stream-theme";
export const loadStreamTheme = (): string => {
  try {
    return parseOverlayTheme(localStorage.getItem(STORAGE_KEY));
  } catch {
    return "";
  }
};
export const saveStreamTheme = (theme: string): void => {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // storage blocked: only this match uses it
  }
};
