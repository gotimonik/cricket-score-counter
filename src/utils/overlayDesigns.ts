import type { OverlayBar } from "./overlayBars";

/** Ready-made score bar designs: a shape (overlayBars.ts) in a theme's colours (overlayThemes.ts), picked with one tap. */
export type OverlayDesign = { name: string; bar: OverlayBar; theme: string };

const d = (name: string, bar: OverlayBar, theme: string): OverlayDesign => ({ name, bar, theme });

export const OVERLAY_DESIGNS: OverlayDesign[] = [
  d("Pavilion", "strip", "classic"),
  d("Night Final", "angled", "royal"),
  d("Captain", "centre", "crimson"),
  d("Carnival", "rounded", "violet"),
  d("Powerplay", "wings", "volt"),
  d("Coastline", "blocks", "ocean"),
  d("Floodlight", "angled", "amber"),
  d("Whites", "slim", "light"),
  d("Derby", "wings", "crimson"),
  d("Sundown", "rounded", "sunset"),
  d("Scorebook", "rows", "mono"),
  d("Outfield", "angled", "emerald"),
  d("Skyline", "wings", "sky"),
  d("Mint Over", "centre", "mint"),
  d("Heritage", "rows", "maroon"),
  d("Coral Reef", "blocks", "coral"),
  d("Orchard", "rounded", "plum"),
  d("Super Over", "centre", "volt"),
  d("Boundary", "strip", "royal"),
  d("Dusk", "wings", "violet"),
  d("New Ball", "angled", "crimson"),
  d("Long On", "slim", "royal"),
  d("Harbour", "rows", "ocean"),
  d("Gold Cup", "wings", "classic"),
  d("Red Soil", "centre", "maroon"),
  d("Neon Nets", "angled", "mint"),
  d("Silver Trophy", "blocks", "mono"),
  d("Yorker", "slim", "volt"),
  d("Summer Cup", "rounded", "sky"),
  d("Evening Session", "strip", "sunset"),
  d("Clubhouse", "blocks", "emerald"),
  d("Spin King", "centre", "plum"),
  d("Beach Cricket", "strip", "coral"),
  d("Gully", "rows", "amber"),
  d("Monsoon", "blocks", "mint"),
  d("Champions", "centre", "royal"),
  d("Quick Single", "slim", "crimson"),
  d("Street Lights", "rows", "violet"),
  d("Morning Dew", "wings", "light"),
  d("Final Over", "angled", "sunset"),
];
