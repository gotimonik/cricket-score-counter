import React from "react";
import type { OverlayLook } from "./overlayThemes";

/**
 * Colours of the sponsors on the graphics: the metal of names and frames, and
 * the light of the hall behind them. Picked on the tournament's control panel
 * (ScreenSettings.sponsorLook), apart from the match's own theme.
 */
export interface SponsorLook {
  /** Names and small titles as text. */
  ink: string;
  /** The metal from its darkest to its lightest tone. */
  shades: { dark: string; low: string; mid: string; light: string; top: string };
  /** Frames, and the plaque behind a name. */
  metal: string;
  plaque: string;
  /** For the 3D stage (sponsorStage.ts), 0 to 1. */
  face: Rgb;
  side: Rgb;
  glow: Rgb;
  hall: Rgb;
}
export type Rgb = [number, number, number];

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const hex = (c: Rgb) => `#${c.map((v) => Math.round(Math.min(Math.max(v, 0), 1) * 255).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: Rgb, b: Rgb, part: number): Rgb => a.map((v, i) => v + (b[i] - v) * part) as Rgb;
const WHITE: Rgb = [1, 1, 1];
const BLACK: Rgb = [0, 0, 0];
const brightness = (c: Rgb) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
/** The same colour at full strength, for light. */
const bright = (c: Rgb): Rgb => {
  const most = Math.max(...c, 0.01);
  return c.map((v) => v / most) as Rgb;
};
/** Stronger in the shade, as metal is. */
const deeper = (c: Rgb, power: number): Rgb => c.map((v) => v ** power) as Rgb;

const makeLook = (metal: string, hall: string, own?: SponsorLook["shades"]): SponsorLook => {
  let m = rgb(metal);
  // Names have to be easy to read on the dark stage.
  while (brightness(m) < 0.56) m = mix(m, WHITE, 0.08);
  const shades = own ?? {
    dark: hex(mix(deeper(m, 1.8), BLACK, 0.62)),
    low: hex(mix(deeper(m, 1.5), BLACK, 0.42)),
    mid: hex(mix(deeper(m, 1.2), BLACK, 0.08)),
    light: hex(mix(m, WHITE, 0.28)),
    top: hex(mix(m, WHITE, 0.68)),
  };
  const night = mix(BLACK, m, 0.2);
  return {
    ink: hex(mix(m, WHITE, 0.16)),
    shades,
    metal: `linear-gradient(135deg, ${shades.top} 0%, ${shades.mid} 24%, ${shades.low} 50%, ${shades.light} 74%, ${shades.mid} 100%)`,
    plaque: `radial-gradient(ellipse 85% 110% at 50% 0%, ${hex(night)} 0%, ${hex(mix(BLACK, night, 0.42))} 58%, ${hex(mix(BLACK, night, 0.16))} 100%)`,
    face: m,
    side: deeper(m, 1.9),
    glow: deeper(bright(m), 1.25),
    hall: bright(rgb(hall)),
  };
};
const GOLD = "#ffcc66";
const GOLD_SHADES = { dark: "#6b4a0e", low: "#8d6315", mid: "#d9a83f", light: "#f6d984", top: "#fff0bd" };

export const SPONSOR_LOOKS: { id: string; label: string; look: SponsorLook }[] = [
  { id: "gold", label: "Gold & green", look: makeLook(GOLD, "#38f0d8", GOLD_SHADES) },
  { id: "gold-blue", label: "Gold & blue", look: makeLook(GOLD, "#2f62ff", GOLD_SHADES) },
  { id: "gold-red", label: "Gold & red", look: makeLook(GOLD, "#ff2638", GOLD_SHADES) },
  { id: "silver", label: "Silver", look: makeLook("#dbe5f0", "#4d86ff") },
  { id: "rose", label: "Rose gold", look: makeLook("#ffb397", "#d0507f") },
  { id: "ice", label: "Ice blue", look: makeLook("#6fd0ff", "#2458ff") },
  { id: "ruby", label: "Ruby", look: makeLook("#ff6468", "#ff2f4d") },
  { id: "emerald", label: "Emerald", look: makeLook("#52e092", "#18d08c") },
  { id: "violet", label: "Purple & pink", look: makeLook("#ff8bd6", "#7c3dff") },
];
export const DEFAULT_SPONSOR_LOOK = SPONSOR_LOOKS[0].look;
/** The colours of the score bar and cards. */
export const MATCH_LOOK = "match";

/** A known id, "match", "#rrggbb", or "" (gold). */
export const parseSponsorLook = (value: unknown): string => {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  return raw === MATCH_LOOK || HEX.test(raw) || SPONSOR_LOOKS.some((x) => x.id === raw) ? raw : "";
};

export const sponsorLook = (value: unknown, match: Pick<OverlayLook, "hi" | "accent">): SponsorLook => {
  const id = parseSponsorLook(value);
  if (id === MATCH_LOOK) return makeLook(match.hi, /#[0-9a-f]{6}/i.exec(match.accent)?.[0] ?? match.hi);
  if (id.startsWith("#")) return makeLook(id, id);
  return SPONSOR_LOOKS.find((x) => x.id === id)?.look ?? DEFAULT_SPONSOR_LOOK;
};

/** "r,g,b" of a hex colour, for rgba(). */
export const channels = (color: string): string => rgb(color).map((v) => Math.round(v * 255)).join(",");

/** For everything that draws a sponsor; gold where nothing was picked (the website's pages). */
export const SponsorLookContext = React.createContext<SponsorLook>(DEFAULT_SPONSOR_LOOK);
